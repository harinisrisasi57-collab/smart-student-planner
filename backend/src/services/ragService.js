const pdfParse = require("pdf-parse");
const { getSupabase } = require("../config/supabase");
const { createEmbedding } = require("./geminiService");

async function extractTextFromPdf(buffer) {
  const data = await pdfParse(buffer);
  return String(data?.text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function chunkText(text, chunkSize = 800, overlap = 150) {
  const cleaned = String(text || "").trim();
  if (!cleaned) return [];

  const chunks = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = Math.max(cleaned.lastIndexOf("\n", end), cleaned.lastIndexOf(". ", end), cleaned.lastIndexOf(" ", end));
      if (lastBreak > start + Math.floor(chunkSize * 0.5)) {
        end = lastBreak + 1;
      }
    }

    const slice = cleaned.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function keywordScore(query, text) {
  const terms = String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return 0;

  const lower = String(text || "").toLowerCase();
  let hits = 0;
  for (const term of terms) {
    if (lower.includes(term)) hits += 1;
  }
  return hits / terms.length;
}

async function indexMaterialChunks(materialId, extractedText) {
  const chunks = chunkText(extractedText).slice(0, 60);
  if (chunks.length === 0) return 0;

  const supabase = getSupabase();
  const rows = [];

  for (let i = 0; i < chunks.length; i++) {
    const content = chunks[i];
    const embedding = await createEmbedding(content);
    rows.push({
      material_id: materialId,
      chunk_index: i,
      content,
      embedding
    });
  }

  const { error } = await supabase.from("material_chunks").insert(rows);
  if (error) {
    throw new Error(`Failed to store PDF chunks for RAG: ${error.message}`);
  }

  return rows.length;
}

async function retrieveRelevantChunks({ query, subject = "", topK = 4 }) {
  const supabase = getSupabase();

  const { data: chunks, error } = await supabase
    .from("material_chunks")
    .select("id, material_id, chunk_index, content, embedding, materials ( id, title, subject, file_name )");

  if (error || !chunks || chunks.length === 0) {
    return [];
  }

  const queryEmbedding = await createEmbedding(query);
  const subjectLower = String(subject || "").trim().toLowerCase();

  const scored = chunks
    .map((row) => {
      const mat = row.materials || {};
      const vecScore =
        queryEmbedding && Array.isArray(row.embedding)
          ? cosineSimilarity(queryEmbedding, row.embedding)
          : 0;
      const kwScore = keywordScore(query, row.content);
      const subjectBoost =
        subjectLower &&
        subjectLower !== "general" &&
        String(mat.subject || "").toLowerCase().includes(subjectLower)
          ? 0.15
          : 0;

      const combinedScore = queryEmbedding && Array.isArray(row.embedding)
        ? vecScore * 0.7 + kwScore * 0.3 + subjectBoost
        : kwScore + subjectBoost;

      return {
        chunkId: row.id,
        materialId: row.material_id,
        materialTitle: mat.title || mat.file_name || "Study Material",
        subject: mat.subject || "General",
        fileName: mat.file_name || "",
        content: row.content,
        score: combinedScore,
        kwScore,
        vecScore
      };
    })
    .filter((item) => item.score > 0.08 || item.kwScore > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, topK);
}

module.exports = {
  extractTextFromPdf,
  chunkText,
  indexMaterialChunks,
  retrieveRelevantChunks
};

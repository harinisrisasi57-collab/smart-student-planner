const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const env = require("../config/env");
const { getSupabase } = require("../config/supabase");
const { mapMaterial } = require("../utils/mappers");
const { extractTextFromPdf, indexMaterialChunks } = require("../services/ragService");

const router = express.Router();

const uploadDir = path.resolve(__dirname, "../../uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      String(file.originalname || "").toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return cb(new Error("Only PDF files (.pdf) are allowed."));
    }
    cb(null, true);
  }
});

async function ensureBucket(supabase, bucketName) {
  const { data: buckets } = await supabase.storage.listBuckets();
  const exists = (buckets || []).some((b) => b.name === bucketName);
  if (!exists) {
    await supabase.storage.createBucket(bucketName, { public: false });
  }
}

router.get("/materials", async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim().toLowerCase();
    const subject = String(req.query.subject || "").trim();

    const supabase = getSupabase();
    let query = supabase
      .from("materials")
      .select("id, title, subject, description, file_name, file_size_bytes, storage_path, file_url, extracted_text, created_at")
      .order("created_at", { ascending: false });

    if (subject && subject !== "all") {
      query = query.eq("subject", subject);
    }

    const { data, error } = await query;
    if (error) throw error;

    let rows = data || [];
    if (search) {
      rows = rows.filter((r) => {
        return (
          String(r.title || "").toLowerCase().includes(search) ||
          String(r.subject || "").toLowerCase().includes(search) ||
          String(r.description || "").toLowerCase().includes(search) ||
          String(r.file_name || "").toLowerCase().includes(search) ||
          String(r.extracted_text || "").toLowerCase().includes(search)
        );
      });
    }

    res.json({ data: rows.map(mapMaterial) });
  } catch (err) {
    next(err);
  }
});

router.post("/materials", upload.single("file"), async (req, res, next) => {
  try {
    const { title, subject, description = "" } = req.body;
    const file = req.file;

    if (!title || !subject || !file) {
      return res.status(400).json({ message: "Title, subject, and a PDF file are required." });
    }

    const supabase = getSupabase();
    const safeName = `${Date.now()}_${file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    let storagePath = "";

    // Try Supabase Storage first, fall back to local uploads directory if bucket creation isn't permitted
    try {
      await ensureBucket(supabase, env.supabaseBucket);
      const { error: uploadErr } = await supabase.storage
        .from(env.supabaseBucket)
        .upload(safeName, file.buffer, { contentType: "application/pdf", upsert: false });
      if (!uploadErr) {
        storagePath = `supabase:${safeName}`;
      }
    } catch (_storageErr) {
      // Fallback handled below
    }

    if (!storagePath) {
      const localPath = path.join(uploadDir, safeName);
      fs.writeFileSync(localPath, file.buffer);
      storagePath = `local:${safeName}`;
    }

    let extractedText = "";
    try {
      extractedText = await extractTextFromPdf(file.buffer);
    } catch (_pdfErr) {
      extractedText = "";
    }

    const { data: inserted, error } = await supabase
      .from("materials")
      .insert([
        {
          title: String(title).trim(),
          subject: String(subject).trim(),
          description: String(description || "").trim(),
          file_name: file.originalname,
          file_size_bytes: file.size,
          storage_path: storagePath,
          file_url: `/api/materials/pending/file`,
          extracted_text: extractedText.slice(0, 100000)
        }
      ])
      .select()
      .single();

    if (error) throw error;

    const finalUrl = `/api/materials/${inserted.id}/file`;
    await supabase.from("materials").update({ file_url: finalUrl }).eq("id", inserted.id);
    inserted.file_url = finalUrl;

    let chunksIndexed = 0;
    if (extractedText) {
      try {
        chunksIndexed = await indexMaterialChunks(inserted.id, extractedText);
      } catch (_ragErr) {
        chunksIndexed = 0;
      }
    }

    res.status(201).json({
      data: mapMaterial(inserted),
      chunksIndexed
    });
  } catch (err) {
    next(err);
  }
});

router.get("/materials/:id/file", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: mat, error } = await supabase
      .from("materials")
      .select("*")
      .eq("id", req.params.id)
      .single();

    if (error || !mat) {
      return res.status(404).json({ message: "Study material not found." });
    }

    const storagePath = String(mat.storage_path || "");
    const download = req.query.download === "1";

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="${mat.file_name.replace(/"/g, "")}"`
    );

    if (storagePath.startsWith("supabase:")) {
      const objectKey = storagePath.replace(/^supabase:/, "");
      const { data: blob, error: dlErr } = await supabase.storage
        .from(env.supabaseBucket)
        .download(objectKey);
      if (dlErr || !blob) {
        return res.status(404).json({ message: "PDF file missing from Supabase Storage." });
      }
      const arrayBuf = await blob.arrayBuffer();
      return res.send(Buffer.from(arrayBuf));
    }

    if (storagePath.startsWith("local:")) {
      const localName = path.basename(storagePath.replace(/^local:/, ""));
      const fullPath = path.join(uploadDir, localName);
      if (!fs.existsSync(fullPath)) {
        return res.status(404).json({ message: "PDF file not found on server." });
      }
      return res.sendFile(fullPath);
    }

    return res.status(404).json({ message: "File path unavailable." });
  } catch (err) {
    next(err);
  }
});

router.delete("/materials/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: mat } = await supabase
      .from("materials")
      .select("storage_path")
      .eq("id", req.params.id)
      .single();

    if (mat?.storage_path) {
      if (mat.storage_path.startsWith("supabase:")) {
        const key = mat.storage_path.replace(/^supabase:/, "");
        await supabase.storage.from(env.supabaseBucket).remove([key]).catch(() => {});
      } else if (mat.storage_path.startsWith("local:")) {
        const localName = path.basename(mat.storage_path.replace(/^local:/, ""));
        const fullPath = path.join(uploadDir, localName);
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      }
    }

    const { error } = await supabase.from("materials").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

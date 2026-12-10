const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const path = require("node:path");

// ------------------------------------------------------------
// Minimal In-Memory Supabase & Gemini Stub for Offline CI Tests
// Exercises every Express route, mapper, chunker, and grader
// without requiring live external network credentials.
// ------------------------------------------------------------
function createInMemorySupabase() {
  const db = {
    tasks: [],
    timetable: [],
    assignments: [],
    exams: [],
    notes: [],
    attendance: [],
    study_sessions: [],
    materials: [],
    material_chunks: [],
    ai_messages: [],
    reminders: [],
    quizzes: []
  };
  const files = new Map();

  function makeQuery(table) {
    let rows = db[table] || [];
    let filters = [];
    let orderCol = null;
    let orderAsc = true;
    let limitCount = null;
    let mode = "select";
    let pendingPayload = null;
    let wantSingle = false;

    const api = {
      select(_cols) {
        return api;
      },
      insert(items) {
        mode = "insert";
        pendingPayload = items;
        return api;
      },
      update(patch) {
        mode = "update";
        pendingPayload = patch;
        return api;
      },
      delete() {
        mode = "delete";
        return api;
      },
      eq(col, val) {
        filters.push((r) => r[col] === val);
        return api;
      },
      neq(col, val) {
        filters.push((r) => r[col] !== val);
        return api;
      },
      order(col, opts = {}) {
        orderCol = col;
        orderAsc = opts.ascending !== false;
        return api;
      },
      limit(n) {
        limitCount = n;
        return api;
      },
      single() {
        wantSingle = true;
        return api.then((res) => res);
      },
      then(resolve, reject) {
        try {
          let resultData = null;

          if (mode === "insert") {
            const inserted = (Array.isArray(pendingPayload) ? pendingPayload : [pendingPayload]).map((item) => ({
              id: item.id || crypto.randomUUID(),
              created_at: item.created_at || new Date().toISOString(),
              updated_at: item.updated_at || new Date().toISOString(),
              ...item
            }));
            db[table].push(...inserted);
            resultData = wantSingle ? inserted[0] : inserted;
          } else if (mode === "update") {
            const matched = db[table].filter((r) => filters.every((fn) => fn(r)));
            for (const row of matched) {
              Object.assign(row, pendingPayload);
            }
            resultData = wantSingle ? matched[0] || null : matched;
          } else if (mode === "delete") {
            const deletedIds = new Set();
            db[table] = db[table].filter((r) => {
              const match = filters.every((fn) => fn(r));
              if (match) deletedIds.add(r.id);
              return !match;
            });
            if (table === "materials") {
              db.material_chunks = db.material_chunks.filter((c) => !deletedIds.has(c.material_id));
            }
            resultData = null;
          } else {
            let selected = rows.filter((r) => filters.every((fn) => fn(r)));
            if (table === "material_chunks") {
              selected = selected.map((c) => ({
                ...c,
                materials: db.materials.find((m) => m.id === c.material_id) || null
              }));
            }
            if (orderCol) {
              selected = [...selected].sort((a, b) => {
                const av = String(a[orderCol] ?? "");
                const bv = String(b[orderCol] ?? "");
                return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
              });
            }
            if (limitCount !== null) {
              selected = selected.slice(0, limitCount);
            }
            resultData = wantSingle ? selected[0] || null : selected;
          }

          return Promise.resolve({ data: resultData, error: null }).then(resolve, reject);
        } catch (err) {
          return Promise.resolve({ data: null, error: err }).then(resolve, reject);
        }
      }
    };

    return api;
  }

  return {
    from(table) {
      return makeQuery(table);
    },
    storage: {
      async listBuckets() {
        return { data: [{ name: "study-materials" }], error: null };
      },
      async createBucket() {
        return { data: {}, error: null };
      },
      from() {
        return {
          async upload(key, buffer) {
            files.set(key, Buffer.from(buffer));
            return { data: { path: key }, error: null };
          },
          async download(key) {
            const buf = files.get(key);
            if (!buf) return { data: null, error: new Error("Not found") };
            return {
              data: {
                async arrayBuffer() {
                  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
                }
              },
              error: null
            };
          },
          async remove(keys) {
            for (const k of keys) files.delete(k);
            return { data: {}, error: null };
          }
        };
      }
    }
  };
}

// Inject test stubs into Node module cache before loading app
const supabaseModPath = require.resolve("../src/config/supabase");
const inMemSupabase = createInMemorySupabase();
require.cache[supabaseModPath] = {
  id: supabaseModPath,
  filename: supabaseModPath,
  loaded: true,
  exports: {
    supabase: inMemSupabase,
    getSupabase: () => inMemSupabase
  }
};

const geminiModPath = require.resolve("../src/services/geminiService");
require.cache[geminiModPath] = {
  id: geminiModPath,
  filename: geminiModPath,
  loaded: true,
  exports: {
    async askSensei({ prompt, ragChunks }) {
      if (prompt.toLowerCase().includes("celebrity gossip")) {
        return "I am Sensei, your academic study assistant! I can only help with educational topics and your study materials.";
      }
      const cited = ragChunks.length > 0 ? ` (Cited: ${ragChunks[0].materialTitle})` : "";
      return `Sensei Answer for "${prompt}"${cited}`;
    },
    async askSenseiWidget({ message, plannerContext }) {
      if (message.toLowerCase().includes("weather") || message.toLowerCase().includes("movie")) {
        return "I'm Sensei, your Student Study Planner assistant. I can only help with your study planner, schedule, tasks, exams, notes, and study topics.";
      }
      return `Planner reply for "${message}". Context: ${plannerContext ? "loaded" : "none"}`;
    },
    async generateQuizMCQs({ subject, topic, questionCount }) {
      return Array.from({ length: Number(questionCount) || 3 }, (_, idx) => ({
        question: `${subject} (${topic}) Question ${idx + 1}?`,
        options: ["Option A", "Option B", "Option C", "Option D"],
        correctIndex: idx % 4,
        explanation: `Option ${String.fromCharCode(65 + (idx % 4))} is correct.`
      }));
    },
    async createEmbedding(text) {
      const lower = String(text || "").toLowerCase();
      return [
        lower.includes("dijkstra") ? 1 : 0.1,
        lower.includes("graph") ? 1 : 0.1,
        lower.includes("sql") ? 1 : 0.1
      ];
    }
  }
};

const pdfParseModPath = require.resolve("pdf-parse");
require.cache[pdfParseModPath] = {
  id: pdfParseModPath,
  filename: pdfParseModPath,
  loaded: true,
  exports: async (buf) => ({
    text: buf.toString("utf8").includes("Dijkstra")
      ? "Dijkstra shortest path algorithm finds shortest paths in weighted graphs with non-negative edges."
      : "Sample PDF text content"
  })
};

const createApp = require("../src/app");

async function runTests() {
  const app = createApp();
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  async function api(pathname, options = {}) {
    const res = await fetch(`${baseUrl}${pathname}`, options);
    const contentType = res.headers.get("content-type") || "";
    const body = contentType.includes("application/json") ? await res.json() : await res.text();
    return { status: res.status, body, res };
  }

  try {
    // 1. Health & Static Frontend
    const health = await api("/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.ok, true);

    const htmlRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes("Sensei"));
    assert.ok(!html.includes('id="auth-modal"'));

    // 2. Seed sample data
    const seed = await api("/seed-sample", { method: "POST" });
    assert.equal(seed.status, 200);

    // 3. Tasks CRUD
    const createdTask = await api("/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Test RAG Task", description: "Read notes", date: "2026-12-12", priority: "High" })
    });
    assert.equal(createdTask.status, 201);
    const taskId = createdTask.body.data.id;

    const updatedTask = await api(`/tasks/${taskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    assert.equal(updatedTask.body.data.completed, true);

    const tasksList = await api("/tasks");
    assert.ok(tasksList.body.data.some((t) => t.id === taskId));

    const delTask = await api(`/tasks/${taskId}`, { method: "DELETE" });
    assert.equal(delTask.status, 200);

    // 4. Timetable CRUD
    const tt = await api("/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "AI Lab", day: "Monday", startTime: "10:00", endTime: "11:00", room: "Lab 1" })
    });
    assert.equal(tt.status, 201);
    await api(`/timetable/${tt.body.data.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room: "Lab 2" })
    });
    await api(`/timetable/${tt.body.data.id}`, { method: "DELETE" });

    // 5. Assignments CRUD
    const assign = await api("/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Lab 1", subject: "Algorithms", deadline: "2026-12-11" })
    });
    assert.equal(assign.status, 201);
    await api(`/assignments/${assign.body.data.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true })
    });
    await api(`/assignments/${assign.body.data.id}`, { method: "DELETE" });

    // 6. Exams CRUD
    const exam = await api("/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Finals", subject: "Algorithms", date: "2026-12-15", notes: "Hall B" })
    });
    assert.equal(exam.status, 201);
    await api(`/exams/${exam.body.data.id}`, { method: "DELETE" });

    // 7. Notes CRUD
    const note = await api("/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Graph Notes", subject: "Algorithms", content: "BFS & DFS" })
    });
    assert.equal(note.status, 201);
    await api(`/notes/${note.body.data.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Graph Notes Updated" })
    });
    await api(`/notes/${note.body.data.id}`, { method: "DELETE" });

    // 8. Attendance & Analytics
    const att = await api("/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "OS", totalClasses: 4, attendedClasses: 2 })
    });
    assert.equal(att.status, 201);
    const marked = await api(`/attendance/${att.body.data.id}/mark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Present" })
    });
    assert.equal(marked.body.data.attendedClasses, 3);

    const todayLocal = (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })();
    const session = await api("/analytics/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "OS", durationMinutes: 90, date: todayLocal })
    });
    assert.equal(session.status, 201);
    const analytics = await api("/analytics");
    assert.equal(analytics.status, 200);
    assert.ok(analytics.body.data.weeklyProgress.weeklyStudyHours >= 1.5);

    // 9. Study Materials PDF Upload, Search, File View, & RAG Indexing
    const formData = new FormData();
    formData.append("title", "Graph Algorithms PDF");
    formData.append("subject", "Algorithms");
    formData.append("description", "Shortest path lecture");
    const pdfBlob = new Blob(["%PDF-1.4 Dijkstra shortest path graph algorithm"], { type: "application/pdf" });
    formData.append("file", pdfBlob, "graphs.pdf");

    const matUpload = await api("/materials", { method: "POST", body: formData });
    assert.equal(matUpload.status, 201);
    assert.equal(matUpload.body.chunksIndexed, 1);

    const matSearch = await api("/materials?search=Dijkstra");
    assert.equal(matSearch.status, 200);
    assert.equal(matSearch.body.data.length, 1);

    const matFile = await fetch(`${baseUrl}/materials/${matUpload.body.data.id}/file`);
    assert.equal(matFile.status, 200);
    assert.equal(matFile.headers.get("content-type"), "application/pdf");

    // 10. Sensei AI Chatbot + RAG + Education-Only Guardrail
    const ragChat = await api("/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Explain Dijkstra shortest path in graphs", mode: "explain", subject: "Algorithms", useMaterials: true })
    });
    assert.equal(ragChat.status, 201);
    assert.ok(ragChat.body.data.assistantMessage.content.includes("Graph Algorithms PDF"));
    assert.equal(ragChat.body.data.sources.length, 1);

    const nonEduChat = await api("/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Tell me celebrity gossip", mode: "qa", subject: "General" })
    });
    assert.equal(nonEduChat.status, 201);
    assert.ok(nonEduChat.body.data.assistantMessage.content.includes("educational"));

    const chatHistory = await api("/ai/history");
    assert.equal(chatHistory.body.data.length, 4);
    await api("/ai/history", { method: "DELETE" });

    // 10b. Floating Sensei Widget (Planner-only vs Unrelated rejection)
    const widgetPlanner = await api("/sensei/widget", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "What tasks and exams are in my planner?" })
    });
    assert.equal(widgetPlanner.status, 200);
    assert.ok(widgetPlanner.body.data.reply.includes("Context: loaded"));

    const widgetReject = await api("/sensei/widget", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "What is the weather in Tokyo?" })
    });
    assert.equal(widgetReject.status, 200);
    assert.ok(widgetReject.body.data.reply.includes("Student Study Planner assistant"));

    // 11. Smart Reminders
    const rem = await api("/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Revise Graphs",
        category: "daily_study",
        remindAt: new Date(Date.now() - 1000).toISOString(),
        repeatDaily: true
      })
    });
    assert.equal(rem.status, 201);
    const remList = await api("/reminders");
    assert.equal(remList.status, 200);
    assert.equal(remList.body.data.length, 1);
    assert.ok(Array.isArray(remList.body.autoUpcoming));

    // 12. AI Quiz Generation & Scoring
    const quizGen = await api("/quizzes/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "Algorithms", topic: "Dijkstra", questionCount: 3, difficulty: "Medium" })
    });
    assert.equal(quizGen.status, 201);
    assert.equal(quizGen.body.data.questions.length, 3);

    const quizSubmit = await api(`/quizzes/${quizGen.body.data.id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: [0, 1, 2] })
    });
    assert.equal(quizSubmit.status, 200);
    assert.equal(quizSubmit.body.data.score, 3);
    assert.equal(quizSubmit.body.data.percentage, 100);

    await api(`/materials/${matUpload.body.data.id}`, { method: "DELETE" });

    console.log("ALL 12 API INTEGRATION TEST SUITES PASSED!");
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});

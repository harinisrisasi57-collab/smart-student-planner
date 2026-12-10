const express = require("express");
const env = require("../config/env");
const { getSupabase } = require("../config/supabase");

const router = express.Router();

function offsetIsoDate(days) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

router.get("/health", async (_req, res) => {
  const supabaseReady = env.isSupabaseConfigured();
  const geminiReady = env.isGeminiConfigured();
  let dbConnected = false;

  if (supabaseReady) {
    try {
      const supabase = getSupabase();
      const { error } = await supabase.from("tasks").select("id").limit(1);
      dbConnected = !error;
    } catch (_err) {
      dbConnected = false;
    }
  }

  res.json({
    ok: true,
    service: "StudyFlow Backend",
    database: supabaseReady ? (dbConnected ? "connected" : "schema_missing_or_unreachable") : "not_configured",
    ai: geminiReady ? "configured" : "not_configured"
  });
});

router.post("/seed-sample", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const dummyId = "00000000-0000-0000-0000-000000000000";

    // Clear core planner tables before inserting fresh sample data
    await Promise.all([
      supabase.from("tasks").delete().neq("id", dummyId),
      supabase.from("timetable").delete().neq("id", dummyId),
      supabase.from("assignments").delete().neq("id", dummyId),
      supabase.from("exams").delete().neq("id", dummyId),
      supabase.from("notes").delete().neq("id", dummyId)
    ]);

    const sampleTasks = [
      {
        title: "Complete Data Structures Lab Worksheet",
        description: "Implement binary tree traversal exercises and verify edge cases.",
        date: offsetIsoDate(0),
        priority: "High",
        completed: false
      },
      {
        title: "Review Calculus III Integration Notes",
        description: "Practice double and triple integral problems from Chapter 15.",
        date: offsetIsoDate(1),
        priority: "Medium",
        completed: false
      },
      {
        title: "Organize Physics Lab Equipment Checklist",
        description: "Read optics lab manual before tomorrow's afternoon session.",
        date: offsetIsoDate(0),
        priority: "Low",
        completed: true
      }
    ];

    const sampleTimetable = [
      { subject: "Data Structures & Algorithms", day: "Monday", start_time: "09:00", end_time: "10:30", room: "CS Block - Room 204" },
      { subject: "Linear Algebra", day: "Monday", start_time: "11:00", end_time: "12:15", room: "Math Hall - 102" },
      { subject: "Database Systems Lab", day: "Tuesday", start_time: "14:00", end_time: "16:00", room: "Lab 3B" },
      { subject: "Operating Systems", day: "Wednesday", start_time: "10:00", end_time: "11:30", room: "CS Block - Room 301" },
      { subject: "Computer Networks", day: "Thursday", start_time: "09:30", end_time: "11:00", room: "Engineering 108" },
      { subject: "Technical Communication", day: "Friday", start_time: "13:00", end_time: "14:30", room: "Seminar Room 2" }
    ];

    const sampleAssignments = [
      { title: "Graph Shortest Path Project", subject: "Data Structures", deadline: offsetIsoDate(3), completed: false },
      { title: "ER Diagram & Normalization Report", subject: "Database Systems", deadline: offsetIsoDate(6), completed: false },
      { title: "Eigenvalues Problem Set #4", subject: "Linear Algebra", deadline: offsetIsoDate(-1), completed: true }
    ];

    const sampleExams = [
      { name: "Midterm Examination", subject: "Data Structures & Algorithms", date: offsetIsoDate(5), notes: "Trees, Heaps & Graphs — Hall A" },
      { name: "Quiz 2: SQL & Relational Algebra", subject: "Database Systems", date: offsetIsoDate(9), notes: "Chapters 3 to 5 — Room 204" }
    ];

    const sampleNotes = [
      {
        title: "Big-O Complexity Quick Reference",
        subject: "Algorithms",
        content: "O(1) Constant — Hash lookup\nO(log n) Logarithmic — Binary search\nO(n) Linear — Array traversal\nO(n log n) — Merge Sort & Quick Sort (avg)\nO(n^2) — Nested loops"
      },
      {
        title: "SQL Normal Forms Summary",
        subject: "Database Systems",
        content: "1NF: Atomic values, no repeating groups.\n2NF: In 1NF + no partial dependency on composite key.\n3NF: In 2NF + no transitive dependencies."
      }
    ];

    const results = await Promise.all([
      supabase.from("tasks").insert(sampleTasks),
      supabase.from("timetable").insert(sampleTimetable),
      supabase.from("assignments").insert(sampleAssignments),
      supabase.from("exams").insert(sampleExams),
      supabase.from("notes").insert(sampleNotes)
    ]);

    for (const r of results) {
      if (r.error) throw r.error;
    }

    res.json({ success: true, message: "Sample student data restored in Supabase." });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

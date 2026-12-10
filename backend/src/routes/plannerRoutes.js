const express = require("express");
const { getSupabase } = require("../config/supabase");
const {
  mapTask,
  mapTimetable,
  mapAssignment,
  mapExam,
  mapNote
} = require("../utils/mappers");

const router = express.Router();

// -------------------- TASKS --------------------
router.get("/tasks", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    res.json({ data: (data || []).map(mapTask) });
  } catch (err) {
    next(err);
  }
});

router.post("/tasks", async (req, res, next) => {
  try {
    const { title, description = "", date, priority = "Medium", completed = false } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: "Task title is required." });
    }
    const safeDate = date || new Date().toISOString().slice(0, 10);
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("tasks")
      .insert([{ title: String(title).trim(), description: String(description || "").trim(), date: safeDate, priority, completed: Boolean(completed) }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapTask(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/tasks/:id", async (req, res, next) => {
  try {
    const updates = { updated_at: new Date().toISOString() };
    if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
    if (req.body.description !== undefined) updates.description = String(req.body.description);
    if (req.body.date !== undefined) updates.date = req.body.date;
    if (req.body.priority !== undefined) updates.priority = req.body.priority;
    if (req.body.completed !== undefined) updates.completed = Boolean(req.body.completed);

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Task not found." });
    res.json({ data: mapTask(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/tasks/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("tasks").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// -------------------- TIMETABLE --------------------
router.get("/timetable", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("timetable")
      .select("*")
      .order("start_time", { ascending: true });
    if (error) throw error;
    res.json({ data: (data || []).map(mapTimetable) });
  } catch (err) {
    next(err);
  }
});

router.post("/timetable", async (req, res, next) => {
  try {
    const { subject, day, startTime, endTime, room = "" } = req.body;
    if (!subject || !day || !startTime || !endTime) {
      return res.status(400).json({ message: "Subject, day, startTime, and endTime are required." });
    }
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("timetable")
      .insert([{ subject: String(subject).trim(), day, start_time: startTime, end_time: endTime, room: String(room || "").trim() }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapTimetable(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/timetable/:id", async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.subject !== undefined) updates.subject = String(req.body.subject).trim();
    if (req.body.day !== undefined) updates.day = req.body.day;
    if (req.body.startTime !== undefined) updates.start_time = req.body.startTime;
    if (req.body.endTime !== undefined) updates.end_time = req.body.endTime;
    if (req.body.room !== undefined) updates.room = String(req.body.room);

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("timetable")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Timetable entry not found." });
    res.json({ data: mapTimetable(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/timetable/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("timetable").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// -------------------- ASSIGNMENTS --------------------
router.get("/assignments", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("assignments")
      .select("*")
      .order("deadline", { ascending: true });
    if (error) throw error;
    res.json({ data: (data || []).map(mapAssignment) });
  } catch (err) {
    next(err);
  }
});

router.post("/assignments", async (req, res, next) => {
  try {
    const { title, subject, deadline, completed = false } = req.body;
    if (!title || !subject || !deadline) {
      return res.status(400).json({ message: "Title, subject, and deadline are required." });
    }
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("assignments")
      .insert([{ title: String(title).trim(), subject: String(subject).trim(), deadline, completed: Boolean(completed) }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapAssignment(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/assignments/:id", async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
    if (req.body.subject !== undefined) updates.subject = String(req.body.subject).trim();
    if (req.body.deadline !== undefined) updates.deadline = req.body.deadline;
    if (req.body.completed !== undefined) updates.completed = Boolean(req.body.completed);

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("assignments")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Assignment not found." });
    res.json({ data: mapAssignment(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/assignments/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("assignments").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// -------------------- EXAMS --------------------
router.get("/exams", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("exams")
      .select("*")
      .order("date", { ascending: true });
    if (error) throw error;
    res.json({ data: (data || []).map(mapExam) });
  } catch (err) {
    next(err);
  }
});

router.post("/exams", async (req, res, next) => {
  try {
    const { name, subject, date, notes = "" } = req.body;
    if (!name || !subject || !date) {
      return res.status(400).json({ message: "Exam name, subject, and date are required." });
    }
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("exams")
      .insert([{ name: String(name).trim(), subject: String(subject).trim(), date, notes: String(notes || "").trim() }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapExam(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/exams/:id", async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.subject !== undefined) updates.subject = String(req.body.subject).trim();
    if (req.body.date !== undefined) updates.date = req.body.date;
    if (req.body.notes !== undefined) updates.notes = String(req.body.notes);

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("exams")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Exam not found." });
    res.json({ data: mapExam(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/exams/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("exams").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// -------------------- NOTES --------------------
router.get("/notes", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    res.json({ data: (data || []).map(mapNote) });
  } catch (err) {
    next(err);
  }
});

router.post("/notes", async (req, res, next) => {
  try {
    const { title, subject = "", content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: "Note title and content are required." });
    }
    const now = new Date().toISOString();
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("notes")
      .insert([{ title: String(title).trim(), subject: String(subject || "").trim(), content: String(content).trim(), updated_at: now }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapNote(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/notes/:id", async (req, res, next) => {
  try {
    const updates = { updated_at: new Date().toISOString() };
    if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
    if (req.body.subject !== undefined) updates.subject = String(req.body.subject).trim();
    if (req.body.content !== undefined) updates.content = String(req.body.content).trim();

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("notes")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Note not found." });
    res.json({ data: mapNote(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/notes/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("notes").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

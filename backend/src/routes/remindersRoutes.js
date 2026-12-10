const express = require("express");
const { getSupabase } = require("../config/supabase");
const { mapReminder } = require("../utils/mappers");

const router = express.Router();

function daysDiffFromToday(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

router.get("/reminders", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const [remRes, assignRes, examRes, taskRes] = await Promise.all([
      supabase.from("reminders").select("*").order("remind_at", { ascending: true }),
      supabase.from("assignments").select("*").eq("completed", false),
      supabase.from("exams").select("*"),
      supabase.from("tasks").select("*").eq("completed", false)
    ]);

    if (remRes.error) throw remRes.error;

    const autoUpcoming = [];

    for (const a of assignRes.data || []) {
      const diff = daysDiffFromToday(a.deadline);
      if (diff <= 7) {
        autoUpcoming.push({
          title: `Assignment Due: ${a.title}`,
          message: `${a.subject} — ${diff < 0 ? "Overdue!" : diff === 0 ? "Due today!" : `Due in ${diff} day(s)`}`,
          category: "assignment",
          dueDate: a.deadline,
          urgent: diff <= 1
        });
      }
    }

    for (const e of examRes.data || []) {
      const diff = daysDiffFromToday(e.date);
      if (diff >= 0 && diff <= 14) {
        autoUpcoming.push({
          title: `Upcoming Exam: ${e.name}`,
          message: `${e.subject} — ${diff === 0 ? "Exam is today!" : `In ${diff} day(s)`}`,
          category: "exam",
          dueDate: e.date,
          urgent: diff <= 3
        });
      }
    }

    for (const t of taskRes.data || []) {
      const diff = daysDiffFromToday(t.date);
      if (diff <= 1) {
        autoUpcoming.push({
          title: `Pending Task: ${t.title}`,
          message: `${t.priority} Priority — ${diff < 0 ? "Overdue" : diff === 0 ? "Due today" : "Due tomorrow"}`,
          category: "task",
          dueDate: t.date,
          urgent: diff <= 0 || t.priority === "High"
        });
      }
    }

    autoUpcoming.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));

    res.json({
      data: (remRes.data || []).map(mapReminder),
      autoUpcoming
    });
  } catch (err) {
    next(err);
  }
});

router.post("/reminders", async (req, res, next) => {
  try {
    const { title, category = "custom", remindAt, message = "", repeatDaily = false } = req.body;
    if (!title || !remindAt) {
      return res.status(400).json({ message: "Reminder title and remindAt date/time are required." });
    }
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("reminders")
      .insert([
        {
          title: String(title).trim(),
          category,
          remind_at: remindAt,
          message: String(message || "").trim(),
          repeat_daily: Boolean(repeatDaily)
        }
      ])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapReminder(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/reminders/:id", async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
    if (req.body.category !== undefined) updates.category = req.body.category;
    if (req.body.remindAt !== undefined) updates.remind_at = req.body.remindAt;
    if (req.body.message !== undefined) updates.message = String(req.body.message);
    if (req.body.repeatDaily !== undefined) updates.repeat_daily = Boolean(req.body.repeatDaily);
    if (req.body.isCompleted !== undefined) updates.is_completed = Boolean(req.body.isCompleted);
    if (req.body.notified !== undefined) updates.notified = Boolean(req.body.notified);

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("reminders")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Reminder not found." });
    res.json({ data: mapReminder(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/reminders/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("reminders").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

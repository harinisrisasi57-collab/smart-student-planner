const express = require("express");
const { getSupabase } = require("../config/supabase");
const { mapAttendance, mapStudySession } = require("../utils/mappers");

const router = express.Router();

function toLocalIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildAttendanceSummary(records) {
  const totalSubjects = records.length;
  const totalClasses = records.reduce((sum, r) => sum + r.totalClasses, 0);
  const attendedClasses = records.reduce((sum, r) => sum + r.attendedClasses, 0);
  const overallPercentage =
    totalClasses > 0 ? Number(((attendedClasses / totalClasses) * 100).toFixed(1)) : 0;
  const belowThresholdSubjects = records.filter((r) => r.belowThreshold).map((r) => r.subject);
  const warningActive =
    (totalClasses > 0 && overallPercentage < 75) || belowThresholdSubjects.length > 0;

  return {
    totalSubjects,
    totalClasses,
    attendedClasses,
    overallPercentage,
    belowThresholdCount: belowThresholdSubjects.length,
    belowThresholdSubjects,
    warningActive
  };
}

// -------------------- ATTENDANCE --------------------
router.get("/attendance", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const mapped = (data || []).map(mapAttendance);
    res.json({ data: mapped, summary: buildAttendanceSummary(mapped) });
  } catch (err) {
    next(err);
  }
});

router.post("/attendance", async (req, res, next) => {
  try {
    const { subject, totalClasses = 0, attendedClasses = 0 } = req.body;
    const total = Number(totalClasses);
    const attended = Number(attendedClasses);
    if (!subject || !String(subject).trim()) {
      return res.status(400).json({ message: "Subject name is required." });
    }
    if (attended > total || total < 0 || attended < 0) {
      return res.status(400).json({ message: "Attended classes must be between 0 and total classes." });
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("attendance")
      .insert([{ subject: String(subject).trim(), total_classes: total, attended_classes: attended, history: [] }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapAttendance(data) });
  } catch (err) {
    next(err);
  }
});

router.put("/attendance/:id", async (req, res, next) => {
  try {
    const updates = { updated_at: new Date().toISOString() };
    if (req.body.subject !== undefined) updates.subject = String(req.body.subject).trim();
    if (req.body.totalClasses !== undefined) updates.total_classes = Number(req.body.totalClasses);
    if (req.body.attendedClasses !== undefined) updates.attended_classes = Number(req.body.attendedClasses);

    if (
      updates.attended_classes !== undefined &&
      updates.total_classes !== undefined &&
      updates.attended_classes > updates.total_classes
    ) {
      return res.status(400).json({ message: "Attended classes cannot exceed total classes." });
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("attendance")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Attendance record not found." });
    res.json({ data: mapAttendance(data) });
  } catch (err) {
    next(err);
  }
});

router.post("/attendance/:id/mark", async (req, res, next) => {
  try {
    const { status, date = new Date().toISOString().slice(0, 10), note = "" } = req.body;
    if (!["Present", "Absent"].includes(status)) {
      return res.status(400).json({ message: "Status must be Present or Absent." });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchError } = await supabase
      .from("attendance")
      .select("*")
      .eq("id", req.params.id)
      .single();
    if (fetchError) throw fetchError;
    if (!existing) return res.status(404).json({ message: "Attendance record not found." });

    const nextTotal = (Number(existing.total_classes) || 0) + 1;
    const nextAttended = (Number(existing.attended_classes) || 0) + (status === "Present" ? 1 : 0);
    const history = Array.isArray(existing.history) ? [...existing.history] : [];
    history.unshift({ date, status, note });

    const { data, error } = await supabase
      .from("attendance")
      .update({
        total_classes: nextTotal,
        attended_classes: nextAttended,
        history: history.slice(0, 50),
        updated_at: new Date().toISOString()
      })
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    res.json({ data: mapAttendance(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/attendance/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("attendance").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// -------------------- ANALYTICS & STUDY SESSIONS --------------------
router.get("/analytics", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const [tasksRes, attRes, sessionsRes, quizzesRes] = await Promise.all([
      supabase.from("tasks").select("completed"),
      supabase.from("attendance").select("*"),
      supabase.from("study_sessions").select("*").order("date", { ascending: false }),
      supabase.from("quizzes").select("subject, submitted, percentage")
    ]);

    if (tasksRes.error) throw tasksRes.error;
    if (attRes.error) throw attRes.error;
    if (sessionsRes.error) throw sessionsRes.error;
    if (quizzesRes.error) throw quizzesRes.error;

    const tasks = tasksRes.data || [];
    const completed = tasks.filter((t) => t.completed).length;
    const total = tasks.length;
    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const attRecords = (attRes.data || []).map(mapAttendance);
    const attSummary = buildAttendanceSummary(attRecords);

    const sessions = (sessionsRes.data || []).map(mapStudySession);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dailyStudyHours = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(d.getDate() - offset);
      const iso = toLocalIsoDate(d);
      const mins = sessions
        .filter((s) => s.date === iso)
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      dailyStudyHours.push({
        date: iso,
        label: d.toLocaleDateString("en-US", { weekday: "short" }),
        hours: Number((mins / 60).toFixed(2))
      });
    }

    const weeklyStudyHours = Number(
      dailyStudyHours.reduce((sum, d) => sum + d.hours, 0).toFixed(1)
    );
    const weeklyGoalHours = 20;
    const weeklyGoalProgress = Math.min(100, Math.round((weeklyStudyHours / weeklyGoalHours) * 100));

    const quizMap = new Map();
    for (const q of quizzesRes.data || []) {
      if (!q.submitted) continue;
      const key = q.subject || "General";
      const arr = quizMap.get(key) || [];
      arr.push(Number(q.percentage) || 0);
      quizMap.set(key, arr);
    }

    const subjectPerformance = Array.from(quizMap.entries()).map(([subject, scores]) => ({
      subject,
      averageQuizPercentage: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    }));

    res.json({
      data: {
        weeklyProgress: {
          weeklyStudyHours,
          weeklyGoalHours,
          weeklyGoalProgress
        },
        tasksSummary: {
          total,
          completed,
          pending,
          completionRate
        },
        attendanceStats: {
          overallPercentage: attSummary.overallPercentage,
          subjects: attRecords.map((r) => ({
            subject: r.subject,
            percentage: r.percentage,
            belowThreshold: r.belowThreshold
          }))
        },
        dailyStudyHours,
        subjectPerformance,
        recentSessions: sessions.slice(0, 15)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post("/analytics/sessions", async (req, res, next) => {
  try {
    const { subject, durationMinutes, date, notes = "" } = req.body;
    const mins = Number(durationMinutes);
    if (!subject || !mins || mins <= 0 || !date) {
      return res.status(400).json({ message: "Subject, positive durationMinutes, and date are required." });
    }
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("study_sessions")
      .insert([{ subject: String(subject).trim(), duration_minutes: mins, date, notes: String(notes || "").trim() }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data: mapStudySession(data) });
  } catch (err) {
    next(err);
  }
});

router.delete("/analytics/sessions/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("study_sessions").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require("express");
const { getSupabase } = require("../config/supabase");
const { mapAiMessage, mapQuiz } = require("../utils/mappers");
const { askSensei, askSenseiWidget, generateQuizMCQs } = require("../services/geminiService");
const { retrieveRelevantChunks } = require("../services/ragService");

const router = express.Router();

// -------------------- SENSEI AI CHATBOT + RAG --------------------
router.get("/ai/history", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("ai_messages")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    res.json({ data: (data || []).map(mapAiMessage) });
  } catch (err) {
    next(err);
  }
});

router.post("/ai/chat", async (req, res, next) => {
  try {
    const { prompt, mode = "qa", subject = "General", useMaterials = true } = req.body;
    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ message: "Please enter a study question or prompt." });
    }

    const cleanPrompt = String(prompt).trim();
    const cleanSubject = String(subject || "General").trim() || "General";

    const supabase = getSupabase();
    const { data: recentRows } = await supabase
      .from("ai_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(6);

    const history = (recentRows || []).reverse().map(mapAiMessage);

    let ragChunks = [];
    if (useMaterials !== false) {
      try {
        ragChunks = await retrieveRelevantChunks({
          query: cleanPrompt,
          subject: cleanSubject,
          topK: 4
        });
      } catch (_ragErr) {
        ragChunks = [];
      }
    }

    const answerText = await askSensei({
      prompt: cleanPrompt,
      mode,
      subject: cleanSubject,
      history,
      ragChunks
    });

    const uniqueSources = [];
    const seenIds = new Set();
    for (const chunk of ragChunks) {
      if (!seenIds.has(chunk.materialId)) {
        seenIds.add(chunk.materialId);
        uniqueSources.push({
          materialId: chunk.materialId,
          title: chunk.materialTitle,
          subject: chunk.subject
        });
      }
    }

    const { data: insertedRows, error } = await supabase
      .from("ai_messages")
      .insert([
        {
          role: "user",
          mode,
          subject: cleanSubject,
          content: cleanPrompt,
          sources: []
        },
        {
          role: "assistant",
          mode,
          subject: cleanSubject,
          content: answerText,
          sources: uniqueSources
        }
      ])
      .select();

    if (error) throw error;

    const mapped = (insertedRows || []).map(mapAiMessage);
    const userMessage = mapped.find((m) => m.role === "user");
    const assistantMessage = mapped.find((m) => m.role === "assistant");

    res.status(201).json({
      data: {
        userMessage,
        assistantMessage,
        sources: uniqueSources
      }
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/ai/history", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("ai_messages").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// -------------------- FLOATING SENSEI WIDGET --------------------
router.post("/sensei/widget", async (req, res, next) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: "Please enter a question for Sensei." });
    }

    const cleanMessage = String(message).trim();
    let plannerContext = "";
    let ragChunks = [];

    try {
      const supabase = getSupabase();
      const [tasksRes, assignRes, examsRes, ttRes, notesRes] = await Promise.all([
        supabase.from("tasks").select("title, date, priority, completed").limit(10),
        supabase.from("assignments").select("title, subject, deadline, completed").limit(10),
        supabase.from("exams").select("name, subject, date, notes").limit(10),
        supabase.from("timetable").select("subject, day, start_time, end_time, room").limit(15),
        supabase.from("notes").select("title, subject").limit(10)
      ]);

      const parts = [];
      if (tasksRes.data?.length) {
        const pending = tasksRes.data.filter((t) => !t.completed);
        parts.push(
          `Pending Tasks (${pending.length}): ` +
            pending.slice(0, 5).map((t) => `${t.title} [${t.priority}, ${t.date}]`).join("; ")
        );
      }
      if (assignRes.data?.length) {
        const pendingA = assignRes.data.filter((a) => !a.completed);
        parts.push(
          `Pending Assignments (${pendingA.length}): ` +
            pendingA.slice(0, 5).map((a) => `${a.title} (${a.subject}, due ${a.deadline})`).join("; ")
        );
      }
      if (examsRes.data?.length) {
        parts.push(
          `Exams (${examsRes.data.length}): ` +
            examsRes.data.slice(0, 5).map((e) => `${e.name} - ${e.subject} on ${e.date}`).join("; ")
        );
      }
      if (ttRes.data?.length) {
        parts.push(
          `Timetable Classes (${ttRes.data.length}): ` +
            ttRes.data.slice(0, 6).map((c) => `${c.subject} (${c.day} ${c.start_time}-${c.end_time})`).join("; ")
        );
      }
      if (notesRes.data?.length) {
        parts.push(
          `Saved Notes (${notesRes.data.length}): ` +
            notesRes.data.slice(0, 5).map((n) => `${n.title}${n.subject ? ` (${n.subject})` : ""}`).join("; ")
        );
      }
      plannerContext = parts.join("\n");
    } catch (_ctxErr) {
      plannerContext = "";
    }

    try {
      ragChunks = await retrieveRelevantChunks({ query: cleanMessage, topK: 2 });
    } catch (_ragErr) {
      ragChunks = [];
    }

    const reply = await askSenseiWidget({
      message: cleanMessage,
      history: Array.isArray(history) ? history : [],
      plannerContext,
      ragChunks
    });

    res.json({
      data: {
        reply,
        sources: ragChunks.map((c) => c.materialTitle)
      }
    });
  } catch (err) {
    next(err);
  }
});

// -------------------- AI QUIZ GENERATOR --------------------
router.get("/quizzes", async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("quizzes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    res.json({ data: (data || []).map(mapQuiz) });
  } catch (err) {
    next(err);
  }
});

router.post("/quizzes/generate", async (req, res, next) => {
  try {
    const { subject, topic, questionCount = 5, difficulty = "Medium", useMaterials = true } = req.body;
    if (!subject || !topic) {
      return res.status(400).json({ message: "Subject and topic are required to generate a quiz." });
    }

    let ragChunks = [];
    if (useMaterials !== false) {
      try {
        ragChunks = await retrieveRelevantChunks({
          query: `${subject} ${topic}`,
          subject,
          topK: 3
        });
      } catch (_ragErr) {
        ragChunks = [];
      }
    }

    const questions = await generateQuizMCQs({
      subject: String(subject).trim(),
      topic: String(topic).trim(),
      difficulty,
      questionCount,
      ragChunks
    });

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("quizzes")
      .insert([
        {
          subject: String(subject).trim(),
          topic: String(topic).trim(),
          difficulty,
          question_count: questions.length,
          questions,
          submitted: false,
          score: 0,
          percentage: 0
        }
      ])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ data: mapQuiz(data) });
  } catch (err) {
    next(err);
  }
});

router.post("/quizzes/:id/submit", async (req, res, next) => {
  try {
    const { answers } = req.body;
    if (!Array.isArray(answers)) {
      return res.status(400).json({ message: "Answers array is required." });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchErr } = await supabase
      .from("quizzes")
      .select("*")
      .eq("id", req.params.id)
      .single();
    if (fetchErr) throw fetchErr;
    if (!existing) return res.status(404).json({ message: "Quiz not found." });

    const questions = Array.isArray(existing.questions) ? existing.questions : [];
    let score = 0;

    const gradedQuestions = questions.map((q, idx) => {
      const selectedIndex = Number(answers[idx]);
      const isCorrect = selectedIndex === Number(q.correctIndex);
      if (isCorrect) score += 1;
      return {
        ...q,
        selectedIndex: Number.isInteger(selectedIndex) ? selectedIndex : -1,
        isCorrect
      };
    });

    const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

    const { data: updated, error } = await supabase
      .from("quizzes")
      .update({
        questions: gradedQuestions,
        submitted: true,
        score,
        percentage
      })
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      data: mapQuiz(updated),
      message: `Quiz graded: ${score}/${questions.length} (${percentage}%)`
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/quizzes/:id", async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("quizzes").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

function mapTask(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    date: row.date,
    priority: row.priority || "Medium",
    completed: Boolean(row.completed),
    createdAt: row.created_at
  };
}

function mapTimetable(row) {
  return {
    id: row.id,
    subject: row.subject,
    day: row.day,
    startTime: row.start_time,
    endTime: row.end_time,
    room: row.room || "",
    createdAt: row.created_at
  };
}

function mapAssignment(row) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    deadline: row.deadline,
    completed: Boolean(row.completed),
    createdAt: row.created_at
  };
}

function mapExam(row) {
  return {
    id: row.id,
    name: row.name,
    subject: row.subject,
    date: row.date,
    notes: row.notes || "",
    createdAt: row.created_at
  };
}

function mapNote(row) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject || "",
    content: row.content,
    updatedAt: row.updated_at || row.created_at
  };
}

function mapAttendance(row) {
  const totalClasses = Number(row.total_classes) || 0;
  const attendedClasses = Number(row.attended_classes) || 0;
  const percentage = totalClasses > 0 ? Number(((attendedClasses / totalClasses) * 100).toFixed(1)) : 0;
  return {
    id: row.id,
    subject: row.subject,
    totalClasses,
    attendedClasses,
    percentage,
    belowThreshold: totalClasses > 0 && percentage < 75,
    history: Array.isArray(row.history) ? row.history : [],
    updatedAt: row.updated_at || row.created_at
  };
}

function mapStudySession(row) {
  return {
    id: row.id,
    subject: row.subject,
    durationMinutes: Number(row.duration_minutes) || 0,
    date: row.date,
    notes: row.notes || "",
    createdAt: row.created_at
  };
}

function mapMaterial(row) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    description: row.description || "",
    fileName: row.file_name,
    fileSizeBytes: Number(row.file_size_bytes) || 0,
    fileUrl: `/api/materials/${row.id}/file`,
    hasExtractedText: Boolean(row.extracted_text && row.extracted_text.trim().length > 0),
    createdAt: row.created_at
  };
}

function mapAiMessage(row) {
  return {
    id: row.id,
    role: row.role,
    mode: row.mode || "qa",
    subject: row.subject || "General",
    content: row.content,
    sources: Array.isArray(row.sources) ? row.sources : [],
    createdAt: row.created_at
  };
}

function mapReminder(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category || "custom",
    remindAt: row.remind_at,
    message: row.message || "",
    repeatDaily: Boolean(row.repeat_daily),
    isCompleted: Boolean(row.is_completed),
    notified: Boolean(row.notified),
    createdAt: row.created_at
  };
}

function mapQuiz(row) {
  const questions = Array.isArray(row.questions) ? row.questions : [];
  return {
    id: row.id,
    subject: row.subject,
    topic: row.topic,
    difficulty: row.difficulty || "Medium",
    questionCount: Number(row.question_count) || questions.length,
    questions,
    submitted: Boolean(row.submitted),
    score: Number(row.score) || 0,
    percentage: Number(row.percentage) || 0,
    createdAt: row.created_at
  };
}

module.exports = {
  mapTask,
  mapTimetable,
  mapAssignment,
  mapExam,
  mapNote,
  mapAttendance,
  mapStudySession,
  mapMaterial,
  mapAiMessage,
  mapReminder,
  mapQuiz
};

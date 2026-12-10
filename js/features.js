/* ==========================================================
   StudyFlow — Six New Full-Stack Feature Modules
   1. Attendance Tracker
   2. AI Study Assistant (Gemini)
   3. Study Analytics Dashboard (Chart.js)
   4. Study Materials Management (Cloudinary PDFs)
   5. Smart Reminder System (Browser Notifications)
   6. AI Quiz Generator (Gemini MCQs)
   ========================================================== */
(function () {
  "use strict";

  const chartInstances = {
    studyHours: null,
    tasksStatus: null,
    attendance: null,
    subjectPerformance: null
  };

  let appBridge = null;

  const featureState = {
    attendance: [],
    attendanceSummary: {
      totalSubjects: 0,
      totalClasses: 0,
      attendedClasses: 0,
      overallPercentage: 0,
      belowThresholdCount: 0,
      belowThresholdSubjects: [],
      warningActive: false
    },
    chatHistory: [],
    analytics: null,
    sessions: [],
    materials: [],
    reminders: [],
    autoReminders: [],
    quizzes: [],
    activeQuiz: null,
    widgetHistory: []
  };

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  function api() {
    return window.StudyFlowAPI;
  }

  function isBackendOnline() {
    return Boolean(appBridge && appBridge.isBackendOnline && appBridge.isBackendOnline());
  }

  function notify(msg, type = "success") {
    if (appBridge) appBridge.showToast(msg, type);
  }

  function setLoading(loading, text) {
    if (appBridge) appBridge.setLoading(loading, text);
  }

  function ensureBackendOnline() {
    if (isBackendOnline()) return true;
    notify("Backend server is not connected yet. Start the backend to use this feature.", "error");
    return false;
  }

  // ----------------------------------------------------------
  // Load All Feature Data from Backend (No Login Required)
  // ----------------------------------------------------------
  async function loadAllFeatureData() {
    if (!isBackendOnline()) {
      featureState.attendance = [];
      featureState.attendanceSummary = {
        totalSubjects: 0,
        totalClasses: 0,
        attendedClasses: 0,
        overallPercentage: 0,
        belowThresholdCount: 0,
        belowThresholdSubjects: [],
        warningActive: false
      };
      featureState.chatHistory = [];
      featureState.analytics = null;
      featureState.sessions = [];
      featureState.materials = [];
      featureState.reminders = [];
      featureState.autoReminders = [];
      featureState.quizzes = [];
      featureState.activeQuiz = null;
      renderAllFeatures();
      return;
    }

    const [attRes, aiRes, anaRes, matRes, remRes, quizRes] = await Promise.all([
      api().get("/attendance"),
      api().get("/ai/history"),
      api().get("/analytics"),
      api().get("/materials"),
      api().get("/reminders"),
      api().get("/quizzes")
    ]);

    featureState.attendance = attRes.data || [];
    featureState.attendanceSummary = attRes.summary || featureState.attendanceSummary;
    featureState.chatHistory = aiRes.data || [];
    featureState.analytics = anaRes.data || null;
    featureState.sessions = anaRes.data?.recentSessions || [];
    featureState.materials = matRes.data || [];
    featureState.reminders = remRes.data || [];
    featureState.autoReminders = remRes.autoUpcoming || [];
    featureState.quizzes = quizRes.data || [];

    renderAllFeatures();
    checkDueBrowserNotifications();
  }

  // ----------------------------------------------------------
  // 1. Attendance Tracker
  // ----------------------------------------------------------
  function renderAttendance() {
    const records = featureState.attendance;
    const summary = featureState.attendanceSummary;

    document.getElementById("att-stat-subjects").textContent = summary.totalSubjects || records.length;
    document.getElementById("att-stat-attended").textContent = summary.attendedClasses || 0;
    document.getElementById("att-stat-total").textContent = summary.totalClasses || 0;
    document.getElementById("att-stat-overall").textContent = `${summary.overallPercentage || 0}%`;

    const badge = document.getElementById("nav-badge-attendance");
    if (badge) badge.textContent = `${summary.overallPercentage || 0}%`;

    const banner = document.getElementById("attendance-overall-banner");
    const lowSubjects = records.filter((r) => r.belowThreshold || (r.totalClasses > 0 && r.percentage < 75));

    if (summary.warningActive || lowSubjects.length > 0) {
      const names = lowSubjects.map((s) => s.subject).join(", ");
      banner.classList.remove("hidden");
      banner.innerHTML = `
        <span>Warning: Attendance below 75%${names ? ` in ${escapeHTML(names)}` : " overall"}! Attend upcoming classes to stay eligible.</span>
      `;
    } else {
      banner.classList.add("hidden");
      banner.innerHTML = "";
    }

    document.getElementById("att-count-caption").textContent =
      `${records.length} ${records.length === 1 ? "subject" : "subjects"}`;

    const listEl = document.getElementById("attendance-list");
    if (!isBackendOnline()) {
      listEl.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to track subject-wise attendance and 75% eligibility alerts.</div>`;
    } else if (records.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No attendance records yet. Add your first subject on the left.</div>`;
    } else {
      listEl.innerHTML = records
        .map((rec) => {
          const pct = rec.percentage != null
            ? rec.percentage
            : rec.totalClasses > 0
              ? Number(((rec.attendedClasses / rec.totalClasses) * 100).toFixed(1))
              : 0;
          const isLow = rec.totalClasses > 0 && pct < 75;
          return `
            <div class="item-card">
              <div class="item-body">
                <div class="item-title">${escapeHTML(rec.subject)}</div>
                <div class="item-meta">
                  <span class="badge badge-blue">${rec.attendedClasses} / ${rec.totalClasses} classes</span>
                  <span class="badge ${isLow ? "badge-high" : "badge-green"}">${pct}%</span>
                  ${isLow ? `<span class="badge badge-high">Below 75% Warning</span>` : `<span class="badge badge-purple">On Track</span>`}
                </div>
                <div class="attendance-bar-track">
                  <div class="attendance-bar-fill ${isLow ? "danger" : ""}" style="width: ${Math.min(100, pct)}%"></div>
                </div>
              </div>
              <div class="item-actions">
                <button type="button" class="btn btn-success-soft btn-sm" data-feature-action="mark-present" data-id="${escapeHTML(rec.id)}">+ Present</button>
                <button type="button" class="btn btn-danger-soft btn-sm" data-feature-action="mark-absent" data-id="${escapeHTML(rec.id)}">+ Absent</button>
                <button type="button" class="btn btn-soft btn-sm" data-feature-action="edit-att" data-id="${escapeHTML(rec.id)}">Edit</button>
                <button type="button" class="btn btn-danger-soft btn-sm" data-feature-action="delete-att" data-id="${escapeHTML(rec.id)}">Delete</button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    const historyEl = document.getElementById("attendance-history-list");
    if (historyEl) {
      const historyItems = [];
      records.forEach((rec) => {
        (rec.history || []).forEach((h) => {
          historyItems.push({
            subject: rec.subject,
            date: h.date,
            status: h.status,
            note: h.note
          });
        });
      });
      historyItems.sort((a, b) => b.date.localeCompare(a.date));

      if (!isBackendOnline()) {
        historyEl.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to view your attendance history log.</div>`;
      } else if (historyItems.length === 0) {
        historyEl.innerHTML = `<div class="empty-state">No attendance sessions logged yet. Click + Present or + Absent on any subject above.</div>`;
      } else {
        historyEl.innerHTML = historyItems
          .slice(0, 12)
          .map(
            (h) => `
            <div class="item-card">
              <div class="item-body">
                <div class="item-title">${escapeHTML(h.subject)}</div>
                <div class="item-meta">
                  <span class="badge ${h.status === "Present" ? "badge-green" : "badge-high"}">${escapeHTML(h.status)}</span>
                  <span class="badge badge-blue">${escapeHTML(h.date)}</span>
                  ${h.note ? `<span class="badge badge-muted">${escapeHTML(h.note)}</span>` : ""}
                </div>
              </div>
            </div>
          `
          )
          .join("");
      }
    }

    // Dashboard snapshot
    const dashAtt = document.getElementById("dashboard-attendance-summary");
    if (dashAtt) {
      if (!isBackendOnline()) {
        dashAtt.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to view your attendance snapshot.</div>`;
      } else if (records.length === 0) {
        dashAtt.innerHTML = `<div class="empty-state">No subjects added in Attendance Tracker yet.</div>`;
      } else {
        dashAtt.innerHTML =
          `<div class="item-card">
            <div class="item-body">
              <div class="item-title">Overall Attendance: ${summary.overallPercentage}%</div>
              <div class="item-meta">
                <span class="badge badge-blue">${summary.attendedClasses}/${summary.totalClasses} Classes</span>
                <span class="badge ${summary.warningActive ? "badge-high" : "badge-green"}">
                  ${summary.warningActive ? "Below 75% Target" : "Healthy (>= 75%)"}
                </span>
              </div>
            </div>
          </div>` +
          records
            .slice(0, 3)
            .map((r) => {
              const isLow = r.totalClasses > 0 && r.percentage < 75;
              return `
                <div class="item-card">
                  <div class="item-body">
                    <div class="item-title">${escapeHTML(r.subject)}</div>
                    <div class="item-meta">
                      <span class="badge ${isLow ? "badge-high" : "badge-green"}">${r.percentage}%</span>
                      <span class="badge badge-muted">${r.attendedClasses}/${r.totalClasses}</span>
                    </div>
                  </div>
                </div>
              `;
            })
            .join("");
      }
    }
  }

  async function handleAttendanceSubmit(event) {
    event.preventDefault();
    if (!ensureBackendOnline()) return;

    const editId = document.getElementById("att-edit-id").value;
    const subject = document.getElementById("att-subject").value.trim();
    const totalClasses = Number(document.getElementById("att-total").value);
    const attendedClasses = Number(document.getElementById("att-attended").value);

    if (!subject) return;
    if (attendedClasses > totalClasses) {
      notify("Attended classes cannot exceed total working classes.", "error");
      return;
    }

    try {
      setLoading(true, "Saving attendance...");
      if (editId) {
        await api().put(`/attendance/${editId}`, { subject, totalClasses, attendedClasses });
        notify("Attendance record updated!");
        cancelAttendanceEdit();
      } else {
        await api().post("/attendance", { subject, totalClasses, attendedClasses });
        event.target.reset();
        document.getElementById("att-total").value = "0";
        document.getElementById("att-attended").value = "0";
        notify("Attendance record added!");
      }
      await refreshAttendanceAndAnalytics();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  function startAttendanceEdit(id) {
    const rec = featureState.attendance.find((r) => r.id === id);
    if (!rec) return;
    document.getElementById("att-edit-id").value = rec.id;
    document.getElementById("att-subject").value = rec.subject;
    document.getElementById("att-total").value = rec.totalClasses;
    document.getElementById("att-attended").value = rec.attendedClasses;
    document.getElementById("att-form-heading").textContent = "Edit Attendance";
    document.getElementById("att-submit-btn").textContent = "Update Attendance";
    document.getElementById("att-cancel-btn").classList.remove("hidden");
  }

  function cancelAttendanceEdit() {
    document.getElementById("attendance-form").reset();
    document.getElementById("att-edit-id").value = "";
    document.getElementById("att-total").value = "0";
    document.getElementById("att-attended").value = "0";
    document.getElementById("att-form-heading").textContent = "Add Subject Attendance";
    document.getElementById("att-submit-btn").textContent = "Save Attendance";
    document.getElementById("att-cancel-btn").classList.add("hidden");
  }

  async function deleteAttendance(id) {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, "Deleting attendance...");
      await api().del(`/attendance/${id}`);
      if (document.getElementById("att-edit-id").value === id) cancelAttendanceEdit();
      notify("Attendance record deleted.", "info");
      await refreshAttendanceAndAnalytics();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function markAttendance(id, status) {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, `Marking ${status}...`);
      const todayIso = new Date().toISOString().slice(0, 10);
      await api().post(`/attendance/${id}/mark`, { status, date: todayIso });
      await refreshAttendanceAndAnalytics();
      notify(`Marked ${status} for today!`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function refreshAttendanceAndAnalytics() {
    const [attRes, anaRes] = await Promise.all([api().get("/attendance"), api().get("/analytics")]);
    featureState.attendance = attRes.data || [];
    featureState.attendanceSummary = attRes.summary || featureState.attendanceSummary;
    featureState.analytics = anaRes.data || null;
    renderAttendance();
    renderAnalytics();
  }

  // ----------------------------------------------------------
  // 2. Sensei AI Study Assistant (+ RAG)
  // ----------------------------------------------------------
  function renderAiChat() {
    const container = document.getElementById("ai-chat-history");
    if (!isBackendOnline()) {
      container.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to chat with Sensei AI (powered by Gemini &amp; RAG).</div>`;
      return;
    }
    if (featureState.chatHistory.length === 0) {
      container.innerHTML = `<div class="empty-state">Ask Sensei an educational question, request simple explanations, generate short notes, summarize text, or ask questions from your uploaded PDFs!</div>`;
      return;
    }

    const modeLabels = {
      qa: "Q&A",
      explain: "Simple Explanation",
      notes: "Short Notes",
      summarize: "Summary",
      exam_questions: "Exam Questions",
      study_plan: "Study Plan"
    };

    container.innerHTML = featureState.chatHistory
      .map((msg) => {
        const sourcesHtml =
          msg.role === "assistant" && Array.isArray(msg.sources) && msg.sources.length > 0
            ? `<div class="item-meta mt-10">${msg.sources
                .map((s) => `<span class="badge badge-purple">PDF Source: ${escapeHTML(s.title)}</span>`)
                .join("")}</div>`
            : "";
        return `
        <div class="chat-bubble ${msg.role === "user" ? "user" : "assistant"}">
          <div class="chat-meta">
            <span>${msg.role === "user" ? "You" : "Sensei AI"} • ${escapeHTML(msg.subject || "General")}</span>
            <span>${escapeHTML(modeLabels[msg.mode] || "Q&A")}</span>
          </div>
          <div>${escapeHTML(msg.content)}</div>
          ${sourcesHtml}
        </div>
      `;
      })
      .join("");

    container.scrollTop = container.scrollHeight;
  }

  async function handleAiSubmit(event) {
    event.preventDefault();
    if (!ensureBackendOnline()) return;

    const mode = document.getElementById("ai-mode").value;
    const subject = document.getElementById("ai-subject").value.trim() || "General";
    const prompt = document.getElementById("ai-prompt").value.trim();
    const useMaterialsEl = document.getElementById("ai-use-materials");
    const useMaterials = useMaterialsEl ? useMaterialsEl.checked : true;
    if (!prompt) return;

    const submitBtn = document.getElementById("ai-submit-btn");
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sensei is thinking...";
      setLoading(true, "Asking Sensei AI...");

      const res = await api().post("/ai/chat", { prompt, mode, subject, useMaterials });
      if (res.data?.userMessage) featureState.chatHistory.push(res.data.userMessage);
      if (res.data?.assistantMessage) featureState.chatHistory.push(res.data.assistantMessage);

      document.getElementById("ai-prompt").value = "";
      renderAiChat();
      notify("Sensei replied!");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Ask Sensei AI";
      setLoading(false);
    }
  }

  async function handleClearAiHistory() {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, "Clearing AI chat history...");
      await api().del("/ai/history");
      featureState.chatHistory = [];
      renderAiChat();
      notify("Chat history cleared.", "info");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  // ----------------------------------------------------------
  // 3. Study Analytics Dashboard (Chart.js)
  // ----------------------------------------------------------
  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      chartInstances[key] = null;
    }
  }

  function renderAnalytics() {
    const ana = featureState.analytics;
    if (!isBackendOnline() || !ana) {
      document.getElementById("ana-weekly-hours").textContent = "0h";
      document.getElementById("ana-goal-percent").textContent = "0%";
      document.getElementById("ana-task-rate").textContent = "0%";
      document.getElementById("ana-att-overall").textContent = "0%";
      document.getElementById("study-sessions-list").innerHTML =
        `<div class="empty-state">Connect to the backend and log study sessions to visualize your study analytics.</div>`;
      ["studyHours", "tasksStatus", "attendance", "subjectPerformance"].forEach(destroyChart);
      return;
    }

    document.getElementById("ana-weekly-hours").textContent = `${ana.weeklyProgress.weeklyStudyHours}h`;
    document.getElementById("ana-goal-percent").textContent = `${ana.weeklyProgress.weeklyGoalProgress}%`;
    document.getElementById("ana-task-rate").textContent = `${ana.tasksSummary.completionRate}%`;
    document.getElementById("ana-att-overall").textContent = `${ana.attendanceStats.overallPercentage}%`;

    const sessionsList = document.getElementById("study-sessions-list");
    const sessions = ana.recentSessions || [];
    if (sessions.length === 0) {
      sessionsList.innerHTML = `<div class="empty-state">No study sessions logged yet. Log one above to populate your daily hours chart!</div>`;
    } else {
      sessionsList.innerHTML = sessions
        .map(
          (s) => `
          <div class="item-card">
            <div class="item-body">
              <div class="item-title">${escapeHTML(s.subject)} — ${s.durationMinutes} mins</div>
              ${s.notes ? `<p class="item-desc">${escapeHTML(s.notes)}</p>` : ""}
              <div class="item-meta">
                <span class="badge badge-blue">${escapeHTML(s.date)}</span>
                <span class="badge badge-purple">${(s.durationMinutes / 60).toFixed(1)} hrs</span>
              </div>
            </div>
            <div class="item-actions">
              <button type="button" class="btn btn-danger-soft btn-sm" data-feature-action="delete-session" data-id="${escapeHTML(s.id)}">Delete</button>
            </div>
          </div>
        `
        )
        .join("");
    }

    if (typeof window.Chart === "undefined") return;

    // 1. Daily Study Hours
    destroyChart("studyHours");
    chartInstances.studyHours = new window.Chart(document.getElementById("chart-study-hours"), {
      type: "bar",
      data: {
        labels: ana.dailyStudyHours.map((d) => d.label),
        datasets: [
          {
            label: "Study Hours",
            data: ana.dailyStudyHours.map((d) => d.hours),
            backgroundColor: "rgba(59, 130, 246, 0.72)",
            borderColor: "#2563eb",
            borderWidth: 1,
            borderRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true } }
      }
    });

    // 2. Tasks Doughnut
    destroyChart("tasksStatus");
    chartInstances.tasksStatus = new window.Chart(document.getElementById("chart-tasks-status"), {
      type: "doughnut",
      data: {
        labels: ["Completed", "Pending"],
        datasets: [
          {
            data: [ana.tasksSummary.completed, ana.tasksSummary.pending],
            backgroundColor: ["#10b981", "#8b5cf6"]
          }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });

    // 3. Attendance Chart
    destroyChart("attendance");
    const attSubjects = ana.attendanceStats.subjects || [];
    chartInstances.attendance = new window.Chart(document.getElementById("chart-attendance"), {
      type: "bar",
      data: {
        labels: attSubjects.length ? attSubjects.map((a) => a.subject) : ["No Subjects"],
        datasets: [
          {
            label: "Attendance %",
            data: attSubjects.length ? attSubjects.map((a) => a.percentage) : [0],
            backgroundColor: attSubjects.map((a) => (a.belowThreshold ? "#dc2626" : "#7c3aed")),
            borderRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, max: 100 } }
      }
    });

    // 4. Subject-wise Performance
    destroyChart("subjectPerformance");
    const perf = (ana.subjectPerformance || []).filter((p) => p.averageQuizPercentage !== null);
    chartInstances.subjectPerformance = new window.Chart(
      document.getElementById("chart-subject-performance"),
      {
        type: "bar",
        data: {
          labels: perf.length ? perf.map((p) => p.subject) : ["No Quizzes Submitted"],
          datasets: [
            {
              label: "Avg Quiz Score %",
              data: perf.length ? perf.map((p) => p.averageQuizPercentage) : [0],
              backgroundColor: "rgba(14, 165, 233, 0.72)",
              borderColor: "#0ea5e9",
              borderRadius: 8
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, max: 100 } }
        }
      }
    );
  }

  async function handleStudySessionSubmit(event) {
    event.preventDefault();
    if (!ensureBackendOnline()) return;

    const subject = document.getElementById("session-subject").value.trim();
    const durationMinutes = Number(document.getElementById("session-minutes").value);
    const date = document.getElementById("session-date").value;
    const notes = document.getElementById("session-notes").value.trim();
    if (!subject || !durationMinutes || !date) return;

    try {
      setLoading(true, "Logging study session...");
      await api().post("/analytics/sessions", { subject, durationMinutes, date, notes });
      event.target.reset();
      document.getElementById("session-minutes").value = "60";
      document.getElementById("session-date").value = new Date().toISOString().slice(0, 10);
      const anaRes = await api().get("/analytics");
      featureState.analytics = anaRes.data;
      renderAnalytics();
      notify("Study session logged!");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function deleteStudySession(id) {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, "Deleting study session...");
      await api().del(`/analytics/sessions/${id}`);
      const anaRes = await api().get("/analytics");
      featureState.analytics = anaRes.data;
      renderAnalytics();
      notify("Study session removed.", "info");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  // ----------------------------------------------------------
  // 4. Study Materials Management (PDF Upload, Search & RAG)
  // ----------------------------------------------------------
  function resolveMaterialUrl(fileUrl, download = false) {
    if (!fileUrl) return "#";
    const base = fileUrl.startsWith("http")
      ? fileUrl
      : `${api().getServerOrigin()}${fileUrl}`;
    if (!download) return base;
    return base.includes("?") ? `${base}&download=1` : `${base}?download=1`;
  }

  let materialSearchTimer = null;

  async function searchMaterialsFromBackend() {
    if (!isBackendOnline()) {
      renderMaterials();
      return;
    }
    const search = document.getElementById("mat-search").value.trim();
    const subject = document.getElementById("mat-filter-subject").value;
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (subject && subject !== "all") params.set("subject", subject);

    try {
      const qs = params.toString();
      const res = await api().get(`/materials${qs ? `?${qs}` : ""}`);
      featureState.materials = res.data || [];
      renderMaterials(true);
    } catch (_err) {
      renderMaterials();
    }
  }

  function populateMaterialSubjects() {
    const select = document.getElementById("mat-filter-subject");
    const current = select.value;
    const existingOptions = Array.from(select.options)
      .map((o) => o.value)
      .filter((v) => v && v !== "all");
    const subjects = [
      ...new Set([
        ...existingOptions,
        ...featureState.materials.map((m) => m.subject).filter(Boolean)
      ])
    ].sort();
    select.innerHTML =
      `<option value="all">All Subjects</option>` +
      subjects.map((s) => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join("");
    if (subjects.includes(current)) select.value = current;
  }

  function renderMaterials(alreadyFiltered = false) {
    populateMaterialSubjects();

    const search = document.getElementById("mat-search").value.trim().toLowerCase();
    const subjectFilter = document.getElementById("mat-filter-subject").value;

    const filtered = alreadyFiltered
      ? featureState.materials
      : featureState.materials.filter((m) => {
          const matchesSubject = subjectFilter === "all" || m.subject === subjectFilter;
          const matchesSearch =
            !search ||
            m.title.toLowerCase().includes(search) ||
            m.subject.toLowerCase().includes(search) ||
            (m.description && m.description.toLowerCase().includes(search));
          return matchesSubject && matchesSearch;
        });

    document.getElementById("materials-count-caption").textContent =
      `${filtered.length} ${filtered.length === 1 ? "PDF" : "PDFs"} shown`;

    const listEl = document.getElementById("materials-list");
    if (!isBackendOnline()) {
      listEl.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to upload, search, view, and download PDF study materials.</div>`;
      return;
    }
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No study materials found. Upload a PDF on the left or try another search term.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((mat) => {
        const sizeKB = mat.fileSizeBytes ? `${Math.round(mat.fileSizeBytes / 1024)} KB` : "PDF";
        const viewUrl = resolveMaterialUrl(mat.fileUrl, false);
        const dlUrl = resolveMaterialUrl(mat.fileUrl, true);
        return `
          <div class="item-card">
            <div class="item-body">
              <div class="item-title">${escapeHTML(mat.title)}</div>
              ${mat.description ? `<p class="item-desc">${escapeHTML(mat.description)}</p>` : ""}
              <div class="item-meta">
                <span class="badge badge-purple">${escapeHTML(mat.subject)}</span>
                <span class="badge badge-blue">${escapeHTML(mat.fileName)} (${sizeKB})</span>
                ${mat.hasExtractedText ? `<span class="badge badge-green">RAG Indexed</span>` : ""}
              </div>
            </div>
            <div class="item-actions">
              <a class="btn btn-soft btn-sm" href="${escapeHTML(viewUrl)}" target="_blank" rel="noopener noreferrer">View</a>
              <a class="btn btn-success-soft btn-sm" href="${escapeHTML(dlUrl)}" download="${escapeHTML(mat.fileName)}">Download</a>
              <button type="button" class="btn btn-danger-soft btn-sm" data-feature-action="delete-material" data-id="${escapeHTML(mat.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  async function handleMaterialSubmit(event) {
    event.preventDefault();
    if (!ensureBackendOnline()) return;

    const title = document.getElementById("mat-title").value.trim();
    const subject = document.getElementById("mat-subject").value.trim();
    const description = document.getElementById("mat-desc").value.trim();
    const fileInput = document.getElementById("mat-file");
    const file = fileInput.files[0];

    if (!title || !subject || !file) {
      notify("Please fill title, subject, and select a PDF file.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("subject", subject);
    formData.append("description", description);
    formData.append("file", file);

    const submitBtn = document.getElementById("mat-submit-btn");
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = "Uploading PDF...";
      setLoading(true, "Uploading & indexing PDF for Sensei RAG...");

      const res = await api().post("/materials", formData);
      if (res.data) featureState.materials.unshift(res.data);
      event.target.reset();
      renderMaterials();
      notify(
        res.chunksIndexed > 0
          ? `PDF uploaded & indexed (${res.chunksIndexed} chunks) for Sensei RAG!`
          : "PDF uploaded successfully!"
      );
    } catch (err) {
      notify(err.message, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Upload PDF";
      setLoading(false);
    }
  }

  async function deleteMaterial(id) {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, "Deleting study material...");
      await api().del(`/materials/${id}`);
      featureState.materials = featureState.materials.filter((m) => m.id !== id);
      renderMaterials();
      notify("Study material deleted.", "info");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  // ----------------------------------------------------------
  // 5. Smart Reminder System & Browser Notifications
  // ----------------------------------------------------------
  function updateNotificationStatusLabel() {
    const label = document.getElementById("notif-permission-status");
    if (!label) return;
    if (!("Notification" in window)) {
      label.textContent = "Browser notifications are not supported in this browser.";
      return;
    }
    label.textContent = `Notification permission: ${window.Notification.permission}`;
  }

  async function requestBrowserNotifications() {
    if (!("Notification" in window)) {
      notify("Browser notifications are not supported here.", "info");
      return;
    }
    const perm = await window.Notification.requestPermission();
    updateNotificationStatusLabel();
    if (perm === "granted") {
      notify("Browser notifications enabled!");
      new window.Notification("StudyFlow Smart Reminders", {
        body: "You will now receive alerts for upcoming study reminders and deadlines."
      });
    } else {
      notify("Browser notification permission was not granted.", "info");
    }
  }

  async function checkDueBrowserNotifications() {
    if (!isBackendOnline() || !("Notification" in window) || window.Notification.permission !== "granted") {
      return;
    }
    const now = Date.now();
    for (const rem of featureState.reminders) {
      if (!rem.isCompleted && !rem.notified && new Date(rem.remindAt).getTime() <= now) {
        new window.Notification(rem.title, {
          body: rem.message || "Scheduled StudyFlow reminder is due now!"
        });
        rem.notified = true;
        try {
          await api().put(`/reminders/${rem.id}`, { notified: true });
        } catch (_e) {
          // Non-fatal
        }
      }
    }
  }

  function renderReminders() {
    updateNotificationStatusLabel();

    const activeCustom = featureState.reminders.filter((r) => !r.isCompleted);
    const totalBadge = activeCustom.length + featureState.autoReminders.length;
    const navBadge = document.getElementById("nav-badge-reminders");
    if (navBadge) navBadge.textContent = totalBadge;

    // Dashboard card
    const dashContainer = document.getElementById("dashboard-reminders-list");
    if (dashContainer) {
      if (!isBackendOnline()) {
        dashContainer.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to view smart deadline and daily study reminders.</div>`;
      } else {
        const combined = [
          ...featureState.autoReminders.map((a) => ({
            title: a.title,
            subtitle: a.message,
            badge: a.category,
            urgent: a.urgent
          })),
          ...activeCustom.map((r) => ({
            title: r.title,
            subtitle: `${new Date(r.remindAt).toLocaleString()}${r.message ? " — " + r.message : ""}`,
            badge: r.category,
            urgent: new Date(r.remindAt).getTime() <= Date.now()
          }))
        ];
        dashContainer.innerHTML =
          combined.length === 0
            ? `<div class="empty-state">No urgent reminders right now.</div>`
            : combined
                .slice(0, 5)
                .map(
                  (item) => `
                  <div class="item-card">
                    <div class="item-body">
                      <div class="item-title">${escapeHTML(item.title)}</div>
                      <p class="item-desc">${escapeHTML(item.subtitle)}</p>
                      <div class="item-meta">
                        <span class="badge ${item.urgent ? "badge-high" : "badge-purple"}">${escapeHTML(item.badge)}</span>
                      </div>
                    </div>
                  </div>
                `
                )
                .join("");
      }
    }

    const autoEl = document.getElementById("reminders-auto-list");
    const customEl = document.getElementById("reminders-custom-list");

    if (!isBackendOnline()) {
      autoEl.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to load automatic deadline &amp; exam reminders.</div>`;
      customEl.innerHTML = "";
      return;
    }

    autoEl.innerHTML =
      featureState.autoReminders.length === 0
        ? `<div class="empty-state">No upcoming deadlines or exams within the reminder window.</div>`
        : featureState.autoReminders
            .map(
              (a) => `
              <div class="item-card">
                <div class="item-body">
                  <div class="item-title">${escapeHTML(a.title)}</div>
                  <p class="item-desc">${escapeHTML(a.message)}</p>
                  <div class="item-meta">
                    <span class="badge ${a.urgent ? "badge-high" : "badge-blue"}">${escapeHTML(a.category)}</span>
                    <span class="badge badge-muted">${escapeHTML(a.dueDate)}</span>
                  </div>
                </div>
              </div>
            `
            )
            .join("");

    customEl.innerHTML =
      featureState.reminders.length === 0
        ? `<div class="empty-state">No custom reminders scheduled yet.</div>`
        : featureState.reminders
            .map(
              (r) => `
              <div class="item-card ${r.isCompleted ? "completed" : ""}">
                <div class="item-body">
                  <div class="item-title">${escapeHTML(r.title)}</div>
                  ${r.message ? `<p class="item-desc">${escapeHTML(r.message)}</p>` : ""}
                  <div class="item-meta">
                    <span class="badge badge-purple">${escapeHTML(r.category)}</span>
                    <span class="badge badge-blue">${escapeHTML(new Date(r.remindAt).toLocaleString())}</span>
                    ${r.repeatDaily ? `<span class="badge badge-green">Daily</span>` : ""}
                  </div>
                </div>
                <div class="item-actions">
                  <button type="button" class="btn btn-soft btn-sm" data-feature-action="toggle-rem" data-id="${escapeHTML(r.id)}">
                    ${r.isCompleted ? "Reopen" : "Done"}
                  </button>
                  <button type="button" class="btn btn-soft btn-sm" data-feature-action="edit-rem" data-id="${escapeHTML(r.id)}">Edit</button>
                  <button type="button" class="btn btn-danger-soft btn-sm" data-feature-action="delete-rem" data-id="${escapeHTML(r.id)}">Delete</button>
                </div>
              </div>
            `
            )
            .join("");
  }

  async function handleReminderSubmit(event) {
    event.preventDefault();
    if (!ensureBackendOnline()) return;

    const editId = document.getElementById("rem-edit-id").value;
    const title = document.getElementById("rem-title").value.trim();
    const category = document.getElementById("rem-category").value;
    const dtValue = document.getElementById("rem-datetime").value;
    const message = document.getElementById("rem-message").value.trim();
    const repeatDaily = document.getElementById("rem-repeat-daily").checked;

    if (!title || !dtValue) return;
    const remindAt = new Date(dtValue).toISOString();

    try {
      setLoading(true, "Saving reminder...");
      if (editId) {
        await api().put(`/reminders/${editId}`, { title, category, remindAt, message, repeatDaily });
        notify("Reminder updated!");
        cancelReminderEdit();
      } else {
        await api().post("/reminders", { title, category, remindAt, message, repeatDaily });
        event.target.reset();
        notify("Smart reminder scheduled!");
      }
      const remRes = await api().get("/reminders");
      featureState.reminders = remRes.data || [];
      featureState.autoReminders = remRes.autoUpcoming || [];
      renderReminders();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  function startReminderEdit(id) {
    const rem = featureState.reminders.find((r) => r.id === id);
    if (!rem) return;
    document.getElementById("rem-edit-id").value = rem.id;
    document.getElementById("rem-title").value = rem.title;
    document.getElementById("rem-category").value = rem.category || "custom";
    const d = new Date(rem.remindAt);
    const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById("rem-datetime").value = localIso;
    document.getElementById("rem-message").value = rem.message || "";
    document.getElementById("rem-repeat-daily").checked = Boolean(rem.repeatDaily);

    document.getElementById("rem-form-heading").textContent = "Edit Reminder";
    document.getElementById("rem-submit-btn").textContent = "Update Reminder";
    document.getElementById("rem-cancel-btn").classList.remove("hidden");
  }

  function cancelReminderEdit() {
    document.getElementById("reminder-form").reset();
    document.getElementById("rem-edit-id").value = "";
    document.getElementById("rem-form-heading").textContent = "Add Smart Reminder";
    document.getElementById("rem-submit-btn").textContent = "Save Reminder";
    document.getElementById("rem-cancel-btn").classList.add("hidden");
  }

  async function toggleReminder(id) {
    if (!ensureBackendOnline()) return;
    const rem = featureState.reminders.find((r) => r.id === id);
    if (!rem) return;
    try {
      setLoading(true, "Updating reminder...");
      await api().put(`/reminders/${id}`, { isCompleted: !rem.isCompleted });
      rem.isCompleted = !rem.isCompleted;
      renderReminders();
      notify(rem.isCompleted ? "Reminder completed." : "Reminder reopened.");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function deleteReminder(id) {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, "Deleting reminder...");
      await api().del(`/reminders/${id}`);
      if (document.getElementById("rem-edit-id").value === id) cancelReminderEdit();
      featureState.reminders = featureState.reminders.filter((r) => r.id !== id);
      renderReminders();
      notify("Reminder deleted.", "info");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  // ----------------------------------------------------------
  // 6. AI Quiz Generator
  // ----------------------------------------------------------
  function renderQuiz() {
    const activeContainer = document.getElementById("quiz-active-container");
    const historyContainer = document.getElementById("quiz-history-list");

    if (!isBackendOnline()) {
      activeContainer.innerHTML = `<div class="empty-state">Connect to the StudyFlow backend to generate AI MCQ quizzes and save your quiz history.</div>`;
      historyContainer.innerHTML = "";
      return;
    }

    const quiz = featureState.activeQuiz;
    if (!quiz) {
      activeContainer.innerHTML = `<div class="empty-state">Select a subject, topic, and difficulty on the left to generate an AI MCQ quiz.</div>`;
    } else if (!quiz.submitted) {
      activeContainer.innerHTML = `
        <form id="active-quiz-form">
          <div class="card-header">
            <div>
              <h3>${escapeHTML(quiz.subject)}: ${escapeHTML(quiz.topic)}</h3>
              <p class="card-subtitle">${escapeHTML(quiz.difficulty)} • ${quiz.questions.length} Questions</p>
            </div>
          </div>
          ${quiz.questions
            .map(
              (q, qIndex) => `
              <div class="quiz-question-card">
                <p class="quiz-question-title">Q${qIndex + 1}. ${escapeHTML(q.question)}</p>
                <div class="quiz-options-list">
                  ${q.options
                    .map(
                      (opt, optIdx) => `
                      <label class="quiz-option-label">
                        <input type="radio" name="quiz_q_${qIndex}" value="${optIdx}" required />
                        <span>${escapeHTML(opt)}</span>
                      </label>
                    `
                    )
                    .join("")}
                </div>
              </div>
            `
            )
            .join("")}
          <button type="submit" class="btn btn-primary full-width">Submit Quiz Answers</button>
        </form>
      `;

      document.getElementById("active-quiz-form").addEventListener("submit", handleQuizSubmit);
    } else {
      activeContainer.innerHTML = `
        <div class="card-header">
          <div>
            <h3>Result: ${quiz.score} / ${quiz.questions.length} (${quiz.percentage}%)</h3>
            <p class="card-subtitle">${escapeHTML(quiz.subject)} — ${escapeHTML(quiz.topic)} (${escapeHTML(quiz.difficulty)})</p>
          </div>
          <span class="badge ${quiz.percentage >= 70 ? "badge-green" : "badge-medium"}">${quiz.percentage}% Score</span>
        </div>
        ${quiz.questions
          .map(
            (q, qIndex) => `
            <div class="quiz-question-card">
              <p class="quiz-question-title">Q${qIndex + 1}. ${escapeHTML(q.question)}</p>
              <div class="quiz-options-list">
                ${q.options
                  .map((opt, optIdx) => {
                    let cls = "";
                    if (optIdx === q.correctIndex) cls = "correct";
                    else if (optIdx === q.selectedIndex && optIdx !== q.correctIndex) cls = "wrong";
                    return `
                      <div class="quiz-option-label ${cls}">
                        <span>${optIdx === q.correctIndex ? "✓" : optIdx === q.selectedIndex ? "✕" : "•"}</span>
                        <span>${escapeHTML(opt)}</span>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
              <div class="quiz-explanation"><strong>Explanation:</strong> ${escapeHTML(q.explanation)}</div>
            </div>
          `
          )
          .join("")}
      `;
    }

    historyContainer.innerHTML =
      featureState.quizzes.length === 0
        ? `<div class="empty-state">No quiz history yet.</div>`
        : featureState.quizzes
            .map(
              (item) => `
              <div class="item-card">
                <div class="item-body">
                  <div class="item-title">${escapeHTML(item.subject)}: ${escapeHTML(item.topic)}</div>
                  <div class="item-meta">
                    <span class="badge badge-purple">${escapeHTML(item.difficulty)}</span>
                    <span class="badge ${item.submitted ? "badge-green" : "badge-medium"}">
                      ${item.submitted ? `Score: ${item.score}/${item.questionCount} (${item.percentage}%)` : "In Progress"}
                    </span>
                  </div>
                </div>
                <div class="item-actions">
                  <button type="button" class="btn btn-soft btn-sm" data-feature-action="view-quiz" data-id="${escapeHTML(item.id)}">Review</button>
                  <button type="button" class="btn btn-danger-soft btn-sm" data-feature-action="delete-quiz" data-id="${escapeHTML(item.id)}">Delete</button>
                </div>
              </div>
            `
            )
            .join("");
  }

  async function handleQuizGenerate(event) {
    event.preventDefault();
    if (!ensureBackendOnline()) return;

    const subject = document.getElementById("quiz-subject").value.trim();
    const topic = document.getElementById("quiz-topic").value.trim();
    const questionCount = Number(document.getElementById("quiz-count").value);
    const difficulty = document.getElementById("quiz-difficulty").value;

    if (!subject || !topic) return;

    const btn = document.getElementById("quiz-generate-btn");
    try {
      btn.disabled = true;
      btn.textContent = "Generating Quiz...";
      setLoading(true, "Generating MCQs with Gemini AI...");

      const res = await api().post("/quizzes/generate", {
        subject,
        topic,
        questionCount,
        difficulty
      });

      featureState.activeQuiz = res.data;
      const listRes = await api().get("/quizzes");
      featureState.quizzes = listRes.data || [];
      renderQuiz();
      notify("Quiz generated! Good luck!");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Generate MCQ Quiz";
      setLoading(false);
    }
  }

  async function handleQuizSubmit(event) {
    event.preventDefault();
    if (!ensureBackendOnline() || !featureState.activeQuiz) return;

    const quiz = featureState.activeQuiz;
    const answers = quiz.questions.map((_, idx) => {
      const checked = document.querySelector(`input[name="quiz_q_${idx}"]:checked`);
      return checked ? Number(checked.value) : -1;
    });

    try {
      setLoading(true, "Grading quiz...");
      const res = await api().post(`/quizzes/${quiz.id}/submit`, { answers });
      featureState.activeQuiz = res.data;
      const [quizRes, anaRes] = await Promise.all([api().get("/quizzes"), api().get("/analytics")]);
      featureState.quizzes = quizRes.data || [];
      featureState.analytics = anaRes.data || null;
      renderQuiz();
      renderAnalytics();
      notify(res.message || "Quiz graded!");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  function viewQuizFromHistory(id) {
    const found = featureState.quizzes.find((q) => q.id === id);
    if (!found) return;
    featureState.activeQuiz = found;
    renderQuiz();
  }

  async function deleteQuiz(id) {
    if (!ensureBackendOnline()) return;
    try {
      setLoading(true, "Deleting quiz record...");
      await api().del(`/quizzes/${id}`);
      if (featureState.activeQuiz && featureState.activeQuiz.id === id) {
        featureState.activeQuiz = null;
      }
      featureState.quizzes = featureState.quizzes.filter((q) => q.id !== id);
      renderQuiz();
      notify("Quiz record deleted.", "info");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  // ----------------------------------------------------------
  // 7. Floating Sensei Chatbot Widget
  // ----------------------------------------------------------
  function appendSenseiWidgetMessage(role, text) {
    const box = document.getElementById("sensei-messages");
    if (!box) return null;
    const div = document.createElement("div");
    div.className = `sensei-msg ${role}`;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function toggleSenseiPopup(forceOpen) {
    const popup = document.getElementById("sensei-widget-popup");
    const fab = document.getElementById("sensei-fab-btn");
    const input = document.getElementById("sensei-widget-input");
    if (!popup || !fab) return;

    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : popup.classList.contains("hidden");
    popup.classList.toggle("hidden", !shouldOpen);
    fab.setAttribute("aria-expanded", String(shouldOpen));
    if (shouldOpen && input) {
      input.focus();
    }
  }

  async function handleSenseiWidgetSubmit(event) {
    event.preventDefault();
    const input = document.getElementById("sensei-widget-input");
    const sendBtn = document.getElementById("sensei-widget-send");
    const text = input ? input.value.trim() : "";
    if (!text) return;

    appendSenseiWidgetMessage("user", text);
    input.value = "";

    const typingBubble = appendSenseiWidgetMessage("assistant", "Sensei is thinking...");
    if (sendBtn) sendBtn.disabled = true;

    try {
      const res = await api().post("/sensei/widget", {
        message: text,
        history: featureState.widgetHistory.slice(-6)
      });
      const reply = res?.data?.reply || "Sorry, I could not generate a response right now.";
      if (typingBubble) typingBubble.textContent = reply;
      featureState.widgetHistory.push({ role: "user", content: text });
      featureState.widgetHistory.push({ role: "assistant", content: reply });
    } catch (err) {
      if (typingBubble) {
        typingBubble.textContent = err.message || "Unable to reach Sensei right now. Make sure the backend server is running.";
      }
    } finally {
      if (sendBtn) sendBtn.disabled = false;
      if (input) input.focus();
    }
  }

  // ----------------------------------------------------------
  // Render All & Event Binding
  // ----------------------------------------------------------
  function renderAllFeatures() {
    renderAttendance();
    renderAiChat();
    renderAnalytics();
    renderMaterials();
    renderReminders();
    renderQuiz();
  }

  function init(bridge) {
    appBridge = bridge;

    const sessionDateInput = document.getElementById("session-date");
    if (sessionDateInput && !sessionDateInput.value) {
      sessionDateInput.value = new Date().toISOString().slice(0, 10);
    }

    document.getElementById("attendance-form").addEventListener("submit", handleAttendanceSubmit);
    document.getElementById("att-cancel-btn").addEventListener("click", cancelAttendanceEdit);

    document.getElementById("ai-chat-form").addEventListener("submit", handleAiSubmit);
    document.getElementById("ai-clear-btn").addEventListener("click", handleClearAiHistory);

    document.getElementById("study-session-form").addEventListener("submit", handleStudySessionSubmit);

    document.getElementById("material-form").addEventListener("submit", handleMaterialSubmit);
    document.getElementById("mat-search").addEventListener("input", () => {
      clearTimeout(materialSearchTimer);
      materialSearchTimer = setTimeout(searchMaterialsFromBackend, 250);
    });
    document.getElementById("mat-filter-subject").addEventListener("change", searchMaterialsFromBackend);

    document.getElementById("reminder-form").addEventListener("submit", handleReminderSubmit);
    document.getElementById("rem-cancel-btn").addEventListener("click", cancelReminderEdit);
    document.getElementById("enable-notifications-btn").addEventListener("click", requestBrowserNotifications);

    document.getElementById("quiz-generate-form").addEventListener("submit", handleQuizGenerate);

    const senseiFab = document.getElementById("sensei-fab-btn");
    const senseiClose = document.getElementById("sensei-close-btn");
    const senseiForm = document.getElementById("sensei-widget-form");
    if (senseiFab) senseiFab.addEventListener("click", () => toggleSenseiPopup());
    if (senseiClose) senseiClose.addEventListener("click", () => toggleSenseiPopup(false));
    if (senseiForm) senseiForm.addEventListener("submit", handleSenseiWidgetSubmit);

    document.querySelector(".content-area").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-feature-action]");
      if (!btn) return;
      const action = btn.dataset.featureAction;
      const id = btn.dataset.id;

      switch (action) {
        case "mark-present":
          markAttendance(id, "Present");
          break;
        case "mark-absent":
          markAttendance(id, "Absent");
          break;
        case "edit-att":
          startAttendanceEdit(id);
          break;
        case "delete-att":
          deleteAttendance(id);
          break;
        case "delete-session":
          deleteStudySession(id);
          break;
        case "delete-material":
          deleteMaterial(id);
          break;
        case "toggle-rem":
          toggleReminder(id);
          break;
        case "edit-rem":
          startReminderEdit(id);
          break;
        case "delete-rem":
          deleteReminder(id);
          break;
        case "view-quiz":
          viewQuizFromHistory(id);
          break;
        case "delete-quiz":
          deleteQuiz(id);
          break;
      }
    });

    setInterval(checkDueBrowserNotifications, 30000);
  }

  window.StudyFlowFeatures = {
    init,
    loadAllFeatureData,
    renderAllFeatures
  };
})();

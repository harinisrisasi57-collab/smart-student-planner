/* ==========================================================
   StudyFlow — Smart Student Planner Application Logic
   Pure Vanilla JavaScript + LocalStorage
   ========================================================== */

(function () {
  "use strict";

  // ----------------------------------------------------------
  // 1. Constants & Storage Keys
  // ----------------------------------------------------------
  const STORAGE_KEYS = {
    tasks: "studyflow_tasks_v1",
    timetable: "studyflow_timetable_v1",
    assignments: "studyflow_assignments_v1",
    exams: "studyflow_exams_v1",
    notes: "studyflow_notes_v1"
  };

  const DAYS_OF_WEEK = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
  ];

  const PAGE_META = {
    dashboard: {
      title: "Home Dashboard",
      subtitle: "Your daily academic overview at a glance"
    },
    tasks: {
      title: "Daily Task Manager",
      subtitle: "Add, prioritize, and complete your daily study tasks"
    },
    timetable: {
      title: "Weekly Timetable",
      subtitle: "Manage your college lectures, labs, and class schedule"
    },
    assignments: {
      title: "Assignment Tracker",
      subtitle: "Stay on top of coursework and submission deadlines"
    },
    exams: {
      title: "Exam Planner",
      subtitle: "Prepare early with upcoming exam countdowns"
    },
    notes: {
      title: "Study Notes",
      subtitle: "Capture and organize lecture notes and key concepts"
    },
    attendance: {
      title: "Attendance Tracker",
      subtitle: "Monitor subject-wise attendance and stay above 75%"
    },
    "ai-assistant": {
      title: "AI Study Assistant",
      subtitle: "Ask questions, simplify concepts, and generate notes with Gemini AI"
    },
    analytics: {
      title: "Study Analytics Dashboard",
      subtitle: "Visualize daily study hours, task progress, and subject performance"
    },
    materials: {
      title: "Study Materials",
      subtitle: "Upload, organize, view, and download your study PDFs"
    },
    reminders: {
      title: "Smart Reminder System",
      subtitle: "Deadline alerts, exam countdowns, and daily study reminders"
    },
    quiz: {
      title: "AI Quiz Generator",
      subtitle: "Practice custom MCQs with instant grading and explanations"
    }
  };

  // Application state (synced with backend API, localStorage fallback if server offline)
  const state = {
    tasks: [],
    timetable: [],
    assignments: [],
    exams: [],
    notes: [],
    backendOnline: false
  };

  function isBackendOnline() {
    return Boolean(window.StudyFlowAPI && state.backendOnline);
  }

  function setLoading(isLoading, label = "Syncing with StudyFlow...") {
    const loader = document.getElementById("global-loader");
    const textEl = document.getElementById("global-loader-text");
    if (!loader) return;
    if (textEl) textEl.textContent = label;
    loader.classList.toggle("hidden", !isLoading);
  }

  // ----------------------------------------------------------
  // 2. Date & Helper Utilities
  // ----------------------------------------------------------
  function toLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function addDaysFromToday(offsetDays) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + offsetDays);
    return toLocalDateString(date);
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return new Date();
    const parts = dateStr.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function getDayDifferenceFromToday(dateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = parseLocalDate(dateStr);
    target.setHours(0, 0, 0, 0);
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.round((target - today) / msPerDay);
  }

  function formatDisplayDate(dateStr) {
    const date = parseLocalDate(dateStr);
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function formatCountdownLabel(dateStr) {
    const diff = getDayDifferenceFromToday(dateStr);
    if (diff === 0) return { text: "Today", tone: "badge-high" };
    if (diff === 1) return { text: "Tomorrow", tone: "badge-medium" };
    if (diff > 1 && diff <= 5) return { text: `In ${diff} days`, tone: "badge-purple" };
    if (diff > 5) return { text: `In ${diff} days`, tone: "badge-blue" };
    if (diff === -1) return { text: "1 day ago", tone: "badge-muted" };
    return { text: `${Math.abs(diff)} days ago`, tone: "badge-muted" };
  }

  function formatTime12Hour(time24) {
    if (!time24) return "";
    const parts = time24.split(":").map(Number);
    const hour = parts[0];
    const minute = parts[1];
    const period = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
  }

  function createId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  // ----------------------------------------------------------
  // 3. Sample Student Data & LocalStorage Persistence
  // ----------------------------------------------------------
  function createSampleData() {
    return {
      tasks: [
        {
          id: createId("task"),
          title: "Complete Data Structures Lab Worksheet",
          description: "Implement binary tree traversal exercises and verify edge cases.",
          date: addDaysFromToday(0),
          priority: "High",
          completed: false
        },
        {
          id: createId("task"),
          title: "Review Calculus III Integration Notes",
          description: "Practice double and triple integral problems from Chapter 15.",
          date: addDaysFromToday(1),
          priority: "Medium",
          completed: false
        },
        {
          id: createId("task"),
          title: "Organize Physics Lab Equipment Checklist",
          description: "Read optics lab manual before tomorrow's afternoon session.",
          date: addDaysFromToday(0),
          priority: "Low",
          completed: true
        },
        {
          id: createId("task"),
          title: "Draft Essay Outline for Technical Writing",
          description: "Create 3 main arguments with academic citations.",
          date: addDaysFromToday(2),
          priority: "Medium",
          completed: false
        }
      ],
      timetable: [
        {
          id: createId("tt"),
          subject: "Data Structures & Algorithms",
          day: "Monday",
          startTime: "09:00",
          endTime: "10:30",
          room: "CS Block - Room 204"
        },
        {
          id: createId("tt"),
          subject: "Linear Algebra",
          day: "Monday",
          startTime: "11:00",
          endTime: "12:15",
          room: "Math Hall - 102"
        },
        {
          id: createId("tt"),
          subject: "Database Systems Lab",
          day: "Tuesday",
          startTime: "14:00",
          endTime: "16:00",
          room: "Lab 3B"
        },
        {
          id: createId("tt"),
          subject: "Operating Systems",
          day: "Wednesday",
          startTime: "10:00",
          endTime: "11:30",
          room: "CS Block - Room 301"
        },
        {
          id: createId("tt"),
          subject: "Computer Networks",
          day: "Thursday",
          startTime: "09:30",
          endTime: "11:00",
          room: "Engineering 108"
        },
        {
          id: createId("tt"),
          subject: "Technical Communication",
          day: "Friday",
          startTime: "13:00",
          endTime: "14:30",
          room: "Seminar Room 2"
        },
        {
          id: createId("tt"),
          subject: "Weekend Coding Workshop",
          day: "Saturday",
          startTime: "10:30",
          endTime: "12:30",
          room: "Innovation Hub"
        }
      ],
      assignments: [
        {
          id: createId("assign"),
          title: "Graph Shortest Path Project",
          subject: "Data Structures",
          deadline: addDaysFromToday(3),
          completed: false
        },
        {
          id: createId("assign"),
          title: "ER Diagram & Normalization Report",
          subject: "Database Systems",
          deadline: addDaysFromToday(6),
          completed: false
        },
        {
          id: createId("assign"),
          title: "Eigenvalues Problem Set #4",
          subject: "Linear Algebra",
          deadline: addDaysFromToday(-1),
          completed: true
        }
      ],
      exams: [
        {
          id: createId("exam"),
          name: "Midterm Examination",
          subject: "Data Structures & Algorithms",
          date: addDaysFromToday(5),
          notes: "Trees, Heaps & Graphs — Hall A"
        },
        {
          id: createId("exam"),
          name: "Quiz 2: SQL & Relational Algebra",
          subject: "Database Systems",
          date: addDaysFromToday(9),
          notes: "Chapters 3 to 5 — Room 204"
        },
        {
          id: createId("exam"),
          name: "Unit Test: Process Scheduling",
          subject: "Operating Systems",
          date: addDaysFromToday(14),
          notes: "CPU scheduling & deadlocks"
        }
      ],
      notes: [
        {
          id: createId("note"),
          title: "Big-O Complexity Quick Reference",
          subject: "Algorithms",
          content: "O(1) Constant — Hash lookup\nO(log n) Logarithmic — Binary search\nO(n) Linear — Array traversal\nO(n log n) — Merge Sort & Quick Sort (avg)\nO(n^2) — Nested loops",
          updatedAt: formatDisplayDate(addDaysFromToday(0))
        },
        {
          id: createId("note"),
          title: "SQL Normal Forms Summary",
          subject: "Database Systems",
          content: "1NF: Atomic values, no repeating groups.\n2NF: In 1NF + no partial dependency on composite key.\n3NF: In 2NF + no transitive dependencies.",
          updatedAt: formatDisplayDate(addDaysFromToday(0))
        }
      ]
    };
  }

  async function loadAllData() {
    if (window.StudyFlowAPI) {
      try {
        setLoading(true, "Loading your academic workspace...");
        const [tasksRes, ttRes, assignRes, examRes, noteRes] = await Promise.all([
          window.StudyFlowAPI.get("/tasks"),
          window.StudyFlowAPI.get("/timetable"),
          window.StudyFlowAPI.get("/assignments"),
          window.StudyFlowAPI.get("/exams"),
          window.StudyFlowAPI.get("/notes")
        ]);

        state.backendOnline = true;
        state.tasks = tasksRes.data || [];
        state.timetable = ttRes.data || [];
        state.assignments = assignRes.data || [];
        state.exams = examRes.data || [];
        state.notes = noteRes.data || [];

        updateSyncUI(true);
        if (window.StudyFlowFeatures) {
          await window.StudyFlowFeatures.loadAllFeatureData();
        }
        return;
      } catch (err) {
        state.backendOnline = false;
        showToast(`Backend unavailable (${err.message}). Using local preview.`, "error");
      } finally {
        setLoading(false);
      }
    }

    state.backendOnline = false;
    updateSyncUI(false);
    const sample = createSampleData();
    Object.keys(STORAGE_KEYS).forEach((key) => {
      const storageKey = STORAGE_KEYS[key];
      const raw = localStorage.getItem(storageKey);
      if (raw === null) {
        state[key] = sample[key];
        localStorage.setItem(storageKey, JSON.stringify(sample[key]));
      } else {
        try {
          const parsed = JSON.parse(raw);
          state[key] = Array.isArray(parsed) ? parsed : sample[key];
        } catch (_err) {
          state[key] = sample[key];
        }
      }
    });
    if (window.StudyFlowFeatures) {
      await window.StudyFlowFeatures.loadAllFeatureData();
    }
  }

  function saveCollection(key) {
    if (!isBackendOnline()) {
      localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(state[key]));
    }
  }

  async function resetToSampleData() {
    if (isBackendOnline()) {
      try {
        setLoading(true, "Restoring sample data in database...");
        await window.StudyFlowAPI.post("/seed-sample", {});
        await loadAllData();
        cancelTaskEdit();
        cancelTimetableEdit();
        cancelNoteEdit();
        renderAll();
        showToast("Sample student data restored in Supabase.", "info");
        return;
      } catch (err) {
        showToast(err.message, "error");
        return;
      } finally {
        setLoading(false);
      }
    }

    const sample = createSampleData();
    Object.keys(STORAGE_KEYS).forEach((key) => {
      state[key] = sample[key];
      saveCollection(key);
    });
    cancelTaskEdit();
    cancelTimetableEdit();
    cancelNoteEdit();
    renderAll();
    showToast("Sample student data restored.", "info");
  }

  // ----------------------------------------------------------
  // 4. Toast Notification, Auth UI & Navigation
  // ----------------------------------------------------------
  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    const icon = type === "success" ? "✓" : type === "error" ? "!" : "ℹ";
    toast.innerHTML = `<span>${icon}</span><span>${escapeHTML(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(18px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3000);
  }

  function updateSyncUI(online) {
    const nameEl = document.getElementById("auth-sidebar-name");
    const emailEl = document.getElementById("auth-sidebar-email");
    const syncDot = document.getElementById("sync-status-dot");
    const syncText = document.getElementById("sync-status-text");

    if (online) {
      if (nameEl) nameEl.textContent = "Open Workspace";
      if (emailEl) emailEl.textContent = "Connected to Supabase & Sensei AI";
      if (syncDot) syncDot.classList.add("online");
      if (syncText) syncText.textContent = "Cloud Synced";
    } else {
      if (nameEl) nameEl.textContent = "Local Preview";
      if (emailEl) emailEl.textContent = "Start backend server to sync";
      if (syncDot) syncDot.classList.remove("online");
      if (syncText) syncText.textContent = "Local Preview";
    }
  }

  function switchPage(pageId) {
    if (!PAGE_META[pageId]) return;

    document.querySelectorAll(".page-section").forEach((section) => {
      section.classList.toggle("active", section.id === `page-${pageId}`);
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageId);
    });

    document.getElementById("page-title").textContent = PAGE_META[pageId].title;
    document.getElementById("page-subtitle").textContent = PAGE_META[pageId].subtitle;

    closeMobileSidebar();
  }

  function openMobileSidebar() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebar-backdrop").classList.add("show");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.remove("show");
  }

  // ----------------------------------------------------------
  // 5. Render Badges & Header Date
  // ----------------------------------------------------------
  function renderHeaderDatesAndBadges() {
    const now = new Date();
    const shortDate = now.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
    const fullDate = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });

    document.getElementById("header-today-date").textContent = shortDate;
    document.getElementById("dashboard-today-full").textContent = fullDate;

    const hour = now.getHours();
    const displayName = "Student";
    let greeting = `Welcome back, ${displayName}!`;
    if (hour < 12) greeting = `Good morning, ${displayName}!`;
    else if (hour < 17) greeting = `Good afternoon, ${displayName}!`;
    else greeting = `Good evening, ${displayName}!`;
    document.getElementById("welcome-greeting").textContent = greeting;

    const pendingTasks = state.tasks.filter((t) => !t.completed).length;
    const pendingAssignments = state.assignments.filter((a) => !a.completed).length;
    const upcomingExams = state.exams.filter((e) => getDayDifferenceFromToday(e.date) >= 0).length;

    document.getElementById("nav-badge-tasks").textContent = pendingTasks;
    document.getElementById("nav-badge-assignments").textContent = pendingAssignments;
    document.getElementById("nav-badge-exams").textContent = upcomingExams;
  }

  // ----------------------------------------------------------
  // 6. Render Home Dashboard
  // ----------------------------------------------------------
  function renderDashboard() {
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.completed).length;
    const pendingTasks = totalTasks - completedTasks;
    const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Combine upcoming assignments (pending & today/future) + upcoming exams
    const upcomingAssignments = state.assignments
      .filter((a) => !a.completed)
      .map((a) => ({
        type: "Assignment",
        title: a.title,
        subject: a.subject,
        date: a.deadline
      }));

    const upcomingExams = state.exams
      .filter((e) => getDayDifferenceFromToday(e.date) >= 0)
      .map((e) => ({
        type: "Exam",
        title: e.name,
        subject: e.subject,
        date: e.date
      }));

    const allDeadlines = [...upcomingAssignments, ...upcomingExams].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    document.getElementById("stat-total-tasks").textContent = totalTasks;
    document.getElementById("stat-completed-tasks").textContent = completedTasks;
    document.getElementById("stat-pending-tasks").textContent = pendingTasks;
    document.getElementById("stat-upcoming-exams").textContent = upcomingExams.length;

    document.getElementById("dashboard-progress-percent").textContent = `${progressPercent}%`;
    document.getElementById("dashboard-progress-bar").style.width = `${progressPercent}%`;
    document.getElementById("dashboard-progress-caption").textContent =
      `${completedTasks} of ${totalTasks} tasks completed`;

    // Render Upcoming Deadlines list
    const deadlinesContainer = document.getElementById("dashboard-deadlines-list");
    if (allDeadlines.length === 0) {
      deadlinesContainer.innerHTML = `<div class="empty-state">No upcoming deadlines. Great job staying ahead!</div>`;
    } else {
      deadlinesContainer.innerHTML = allDeadlines
        .slice(0, 5)
        .map((item) => {
          const countdown = formatCountdownLabel(item.date);
          const typeBadge = item.type === "Exam" ? "badge-purple" : "badge-blue";
          return `
            <div class="item-card">
              <div class="item-body">
                <div class="item-title">${escapeHTML(item.title)}</div>
                <div class="item-meta">
                  <span class="badge ${typeBadge}">${escapeHTML(item.type)}</span>
                  <span class="badge badge-muted">${escapeHTML(item.subject)}</span>
                  <span class="badge ${countdown.tone}">${escapeHTML(countdown.text)}</span>
                </div>
              </div>
              <span class="badge badge-blue">${escapeHTML(formatDisplayDate(item.date))}</span>
            </div>
          `;
        })
        .join("");
    }

    // Render Priority Tasks preview (pending first, sorted by priority then date)
    const priorityRank = { High: 1, Medium: 2, Low: 3 };
    const sortedTasks = [...state.tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (priorityRank[a.priority] !== priorityRank[b.priority]) {
        return priorityRank[a.priority] - priorityRank[b.priority];
      }
      return a.date.localeCompare(b.date);
    });

    const dashTasksContainer = document.getElementById("dashboard-tasks-list");
    if (sortedTasks.length === 0) {
      dashTasksContainer.innerHTML = `<div class="empty-state">No tasks yet. Click "+ Quick Task" to add one!</div>`;
    } else {
      dashTasksContainer.innerHTML = sortedTasks
        .slice(0, 5)
        .map((task) => renderTaskCardHTML(task, true))
        .join("");
    }

    // Render Today's Classes
    const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
    document.getElementById("dashboard-today-classes-title").textContent = `Today's Classes (${todayName})`;

    const todaysClasses = state.timetable
      .filter((entry) => entry.day === todayName)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const classesContainer = document.getElementById("dashboard-classes-list");
    if (todaysClasses.length === 0) {
      classesContainer.innerHTML = `<div class="empty-state">No classes scheduled for ${escapeHTML(todayName)}. Enjoy your study time!</div>`;
    } else {
      classesContainer.innerHTML = todaysClasses
        .map(
          (entry) => `
          <div class="today-class-pill">
            <h4>${escapeHTML(entry.subject)}</h4>
            <p>${escapeHTML(formatTime12Hour(entry.startTime))} - ${escapeHTML(formatTime12Hour(entry.endTime))}</p>
            <p>${escapeHTML(entry.room || "Room TBD")}</p>
          </div>
        `
        )
        .join("");
    }
  }

  // ----------------------------------------------------------
  // 7. Daily Task Manager
  // ----------------------------------------------------------
  function renderTaskCardHTML(task, compact = false) {
    const priorityClass =
      task.priority === "High"
        ? "badge-high"
        : task.priority === "Medium"
          ? "badge-medium"
          : "badge-low";

    return `
      <div class="item-card ${task.completed ? "completed" : ""}" data-task-id="${escapeHTML(task.id)}">
        <div class="item-left">
          <button
            type="button"
            class="check-toggle ${task.completed ? "checked" : ""}"
            data-action="toggle-task"
            data-id="${escapeHTML(task.id)}"
            aria-label="${task.completed ? "Mark task as pending" : "Mark task as completed"}"
          >
            ${
              task.completed
                ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`
                : ""
            }
          </button>
          <div class="item-body">
            <div class="item-title">${escapeHTML(task.title)}</div>
            ${!compact && task.description ? `<p class="item-desc">${escapeHTML(task.description)}</p>` : ""}
            <div class="item-meta">
              <span class="badge ${priorityClass}">${escapeHTML(task.priority)}</span>
              <span class="badge badge-blue">${escapeHTML(formatDisplayDate(task.date))}</span>
              <span class="badge ${task.completed ? "badge-green" : "badge-purple"}">
                ${task.completed ? "Completed" : "Pending"}
              </span>
            </div>
          </div>
        </div>
        ${
          compact
            ? ""
            : `
          <div class="item-actions">
            <button type="button" class="btn btn-soft btn-sm" data-action="edit-task" data-id="${escapeHTML(task.id)}">
              Edit
            </button>
            <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-task" data-id="${escapeHTML(task.id)}">
              Delete
            </button>
          </div>
        `
        }
      </div>
    `;
  }

  function renderTasks() {
    const searchQuery = document.getElementById("task-search").value.trim().toLowerCase();
    const statusFilter = document.getElementById("task-filter-status").value;
    const priorityFilter = document.getElementById("task-filter-priority").value;

    const filtered = state.tasks
      .filter((task) => {
        const matchesSearch =
          !searchQuery ||
          task.title.toLowerCase().includes(searchQuery) ||
          (task.description && task.description.toLowerCase().includes(searchQuery));
        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "completed" && task.completed) ||
          (statusFilter === "pending" && !task.completed);
        const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
        return matchesSearch && matchesStatus && matchesPriority;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.date.localeCompare(b.date);
      });

    document.getElementById("tasks-count-caption").textContent =
      `${filtered.length} ${filtered.length === 1 ? "task" : "tasks"} shown`;

    const listEl = document.getElementById("tasks-list");
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No tasks match your current filters.</div>`;
    } else {
      listEl.innerHTML = filtered.map((task) => renderTaskCardHTML(task, false)).join("");
    }
  }

  async function handleTaskSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("task-edit-id").value;
    const titleInput = document.getElementById("task-title");
    const descInput = document.getElementById("task-desc");
    const dateInput = document.getElementById("task-date");
    const priorityInput = document.getElementById("task-priority");

    const title = titleInput.value.trim();
    if (!title) return;

    const payload = {
      title,
      description: descInput.value.trim(),
      date: dateInput.value || addDaysFromToday(0),
      priority: priorityInput.value
    };

    if (isBackendOnline()) {
      try {
        setLoading(true, editId ? "Updating task..." : "Adding task...");
        if (editId) {
          const res = await window.StudyFlowAPI.put(`/tasks/${editId}`, payload);
          state.tasks = state.tasks.map((t) => (t.id === editId ? res.data : t));
          cancelTaskEdit();
          showToast("Task updated successfully!");
        } else {
          const res = await window.StudyFlowAPI.post("/tasks", payload);
          state.tasks.unshift(res.data);
          event.target.reset();
          dateInput.value = addDaysFromToday(0);
          priorityInput.value = "Medium";
          showToast("Task added successfully!");
        }
        renderAll();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (editId) {
      const task = state.tasks.find((t) => t.id === editId);
      if (task) {
        Object.assign(task, payload);
        showToast("Task updated successfully!");
      }
      cancelTaskEdit();
    } else {
      state.tasks.unshift({
        id: createId("task"),
        ...payload,
        completed: false
      });

      event.target.reset();
      dateInput.value = addDaysFromToday(0);
      priorityInput.value = "Medium";
      showToast("Task added successfully!");
    }

    saveCollection("tasks");
    renderAll();
  }

  function startTaskEdit(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    document.getElementById("task-edit-id").value = task.id;
    document.getElementById("task-title").value = task.title;
    document.getElementById("task-desc").value = task.description || "";
    document.getElementById("task-date").value = task.date || addDaysFromToday(0);
    document.getElementById("task-priority").value = task.priority || "Medium";

    document.getElementById("task-form-heading").textContent = "Edit Task";
    document.getElementById("task-submit-btn").textContent = "Update Task";
    document.getElementById("task-cancel-btn").classList.remove("hidden");
    document.getElementById("task-title").focus();
  }

  function cancelTaskEdit() {
    document.getElementById("task-form").reset();
    document.getElementById("task-edit-id").value = "";
    document.getElementById("task-date").value = addDaysFromToday(0);
    document.getElementById("task-priority").value = "Medium";
    document.getElementById("task-form-heading").textContent = "Add New Task";
    document.getElementById("task-submit-btn").textContent = "Add Task";
    document.getElementById("task-cancel-btn").classList.add("hidden");
  }

  async function toggleTaskCompletion(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const nextCompleted = !task.completed;

    if (isBackendOnline()) {
      try {
        setLoading(true, "Updating task...");
        const res = await window.StudyFlowAPI.put(`/tasks/${taskId}`, { completed: nextCompleted });
        state.tasks = state.tasks.map((t) => (t.id === taskId ? res.data : t));
        renderAll();
        showToast(nextCompleted ? "Task marked as completed!" : "Task moved back to pending.");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    task.completed = nextCompleted;
    saveCollection("tasks");
    renderAll();
    showToast(task.completed ? "Task marked as completed!" : "Task moved back to pending.");
  }

  async function deleteTask(taskId) {
    if (isBackendOnline()) {
      try {
        setLoading(true, "Deleting task...");
        await window.StudyFlowAPI.del(`/tasks/${taskId}`);
        if (document.getElementById("task-edit-id").value === taskId) cancelTaskEdit();
        state.tasks = state.tasks.filter((t) => t.id !== taskId);
        renderAll();
        showToast("Task deleted.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (document.getElementById("task-edit-id").value === taskId) {
      cancelTaskEdit();
    }
    state.tasks = state.tasks.filter((t) => t.id !== taskId);
    saveCollection("tasks");
    renderAll();
    showToast("Task deleted.", "info");
  }

  // ----------------------------------------------------------
  // 8. Weekly Timetable
  // ----------------------------------------------------------
  function renderTimetable() {
    const searchQuery = document.getElementById("tt-search").value.trim().toLowerCase();
    const dayFilter = document.getElementById("tt-filter-day").value;
    const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });

    const daysToRender = dayFilter === "all" ? DAYS_OF_WEEK : [dayFilter];
    const gridEl = document.getElementById("timetable-grid");

    gridEl.innerHTML = daysToRender
      .map((day) => {
        const entries = state.timetable
          .filter((item) => {
            if (item.day !== day) return false;
            if (!searchQuery) return true;
            return (
              item.subject.toLowerCase().includes(searchQuery) ||
              (item.room && item.room.toLowerCase().includes(searchQuery))
            );
          })
          .sort((a, b) => a.startTime.localeCompare(b.startTime));

        const slotsHTML =
          entries.length === 0
            ? `<div class="empty-state">No classes scheduled</div>`
            : entries
                .map(
                  (entry) => `
                  <div class="class-slot">
                    <div class="class-slot-top">
                      <span class="class-subject">${escapeHTML(entry.subject)}</span>
                    </div>
                    <div class="class-time">
                      ${escapeHTML(formatTime12Hour(entry.startTime))} – ${escapeHTML(formatTime12Hour(entry.endTime))}
                    </div>
                    <div class="class-room">${escapeHTML(entry.room || "Room not specified")}</div>
                    <div class="class-slot-actions">
                      <button type="button" class="btn btn-soft btn-sm" data-action="edit-tt" data-id="${escapeHTML(entry.id)}">
                        Edit
                      </button>
                      <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-tt" data-id="${escapeHTML(entry.id)}">
                        Delete
                      </button>
                    </div>
                  </div>
                `
                )
                .join("");

        return `
          <div class="day-column ${day === todayName ? "is-today" : ""}">
            <div class="day-header">
              <h4>${escapeHTML(day)}</h4>
              ${day === todayName ? `<span class="badge badge-purple">Today</span>` : `<span class="badge badge-blue">${entries.length}</span>`}
            </div>
            ${slotsHTML}
          </div>
        `;
      })
      .join("");
  }

  async function handleTimetableSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("timetable-edit-id").value;
    const subject = document.getElementById("tt-subject").value.trim();
    const day = document.getElementById("tt-day").value;
    const startTime = document.getElementById("tt-start").value;
    const endTime = document.getElementById("tt-end").value;
    const room = document.getElementById("tt-room").value.trim();

    if (!subject || !startTime || !endTime) return;
    if (endTime <= startTime) {
      showToast("End time should be after start time.", "info");
      return;
    }

    const payload = { subject, day, startTime, endTime, room };

    if (isBackendOnline()) {
      try {
        setLoading(true, editId ? "Updating class..." : "Adding class...");
        if (editId) {
          const res = await window.StudyFlowAPI.put(`/timetable/${editId}`, payload);
          state.timetable = state.timetable.map((item) => (item.id === editId ? res.data : item));
          cancelTimetableEdit();
          showToast("Timetable entry updated!");
        } else {
          const res = await window.StudyFlowAPI.post("/timetable", payload);
          state.timetable.push(res.data);
          event.target.reset();
          showToast("Class added to timetable!");
        }
        renderAll();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (editId) {
      const target = state.timetable.find((item) => item.id === editId);
      if (target) {
        Object.assign(target, payload);
        showToast("Timetable entry updated!");
      }
      cancelTimetableEdit();
    } else {
      state.timetable.push({
        id: createId("tt"),
        ...payload
      });
      event.target.reset();
      showToast("Class added to timetable!");
    }

    saveCollection("timetable");
    renderAll();
  }

  function startTimetableEdit(entryId) {
    const entry = state.timetable.find((item) => item.id === entryId);
    if (!entry) return;

    document.getElementById("timetable-edit-id").value = entry.id;
    document.getElementById("tt-subject").value = entry.subject;
    document.getElementById("tt-day").value = entry.day;
    document.getElementById("tt-start").value = entry.startTime;
    document.getElementById("tt-end").value = entry.endTime;
    document.getElementById("tt-room").value = entry.room || "";

    document.getElementById("timetable-form-heading").textContent = "Edit Timetable Class";
    document.getElementById("tt-submit-btn").textContent = "Update Class";
    document.getElementById("tt-cancel-btn").classList.remove("hidden");
    document.getElementById("tt-subject").focus();
  }

  function cancelTimetableEdit() {
    document.getElementById("timetable-form").reset();
    document.getElementById("timetable-edit-id").value = "";
    document.getElementById("timetable-form-heading").textContent = "Add Class to Timetable";
    document.getElementById("tt-submit-btn").textContent = "Add Class";
    document.getElementById("tt-cancel-btn").classList.add("hidden");
  }

  async function deleteTimetableEntry(entryId) {
    if (isBackendOnline()) {
      try {
        setLoading(true, "Deleting class...");
        await window.StudyFlowAPI.del(`/timetable/${entryId}`);
        if (document.getElementById("timetable-edit-id").value === entryId) cancelTimetableEdit();
        state.timetable = state.timetable.filter((item) => item.id !== entryId);
        renderAll();
        showToast("Timetable class removed.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (document.getElementById("timetable-edit-id").value === entryId) {
      cancelTimetableEdit();
    }
    state.timetable = state.timetable.filter((item) => item.id !== entryId);
    saveCollection("timetable");
    renderAll();
    showToast("Timetable class removed.", "info");
  }

  // ----------------------------------------------------------
  // 9. Assignment Tracker
  // ----------------------------------------------------------
  function populateAssignmentSubjectFilter() {
    const select = document.getElementById("assign-filter-subject");
    const current = select.value;
    const subjects = [...new Set(state.assignments.map((a) => a.subject).filter(Boolean))].sort();

    select.innerHTML = `<option value="all">All Subjects</option>` +
      subjects.map((sub) => `<option value="${escapeHTML(sub)}">${escapeHTML(sub)}</option>`).join("");

    if (subjects.includes(current)) {
      select.value = current;
    }
  }

  function renderAssignments() {
    populateAssignmentSubjectFilter();

    const searchQuery = document.getElementById("assign-search").value.trim().toLowerCase();
    const statusFilter = document.getElementById("assign-filter-status").value;
    const subjectFilter = document.getElementById("assign-filter-subject").value;

    const pendingCount = state.assignments.filter((a) => !a.completed).length;
    const completedCount = state.assignments.length - pendingCount;
    document.getElementById("assignments-summary-caption").textContent =
      `${pendingCount} pending, ${completedCount} completed`;

    const filtered = state.assignments
      .filter((item) => {
        const matchesSearch =
          !searchQuery ||
          item.title.toLowerCase().includes(searchQuery) ||
          item.subject.toLowerCase().includes(searchQuery);
        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "pending" && !item.completed) ||
          (statusFilter === "completed" && item.completed);
        const matchesSubject = subjectFilter === "all" || item.subject === subjectFilter;
        return matchesSearch && matchesStatus && matchesSubject;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.deadline.localeCompare(b.deadline);
      });

    const listEl = document.getElementById("assignments-list");
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No assignments match your filter criteria.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const countdown = formatCountdownLabel(item.deadline);
        const isOverdue = !item.completed && getDayDifferenceFromToday(item.deadline) < 0;
        return `
          <div class="item-card ${item.completed ? "completed" : ""}">
            <div class="item-left">
              <button
                type="button"
                class="check-toggle ${item.completed ? "checked" : ""}"
                data-action="toggle-assign"
                data-id="${escapeHTML(item.id)}"
                aria-label="${item.completed ? "Mark assignment pending" : "Mark assignment completed"}"
              >
                ${
                  item.completed
                    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`
                    : ""
                }
              </button>
              <div class="item-body">
                <div class="item-title">${escapeHTML(item.title)}</div>
                <div class="item-meta">
                  <span class="badge badge-purple">${escapeHTML(item.subject)}</span>
                  <span class="badge badge-blue">Due: ${escapeHTML(formatDisplayDate(item.deadline))}</span>
                  <span class="badge ${item.completed ? "badge-green" : isOverdue ? "badge-high" : countdown.tone}">
                    ${item.completed ? "Completed" : isOverdue ? "Overdue" : countdown.text}
                  </span>
                </div>
              </div>
            </div>
            <div class="item-actions">
              <button type="button" class="btn ${item.completed ? "btn-soft" : "btn-success-soft"} btn-sm" data-action="toggle-assign" data-id="${escapeHTML(item.id)}">
                ${item.completed ? "Reopen" : "Complete"}
              </button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-assign" data-id="${escapeHTML(item.id)}">
                Delete
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  async function handleAddAssignment(event) {
    event.preventDefault();
    const title = document.getElementById("assign-title").value.trim();
    const subject = document.getElementById("assign-subject").value.trim();
    const deadline = document.getElementById("assign-deadline").value;

    if (!title || !subject || !deadline) return;

    if (isBackendOnline()) {
      try {
        setLoading(true, "Adding assignment...");
        const res = await window.StudyFlowAPI.post("/assignments", { title, subject, deadline });
        state.assignments.push(res.data);
        event.target.reset();
        document.getElementById("assign-deadline").value = addDaysFromToday(3);
        renderAll();
        showToast("Assignment added to tracker!");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    state.assignments.push({
      id: createId("assign"),
      title,
      subject,
      deadline,
      completed: false
    });

    saveCollection("assignments");
    event.target.reset();
    document.getElementById("assign-deadline").value = addDaysFromToday(3);
    renderAll();
    showToast("Assignment added to tracker!");
  }

  async function toggleAssignment(assignId) {
    const item = state.assignments.find((a) => a.id === assignId);
    if (!item) return;
    const nextCompleted = !item.completed;

    if (isBackendOnline()) {
      try {
        setLoading(true, "Updating assignment...");
        const res = await window.StudyFlowAPI.put(`/assignments/${assignId}`, { completed: nextCompleted });
        state.assignments = state.assignments.map((a) => (a.id === assignId ? res.data : a));
        renderAll();
        showToast(nextCompleted ? "Assignment marked completed!" : "Assignment marked pending.");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    item.completed = nextCompleted;
    saveCollection("assignments");
    renderAll();
    showToast(item.completed ? "Assignment marked completed!" : "Assignment marked pending.");
  }

  async function deleteAssignment(assignId) {
    if (isBackendOnline()) {
      try {
        setLoading(true, "Deleting assignment...");
        await window.StudyFlowAPI.del(`/assignments/${assignId}`);
        state.assignments = state.assignments.filter((a) => a.id !== assignId);
        renderAll();
        showToast("Assignment deleted.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    state.assignments = state.assignments.filter((a) => a.id !== assignId);
    saveCollection("assignments");
    renderAll();
    showToast("Assignment deleted.", "info");
  }

  // ----------------------------------------------------------
  // 10. Exam Planner
  // ----------------------------------------------------------
  function renderExams() {
    const searchQuery = document.getElementById("exam-search").value.trim().toLowerCase();
    const timeFilter = document.getElementById("exam-filter-time").value;

    const upcomingTotal = state.exams.filter((e) => getDayDifferenceFromToday(e.date) >= 0).length;
    document.getElementById("exams-count-caption").textContent =
      `${upcomingTotal} upcoming ${upcomingTotal === 1 ? "exam" : "exams"}`;

    const filtered = state.exams
      .filter((exam) => {
        const diff = getDayDifferenceFromToday(exam.date);
        const matchesTime =
          timeFilter === "all" ||
          (timeFilter === "upcoming" && diff >= 0) ||
          (timeFilter === "past" && diff < 0);
        const matchesSearch =
          !searchQuery ||
          exam.name.toLowerCase().includes(searchQuery) ||
          exam.subject.toLowerCase().includes(searchQuery) ||
          (exam.notes && exam.notes.toLowerCase().includes(searchQuery));
        return matchesTime && matchesSearch;
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    const listEl = document.getElementById("exams-list");
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No exams found for this filter.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((exam) => {
        const countdown = formatCountdownLabel(exam.date);
        return `
          <article class="exam-card">
            <div class="exam-card-top">
              <h4>${escapeHTML(exam.name)}</h4>
              <span class="badge ${countdown.tone}">${escapeHTML(countdown.text)}</span>
            </div>
            <div class="exam-subject">${escapeHTML(exam.subject)}</div>
            ${exam.notes ? `<p class="exam-note">${escapeHTML(exam.notes)}</p>` : ""}
            <div class="exam-footer">
              <span>${escapeHTML(formatDisplayDate(exam.date))}</span>
              <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-exam" data-id="${escapeHTML(exam.id)}">
                Delete
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function handleAddExam(event) {
    event.preventDefault();
    const name = document.getElementById("exam-name").value.trim();
    const subject = document.getElementById("exam-subject").value.trim();
    const date = document.getElementById("exam-date").value;
    const notes = document.getElementById("exam-notes").value.trim();

    if (!name || !subject || !date) return;

    if (isBackendOnline()) {
      try {
        setLoading(true, "Scheduling exam...");
        const res = await window.StudyFlowAPI.post("/exams", { name, subject, date, notes });
        state.exams.push(res.data);
        event.target.reset();
        document.getElementById("exam-date").value = addDaysFromToday(7);
        renderAll();
        showToast("Exam added to planner!");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    state.exams.push({
      id: createId("exam"),
      name,
      subject,
      date,
      notes
    });

    saveCollection("exams");
    event.target.reset();
    document.getElementById("exam-date").value = addDaysFromToday(7);
    renderAll();
    showToast("Exam added to planner!");
  }

  async function deleteExam(examId) {
    if (isBackendOnline()) {
      try {
        setLoading(true, "Removing exam...");
        await window.StudyFlowAPI.del(`/exams/${examId}`);
        state.exams = state.exams.filter((e) => e.id !== examId);
        renderAll();
        showToast("Exam removed.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    state.exams = state.exams.filter((e) => e.id !== examId);
    saveCollection("exams");
    renderAll();
    showToast("Exam removed.", "info");
  }

  // ----------------------------------------------------------
  // 11. Study Notes Section
  // ----------------------------------------------------------
  function populateNoteSubjectFilter() {
    const select = document.getElementById("note-filter-subject");
    const current = select.value;
    const subjects = [...new Set(state.notes.map((n) => n.subject).filter(Boolean))].sort();

    select.innerHTML = `<option value="all">All Subjects</option>` +
      subjects.map((sub) => `<option value="${escapeHTML(sub)}">${escapeHTML(sub)}</option>`).join("");

    if (subjects.includes(current)) {
      select.value = current;
    }
  }

  function renderNotes() {
    populateNoteSubjectFilter();

    const searchQuery = document.getElementById("note-search").value.trim().toLowerCase();
    const subjectFilter = document.getElementById("note-filter-subject").value;

    const filtered = state.notes.filter((note) => {
      const matchesSearch =
        !searchQuery ||
        note.title.toLowerCase().includes(searchQuery) ||
        note.content.toLowerCase().includes(searchQuery) ||
        (note.subject && note.subject.toLowerCase().includes(searchQuery));
      const matchesSubject = subjectFilter === "all" || note.subject === subjectFilter;
      return matchesSearch && matchesSubject;
    });

    document.getElementById("notes-count-caption").textContent =
      `${state.notes.length} ${state.notes.length === 1 ? "note" : "notes"} saved`;

    const gridEl = document.getElementById("notes-grid");
    if (filtered.length === 0) {
      gridEl.innerHTML = `<div class="empty-state">No study notes match your search.</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map(
        (note) => `
        <article class="note-card">
          <div class="exam-card-top">
            <h4>${escapeHTML(note.title)}</h4>
            ${note.subject ? `<span class="badge badge-purple">${escapeHTML(note.subject)}</span>` : ""}
          </div>
          <p class="note-content">${escapeHTML(note.content)}</p>
          <div class="note-footer">
            <span class="note-updated">Updated ${escapeHTML(note.updatedAt ? new Date(note.updatedAt).toLocaleDateString() === "Invalid Date" ? note.updatedAt : new Date(note.updatedAt).toLocaleDateString() : "")}</span>
            <div class="item-actions">
              <button type="button" class="btn btn-soft btn-sm" data-action="edit-note" data-id="${escapeHTML(note.id)}">
                Edit
              </button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-note" data-id="${escapeHTML(note.id)}">
                Delete
              </button>
            </div>
          </div>
        </article>
      `
      )
      .join("");
  }

  async function handleNoteSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("note-edit-id").value;
    const title = document.getElementById("note-title").value.trim();
    const subject = document.getElementById("note-subject").value.trim();
    const content = document.getElementById("note-content").value.trim();

    if (!title || !content) return;

    const todayLabel = formatDisplayDate(addDaysFromToday(0));

    if (isBackendOnline()) {
      try {
        setLoading(true, editId ? "Updating note..." : "Saving note...");
        if (editId) {
          const res = await window.StudyFlowAPI.put(`/notes/${editId}`, { title, subject, content });
          state.notes = state.notes.map((n) => (n.id === editId ? res.data : n));
          cancelNoteEdit();
          showToast("Study note updated!");
        } else {
          const res = await window.StudyFlowAPI.post("/notes", { title, subject, content });
          state.notes.unshift(res.data);
          event.target.reset();
          showToast("Study note saved!");
        }
        renderAll();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (editId) {
      const note = state.notes.find((n) => n.id === editId);
      if (note) {
        note.title = title;
        note.subject = subject;
        note.content = content;
        note.updatedAt = todayLabel;
        showToast("Study note updated!");
      }
      cancelNoteEdit();
    } else {
      state.notes.unshift({
        id: createId("note"),
        title,
        subject,
        content,
        updatedAt: todayLabel
      });
      event.target.reset();
      showToast("Study note saved!");
    }

    saveCollection("notes");
    renderAll();
  }

  function startNoteEdit(noteId) {
    const note = state.notes.find((n) => n.id === noteId);
    if (!note) return;

    document.getElementById("note-edit-id").value = note.id;
    document.getElementById("note-title").value = note.title;
    document.getElementById("note-subject").value = note.subject || "";
    document.getElementById("note-content").value = note.content;

    document.getElementById("note-form-heading").textContent = "Edit Study Note";
    document.getElementById("note-submit-btn").textContent = "Update Note";
    document.getElementById("note-cancel-btn").classList.remove("hidden");
    document.getElementById("note-title").focus();
  }

  function cancelNoteEdit() {
    document.getElementById("note-form").reset();
    document.getElementById("note-edit-id").value = "";
    document.getElementById("note-form-heading").textContent = "Write Study Note";
    document.getElementById("note-submit-btn").textContent = "Save Note";
    document.getElementById("note-cancel-btn").classList.add("hidden");
  }

  async function deleteNote(noteId) {
    if (isBackendOnline()) {
      try {
        setLoading(true, "Deleting study note...");
        await window.StudyFlowAPI.del(`/notes/${noteId}`);
        if (document.getElementById("note-edit-id").value === noteId) cancelNoteEdit();
        state.notes = state.notes.filter((n) => n.id !== noteId);
        renderAll();
        showToast("Study note deleted.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (document.getElementById("note-edit-id").value === noteId) {
      cancelNoteEdit();
    }
    state.notes = state.notes.filter((n) => n.id !== noteId);
    saveCollection("notes");
    renderAll();
    showToast("Study note deleted.", "info");
  }

  // ----------------------------------------------------------
  // 12. Master Render & Event Wiring
  // ----------------------------------------------------------
  function renderAll() {
    renderHeaderDatesAndBadges();
    renderDashboard();
    renderTasks();
    renderTimetable();
    renderAssignments();
    renderExams();
    renderNotes();
    if (window.StudyFlowFeatures) {
      window.StudyFlowFeatures.renderAllFeatures();
    }
  }

  function setDefaultFormDates() {
    document.getElementById("task-date").value = addDaysFromToday(0);
    document.getElementById("assign-deadline").value = addDaysFromToday(3);
    document.getElementById("exam-date").value = addDaysFromToday(7);
  }

  function setupEventListeners() {
    // Sidebar navigation
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchPage(btn.dataset.page));
    });

    // Dashboard shortcut buttons
    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => switchPage(btn.dataset.goto));
    });

    // Quick task header button
    document.getElementById("quick-add-task-btn").addEventListener("click", () => {
      switchPage("tasks");
      document.getElementById("task-title").focus();
    });

    // Mobile sidebar controls
    document.getElementById("open-sidebar-btn").addEventListener("click", openMobileSidebar);
    document.getElementById("close-sidebar-btn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

    // Forms
    document.getElementById("task-form").addEventListener("submit", handleTaskSubmit);
    document.getElementById("task-cancel-btn").addEventListener("click", cancelTaskEdit);
    document.getElementById("timetable-form").addEventListener("submit", handleTimetableSubmit);
    document.getElementById("tt-cancel-btn").addEventListener("click", cancelTimetableEdit);
    document.getElementById("assignment-form").addEventListener("submit", handleAddAssignment);
    document.getElementById("exam-form").addEventListener("submit", handleAddExam);
    document.getElementById("note-form").addEventListener("submit", handleNoteSubmit);
    document.getElementById("note-cancel-btn").addEventListener("click", cancelNoteEdit);

    // Search & filter inputs
    document.getElementById("task-search").addEventListener("input", renderTasks);
    document.getElementById("task-filter-status").addEventListener("change", renderTasks);
    document.getElementById("task-filter-priority").addEventListener("change", renderTasks);

    document.getElementById("tt-search").addEventListener("input", renderTimetable);
    document.getElementById("tt-filter-day").addEventListener("change", renderTimetable);

    document.getElementById("assign-search").addEventListener("input", renderAssignments);
    document.getElementById("assign-filter-status").addEventListener("change", renderAssignments);
    document.getElementById("assign-filter-subject").addEventListener("change", renderAssignments);

    document.getElementById("exam-search").addEventListener("input", renderExams);
    document.getElementById("exam-filter-time").addEventListener("change", renderExams);

    document.getElementById("note-search").addEventListener("input", renderNotes);
    document.getElementById("note-filter-subject").addEventListener("change", renderNotes);

    // Delegated click actions across dynamic lists
    document.querySelector(".content-area").addEventListener("click", (event) => {
      const actionBtn = event.target.closest("[data-action]");
      if (!actionBtn) return;

      const action = actionBtn.dataset.action;
      const id = actionBtn.dataset.id;

      switch (action) {
        case "toggle-task":
          toggleTaskCompletion(id);
          break;
        case "edit-task":
          startTaskEdit(id);
          break;
        case "delete-task":
          deleteTask(id);
          break;
        case "edit-tt":
          startTimetableEdit(id);
          break;
        case "delete-tt":
          deleteTimetableEntry(id);
          break;
        case "toggle-assign":
          toggleAssignment(id);
          break;
        case "delete-assign":
          deleteAssignment(id);
          break;
        case "delete-exam":
          deleteExam(id);
          break;
        case "edit-note":
          startNoteEdit(id);
          break;
        case "delete-note":
          deleteNote(id);
          break;
      }
    });

    // Reset sample data confirmation modal
    const modal = document.getElementById("confirm-modal");
    document.getElementById("reset-demo-btn").addEventListener("click", () => {
      modal.classList.remove("hidden");
    });
    document.getElementById("modal-cancel-btn").addEventListener("click", () => {
      modal.classList.add("hidden");
    });
    document.getElementById("modal-confirm-btn").addEventListener("click", () => {
      modal.classList.add("hidden");
      resetToSampleData();
    });
    modal.addEventListener("click", (event) => {
      if (event.target === modal) modal.classList.add("hidden");
    });
  }

  // ----------------------------------------------------------
  // 13. Initialize App
  // ----------------------------------------------------------
  document.addEventListener("DOMContentLoaded", async () => {
    setDefaultFormDates();
    setupEventListeners();
    if (window.StudyFlowFeatures) {
      window.StudyFlowFeatures.init({
        isBackendOnline,
        showToast,
        setLoading
      });
    }
    await loadAllData();
    renderAll();
  });
})();

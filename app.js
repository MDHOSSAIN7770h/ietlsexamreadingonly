// =============================================================================
// IELTS Reading AI-Based Exam Portal — Core Application Logic
// =============================================================================

(function () {
  "use strict";

  // Application State
  const state = {
    learner: null,
    lectures: [],
    progress: {}, // { [learnerKey]: { [lectureId]: { passed: bool, bestScore: number } } }
    lockouts: {}, // { [learnerKey]: { until: timestamp, lectureTitle: string } }
    memberships: {}, // { [learnerKey]: { name, email, whatsapp, registeredAt, expiresAt, isAdmin } }
    history: [],  // Array of attempt records
    selectedCategory: null,
    selectedLecture: null,
    activeQuiz: null, // { lecture, questions[], index, answers[], timeRemainingSec, startedAt }
    countdownInterval: null,
    quizTimerInterval: null,
  };

  // DOM Helper
  const $ = (id) => document.getElementById(id);

  // Storage Helpers
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getLearnerKey(learner = state.learner) {
    if (!learner) return "";
    const email = (learner.email || "").trim().toLowerCase();
    const wa = (learner.whatsapp || "").replace(/\D+/g, "");
    return `${email}__${wa}`;
  }

  function formatDuration(ms) {
    if (ms <= 0) return "00:00:00";
    const totalSeconds = Math.ceil(ms / 1000);
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function showToast(message, type = "info") {
    const toast = $("toast");
    toast.textContent = message;
    toast.className = `toast ${type === "error" ? "toast-error" : type === "success" ? "toast-success" : ""}`;
    toast.classList.remove("hidden");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add("hidden"), 3500);
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function normalizeYouTubeEmbed(url) {
    if (!url) return "";
    const trimmed = url.trim();
    if (trimmed.includes("/embed/")) return trimmed;
    const ytMatch = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (ytMatch) {
      return `https://www.youtube.com/embed/${ytMatch[1]}`;
    }
    return trimmed;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Initialization
  function init() {
    state.lectures = readStorage(STORAGE_KEYS.LECTURES, null) || structuredClone(DEFAULT_LECTURES);
    state.progress = readStorage(STORAGE_KEYS.PROGRESS, {});
    state.lockouts = readStorage(STORAGE_KEYS.LOCKOUTS, {});
    state.memberships = readStorage(STORAGE_KEYS.MEMBERSHIPS, {});
    state.history = readStorage(STORAGE_KEYS.HISTORY, []);
    state.learner = readStorage(STORAGE_KEYS.LEARNER, null);
    if (state.learner) {
      ensureMembership(state.learner);
    }

    // Ensure starter data saved on first visit
    if (!localStorage.getItem(STORAGE_KEYS.LECTURES)) {
      writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
    }

    bindEvents();
    startLockoutTicker();

    if (state.learner) {
      fillLearnerForm(state.learner);
      updateLearnerChip();
      renderCategories();
      showView("viewCategories");
    } else {
      showView("viewRegister");
    }
  }

  function fillLearnerForm(learner) {
    $("learnerName").value = learner.name || "";
    $("learnerWhatsapp").value = learner.whatsapp || "";
    $("learnerEmail").value = learner.email || "";
  }

  function isAdminUser(learner = state.learner) {
    if (!learner) return false;
    return (learner.email || "").trim().toLowerCase() === ADMIN_AUTH.email.toLowerCase();
  }

  function formatShortDate(ts) {
    if (!ts) return "Unlimited";
    return new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function ensureMembership(learner = state.learner) {
    if (!learner) return null;
    const key = getLearnerKey(learner);
    const adminFlag = isAdminUser(learner);
    const days = EXAM_RULES.defaultValidityDays || 90;
    const existing = state.memberships[key];

    if (existing) {
      existing.name = learner.name || existing.name;
      existing.email = learner.email || existing.email;
      existing.whatsapp = learner.whatsapp || existing.whatsapp;
      if (adminFlag) {
        existing.isAdmin = true;
        existing.expiresAt = null;
      }
      writeStorage(STORAGE_KEYS.MEMBERSHIPS, state.memberships);
      return existing;
    }

    const now = Date.now();
    const record = {
      name: learner.name,
      email: learner.email,
      whatsapp: learner.whatsapp,
      registeredAt: now,
      expiresAt: adminFlag ? null : now + days * 24 * 60 * 60 * 1000,
      isAdmin: adminFlag,
    };
    state.memberships[key] = record;
    writeStorage(STORAGE_KEYS.MEMBERSHIPS, state.memberships);
    return record;
  }

  function getMembershipStatus(learner = state.learner) {
    if (!learner) return null;
    const m = ensureMembership(learner);
    if (!m) return null;
    if (m.isAdmin || isAdminUser(learner) || !m.expiresAt) {
      return { ...m, isAdmin: true, expired: false, daysLeft: Infinity };
    }
    const diffMs = m.expiresAt - Date.now();
    const daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    return { ...m, isAdmin: false, expired: diffMs <= 0, daysLeft };
  }

  function resetMembershipDays(key, days = 90) {
    const m = state.memberships[key];
    if (!m) return;
    if (m.isAdmin || (m.email || "").trim().toLowerCase() === ADMIN_AUTH.email.toLowerCase()) {
      m.isAdmin = true;
      m.expiresAt = null;
    } else {
      const now = Date.now();
      m.registeredAt = now;
      m.expiresAt = now + days * 24 * 60 * 60 * 1000;
    }
    writeStorage(STORAGE_KEYS.MEMBERSHIPS, state.memberships);
    updateLearnerChip();
    renderAdminReports();
    if (window.CloudSync) {
      window.CloudSync.syncAll("full_sync", state, { learnerKey: key });
    }
  }

  function updateLearnerChip() {
    const chip = $("learnerChip");
    const topUserPill = $("topbarUserPill");
    const topUserName = $("topbarUserName");
    const topLoginBtn = $("topbarLoginBtn");
    const topLogoutBtn = $("topbarLogoutBtn");
    const sideMini = $("sidebarValidityMini");
    const valCard = $("homeValidityCard");
    const regPreview = $("regValidityPreview");

    if (state.learner) {
      const ms = getMembershipStatus(state.learner);
      $("learnerChipName").textContent = state.learner.name;
      chip.classList.remove("hidden");
      if (topUserPill && topUserName) {
        topUserName.textContent = state.learner.name;
        topUserPill.classList.remove("hidden");
      }
      if (topLoginBtn) topLoginBtn.classList.add("hidden");
      if (topLogoutBtn) topLogoutBtn.classList.remove("hidden");

      if (ms && sideMini) {
        sideMini.textContent = ms.isAdmin
          ? "Admin • Unlimited Access"
          : ms.expired
          ? `Expired (${formatShortDate(ms.expiresAt)})`
          : `Valid: ${ms.daysLeft}d left`;
      }

      if (ms && valCard) {
        valCard.classList.remove("hidden", "expired", "unlimited");
        $("valRegDate").textContent = formatShortDate(ms.registeredAt);
        $("valExpDate").textContent = ms.isAdmin ? "Unlimited (No Expiry)" : formatShortDate(ms.expiresAt);
        const badge = $("valStatusBadge");
        const expAlert = $("valExpiredAlert");
        if (ms.isAdmin) {
          valCard.classList.add("unlimited");
          badge.className = "badge badge-warning";
          badge.textContent = "ADMIN • UNLIMITED";
          expAlert.classList.add("hidden");
        } else if (ms.expired) {
          valCard.classList.add("expired");
          badge.className = "badge badge-danger";
          badge.textContent = "EXPIRED";
          expAlert.classList.remove("hidden");
        } else {
          badge.className = ms.daysLeft <= 15 ? "badge badge-warning" : "badge badge-success";
          badge.textContent = `ACTIVE • ${ms.daysLeft} Days Left`;
          expAlert.classList.add("hidden");
        }
      }

      if (ms && regPreview) {
        regPreview.classList.remove("hidden");
        regPreview.textContent = ms.isAdmin
          ? `Admin Account: Unlimited Lifetime Access (No Expiry).`
          : `Registered: ${formatShortDate(ms.registeredAt)} • Expiry: ${formatShortDate(ms.expiresAt)} (${ms.expired ? "EXPIRED" : ms.daysLeft + " days left"})`;
      }
    } else {
      chip.classList.add("hidden");
      if (topUserPill) topUserPill.classList.add("hidden");
      if (topLoginBtn) topLoginBtn.classList.remove("hidden");
      if (topLogoutBtn) topLogoutBtn.classList.add("hidden");
      if (valCard) valCard.classList.add("hidden");
      if (regPreview) regPreview.classList.add("hidden");
    }
  }

  function formatQuizTimer(sec) {
    const clamped = Math.max(0, Math.floor(sec));
    const mins = Math.floor(clamped / 60);
    const rem = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function stopQuizTimer() {
    if (state.quizTimerInterval) {
      clearInterval(state.quizTimerInterval);
      state.quizTimerInterval = null;
    }
  }

  function updateQuizTimerBadge(remainingSec) {
    const badge = $("quizTimerBadge");
    if (!badge) return;
    badge.textContent = `⏱ ${formatQuizTimer(remainingSec)}`;
    badge.classList.remove("warning", "critical");
    if (remainingSec <= 30) {
      badge.classList.add("critical");
    } else if (remainingSec <= 60) {
      badge.classList.add("warning");
    }
  }

  function startQuizTimer() {
    stopQuizTimer();
    const quiz = state.activeQuiz;
    if (!quiz) return;
    updateQuizTimerBadge(quiz.timeRemainingSec);
    state.quizTimerInterval = setInterval(() => {
      if (!state.activeQuiz) {
        stopQuizTimer();
        return;
      }
      state.activeQuiz.timeRemainingSec -= 1;
      updateQuizTimerBadge(state.activeQuiz.timeRemainingSec);
      if (state.activeQuiz.timeRemainingSec <= 0) {
        stopQuizTimer();
        showToast("Time is up! Your 5-minute exam has been auto-submitted.", "error");
        finishQuiz(true);
      }
    }, 1000);
  }

  function setActiveSidebarCard(cardId) {
    document.querySelectorAll(".portal-sidebar .nav-btn-card").forEach((b) => b.classList.remove("active"));
    const el = cardId ? $(cardId) : null;
    if (el) el.classList.add("active");
  }

  function showView(viewId) {
    if (viewId !== "viewQuiz") stopQuizTimer();
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const target = $(viewId);
    if (target) target.classList.add("active");
    if (viewId === "viewRegister") setActiveSidebarCard("navHomeBtn");
    else if (viewId === "viewLectures" || viewId === "viewLectureDetail" || viewId === "viewQuiz" || viewId === "viewSubmitted" || viewId === "viewResult") {
      if (state.selectedCategory === "practice") setActiveSidebarCard("navPracticeBtn");
      else if (state.selectedCategory === "additional") setActiveSidebarCard("navAdditionalBtn");
      else if (state.selectedCategory === "model") setActiveSidebarCard("navModelBtn");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    updateLockoutUI();
  }

  // Lockout Logic
  function getActiveLockout(key = getLearnerKey()) {
    if (!key) return null;
    const entry = state.lockouts[key];
    if (!entry) return null;
    if (entry.until <= Date.now()) {
      delete state.lockouts[key];
      writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
      return null;
    }
    return entry;
  }

  function applyThreeHourLockout(lectureTitle) {
    const key = getLearnerKey();
    const until = Date.now() + EXAM_RULES.lockoutHours * 60 * 60 * 1000;
    state.lockouts[key] = {
      until,
      lectureTitle,
      learnerName: state.learner.name,
      email: state.learner.email,
      whatsapp: state.learner.whatsapp,
    };
    writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
    updateLockoutUI();
    if (window.CloudSync) {
      window.CloudSync.syncAll("lockout", state, { learnerKey: key, lockout: state.lockouts[key] });
    }
  }

  function startLockoutTicker() {
    if (state.countdownInterval) clearInterval(state.countdownInterval);
    state.countdownInterval = setInterval(updateLockoutUI, 1000);
  }

  function updateLockoutUI() {
    const lockout = getActiveLockout();
    const timerPill = $("globalLockoutTimer");
    if (lockout) {
      const remaining = formatDuration(lockout.until - Date.now());
      if (timerPill) {
        timerPill.classList.remove("hidden");
        timerPill.textContent = `Exam Retry: ${remaining}`;
      }

      const detailBox = $("detailLockoutBox");
      const beginBtn = $("beginQuizBtn");
      if (detailBox && beginBtn) {
        detailBox.classList.remove("hidden");
        $("detailLockoutTimer").textContent = remaining;
        beginBtn.disabled = true;
      }

      const resultBox = $("resultLockoutBox");
      if (resultBox && !resultBox.classList.contains("hidden")) {
        $("resultLockoutTimer").textContent = remaining;
      }
    } else {
      if (timerPill) timerPill.classList.add("hidden");
      const detailBox = $("detailLockoutBox");
      const beginBtn = $("beginQuizBtn");
      if (detailBox && beginBtn) {
        detailBox.classList.add("hidden");
        beginBtn.disabled = false;
      }
    }
  }

  // Progression Helpers
  function getCategoryLectures(categoryId) {
    return state.lectures
      .filter((l) => l.category === categoryId)
      .sort((a, b) => a.number - b.number);
  }

  function isLecturePassed(lectureId) {
    const lp = state.progress[getLearnerKey()] || {};
    return Boolean(lp[lectureId]?.passed);
  }

  function getLectureBestScore(lectureId) {
    const lp = state.progress[getLearnerKey()] || {};
    return lp[lectureId]?.bestScore ?? null;
  }

  function isLectureUnlocked(lecture, categoryLectures) {
    if (lecture.number === categoryLectures[0]?.number) return true;
    const idx = categoryLectures.findIndex((l) => l.id === lecture.id);
    if (idx <= 0) return true;
    const prev = categoryLectures[idx - 1];
    return isLecturePassed(prev.id);
  }

  // Render Category Selection View
  function renderCategories() {
    const grid = $("categoryGrid");
    grid.innerHTML = "";

    EXAM_CATEGORIES.forEach((cat, idx) => {
      const catLectures = getCategoryLectures(cat.id);
      const passedCount = catLectures.filter((l) => isLecturePassed(l.id)).length;
      const totalQuestions = catLectures.reduce((sum, l) => sum + (l.questions?.length || 0), 0);

      const card = document.createElement("div");
      card.className = "category-card";
      card.innerHTML = `
        <div class="lecture-top">
          <div class="category-number">${idx + 1}</div>
          <span class="badge badge-primary">${escapeHtml(cat.badge)}</span>
        </div>
        <h3>${escapeHtml(cat.name)}</h3>
        <p>${escapeHtml(cat.description)}</p>
        <div class="lecture-meta">
          <span>${catLectures.length} Lectures</span>
          <span>${totalQuestions} MCQs Pool</span>
          <span>${passedCount}/${catLectures.length} Passed</span>
        </div>
        <div class="category-footer">
          <span>Open ${escapeHtml(cat.shortName)} Track</span>
          <span>→</span>
        </div>
      `;
      card.addEventListener("click", () => {
        state.selectedCategory = cat.id;
        renderLectures(cat.id);
        showView("viewLectures");
      });
      grid.appendChild(card);
    });

    renderHistory();
  }

  function renderHistory() {
    const key = getLearnerKey();
    const myAttempts = state.history.filter((h) => h.learnerKey === key).slice(0, 8);
    $("historyCount").textContent = `${myAttempts.length} attempt${myAttempts.length === 1 ? "" : "s"}`;

    const list = $("historyList");
    if (myAttempts.length === 0) {
      list.innerHTML = `<div class="empty-state">No exam attempts recorded yet. Select a track above to begin!</div>`;
      return;
    }

    list.innerHTML = myAttempts
      .map((item) => {
        const dateStr = new Date(item.timestamp).toLocaleString();
        return `
          <div class="history-item">
            <div>
              <strong>${escapeHtml(item.lectureTitle)}</strong>
              <div class="card-subtitle">${escapeHtml(dateStr)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <strong>${item.score}/${item.total} (${item.percent}%)</strong>
              <span class="badge ${item.passed ? "badge-success" : "badge-danger"}">
                ${item.passed ? "PASSED" : "FAILED"}
              </span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Render Lecture List View
  function renderLectures(categoryId) {
    const cat = EXAM_CATEGORIES.find((c) => c.id === categoryId);
    const list = getCategoryLectures(categoryId);
    $("lectureViewEyebrow").textContent = `IELTS READING • ${cat.name.toUpperCase()}`;
    $("lectureViewTitle").textContent = cat.name;

    const container = $("lectureList");
    container.innerHTML = "";

    const lockout = getActiveLockout();

    list.forEach((lecture) => {
      const unlocked = isLectureUnlocked(lecture, list);
      const passed = isLecturePassed(lecture.id);
      const best = getLectureBestScore(lecture.id);
      const bankLen = lecture.questions?.length || 0;

      let statusBadge = `<span class="badge badge-muted">Locked</span>`;
      if (passed) {
        statusBadge = `<span class="badge badge-success">Passed (${best}/5)</span>`;
      } else if (unlocked && lockout) {
        statusBadge = `<span class="badge badge-danger">Blocked (3h)</span>`;
      } else if (unlocked) {
        statusBadge = `<span class="badge badge-primary">Unlocked</span>`;
      }

      const card = document.createElement("div");
      card.className = `lecture-card ${!unlocked ? "locked" : ""} ${passed ? "passed" : ""}`;
      card.innerHTML = `
        <div class="lecture-top">
          <span class="badge badge-muted">Exam ${String(lecture.number).padStart(2, "0")}</span>
          ${statusBadge}
        </div>
        <h3>${escapeHtml(lecture.title)}</h3>
        <p class="card-subtitle">${escapeHtml(lecture.documentSummary || "Watch the video lecture and complete 5 random MCQs.")}</p>
        <div class="lecture-meta">
          <span>Pool: ${bankLen} MCQs</span>
          <span>Quiz: 5 Random (5 Marks)</span>
          <span>Time: ${EXAM_RULES.examTimeMinutes} Min</span>
          <span>Pass: 80% (4/5)</span>
        </div>
        <div style="margin-top:auto;padding-top:8px;">
          <button class="btn ${passed ? "btn-outline" : "btn-primary"} btn-block" ${!unlocked ? "disabled" : ""}>
            ${!unlocked ? "🔒 Pass Previous Exam to Unlock" : passed ? "Watch & Retake Exam" : lockout ? "📺 Watch Video & Read Notes (Exam Locked)" : "Open Video Lecture & Start Exam →"}
          </button>
        </div>
      `;

      const btn = card.querySelector("button");
      if (unlocked) {
        btn.addEventListener("click", () => {
          state.selectedLecture = lecture;
          openLectureDetail(lecture);
        });
      }

      container.appendChild(card);
    });
  }

  // Open Video Lecture Detail Screen
  function openLectureDetail(lecture) {
    const cat = EXAM_CATEGORIES.find((c) => c.id === lecture.category);
    $("detailEyebrow").textContent = `${cat?.name || "Exam"} • Exam ${String(lecture.number).padStart(2, "0")}`;
    $("detailTitle").textContent = lecture.title;
    $("detailSummary").textContent =
      lecture.documentSummary ||
      "Study this lecture video and source document carefully before sitting for the randomized 5-MCQ exam.";
    $("detailBankSize").textContent = `${lecture.questions?.length || 0} MCQs`;

    const embedUrl = normalizeYouTubeEmbed(lecture.videoUrl);
    $("lectureIframe").src = embedUrl;
    $("openVideoExternal").href = lecture.videoUrl || "#";

    const sourceLink = $("openSourceExternal");
    if (lecture.sourceUrl) {
      sourceLink.href = lecture.sourceUrl;
      sourceLink.classList.remove("hidden");
    } else {
      sourceLink.classList.add("hidden");
    }

    showView("viewLectureDetail");
  }

  // Start Randomized 5-MCQ Quiz
  function startQuiz(lecture) {
    const ms = getMembershipStatus(state.learner);
    if (ms && !ms.isAdmin && ms.expired) {
      showToast("Your 90-day access period has expired. Please contact Admin to renew.", "error");
      return;
    }

    const lockout = getActiveLockout();
    if (lockout) {
      showToast(`${EXAM_RULES.lockoutMessage} (${formatDuration(lockout.until - Date.now())})`, "error");
      updateLockoutUI();
      return;
    }

    const pool = lecture.questions || [];
    if (pool.length < 5) {
      showToast("This lecture needs at least 5 MCQs in its question bank.", "error");
      return;
    }

    const picked = shuffleArray(pool).slice(0, EXAM_RULES.questionsPerAttempt);

    // Also shuffle options for each question while updating answer index
    const randomized = picked.map((q) => {
      const indexed = q.options.map((opt, idx) => ({ opt, isCorrect: idx === q.answer }));
      const shuffledOpts = shuffleArray(indexed);
      return {
        ...q,
        options: shuffledOpts.map((x) => x.opt),
        answer: shuffledOpts.findIndex((x) => x.isCorrect),
      };
    });

    state.activeQuiz = {
      lecture,
      questions: randomized,
      index: 0,
      answers: new Array(randomized.length).fill(null),
      timeRemainingSec: EXAM_RULES.examTimeSeconds,
      startedAt: Date.now(),
    };

    // Stop video playback when entering exam
    $("lectureIframe").src = "";

    renderCurrentQuestion();
    showView("viewQuiz");
    startQuizTimer();
  }

  function renderCurrentQuestion() {
    const quiz = state.activeQuiz;
    const q = quiz.questions[quiz.index];
    const total = quiz.questions.length;
    const currentNum = quiz.index + 1;

    $("quizLectureLabel").textContent = `IELTS READING • ${quiz.lecture.title}`;
    $("quizStepHeading").textContent = `Question ${currentNum} of ${total}`;
    $("quizSkillBadge").textContent = q.skill || "Reading";
    $("quizProgressBar").style.width = `${(currentNum / total) * 100}%`;
    $("quizQuestionText").textContent = q.question;

    const optionsEl = $("quizOptions");
    optionsEl.innerHTML = "";
    const letters = ["A", "B", "C", "D"];

    q.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `option-btn ${quiz.answers[quiz.index] === optIdx ? "selected" : ""}`;
      btn.innerHTML = `
        <span class="option-letter">${letters[optIdx] || optIdx + 1}</span>
        <span>${escapeHtml(optText)}</span>
      `;
      btn.addEventListener("click", () => {
        quiz.answers[quiz.index] = optIdx;
        optionsEl.querySelectorAll(".option-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        $("quizNextBtn").disabled = false;
        $("quizHint").textContent = "Answer selected. Click continue to proceed.";
      });
      optionsEl.appendChild(btn);
    });

    const nextBtn = $("quizNextBtn");
    nextBtn.disabled = quiz.answers[quiz.index] === null;
    nextBtn.textContent = currentNum === total ? "SUBMIT" : "Next Question →";
    $("quizHint").textContent = currentNum === total
      ? "Last question! Click SUBMIT to finish your exam."
      : "Select one answer to continue.";
  }

  function finishQuiz(timedOut = false) {
    stopQuizTimer();
    const quiz = state.activeQuiz;
    if (!quiz) return;
    const total = quiz.questions.length;
    const elapsedSec = Math.min(
      EXAM_RULES.examTimeSeconds,
      Math.max(1, Math.round((Date.now() - quiz.startedAt) / 1000))
    );
    let score = 0;

    quiz.questions.forEach((q, idx) => {
      if (quiz.answers[idx] === q.answer) score += EXAM_RULES.marksPerQuestion;
    });

    const percent = Math.round((score / total) * 100);
    const rawPassed = percent >= EXAM_RULES.passPercentage;
    const autoPassThreshold = EXAM_RULES.autoPassAfterConsecutiveFails || 5;

    // Record progress & track consecutive fails per (learner, lecture)
    const key = getLearnerKey();
    if (!state.progress[key]) state.progress[key] = {};
    const prev = state.progress[key][quiz.lecture.id] || { passed: false, bestScore: 0, consecutiveFails: 0, autoPassed: false };

    let consecutiveFails = rawPassed ? 0 : (prev.consecutiveFails || 0) + 1;
    let autoPassed = false;
    let passed = rawPassed;

    if (!rawPassed && consecutiveFails >= autoPassThreshold) {
      passed = true;
      autoPassed = true;
      consecutiveFails = 0;
    }

    state.progress[key][quiz.lecture.id] = {
      passed: prev.passed || passed,
      bestScore: Math.max(prev.bestScore, score),
      consecutiveFails,
      autoPassed: prev.autoPassed || autoPassed,
    };
    writeStorage(STORAGE_KEYS.PROGRESS, state.progress);

    // Record history (with estimated IELTS Band Score & Auto-Pass flag)
    const band = typeof estimateIeltsBand === "function" ? estimateIeltsBand(percent) : "6.0";
    const attemptRecord = {
      learnerKey: key,
      learnerName: state.learner.name,
      email: state.learner.email,
      whatsapp: state.learner.whatsapp,
      lectureId: quiz.lecture.id,
      lectureTitle: quiz.lecture.title,
      score,
      total,
      percent,
      band,
      passed,
      autoPassed,
      consecutiveFails: autoPassed ? autoPassThreshold : consecutiveFails,
      timedOut,
      elapsedSec,
      timestamp: Date.now(),
    };
    state.history.unshift(attemptRecord);
    writeStorage(STORAGE_KEYS.HISTORY, state.history.slice(0, 200));

    if (window.CloudSync) {
      window.CloudSync.syncAll("attempt", state, { learnerKey: key, attempt: attemptRecord });
    }

    // Apply 3-hour lockout ONLY on regular fail (not on 5th-attempt Auto Pass)
    if (!passed) {
      applyThreeHourLockout(quiz.lecture.title);
    } else if (autoPassed && state.lockouts[key]) {
      // Clear any previous lockout so learner can advance immediately
      delete state.lockouts[key];
      writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
      updateLockoutUI();
      showToast("5 consecutive fails reached — AUTO PASS granted & reported to Admin!", "success");
    }

    // Prepare full result view in advance, then show SUBMITTED → VIEW RESULT step first
    renderResultScreen(quiz, score, total, percent, passed, timedOut, elapsedSec, autoPassed, consecutiveFails);
    $("submittedHeading").textContent = timedOut
      ? "Time's Up — Exam Submitted!"
      : "Exam Submitted Successfully!";
    $("submittedMessage").textContent = timedOut
      ? "Your 5-minute exam time ended and your answers were automatically submitted. Click VIEW RESULT below to see your full score and correct answers."
      : "Your answers have been saved. Click VIEW RESULT below to see your full score, pass/fail status, and correct answers.";
    showView("viewSubmitted");
  }

  function renderResultScreen(quiz, score, total, percent, passed, timedOut = false, elapsedSec = 0, autoPassed = false, consecutiveFails = 0) {
    const card = $("resultCard");
    card.className = `card result-card ${passed ? "passed" : "failed"}`;
    $("resultIcon").textContent = autoPassed ? "★" : passed ? "✓" : "✕";
    $("resultHeading").textContent = autoPassed
      ? "AUTO PASS — Proceed to Next Exam"
      : passed
      ? "Congratulations! You Passed This Exam!"
      : timedOut
      ? "Time's Up! Exam Auto-Submitted"
      : "Exam Not Passed";
    const timeNote = ` (Time taken: ${formatQuizTimer(elapsedSec)} / ${EXAM_RULES.examTimeMinutes}:00)`;
    const failLimit = EXAM_RULES.autoPassAfterConsecutiveFails || 5;
    $("resultMessage").textContent = autoPassed
      ? `You scored ${percent}% on attempt #${failLimit}. AUTO PASS has been granted so you can move to the next exam module.${timeNote}`
      : passed
      ? `Great work, ${state.learner.name}! You scored ${percent}% (required: 80%).${timeNote} The next exam is now unlocked.`
      : `${EXAM_RULES.failMessage}${timedOut ? " — 5-minute time limit ended." : ""}${timeNote} • Consecutive Fails: ${consecutiveFails} / ${failLimit}`;

    const band = typeof estimateIeltsBand === "function" ? estimateIeltsBand(percent) : "6.0";
    $("resultScoreText").textContent = `${score} / ${total}`;
    $("resultPercentText").textContent = `${percent}%`;
    if ($("resultBandText")) $("resultBandText").textContent = `Band ${band}`;
    $("resultStatusText").textContent = autoPassed ? "AUTO PASS" : passed ? "PASSED" : "FAILED";
    $("resultStatusText").style.color = autoPassed ? "var(--warning)" : passed ? "var(--success)" : "var(--danger)";

    const autoPassBox = $("resultAutoPassBox");
    if (autoPassBox) {
      autoPassBox.classList.toggle("hidden", !autoPassed);
    }

    const lockoutBox = $("resultLockoutBox");
    const nextExamBtn = $("nextExamBtn");

    if (!passed) {
      lockoutBox.classList.remove("hidden");
      nextExamBtn.classList.add("hidden");
      updateLockoutUI();
    } else {
      lockoutBox.classList.add("hidden");
      const catLectures = getCategoryLectures(quiz.lecture.category);
      const currIdx = catLectures.findIndex((l) => l.id === quiz.lecture.id);
      const nextLecture = currIdx >= 0 ? catLectures[currIdx + 1] : null;
      if (nextLecture) {
        nextExamBtn.textContent = `Go to Exam ${String(nextLecture.number).padStart(2, "0")}: ${nextLecture.title} →`;
        nextExamBtn.classList.remove("hidden");
        nextExamBtn.onclick = () => {
          state.selectedLecture = nextLecture;
          openLectureDetail(nextLecture);
        };
      } else {
        nextExamBtn.classList.add("hidden");
      }
    }

    // Answer review
    const reviewList = $("reviewList");
    reviewList.innerHTML = quiz.questions
      .map((q, idx) => {
        const chosenIdx = quiz.answers[idx];
        const isCorrect = chosenIdx === q.answer;
        return `
          <div class="review-item ${isCorrect ? "correct" : "wrong"}">
            <div class="review-q">Q${idx + 1}. ${escapeHtml(q.question)}</div>
            <div class="review-meta">
              <strong>Your answer:</strong> ${escapeHtml(q.options[chosenIdx] ?? "None")}
              ${!isCorrect ? `<br><strong>Correct answer:</strong> ${escapeHtml(q.options[q.answer])}` : ""}
              ${q.explanation ? `<br><span style="color:#64748b;">${escapeHtml(q.explanation)}</span>` : ""}
            </div>
          </div>
        `;
      })
      .join("");
  }

  // ===========================================================================
  // ADMIN PANEL & AI 50-MCQ GENERATOR (Built-in + Optional Gemini API)
  // ===========================================================================

  function refreshCloudStatusUI() {
    if (!window.CloudSync) return;
    const s = window.CloudSync.getStatusSummary();
    const driveEl = $("cloudDriveStatus");
    const fbEl = $("cloudFirebaseStatus");
    if (driveEl) {
      driveEl.textContent = s.driveConfigured
        ? `Connected${s.lastDriveSync ? " • Synced" : ""}`
        : "Not Configured";
      driveEl.style.color = s.driveConfigured ? "var(--success)" : "var(--text-muted)";
    }
    if (fbEl) {
      fbEl.textContent = s.firebaseConfigured
        ? `${s.firebaseProjectId}`
        : "Not Configured";
      fbEl.style.color = s.firebaseConfigured ? "var(--success)" : "var(--text-muted)";
    }
    if ($("driveScriptUrlInput")) $("driveScriptUrlInput").value = s.driveUrl || "";
    const existingCfg = window.CloudSync.getFirebaseConfig();
    if ($("firebaseConfigInput") && existingCfg) {
      $("firebaseConfigInput").value = JSON.stringify(existingCfg, null, 2);
    }
  }

  // Admin UI gate (client-side SHA-256 check; use Firebase Auth for true server-side enforcement)
  const ADMIN_AUTH = {
    email: "mrahaman27@gmail.com",
    passwordHash: "f1866337682d4bea4e61bcf33f2a2f3d4acd27c32145778ec1c12ade39188611",
    sessionKey: "ielts_portal_admin_session_v1",
  };

  function isAdminAuthenticated() {
    return sessionStorage.getItem(ADMIN_AUTH.sessionKey) === "true";
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    return "";
  }

  function openAdminLoginModal() {
    $("adminLoginError").classList.add("hidden");
    $("adminLoginForm").reset();
    $("adminLoginModal").classList.remove("hidden");
    setTimeout(() => $("adminLoginEmail")?.focus(), 50);
  }

  function closeAdminLoginModal() {
    $("adminLoginModal").classList.add("hidden");
  }

  let pendingAdminTab = "tabReports";

  function openAdminModal(targetTab = "tabReports") {
    pendingAdminTab = targetTab || "tabReports";
    if (!isAdminAuthenticated()) {
      $("adminModal").classList.add("hidden");
      openAdminLoginModal();
      return;
    }
    $("adminModal").classList.remove("hidden");
    $("geminiApiKeyInput").value = localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || "";
    renderAdminReports();
    populateCertAttemptSelect();
    updateCertPreview();
    populateQmLectureSelect();
    renderQmQuestionList();
    renderAdminManageList();
    renderAdminLockoutList();
    refreshCloudStatusUI();

    // Activate requested tab (e.g. tabCertificate when clicked from Home sidebar)
    document.querySelectorAll(".admin-side-nav .tab-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-tab") === pendingAdminTab);
    });
    document.querySelectorAll(".admin-main-body .tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === pendingAdminTab);
    });
  }

  // ===========================================================================
  // ADMIN: CERTIFICATE GENERATOR (PRINT PDF + PNG DOWNLOAD)
  // ===========================================================================

  function generateCertId() {
    const code = Math.floor(100000 + Math.random() * 899999);
    return `IELTS-CERT-${code}`;
  }

  function populateCertAttemptSelect() {
    const sel = $("certAttemptSelect");
    if (!sel) return;
    const passedAttempts = (state.history || []).filter((h) => h.passed);
    sel.innerHTML = `<option value="">-- Enter Manually or Pick a Passed Attempt (${passedAttempts.length}) --</option>` +
      passedAttempts
        .map((h, idx) => `<option value="${idx}">${escapeHtml(h.learnerName)} — ${escapeHtml(h.lectureTitle)} (${h.score}/${h.total}, ${h.percent}%)</option>`)
        .join("");

    if ($("certIssueDate") && !$("certIssueDate").value) {
      $("certIssueDate").value = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    }
    if ($("certIdInput") && !$("certIdInput").value) {
      $("certIdInput").value = generateCertId();
    }
  }

  function updateCertPreview() {
    if (!$("certPreviewName")) return;
    $("certPreviewOrg").textContent = $("certOrgName").value.trim() || "IELTS READING AI EXAM PORTAL";
    $("certPreviewName").textContent = $("certStudentName").value.trim() || "Student Name";
    $("certPreviewExam").textContent = $("certExamTitle").value.trim() || "IELTS Reading Exam";
    $("certPreviewScore").textContent = $("certScoreText").value.trim() || "5 / 5 (100% — PASSED)";
    $("certPreviewDate").textContent = $("certIssueDate").value.trim() || new Date().toLocaleDateString();
    $("certPreviewSignatory").textContent = $("certSignatory").value.trim() || "Authorized Signatory";
    $("certPreviewId").textContent = $("certIdInput").value.trim() || "IELTS-CERT-000001";
  }

  function saveIssuedCertificateRecord() {
    const id = ($("certIdInput")?.value || "").trim().toUpperCase();
    if (!id) return;
    const certs = readStorage(STORAGE_KEYS.CERTIFICATES, {});
    certs[id] = {
      id,
      studentName: $("certStudentName").value.trim() || "Student Name",
      examTitle: $("certExamTitle").value.trim() || "IELTS Reading Exam",
      scoreText: $("certScoreText").value.trim() || "5 / 5 (100% — Band 9.0 — PASSED)",
      orgName: $("certOrgName").value.trim() || "IELTS READING AI EXAM PORTAL",
      signatory: $("certSignatory").value.trim() || "Authorized Signatory",
      issueDate: $("certIssueDate").value.trim() || new Date().toLocaleDateString(),
      issuedAt: Date.now(),
    };
    writeStorage(STORAGE_KEYS.CERTIFICATES, certs);
  }

  function downloadCertificatePng() {
    saveIssuedCertificateRecord();
    const canvas = document.createElement("canvas");
    canvas.width = 1400;
    canvas.height = 960;
    const ctx = canvas.getContext("2d");

    // Outer navy frame
    const bgGrad = ctx.createLinearGradient(0, 0, 1400, 960);
    bgGrad.addColorStop(0, "#0b192c");
    bgGrad.addColorStop(0.5, "#172554");
    bgGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1400, 960);

    // Inner certificate paper
    ctx.fillStyle = "#fcfbf7";
    ctx.fillRect(46, 46, 1308, 868);
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 8;
    ctx.strokeRect(62, 62, 1276, 836);
    ctx.lineWidth = 2;
    ctx.strokeRect(78, 78, 1244, 804);

    // Header
    ctx.fillStyle = "#1e3a8a";
    ctx.font = "bold 28px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText($("certPreviewOrg").textContent, 700, 175);

    ctx.fillStyle = "#b45309";
    ctx.font = "bold 56px Georgia, serif";
    ctx.fillText("CERTIFICATE OF ACHIEVEMENT", 700, 265);

    ctx.fillStyle = "#64748b";
    ctx.font = "italic 28px Georgia, serif";
    ctx.fillText("This certifies that", 700, 345);

    const studentName = $("certPreviewName").textContent;
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 66px Georgia, serif";
    ctx.fillText(studentName, 700, 445);

    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(320, 470);
    ctx.lineTo(1080, 470);
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.font = "26px Arial, sans-serif";
    ctx.fillText("has successfully completed and passed the assessment for", 700, 535);
    ctx.font = "bold 30px Arial, sans-serif";
    ctx.fillText($("certPreviewExam").textContent, 700, 585);
    ctx.fillStyle = "#047857";
    ctx.font = "bold 30px Arial, sans-serif";
    ctx.fillText(`Score Achieved: ${$("certPreviewScore").textContent}`, 700, 640);

    // Gold seal
    ctx.beginPath();
    ctx.arc(700, 755, 62, 0, Math.PI * 2);
    ctx.fillStyle = "#d97706";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#fef3c7";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px Arial, sans-serif";
    ctx.fillText("OFFICIAL", 700, 748);
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText("PASSED", 700, 778);

    // Date & Signature lines
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(190, 765);
    ctx.lineTo(520, 765);
    ctx.moveTo(880, 765);
    ctx.lineTo(1210, 765);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText($("certPreviewDate").textContent, 355, 800);
    ctx.fillText($("certPreviewSignatory").textContent, 1045, 800);
    ctx.fillStyle = "#64748b";
    ctx.font = "18px Arial, sans-serif";
    ctx.fillText("DATE OF ISSUE", 355, 830);
    ctx.fillText("AUTHORIZED SIGNATURE", 1045, 830);

    ctx.font = "18px Arial, sans-serif";
    ctx.fillText(`Certificate ID: ${$("certPreviewId").textContent}`, 700, 868);

    const link = document.createElement("a");
    link.download = `IELTS_Certificate_${studentName.replace(/[^A-Za-z0-9]+/g, "_")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Certificate PNG downloaded!", "success");
  }

  // ===========================================================================
  // ADMIN: ALL EXAM RESULTS, USER SUMMARY REPORTS & CSV EXPORT
  // ===========================================================================

  function getFilteredHistory() {
    const query = ($("reportSearchInput")?.value || "").trim().toLowerCase();
    const statusFilter = $("reportStatusFilter")?.value || "all";
    const catFilter = $("reportCategoryFilter")?.value || "all";

    return state.history.filter((h) => {
      if (statusFilter === "passed" && (!h.passed || h.autoPassed)) return false;
      if (statusFilter === "autopass" && !h.autoPassed) return false;
      if (statusFilter === "failed" && h.passed) return false;
      if (statusFilter === "timeout" && !h.timedOut) return false;

      if (catFilter !== "all") {
        const lecture = state.lectures.find((l) => l.id === h.lectureId);
        if (lecture && lecture.category !== catFilter) return false;
      }

      if (query) {
        const hay = `${h.learnerName || ""} ${h.email || ""} ${h.whatsapp || ""} ${h.lectureTitle || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  function renderAdminReports() {
    const all = state.history || [];
    const filtered = getFilteredHistory();

    // Build unique user map across history + current learner + lockouts
    const userMap = new Map();
    const ensureUser = (key, name, whatsapp, email) => {
      if (!key) return null;
      if (!userMap.has(key)) {
        userMap.set(key, {
          key,
          name: name || "Unknown",
          whatsapp: whatsapp || "-",
          email: email || "-",
          attempts: 0,
          passed: 0,
          failed: 0,
          percentSum: 0,
        });
      }
      return userMap.get(key);
    };

    if (state.learner) {
      ensureUser(getLearnerKey(), state.learner.name, state.learner.whatsapp, state.learner.email);
    }
    Object.keys(state.memberships || {}).forEach((k) => {
      const m = state.memberships[k];
      ensureUser(k, m.name, m.whatsapp, m.email);
    });
    all.forEach((h) => {
      const u = ensureUser(h.learnerKey, h.learnerName, h.whatsapp, h.email);
      if (!u) return;
      u.attempts += 1;
      if (h.passed) u.passed += 1;
      else u.failed += 1;
      u.percentSum += Number(h.percent || 0);
    });

    const activeLockoutKeys = Object.keys(state.lockouts).filter((k) => state.lockouts[k]?.until > Date.now());
    const totalAttempts = all.length;
    const totalPassed = all.filter((h) => h.passed).length;
    const passRate = totalAttempts ? Math.round((totalPassed / totalAttempts) * 100) : 0;
    const avgScore = totalAttempts
      ? (all.reduce((s, h) => s + Number(h.score || 0), 0) / totalAttempts).toFixed(1)
      : "0.0";

    if ($("kpiTotalUsers")) $("kpiTotalUsers").textContent = String(userMap.size);
    if ($("kpiTotalAttempts")) $("kpiTotalAttempts").textContent = String(totalAttempts);
    if ($("kpiPassRate")) $("kpiPassRate").textContent = `${passRate}%`;
    if ($("kpiAvgScore")) $("kpiAvgScore").textContent = `${avgScore} / 5`;
    if ($("kpiBlockedUsers")) $("kpiBlockedUsers").textContent = String(activeLockoutKeys.length);

    // User Summary Table
    const userBody = $("userSummaryTableBody");
    if (userBody) {
      const users = Array.from(userMap.values());
      if (users.length === 0) {
        userBody.innerHTML = `<tr><td colspan="10" style="text-align:center;color:var(--text-muted);padding:18px;">No learners recorded yet.</td></tr>`;
      } else {
        userBody.innerHTML = users
          .map((u) => {
            const avgPct = u.attempts ? Math.round(u.percentSum / u.attempts) : 0;
            const locked = Boolean(state.lockouts[u.key]?.until > Date.now());
            const m = state.memberships[u.key] || null;
            const isAdm = m?.isAdmin || (u.email || "").toLowerCase() === ADMIN_AUTH.email.toLowerCase();
            const isExp = !isAdm && m?.expiresAt && m.expiresAt <= Date.now();
            const regText = m?.registeredAt ? formatShortDate(m.registeredAt) : "-";
            const expText = isAdm ? "Unlimited" : m?.expiresAt ? formatShortDate(m.expiresAt) : "-";
            return `
              <tr>
                <td><strong>${escapeHtml(u.name)}</strong></td>
                <td>${escapeHtml(u.whatsapp)}</td>
                <td>${escapeHtml(u.email)}</td>
                <td>${u.attempts}</td>
                <td style="color:var(--success);font-weight:700;">${u.passed}</td>
                <td style="color:var(--danger);font-weight:700;">${u.failed}</td>
                <td>${avgPct}%</td>
                <td style="white-space:nowrap;font-size:12px;">Reg: ${escapeHtml(regText)}<br>Exp: <strong>${escapeHtml(expText)}</strong></td>
                <td>${
                  isAdm
                    ? `<span class="badge badge-warning">Admin • Lifetime</span>`
                    : isExp
                    ? `<span class="badge badge-danger">Expired</span>`
                    : locked
                    ? `<span class="badge badge-danger">Blocked (3h)</span>`
                    : `<span class="badge badge-success">Active</span>`
                }</td>
                <td style="white-space:nowrap;">
                  ${
                    isAdm
                      ? `<span class="badge badge-muted">No Limit</span>`
                      : `<button class="btn btn-primary btn-sm" style="padding:4px 8px;font-size:12px;" data-reset-90="${escapeHtml(u.key)}">+90d</button>
                         <button class="btn btn-outline btn-sm" style="padding:4px 8px;font-size:12px;" data-reset-custom="${escapeHtml(u.key)}">Set</button>`
                  }
                </td>
              </tr>
            `;
          })
          .join("");

        userBody.querySelectorAll("[data-reset-90]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const k = btn.getAttribute("data-reset-90");
            resetMembershipDays(k, 90);
            showToast("User validity reset to 90 days from today!", "success");
          });
        });

        userBody.querySelectorAll("[data-reset-custom]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const k = btn.getAttribute("data-reset-custom");
            const input = prompt("Enter number of valid usage days from today (e.g. 30, 60, 90, 180, 365):", "90");
            if (!input) return;
            const d = Math.max(1, Math.min(3650, parseInt(input, 10) || 90));
            resetMembershipDays(k, d);
            showToast(`User validity reset to ${d} days from today!`, "success");
          });
        });
      }
    }

    // All Exam Results Log Table
    const resBody = $("allResultsTableBody");
    if (resBody) {
      if (filtered.length === 0) {
        resBody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:18px;">No exam attempts match your current filters.</td></tr>`;
      } else {
        resBody.innerHTML = filtered
          .map((h) => {
            const dt = new Date(h.timestamp).toLocaleString();
            const used = h.elapsedSec ? `${formatQuizTimer(h.elapsedSec)} / ${EXAM_RULES.examTimeMinutes}:00` : "-";
            return `
              <tr>
                <td style="white-space:nowrap;">${escapeHtml(dt)}</td>
                <td><strong>${escapeHtml(h.learnerName || "")}</strong></td>
                <td>${escapeHtml(h.whatsapp || "")}<br><span style="color:var(--text-muted);font-size:12px;">${escapeHtml(h.email || "")}</span></td>
                <td>${escapeHtml(h.lectureTitle || "")}</td>
                <td><strong>${h.score}/${h.total}</strong> (${h.percent}%)</td>
                <td style="white-space:nowrap;">${escapeHtml(used)}${h.timedOut ? ` <span class="badge badge-warning">Timeout</span>` : ""}</td>
                <td><span class="badge ${h.autoPassed ? "badge-warning" : h.passed ? "badge-success" : "badge-danger"}">${h.autoPassed ? "AUTO PASS (5 FAILS)" : h.passed ? "PASSED" : "FAILED"}</span></td>
              </tr>
            `;
          })
          .join("");
      }
    }
  }

  function exportResultsCsv() {
    const rows = getFilteredHistory();
    if (!rows.length) {
      showToast("No exam results to export.", "error");
      return;
    }
    const headers = ["Timestamp", "Learner Name", "WhatsApp", "Email", "Lecture Title", "Score", "Total", "Percent", "Result", "Time Used (s)", "Timed Out"];
    const csvEscape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const lines = [
      headers.join(","),
      ...rows.map((h) =>
        [
          new Date(h.timestamp).toISOString(),
          h.learnerName,
          h.whatsapp,
          h.email,
          h.lectureTitle,
          h.score,
          h.total,
          h.percent,
          h.autoPassed ? "AUTO PASS (5 FAILS)" : h.passed ? "PASSED" : "FAILED",
          h.elapsedSec ?? "",
          h.timedOut ? "YES" : "NO",
        ]
          .map(csvEscape)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ielts_exam_results_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("CSV report exported!", "success");
  }

  // ===========================================================================
  // ADMIN: MANUAL & BULK QUESTION MAKER
  // ===========================================================================

  function populateQmLectureSelect() {
    const sel = $("qmLectureSelect");
    if (!sel) return;
    const prevVal = sel.value;
    sel.innerHTML = state.lectures
      .map((l) => {
        const cat = EXAM_CATEGORIES.find((c) => c.id === l.category);
        return `<option value="${escapeHtml(l.id)}">[${escapeHtml(cat?.shortName || l.category)} #${String(l.number).padStart(2, "0")}] ${escapeHtml(l.title)}</option>`;
      })
      .join("");
    if (prevVal && state.lectures.some((l) => l.id === prevVal)) {
      sel.value = prevVal;
    }
  }

  function renderQmQuestionList() {
    const sel = $("qmLectureSelect");
    const listEl = $("qmQuestionList");
    const pillEl = $("qmBankCountPill");
    if (!sel || !listEl) return;

    const lecture = state.lectures.find((l) => l.id === sel.value) || state.lectures[0];
    if (!lecture) {
      listEl.innerHTML = `<div class="empty-state">No lectures available.</div>`;
      if (pillEl) pillEl.textContent = "0 MCQs";
      return;
    }

    const totalCount = lecture.questions?.length || 0;
    if (pillEl) pillEl.textContent = `${totalCount} MCQs in selected lecture`;

    const query = ($("qmSearchInput")?.value || "").trim().toLowerCase();
    const letters = ["A", "B", "C", "D"];
    const items = (lecture.questions || [])
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => !query || `${q.question} ${q.skill || ""} ${(q.options || []).join(" ")}`.toLowerCase().includes(query));

    if (items.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No questions match your filter.</div>`;
      return;
    }

    listEl.innerHTML = items
      .map(
        ({ q, idx }) => `
          <div class="manage-item" style="align-items:flex-start;">
            <div style="flex:1;min-width:220px;">
              <strong>Q${idx + 1}.</strong> ${escapeHtml(q.question)}
              <div class="card-subtitle" style="margin-top:4px;">
                Answer: <strong>${letters[q.answer] || "A"}</strong> (${escapeHtml(q.options?.[q.answer] || "")}) •
                <span class="badge badge-muted">${escapeHtml(q.skill || "Reading")}</span>
              </div>
            </div>
            <button class="btn btn-danger btn-sm" data-qm-del="${idx}">Delete</button>
          </div>
        `
      )
      .join("");

    listEl.querySelectorAll("[data-qm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-qm-del"));
        lecture.questions.splice(idx, 1);
        writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
        if (window.CloudSync) window.CloudSync.syncAll("lectures", state, { learnerKey: getLearnerKey() });
        renderQmQuestionList();
        renderAdminManageList();
        if (state.learner) renderCategories();
        showToast("Question removed from bank.");
      });
    });
  }

  function closeAdminModal() {
    $("adminModal").classList.add("hidden");
  }

  function renderAdminManageList() {
    const el = $("adminLectureTable");
    el.innerHTML = state.lectures
      .map((l) => {
        const cat = EXAM_CATEGORIES.find((c) => c.id === l.category);
        const isDefault = DEFAULT_LECTURES.some((d) => d.id === l.id);
        return `
          <div class="manage-item">
            <div>
              <strong>[${escapeHtml(cat?.shortName || l.category)} • #${String(l.number).padStart(2, "0")}]</strong>
              ${escapeHtml(l.title)}
              <div class="card-subtitle">${l.questions?.length || 0} MCQs in pool • ${escapeHtml(l.videoUrl)}</div>
            </div>
            <div style="display:flex;gap:8px;">
              ${!isDefault ? `<button class="btn btn-danger btn-sm" data-delete-lecture="${escapeHtml(l.id)}">Delete</button>` : `<span class="badge badge-muted">Default</span>`}
            </div>
          </div>
        `;
      })
      .join("");

    el.querySelectorAll("[data-delete-lecture]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-lecture");
        state.lectures = state.lectures.filter((l) => l.id !== id);
        writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
        renderAdminManageList();
        renderCategories();
        showToast("Lecture deleted.");
      });
    });
  }

  function renderAdminLockoutList() {
    const el = $("adminLockoutList");
    const keys = Object.keys(state.lockouts).filter((k) => state.lockouts[k]?.until > Date.now());
    if (keys.length === 0) {
      el.innerHTML = `<div class="empty-state">No users are currently blocked.</div>`;
      return;
    }

    el.innerHTML = keys
      .map((k) => {
        const entry = state.lockouts[k];
        return `
          <div class="manage-item">
            <div>
              <strong>${escapeHtml(entry.learnerName || k)}</strong> (${escapeHtml(entry.email || "")})
              <div class="card-subtitle">Blocked until ${new Date(entry.until).toLocaleTimeString()} • ${formatDuration(entry.until - Date.now())} remaining</div>
            </div>
            <button class="btn btn-outline btn-sm" data-unblock="${escapeHtml(k)}">Unblock</button>
          </div>
        `;
      })
      .join("");

    el.querySelectorAll("[data-unblock]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-unblock");
        delete state.lockouts[key];
        writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
        renderAdminLockoutList();
        updateLockoutUI();
        showToast("User unblocked.", "success");
      });
    });
  }

  // Smart Built-in MCQ Generator from Document Text, URL & Special Note (no API key needed)
  function generateLocalMcqs(title, sourceUrl, docText, count = 50, specialNote = "") {
    const cleanText = (docText || "").replace(/\s+/g, " ").trim();
    const noteText = (specialNote || "").trim();
    const sentences = cleanText
      ? cleanText.split(/(?<=[.!?])\s+/).filter((s) => s.length > 30 && s.length < 240)
      : [];

    // Extract candidate academic words (6+ chars, alphabetic)
    const stopWords = new Set(["there", "their", "which", "about", "would", "could", "should", "these", "those", "because", "through", "between", "within", "during", "before", "after", "while", "where", "other", "using", "being", "having"]);
    const wordFreq = {};
    const words = cleanText.match(/\b[A-Za-z]{6,}\b/g) || [];
    words.forEach((w) => {
      const lw = w.toLowerCase();
      if (!stopWords.has(lw)) {
        wordFreq[lw] = (wordFreq[lw] || 0) + 1;
      }
    });
    const vocab = Object.keys(wordFreq).sort((a, b) => wordFreq[b] - wordFreq[a]);

    const seedItems = [];

    // Generate fill-in-the-blank (cloze) MCQs from real document sentences
    sentences.forEach((sent, idx) => {
      if (seedItems.length >= Math.min(count, 25)) return;
      const candidateWords = sent.match(/\b[A-Za-z]{6,}\b/g)?.filter((w) => !stopWords.has(w.toLowerCase())) || [];
      if (candidateWords.length === 0) return;

      const targetWord = candidateWords[idx % candidateWords.length];
      const blanked = sent.replace(new RegExp(`\\b${targetWord}\\b`), "__________");

      const distractors = vocab
        .filter((w) => w.toLowerCase() !== targetWord.toLowerCase())
        .slice(idx % Math.max(1, vocab.length - 6));

      while (distractors.length < 3) {
        const fallback = ["alternative", "process", "evidence", "impact", "strategy", "research"];
        const next = fallback[distractors.length % fallback.length];
        if (!distractors.includes(next) && next !== targetWord.toLowerCase()) distractors.push(next);
      }

      const rawOptions = [targetWord, distractors[0], distractors[1], distractors[2]];
      const shift = idx % 4;
      const options = rawOptions.map((_, i) => rawOptions[(i + 4 - shift) % 4]);

      seedItems.push({
        q: `Complete the sentence based on "${title}": "${blanked}"`,
        options,
        answer: shift,
        skill: "Sentence Completion",
        explanation: `From provided document: "${sent}"`,
      });
    });

    // Generate URL / topic awareness question
    if (sourceUrl) {
      seedItems.unshift({
        q: `Which reading source URL is linked to "${title}"?`,
        options: [sourceUrl, "https://example.org/unrelated-page", "https://example.net/archive-1990", "https://example.edu/math-notes"],
        answer: 0,
        skill: "Source Reference",
        explanation: `Study material URL configured by Admin: ${sourceUrl}`,
      });
    }

    const baseBank = buildFiftyMcqBank(
      seedItems,
      title,
      `Generated from ${cleanText ? "uploaded/pasted document" : "lecture topic"}${sourceUrl ? " and URL" : ""}${noteText ? ` | Special Note: ${noteText}` : ""}.`
    );

    // Ensure requested count
    while (baseBank.length < count) {
      const clone = baseBank[baseBank.length % Math.max(1, baseBank.length)];
      baseBank.push({
        ...clone,
        id: `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_ext_${baseBank.length + 1}`,
        question: `${clone.question} (Set ${Math.floor(baseBank.length / 50) + 1})`,
      });
    }

    return baseBank.slice(0, count);
  }

  // Optional Gemini API Generator
  async function generateGeminiMcqs(apiKey, title, sourceUrl, docText, count = 50, specialNote = "") {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const noteBlock = (specialNote || "").trim()
      ? `\nHIGH-PRIORITY SPECIAL ADMIN INSTRUCTIONS (MUST FOLLOW STRICTLY):\n${specialNote.trim()}\n`
      : "";
    const prompt = `Generate exactly ${count} IELTS Reading multiple-choice questions (MCQs) in valid JSON array format ONLY (no markdown, no explanation outside JSON).
Lecture Title: ${title}
Source URL: ${sourceUrl || "N/A"}${noteBlock}
Reference Content / Document:
${(docText || "Standard IELTS Academic Reading strategies: skimming, scanning, True/False/Not Given, matching headings, inference, paraphrasing.").slice(0, 12000)}

Each object in the JSON array MUST have:
- "q": string (the question)
- "options": array of exactly 4 strings
- "answer": integer 0, 1, 2, or 3 (index of the correct option)
- "skill": string (e.g. "Detail", "Inference", "T/F/NG", "Vocabulary", "Main Idea")
- "explanation": string (brief 1-sentence reason)`;

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7 },
      }),
    });

    if (!resp.ok) {
      throw new Error(`Gemini API returned status ${resp.status}`);
    }

    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("Gemini did not return a JSON array.");

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed) || parsed.length < 5) {
      throw new Error("Gemini returned too few valid questions.");
    }

    return parsed.slice(0, count).map((item, idx) => ({
      id: `ai_${Date.now()}_${idx + 1}`,
      question: String(item.q || `Question ${idx + 1}`),
      options: Array.isArray(item.options) && item.options.length === 4 ? item.options.map(String) : ["Option A", "Option B", "Option C", "Option D"],
      answer: Number.isInteger(item.answer) && item.answer >= 0 && item.answer <= 3 ? item.answer : 0,
      skill: String(item.skill || "AI Reading MCQ"),
      explanation: String(item.explanation || ""),
    }));
  }

  // Event Binding
  function bindEvents() {
    // Multi-Module Top Bar Pills (WRITING, READING, SPEAKING, LISTENING, PHONETICS)
    document.querySelectorAll("[data-module]").forEach((pill) => {
      pill.addEventListener("click", () => {
        const mod = pill.getAttribute("data-module");
        document.querySelectorAll("[data-module]").forEach((p) => p.classList.remove("mod-pill-active"));
        pill.classList.add("mod-pill-active");

        if (!state.learner) {
          showToast("Please register (Name, WhatsApp & Email) first to open this module.", "error");
          showView("viewRegister");
          return;
        }
        if (mod === "reading") {
          renderCategories();
          showView("viewCategories");
          setActiveSidebarCard("navHomeBtn");
        } else {
          state.selectedCategory = mod;
          renderLectures(mod);
          showView("viewLectures");
          setActiveSidebarCard(null);
        }
      });
    });

    // Public Certificate Verification Page
    if ($("openVerifyCertBtn")) {
      $("openVerifyCertBtn").addEventListener("click", () => {
        $("verifyCertOutput").classList.add("hidden");
        showView("viewVerifyCert");
        setActiveSidebarCard("openVerifyCertBtn");
      });
    }
    if ($("backFromVerifyBtn")) {
      $("backFromVerifyBtn").addEventListener("click", () => {
        if (state.learner) {
          renderCategories();
          showView("viewCategories");
        } else {
          showView("viewRegister");
        }
      });
    }
    if ($("verifyCertForm")) {
      $("verifyCertForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const rawId = ($("verifyCertInput").value || "").trim().toUpperCase();
        const out = $("verifyCertOutput");
        const certs = readStorage(STORAGE_KEYS.CERTIFICATES, {});
        const found = certs[rawId];
        out.classList.remove("hidden");
        if (found) {
          out.innerHTML = `
            <div class="gen-status success" style="font-size:18px;padding:18px 20px;">
              ✅ <strong>VERIFIED AUTHENTIC CERTIFICATE</strong><br>
              <div style="margin-top:8px;color:#0f172a;font-weight:500;">
                <strong>Certificate ID:</strong> ${escapeHtml(found.id)}<br>
                <strong>Student Name:</strong> ${escapeHtml(found.studentName)}<br>
                <strong>Exam / Course:</strong> ${escapeHtml(found.examTitle)}<br>
                <strong>Score &amp; Band:</strong> ${escapeHtml(found.scoreText)}<br>
                <strong>Issued On:</strong> ${escapeHtml(found.issueDate)}<br>
                <strong>Authorized By:</strong> ${escapeHtml(found.signatory)}
              </div>
            </div>
          `;
        } else {
          out.innerHTML = `
            <div class="gen-status error" style="font-size:17px;padding:16px 18px;">
              ✕ No official certificate found for ID "<strong>${escapeHtml(rawId)}</strong>".<br>
              <span style="font-weight:400;">Please double-check the Certificate ID issued by the Admin Panel.</span>
            </div>
          `;
        }
      });
    }

    // Left Sidebar: Cambridge Series Test (Books 21 → 1, 4 sets each)
    if ($("navCambridgeBtn")) {
      $("navCambridgeBtn").addEventListener("click", () => {
        renderCambridgeSeries("");
        showView("viewCambridge");
        setActiveSidebarCard("navCambridgeBtn");
      });
    }
    if ($("backFromCambridgeBtn")) {
      $("backFromCambridgeBtn").addEventListener("click", () => {
        if (state.learner) {
          renderCategories();
          showView("viewCategories");
        } else {
          showView("viewRegister");
        }
      });
    }
    if ($("camSearchInput")) {
      $("camSearchInput").addEventListener("input", (e) => renderCambridgeSeries(e.target.value));
    }
    if ($("closeCamModalBtn")) {
      $("closeCamModalBtn").addEventListener("click", () => $("camModal").classList.add("hidden"));
    }
    if ($("camModal")) {
      $("camModal").addEventListener("click", (e) => {
        if (e.target === $("camModal")) $("camModal").classList.add("hidden");
      });
    }
    if ($("cbtExitBtn")) {
      $("cbtExitBtn").addEventListener("click", exitCambridgeCbt);
    }
    if ($("cbtGlossaryBtn")) {
      $("cbtGlossaryBtn").addEventListener("click", () => {
        if (activeCamTest) openCamGlossaryModal(activeCamTest);
      });
    }
    if ($("cbtPrevBtn")) {
      $("cbtPrevBtn").addEventListener("click", () => {
        if (activeCamIndex > 0) jumpToCamQuestion(activeCamIndex - 1);
      });
    }
    if ($("cbtNextBtn")) {
      $("cbtNextBtn").addEventListener("click", () => {
        if (activeCamTest && activeCamIndex < activeCamTest.questions.length - 1) {
          jumpToCamQuestion(activeCamIndex + 1);
        }
      });
    }
    if ($("cbtHandInBtn")) {
      $("cbtHandInBtn").addEventListener("click", () => handInCambridgeCbt(false));
    }

    // Left Sidebar Innovative Button Card Navigation
    const openTrackFromSidebar = (catId, btnId) => {
      if (!state.learner) {
        showToast("Please enter your Name, WhatsApp & Email first and click START EXAM.", "error");
        showView("viewRegister");
        return;
      }
      state.selectedCategory = catId;
      renderLectures(catId);
      showView("viewLectures");
      setActiveSidebarCard(btnId);
    };

    if ($("navHomeBtn")) {
      $("navHomeBtn").addEventListener("click", () => {
        if (state.learner) {
          renderCategories();
          showView("viewCategories");
          setActiveSidebarCard("navHomeBtn");
        } else {
          showView("viewRegister");
        }
      });
    }
    if ($("navPracticeBtn")) {
      $("navPracticeBtn").addEventListener("click", () => openTrackFromSidebar("practice", "navPracticeBtn"));
    }
    if ($("navAdditionalBtn")) {
      $("navAdditionalBtn").addEventListener("click", () => openTrackFromSidebar("additional", "navAdditionalBtn"));
    }
    if ($("navModelBtn")) {
      $("navModelBtn").addEventListener("click", () => openTrackFromSidebar("model", "navModelBtn"));
    }

    $("brandHome").addEventListener("click", () => {
      if (state.learner) {
        renderCategories();
        showView("viewCategories");
      } else {
        showView("viewRegister");
      }
    });

    $("registerForm").addEventListener("submit", (e) => {
      e.preventDefault();
      // Anti-bot honeypot & instant-submit check
      const trap = ($("botWebsiteTrap")?.value || "").trim();
      if (trap) {
        showToast("Bot submission blocked.", "error");
        return;
      }
      if (Date.now() - pageLoadedAt < 1200) {
        showToast("Please take a moment before submitting.", "error");
        return;
      }
      const name = $("learnerName").value.trim();
      const whatsapp = $("learnerWhatsapp").value.trim();
      const email = $("learnerEmail").value.trim();
      if (!name || !whatsapp || !email) {
        showToast("Please fill in Name, WhatsApp Number, and Email.", "error");
        return;
      }

      state.learner = { name, whatsapp, email };
      writeStorage(STORAGE_KEYS.LEARNER, state.learner);
      ensureMembership(state.learner);
      updateLearnerChip();
      renderCategories();
      showView("viewCategories");
      showToast(`Welcome, ${name}! Select your exam mode.`, "success");
      if (window.CloudSync) {
        window.CloudSync.syncAll("register", state, { learnerKey: getLearnerKey() });
      }
    });

    $("switchUserBtn").addEventListener("click", () => {
      showView("viewRegister");
    });

    if ($("topbarLoginBtn")) {
      $("topbarLoginBtn").addEventListener("click", () => {
        showView("viewRegister");
        setTimeout(() => $("learnerName")?.focus(), 80);
      });
    }

    if ($("topbarLogoutBtn")) {
      $("topbarLogoutBtn").addEventListener("click", () => {
        stopQuizTimer();
        state.learner = null;
        state.activeQuiz = null;
        localStorage.removeItem(STORAGE_KEYS.LEARNER);
        sessionStorage.removeItem(ADMIN_AUTH.sessionKey);
        closeAdminModal();
        $("registerForm")?.reset();
        updateLearnerChip();
        showView("viewRegister");
        showToast("Logged out successfully.", "success");
      });
    }

    $("backToRegisterBtn").addEventListener("click", () => showView("viewRegister"));
    $("backToCategoriesBtn").addEventListener("click", () => {
      renderCategories();
      showView("viewCategories");
    });
    $("backToLecturesBtn").addEventListener("click", () => {
      $("lectureIframe").src = "";
      renderLectures(state.selectedCategory);
      showView("viewLectures");
    });

    $("beginQuizBtn").addEventListener("click", () => {
      if (state.selectedLecture) startQuiz(state.selectedLecture);
    });

    $("quizNextBtn").addEventListener("click", () => {
      const quiz = state.activeQuiz;
      if (!quiz) return;
      if (quiz.answers[quiz.index] === null) return;
      if (quiz.index < quiz.questions.length - 1) {
        quiz.index++;
        renderCurrentQuestion();
      } else {
        finishQuiz();
      }
    });

    $("viewResultBtn").addEventListener("click", () => {
      showView("viewResult");
    });

    $("resultBackToLecturesBtn").addEventListener("click", () => {
      renderLectures(state.selectedCategory);
      showView("viewLectures");
    });

    $("resultBackToModesBtn").addEventListener("click", () => {
      renderCategories();
      showView("viewCategories");
    });

    // Admin Login Gate Events
    $("closeAdminLoginBtn").addEventListener("click", closeAdminLoginModal);
    $("adminLoginModal").addEventListener("click", (e) => {
      if (e.target === $("adminLoginModal")) closeAdminLoginModal();
    });
    $("adminLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = ($("adminLoginEmail").value || "").trim().toLowerCase();
      const password = $("adminLoginPassword").value || "";
      const errBox = $("adminLoginError");

      const hash = await sha256Hex(password);
      if (email === ADMIN_AUTH.email.toLowerCase() && hash === ADMIN_AUTH.passwordHash) {
        sessionStorage.setItem(ADMIN_AUTH.sessionKey, "true");
        errBox.classList.add("hidden");
        closeAdminLoginModal();
        showToast("Admin signed in successfully.", "success");
        openAdminModal(pendingAdminTab);
      } else {
        errBox.textContent = "Invalid admin email or password.";
        errBox.classList.remove("hidden");
      }
    });

    // Admin Modal & Password-Protected Certificate Button
    $("openAdminBtn").addEventListener("click", () => openAdminModal("tabReports"));
    if ($("openCertBtn")) {
      $("openCertBtn").addEventListener("click", () => openAdminModal("tabCertificate"));
    }
    $("closeAdminBtn").addEventListener("click", closeAdminModal);
    if ($("adminLogoutBtn")) {
      $("adminLogoutBtn").addEventListener("click", () => {
        sessionStorage.removeItem(ADMIN_AUTH.sessionKey);
        closeAdminModal();
        showToast("Admin logged out.");
      });
    }
    if ($("closeAdminSidebarBtn")) {
      $("closeAdminSidebarBtn").addEventListener("click", closeAdminModal);
    }
    $("adminModal").addEventListener("click", (e) => {
      if (e.target === $("adminModal")) closeAdminModal();
    });

    // Admin Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        const tabId = btn.getAttribute("data-tab");
        $(tabId).classList.add("active");
        if (tabId === "tabReports") renderAdminReports();
        if (tabId === "tabCertificate") {
          populateCertAttemptSelect();
          updateCertPreview();
        }
        if (tabId === "tabQuestionMaker") {
          populateQmLectureSelect();
          renderQmQuestionList();
        }
        if (tabId === "tabCloud") refreshCloudStatusUI();
        if (tabId === "tabSettings") renderAdminLockoutList();
      });
    });

    // Read uploaded document file into textarea
    $("adminDocFile").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        $("adminDocText").value = String(reader.result || "");
        showToast(`Loaded "${file.name}" into passage box.`, "success");
      };
      reader.readAsText(file);
    });

    // Admin Generate & Save Lecture
    $("adminGenerateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusBox = $("adminGenStatus");
      const genBtn = $("adminGenerateBtn");
      statusBox.className = "gen-status";
      statusBox.classList.remove("hidden");
      statusBox.textContent = "Generating MCQ bank from document & URL…";
      genBtn.disabled = true;

      try {
        const category = $("adminCategory").value;
        const number = Number($("adminLectureNumber").value) || 1;
        const title = $("adminTitle").value.trim();
        const videoUrl = $("adminVideoUrl").value.trim();
        const sourceUrl = $("adminSourceUrl").value.trim();
        const docText = $("adminDocText").value.trim();
        const specialNote = ($("adminSpecialNote")?.value || "").trim();
        const count = Math.max(5, Math.min(100, Number($("adminQuestionCount").value) || 50));
        const engine = $("adminGenEngine").value;
        const geminiKey = localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || "";

        let questions;
        let usedEngine = "Built-in Smart Generator";

        if ((engine === "gemini" || engine === "auto") && geminiKey) {
          try {
            statusBox.textContent = `Calling Gemini AI to generate ${count} MCQs (following Special Note)…`;
            questions = await generateGeminiMcqs(geminiKey, title, sourceUrl, docText, count, specialNote);
            usedEngine = "Gemini AI API";
          } catch (err) {
            if (engine === "gemini") throw err;
            questions = generateLocalMcqs(title, sourceUrl, docText, count, specialNote);
            usedEngine = `Built-in Generator (Gemini fallback: ${err.message})`;
          }
        } else {
          questions = generateLocalMcqs(title, sourceUrl, docText, count, specialNote);
        }

        const newLecture = {
          id: `${category}_${Date.now()}`,
          category,
          number,
          title,
          videoUrl,
          sourceUrl,
          specialNote,
          documentSummary: docText
            ? docText.slice(0, 220) + (docText.length > 220 ? "…" : "")
            : `Generated from URL: ${sourceUrl || videoUrl}`,
          questions,
        };

        state.lectures.push(newLecture);
        writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
        if (window.CloudSync) {
          window.CloudSync.syncAll("lectures", state, { learnerKey: getLearnerKey() });
        }

        statusBox.classList.add("success");
        statusBox.textContent = `Saved "${title}" with ${questions.length} MCQs using ${usedEngine}!`;
        showToast(`Lecture saved with ${questions.length} MCQs!`, "success");

        renderAdminManageList();
        populateQmLectureSelect();
        renderQmQuestionList();
        if (state.learner) {
          renderCategories();
          if (state.selectedCategory === category) renderLectures(category);
        }
        $("adminGenerateForm").reset();
        $("adminQuestionCount").value = 50;
      } catch (err) {
        statusBox.classList.add("error");
        statusBox.textContent = `Error: ${err.message}`;
        showToast(err.message, "error");
      } finally {
        genBtn.disabled = false;
      }
    });

    // Save/Clear Gemini Key
    $("saveGeminiKeyBtn").addEventListener("click", () => {
      const val = $("geminiApiKeyInput").value.trim();
      localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, val);
      showToast("Gemini API key saved locally.", "success");
    });

    $("clearGeminiKeyBtn").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.GEMINI_KEY);
      $("geminiApiKeyInput").value = "";
      showToast("Gemini API key cleared.");
    });

    $("clearAllLockoutsBtn").addEventListener("click", () => {
      state.lockouts = {};
      writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
      renderAdminLockoutList();
      updateLockoutUI();
      showToast("All 3-hour lockouts cleared.", "success");
    });

    // Certificate Generator Events
    if ($("certAttemptSelect")) {
      $("certAttemptSelect").addEventListener("change", (e) => {
        const passedAttempts = (state.history || []).filter((h) => h.passed);
        const item = passedAttempts[Number(e.target.value)];
        if (!item) return;
        $("certStudentName").value = item.learnerName || "";
        $("certExamTitle").value = item.lectureTitle || "IELTS Reading Exam";
        const itemBand = item.band || (typeof estimateIeltsBand === "function" ? estimateIeltsBand(item.percent) : "7.5");
        $("certScoreText").value = `${item.score} / ${item.total} (${item.percent}% — Band ${itemBand} — PASSED)`;
        $("certIssueDate").value = new Date(item.timestamp).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
        $("certIdInput").value = generateCertId();
        updateCertPreview();
      });
    }
    ["certStudentName", "certExamTitle", "certScoreText", "certOrgName", "certSignatory", "certIssueDate", "certIdInput"].forEach((id) => {
      if ($(id)) $(id).addEventListener("input", updateCertPreview);
    });
    if ($("certNewIdBtn")) {
      $("certNewIdBtn").addEventListener("click", () => {
        $("certIdInput").value = generateCertId();
        updateCertPreview();
      });
    }
    if ($("certPrintBtn")) {
      $("certPrintBtn").addEventListener("click", () => {
        saveIssuedCertificateRecord();
        document.body.classList.add("cert-printing");
        window.print();
        setTimeout(() => document.body.classList.remove("cert-printing"), 800);
      });
    }
    if ($("certDownloadPngBtn")) {
      $("certDownloadPngBtn").addEventListener("click", downloadCertificatePng);
    }

    // Admin Reports Filter, Search, Export & Print
    $("reportSearchInput").addEventListener("input", renderAdminReports);
    $("reportStatusFilter").addEventListener("change", renderAdminReports);
    $("reportCategoryFilter").addEventListener("change", renderAdminReports);
    $("exportCsvBtn").addEventListener("click", exportResultsCsv);
    $("printReportBtn").addEventListener("click", () => window.print());

    // Admin Question Maker Events
    $("qmLectureSelect").addEventListener("change", renderQmQuestionList);
    $("qmSearchInput").addEventListener("input", renderQmQuestionList);

    $("manualQuestionForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const lecture = state.lectures.find((l) => l.id === $("qmLectureSelect").value);
      if (!lecture) return;

      const questionText = $("qmQuestionText").value.trim();
      const opts = [
        $("qmOptA").value.trim(),
        $("qmOptB").value.trim(),
        $("qmOptC").value.trim(),
        $("qmOptD").value.trim(),
      ];
      if (!questionText || opts.some((o) => !o)) {
        showToast("Please enter the question and all 4 options.", "error");
        return;
      }

      const newQ = {
        id: `manual_${Date.now()}`,
        question: questionText,
        options: opts,
        answer: Number($("qmCorrectAnswer").value) || 0,
        skill: $("qmSkillTag").value.trim() || "Reading Comprehension",
        explanation: $("qmExplanation").value.trim() || "Custom question added by Admin.",
      };

      if (!Array.isArray(lecture.questions)) lecture.questions = [];
      lecture.questions.unshift(newQ);
      writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
      if (window.CloudSync) window.CloudSync.syncAll("lectures", state, { learnerKey: getLearnerKey() });

      $("manualQuestionForm").reset();
      $("qmSkillTag").value = "Reading Comprehension";
      renderQmQuestionList();
      renderAdminManageList();
      if (state.learner) renderCategories();

      const msgBox = $("qmStatusMsg");
      msgBox.className = "gen-status success";
      msgBox.textContent = `Added custom MCQ to "${lecture.title}"! Bank now has ${lecture.questions.length} MCQs.`;
      msgBox.classList.remove("hidden");
      showToast("Custom MCQ added!", "success");
    });

    $("qmBulkImportBtn").addEventListener("click", () => {
      const lecture = state.lectures.find((l) => l.id === $("qmLectureSelect").value);
      const raw = $("qmBulkInput").value.trim();
      const msgBox = $("qmStatusMsg");
      if (!lecture || !raw) {
        msgBox.className = "gen-status error";
        msgBox.textContent = "Please paste at least one formatted line to import.";
        msgBox.classList.remove("hidden");
        return;
      }

      const letterMap = { A: 0, B: 1, C: 2, D: 3 };
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let imported = 0;

      if (!Array.isArray(lecture.questions)) lecture.questions = [];
      lines.forEach((line, idx) => {
        const parts = line.split("|").map((p) => p.trim());
        if (parts.length < 6) return;
        const [q, a, b, c, d, corr, skill] = parts;
        const ansIdx = letterMap[(corr || "A").toUpperCase()] ?? 0;
        if (!q || !a || !b || !c || !d) return;
        lecture.questions.unshift({
          id: `bulk_${Date.now()}_${idx}`,
          question: q,
          options: [a, b, c, d],
          answer: ansIdx,
          skill: skill || "Reading Comprehension",
          explanation: "Imported via Admin Bulk Question Maker.",
        });
        imported++;
      });

      if (imported === 0) {
        msgBox.className = "gen-status error";
        msgBox.textContent = "No valid rows found. Use format: Question | A | B | C | D | Correct(A/B/C/D) | Skill";
        msgBox.classList.remove("hidden");
        return;
      }

      writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
      if (window.CloudSync) window.CloudSync.syncAll("lectures", state, { learnerKey: getLearnerKey() });
      $("qmBulkInput").value = "";
      renderQmQuestionList();
      renderAdminManageList();
      if (state.learner) renderCategories();

      msgBox.className = "gen-status success";
      msgBox.textContent = `Imported ${imported} MCQs into "${lecture.title}"! Bank now has ${lecture.questions.length} MCQs.`;
      msgBox.classList.remove("hidden");
      showToast(`Imported ${imported} questions!`, "success");
    });

    // Cloud Sync Events (Google Drive + Firebase)
    const setCloudMsg = (msg, kind = "") => {
      const box = $("cloudSyncMessage");
      if (!box) return;
      box.className = `gen-status ${kind}`;
      box.textContent = msg;
      box.classList.remove("hidden");
    };

    // Firebase Admin Auth Sign-In / Sign-Out
    if ($("fbAdminSignInBtn")) {
      $("fbAdminSignInBtn").addEventListener("click", async () => {
        const email = ($("fbAuthEmail")?.value || "").trim();
        const pass = $("fbAuthPassword")?.value || "";
        const badge = $("fbAuthStatusBadge");
        if (!email || !pass) return setCloudMsg("Enter Firebase Admin Email and Password.", "error");
        try {
          const user = await window.CloudSync.signInFirebaseAdmin(email, pass);
          if (badge) {
            badge.textContent = `Signed in: ${user.email}`;
            badge.className = "badge badge-success";
          }
          setCloudMsg(`Signed in to Firebase Auth as ${user.email}!`, "success");
        } catch (err) {
          setCloudMsg(`Firebase Auth error: ${err.message}`, "error");
        }
      });
    }
    if ($("fbAdminSignOutBtn")) {
      $("fbAdminSignOutBtn").addEventListener("click", async () => {
        await window.CloudSync.signOutFirebaseAuth();
        const badge = $("fbAuthStatusBadge");
        if (badge) {
          badge.textContent = "Not signed in";
          badge.className = "badge badge-muted";
        }
        setCloudMsg("Signed out of Firebase Auth.");
      });
    }

    $("saveDriveUrlBtn").addEventListener("click", () => {
      window.CloudSync.setDriveScriptUrl($("driveScriptUrlInput").value);
      refreshCloudStatusUI();
      setCloudMsg("Google Drive Apps Script URL saved!", "success");
    });

    $("syncDriveNowBtn").addEventListener("click", async () => {
      setCloudMsg("Syncing all data to Google Drive…");
      const res = await window.CloudSync.syncToGoogleDrive("full_sync", state);
      refreshCloudStatusUI();
      if (res.skipped) setCloudMsg(res.reason, "error");
      else if (res.ok) setCloudMsg("All data backed up to Google Drive (IELTS_Exam_Portal_Data)!", "success");
      else setCloudMsg(`Drive sync error: ${res.error}`, "error");
    });

    $("saveFirebaseConfigBtn").addEventListener("click", () => {
      const raw = $("firebaseConfigInput").value.trim();
      if (!raw) {
        window.CloudSync.setFirebaseConfig(null);
        refreshCloudStatusUI();
        setCloudMsg("Firebase config cleared.");
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed.apiKey || !parsed.projectId) throw new Error("JSON must include apiKey and projectId.");
        window.CloudSync.setFirebaseConfig(parsed);
        refreshCloudStatusUI();
        setCloudMsg(`Firebase configured for project "${parsed.projectId}"!`, "success");
      } catch (err) {
        setCloudMsg(`Invalid Firebase JSON: ${err.message}`, "error");
      }
    });

    $("syncFirebaseNowBtn").addEventListener("click", async () => {
      setCloudMsg("Pushing all lectures, attempts & lockouts to Firebase…");
      const res = await window.CloudSync.syncToFirebase("full_sync", state, { learnerKey: getLearnerKey() });
      refreshCloudStatusUI();
      if (res.skipped) setCloudMsg(res.reason, "error");
      else if (res.ok) setCloudMsg("All data synced to Firebase Firestore!", "success");
      else setCloudMsg(`Firebase sync error: ${res.error}`, "error");
    });

    $("pullFirebaseBtn").addEventListener("click", async () => {
      setCloudMsg("Pulling latest data from Firebase Firestore…");
      try {
        const data = await window.CloudSync.pullFromFirebase();
        if (data.lectures?.length) {
          state.lectures = data.lectures;
          writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
        }
        if (data.lockouts) {
          state.lockouts = { ...state.lockouts, ...data.lockouts };
          writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
        }
        if (data.history?.length) {
          state.history = data.history;
          writeStorage(STORAGE_KEYS.HISTORY, state.history);
        }
        refreshCloudStatusUI();
        renderAdminManageList();
        renderAdminLockoutList();
        if (state.learner) renderCategories();
        setCloudMsg(`Pulled ${data.lectures.length} lectures & ${data.history.length} attempts from Firebase!`, "success");
      } catch (err) {
        setCloudMsg(`Firebase pull error: ${err.message}`, "error");
      }
    });

    $("downloadBackupBtn").addEventListener("click", () => {
      window.CloudSync.downloadJsonBackup(state);
      showToast("JSON backup downloaded.", "success");
    });

    $("restoreBackupInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          if (Array.isArray(parsed.lectures)) {
            state.lectures = parsed.lectures;
            writeStorage(STORAGE_KEYS.LECTURES, state.lectures);
          }
          if (parsed.progress) {
            state.progress = parsed.progress;
            writeStorage(STORAGE_KEYS.PROGRESS, state.progress);
          }
          if (parsed.lockouts) {
            state.lockouts = parsed.lockouts;
            writeStorage(STORAGE_KEYS.LOCKOUTS, state.lockouts);
          }
          if (Array.isArray(parsed.history)) {
            state.history = parsed.history;
            writeStorage(STORAGE_KEYS.HISTORY, state.history);
          }
          renderAdminManageList();
          renderAdminLockoutList();
          if (state.learner) renderCategories();
          setCloudMsg(`Restored backup from "${file.name}"!`, "success");
        } catch (err) {
          setCloudMsg(`Invalid backup JSON: ${err.message}`, "error");
        }
      };
      reader.readAsText(file);
    });

    $("resetAllDataBtn").addEventListener("click", () => {
      Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
      location.reload();
    });
  }

  document.addEventListener("DOMContentLoaded", init);

  // ===========================================================================
  // Cambridge Series Test Engine (Books 21 → 1, 4 CBT Sets Each = 84 Tests)
  // ===========================================================================
  let activeCamTest = null;
  let activeCamAnswers = {};
  let activeCamIndex = 0;
  let camTimerInterval = null;
  let camTimeLeftSec = 15 * 60;

  function findCamTestById(id) {
    const seriesList = window.CAMBRIDGE_SERIES || [];
    for (const s of seriesList) {
      const found = s.tests.find((t) => t.id === id);
      if (found) return found;
    }
    return null;
  }

  function renderCambridgeSeries(query = "") {
    const grid = $("camSeriesGrid");
    const badge = $("camCountBadge");
    if (!grid) return;
    const all = window.CAMBRIDGE_SERIES || [];
    const q = (query || "").trim().toLowerCase();

    const filtered = all.filter((book) => {
      if (!q) return true;
      if (book.title.toLowerCase().includes(q) || String(book.number) === q) return true;
      return book.tests.some((t) => `${t.topic} ${t.passageTitle}`.toLowerCase().includes(q));
    });

    const totalTests = filtered.reduce((s, b) => s + b.tests.length, 0);
    if (badge) badge.textContent = `${filtered.length} Books • ${totalTests} Test Sets`;

    grid.innerHTML = filtered
      .map(
        (book) => `
          <div class="cam-book-card">
            <div class="cam-book-header">
              <strong style="font-size:19px;">${escapeHtml(book.title)}</strong>
              <span class="badge ${book.number >= 16 ? "badge-success" : "badge-muted"}">${escapeHtml(book.badge)}</span>
            </div>
            <div class="cam-tests-list">
              ${book.tests
                .map(
                  (t) => `
                    <div class="cam-test-row">
                      <div style="flex:1;min-width:120px;">
                        <strong>Test ${t.testNumber}</strong>
                        <div style="font-size:17px;color:var(--text-muted);line-height:1.35;">${escapeHtml(t.topic)}</div>
                      </div>
                      <div class="cam-test-actions">
                        <button type="button" class="btn btn-primary btn-sm" style="padding:5px 10px;font-size:12px;" data-cam-start="${escapeHtml(t.id)}">Start CBT</button>
                        <button type="button" class="btn btn-outline btn-sm" style="padding:5px 8px;font-size:12px;" data-cam-ans="${escapeHtml(t.id)}">Ans</button>
                        <button type="button" class="btn btn-outline btn-sm" style="padding:5px 8px;font-size:12px;" data-cam-words="${escapeHtml(t.id)}">Words</button>
                      </div>
                    </div>
                  `
                )
                .join("")}
            </div>
          </div>
        `
      )
      .join("");

    grid.querySelectorAll("[data-cam-start]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const test = findCamTestById(btn.getAttribute("data-cam-start"));
        if (test) startCambridgeCbt(test);
      });
    });
    grid.querySelectorAll("[data-cam-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const test = findCamTestById(btn.getAttribute("data-cam-ans"));
        if (test) openCamAnswerSheetModal(test, null);
      });
    });
    grid.querySelectorAll("[data-cam-words]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const test = findCamTestById(btn.getAttribute("data-cam-words"));
        if (test) openCamGlossaryModal(test);
      });
    });
  }

  function startCambridgeCbt(test) {
    activeCamTest = test;
    activeCamAnswers = {};
    activeCamIndex = 0;
    camTimeLeftSec = (test.timeMinutes || 15) * 60;

    $("cbtTestTitle").textContent = `IELTS Reading · ${test.title}`;
    $("cbtPartSubtitle").textContent = test.subtitle || "Read the text and answer questions 1–13.";
    $("cbtPassageHeading").textContent = test.passageTitle;
    $("cbtPassageContent").innerHTML = test.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");

    renderCamQuestions(test);
    renderCamNumberStrip(test);
    updateCamTimerUI();

    clearInterval(camTimerInterval);
    camTimerInterval = setInterval(() => {
      camTimeLeftSec -= 1;
      updateCamTimerUI();
      if (camTimeLeftSec <= 0) {
        clearInterval(camTimerInterval);
        handInCambridgeCbt(true);
      }
    }, 1000);

    $("camCbtOverlay").classList.remove("hidden");
    jumpToCamQuestion(0);
  }

  function updateCamTimerUI() {
    const el = $("cbtTimerText");
    if (!el) return;
    const mins = Math.max(0, Math.floor(camTimeLeftSec / 60));
    const secs = Math.max(0, camTimeLeftSec % 60);
    el.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} left`;
  }

  function exitCambridgeCbt() {
    clearInterval(camTimerInterval);
    $("camCbtOverlay").classList.add("hidden");
    activeCamTest = null;
  }

  function renderCamQuestions(test) {
    const box = $("cbtQuestionsContent");
    const letters = ["A", "B", "C", "D"];
    let html = "";

    html += `<div class="cbt-section-header">Questions 1–7 (TRUE / FALSE / NOT GIVEN)</div>
      <p style="font-size:15px;color:#475569;margin-bottom:12px;">Do the following statements agree with the information given in Reading Passage 1? Choose <strong>TRUE</strong>, <strong>FALSE</strong>, or <strong>NOT GIVEN</strong>.</p>`;

    test.questions.forEach((q, idx) => {
      if (q.num === 8) {
        html += `<div class="cbt-section-header">Questions 8–10 (Multiple Choice)</div>`;
      } else if (q.num === 11) {
        html += `<div class="cbt-section-header">Questions 11–13 (Sentence Completion — ONE WORD ONLY)</div>`;
      }

      html += `<div class="cbt-q-block" id="cbt-q-${idx}">
        <div class="cbt-q-title">${q.num}. ${escapeHtml(q.q)}</div>`;

      if (q.type === "tfng") {
        ["TRUE", "FALSE", "NOT GIVEN"].forEach((opt) => {
          html += `<label class="cbt-radio-row">
            <input type="radio" name="cbt_q_${q.num}" value="${opt}" data-cam-qnum="${q.num}" />
            <span>${opt}</span>
          </label>`;
        });
      } else if (q.type === "mcq") {
        (q.options || []).forEach((opt, oIdx) => {
          const ltr = letters[oIdx] || String(oIdx + 1);
          html += `<label class="cbt-radio-row">
            <input type="radio" name="cbt_q_${q.num}" value="${ltr}" data-cam-qnum="${q.num}" />
            <span><strong>${ltr}.</strong> ${escapeHtml(opt)}</span>
          </label>`;
        });
      } else {
        html += `<input type="text" placeholder="Type ONE word from the passage…" data-cam-qnum="${q.num}" style="margin-top:6px;max-width:340px;" />`;
      }

      html += `</div>`;
    });

    box.innerHTML = html;

    box.querySelectorAll("input").forEach((inp) => {
      const evtName = inp.type === "text" ? "input" : "change";
      inp.addEventListener(evtName, () => {
        const qNum = Number(inp.getAttribute("data-cam-qnum"));
        activeCamAnswers[qNum] = inp.value.trim();
        renderCamNumberStrip(test);
      });
    });
  }

  function renderCamNumberStrip(test) {
    const strip = $("cbtQuestionNums");
    if (!strip) return;
    strip.innerHTML = test.questions
      .map((q, idx) => {
        const answered = Boolean(activeCamAnswers[q.num]);
        const active = idx === activeCamIndex;
        return `<button type="button" class="cbt-num-btn ${answered ? "answered" : ""} ${active ? "active" : ""}" data-cam-jump="${idx}">${q.num}</button>`;
      })
      .join("");

    strip.querySelectorAll("[data-cam-jump]").forEach((btn) => {
      btn.addEventListener("click", () => jumpToCamQuestion(Number(btn.getAttribute("data-cam-jump"))));
    });
  }

  function jumpToCamQuestion(idx) {
    if (!activeCamTest) return;
    activeCamIndex = idx;
    document.querySelectorAll(".cbt-q-block").forEach((el) => el.classList.remove("cbt-q-active"));
    const target = document.getElementById(`cbt-q-${idx}`);
    if (target) {
      target.classList.add("cbt-q-active");
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    renderCamNumberStrip(activeCamTest);
  }

  function handInCambridgeCbt(timedOut = false) {
    const test = activeCamTest;
    if (!test) return;
    clearInterval(camTimerInterval);

    let score = 0;
    const total = test.questions.length;
    test.questions.forEach((q) => {
      const given = (activeCamAnswers[q.num] || "").trim().toLowerCase();
      const expected = String(q.answer || "").trim().toLowerCase();
      if (given && given === expected) score += 1;
    });

    const percent = Math.round((score / total) * 100);
    const band = typeof estimateIeltsBand === "function" ? estimateIeltsBand(percent) : "6.0";
    const userAnswersCopy = { ...activeCamAnswers };

    // Close CBT overlay and show full Answer Sheet + Hard Words
    $("camCbtOverlay").classList.add("hidden");
    activeCamTest = null;

    openCamAnswerSheetModal(test, { score, total, percent, band, timedOut, userAnswers: userAnswersCopy });
    showToast(
      timedOut ? `Time up! Handed in: ${score}/${total} (Band ${band})` : `Handed in! Score: ${score}/${total} (Band ${band})`,
      percent >= 60 ? "success" : "info"
    );
  }

  function openCamAnswerSheetModal(test, resultObj) {
    $("camModalTitle").textContent = resultObj
      ? `Answer Sheet — ${test.title}`
      : `Official Answer Sheet — ${test.title}`;
    $("camModalSubtitle").textContent = `${test.passageTitle} • ${test.questions.length} Questions`;

    const summaryHtml = resultObj
      ? `<div class="result-metrics result-metrics-4" style="margin-top:0;">
          <div class="metric-box"><div class="metric-num">${resultObj.score}/${resultObj.total}</div><div class="metric-lbl">Score</div></div>
          <div class="metric-box"><div class="metric-num">${resultObj.percent}%</div><div class="metric-lbl">Accuracy</div></div>
          <div class="metric-box metric-band-box"><div class="metric-num">Band ${resultObj.band}</div><div class="metric-lbl">Estimated Band</div></div>
          <div class="metric-box"><div class="metric-num">${resultObj.timedOut ? "AUTO" : "DONE"}</div><div class="metric-lbl">Submission</div></div>
        </div>`
      : "";

    const rowsHtml = test.questions
      .map((q) => {
        const userAns = resultObj ? resultObj.userAnswers[q.num] || "—" : "Practice View";
        const isCorrect =
          resultObj && userAns !== "—" && userAns.trim().toLowerCase() === String(q.answer).trim().toLowerCase();
        return `<tr>
          <td><strong>${q.num}</strong></td>
          <td>${escapeHtml(q.q)}</td>
          ${resultObj ? `<td style="font-weight:700;color:${isCorrect ? "var(--success)" : "var(--danger)"};">${escapeHtml(userAns)}</td>` : ""}
          <td><strong style="color:var(--primary);">${escapeHtml(String(q.answer).toUpperCase())}</strong></td>
          <td style="font-size:13px;color:#475569;">${escapeHtml(q.exp || "")}</td>
        </tr>`;
      })
      .join("");

    const glossaryRows = (test.glossary || [])
      .map(
        (g) => `<tr>
          <td><strong>${escapeHtml(g.word)}</strong></td>
          <td>${escapeHtml(g.en)}</td>
          <td>${escapeHtml(g.bn)}</td>
          <td>${escapeHtml(g.syn)}</td>
        </tr>`
      )
      .join("");

    $("camModalBody").innerHTML = `
      ${summaryHtml}
      <h4 class="sub-heading">Answer Sheet</h4>
      <div class="table-wrap" style="margin-bottom:20px;">
        <table class="data-table">
          <thead><tr><th>#</th><th>Question</th>${resultObj ? "<th>Your Answer</th>" : ""}<th>Correct Answer</th><th>Explanation</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <h4 class="sub-heading">Hard Words Meaning (English &amp; Bangla)</h4>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Word</th><th>English Meaning</th><th>Bangla Meaning (বাংলা অর্থ)</th><th>Synonym</th></tr></thead>
          <tbody>${glossaryRows}</tbody>
        </table>
      </div>
    `;

    $("camModal").classList.remove("hidden");
  }

  function openCamGlossaryModal(test) {
    $("camModalTitle").textContent = `Hard Words Meaning — ${test.title}`;
    $("camModalSubtitle").textContent = `${test.passageTitle} • Key Academic Vocabulary (English & Bangla)`;
    const rows = (test.glossary || [])
      .map(
        (g) => `<tr>
          <td><strong>${escapeHtml(g.word)}</strong></td>
          <td>${escapeHtml(g.en)}</td>
          <td>${escapeHtml(g.bn)}</td>
          <td>${escapeHtml(g.syn)}</td>
        </tr>`
      )
      .join("");
    $("camModalBody").innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Word</th><th>English Meaning</th><th>Bangla Meaning (বাংলা অর্থ)</th><th>Synonym</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
    $("camModal").classList.remove("hidden");
  }

  // ===========================================================================
  // Anti-Copy, No Right-Click, No Inspect, Screenshot Deterrent & Anti-Bot
  // ===========================================================================
  const pageLoadedAt = Date.now();
  let lastGuardToastAt = 0;

  function notifyGuard(msg) {
    const now = Date.now();
    if (now - lastGuardToastAt < 1800) return;
    lastGuardToastAt = now;
    try {
      showToast(msg, "error");
    } catch {}
  }

  function isEditableTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
  }

  function isAdminOpen() {
    const m = document.getElementById("adminModal");
    return Boolean(m && !m.classList.contains("hidden"));
  }

  function showPrivacyCurtain(ms = 2200) {
    const curtain = document.getElementById("privacyCurtain");
    if (!curtain || isAdminOpen()) return;
    curtain.classList.remove("hidden");
    clearTimeout(curtain._hideTimer);
    if (ms > 0) {
      curtain._hideTimer = setTimeout(() => curtain.classList.add("hidden"), ms);
    }
  }

  function hidePrivacyCurtain() {
    const curtain = document.getElementById("privacyCurtain");
    if (!curtain) return;
    clearTimeout(curtain._hideTimer);
    curtain.classList.add("hidden");
  }

  // Block right-click context menu (except inside editable fields in Admin)
  document.addEventListener("contextmenu", (e) => {
    if (isAdminOpen() && isEditableTarget(e.target)) return;
    e.preventDefault();
    notifyGuard("Right-click is disabled on this exam portal.");
  });

  // Block copy, cut & drag outside editable inputs / Admin Panel
  ["copy", "cut", "dragstart"].forEach((evtName) => {
    document.addEventListener(evtName, (e) => {
      if (isAdminOpen() || isEditableTarget(e.target)) return;
      e.preventDefault();
      notifyGuard("Copying content is disabled for exam security.");
    });
  });

  // Block common DevTools / Inspect / View Source / Save / PrintScreen shortcuts
  document.addEventListener("keydown", (e) => {
    const key = (e.key || "").toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    if (e.key === "PrintScreen" || e.keyCode === 44) {
      showPrivacyCurtain(2600);
      try { navigator.clipboard?.writeText?.("Screenshots are disabled during this exam."); } catch {}
      notifyGuard("Screenshots are discouraged on this exam portal.");
      e.preventDefault();
      return;
    }

    if (
      e.key === "F12" ||
      (ctrlOrMeta && e.shiftKey && ["i", "j", "c"].includes(key)) ||
      (ctrlOrMeta && ["u", "s"].includes(key)) ||
      (ctrlOrMeta && key === "p" && !isAdminOpen()) ||
      (ctrlOrMeta && key === "c" && !isAdminOpen() && !isEditableTarget(e.target))
    ) {
      e.preventDefault();
      notifyGuard("Inspect, copy, and save shortcuts are disabled.");
    }
  });

  // Blur exam screen if learner leaves tab / window during an active quiz
  document.addEventListener("visibilitychange", () => {
    const quizView = document.getElementById("viewQuiz");
    if (quizView && quizView.classList.contains("active")) {
      if (document.hidden) showPrivacyCurtain(0);
    }
  });

  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("#privacyCurtain")) {
      hidePrivacyCurtain();
    }
  });

  // ===========================================================================
  // PWA Mobile & Desktop Install Support
  // ===========================================================================
  let deferredInstallPrompt = null;

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("installAppBtn");
    if (btn) btn.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    const btn = document.getElementById("installAppBtn");
    if (btn) btn.textContent = "Installed";
  });

  document.addEventListener("click", async (e) => {
    const btn = e.target?.closest?.("#installAppBtn");
    if (!btn) return;
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    } else {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      alert(
        isIOS
          ? "To install on iPhone/iPad:\n1. Tap the Share button in Safari.\n2. Tap 'Add to Home Screen'.\n3. Tap 'Add'."
          : "To install on PC, Laptop, or Android:\n• Open the browser menu (⋮) and select 'Install app' or 'Add to Home screen'.\n• On Windows PC, you can also double-click Install_IELTS_Exam_Portal.bat."
      );
    }
  });
})();

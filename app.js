/**
 * ============================================================================
 * MODULE 1: utils.js — Shared Helper Functions, Sanitization, Sound & Modals
 * ============================================================================
 */
const Utils = (() => {
  let modalConfirmCallback = null;

  function generateId(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
  }

  // Safely escape text to prevent XSS when building templates
  function escapeHTML(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDuration(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatDate(isoString) {
    if (!isoString) return "N/A";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return isoString;
    }
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Non-blocking toast notifications
  function toast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const styles = {
      success: "border-emerald-500/40 bg-emerald-950/90 text-emerald-100",
      error: "border-rose-500/40 bg-rose-950/90 text-rose-100",
      warning: "border-amber-500/40 bg-amber-950/90 text-amber-100",
      info: "border-zinc-700 bg-zinc-900/95 text-zinc-100",
    };

    const icons = {
      success: "check-circle-2",
      error: "alert-circle",
      warning: "alert-triangle",
      info: "info",
    };

    const el = document.createElement("div");
    el.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs sm:text-sm transition-all duration-200 translate-y-2 opacity-0 ${styles[type] || styles.info}`;
    el.innerHTML = `
          <i data-lucide="${icons[type] || "info"}" class="w-4 h-4 shrink-0"></i>
          <span class="flex-1">${escapeHTML(message)}</span>
        `;
    container.appendChild(el);
    if (window.lucide) lucide.createIcons({ nodes: [el] });

    requestAnimationFrame(() => {
      el.classList.remove("translate-y-2", "opacity-0");
    });

    setTimeout(() => {
      el.classList.add("opacity-0", "translate-y-2");
      setTimeout(() => el.remove(), 220);
    }, 3800);
  }

  // Custom Modal Dialog (Replaces native alert/confirm)
  function openModal({
    title,
    bodyHTML,
    confirmText = "Confirm",
    cancelText = "Cancel",
    danger = false,
    onConfirm = null,
  }) {
    const modal = document.getElementById("custom-modal");
    document.getElementById("modal-title").textContent = title;
    const bodyEl = document.getElementById("modal-body");
    bodyEl.innerHTML = bodyHTML;

    const actionsEl = document.getElementById("modal-actions");
    actionsEl.innerHTML = "";

    if (cancelText) {
      const cancelBtn = document.createElement("button");
      cancelBtn.className =
        "px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 transition-colors";
      cancelBtn.textContent = cancelText;
      cancelBtn.onclick = closeModal;
      actionsEl.appendChild(cancelBtn);
    }

    if (confirmText) {
      const confirmBtn = document.createElement("button");
      confirmBtn.className = `px-3.5 py-2 rounded-lg text-xs font-medium text-white transition-colors ${
        danger
          ? "bg-rose-600 hover:bg-rose-500"
          : "bg-indigo-600 hover:bg-indigo-500"
      }`;
      confirmBtn.textContent = confirmText;
      confirmBtn.onclick = () => {
        if (typeof onConfirm === "function") onConfirm();
        closeModal();
      };
      actionsEl.appendChild(confirmBtn);
    }

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    if (window.lucide) lucide.createIcons({ nodes: [modal] });
  }

  function closeModal() {
    const modal = document.getElementById("custom-modal");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  // Lightweight Web Audio API sound effects (no external MP3 URLs)
  function playSound(type) {
    const prefs = StorageService.getSettings();
    if (!prefs.soundEffects) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === "click") {
        osc.frequency.value = 520;
        gain.gain.setValueAtTime(0.03, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
        osc.start();
        osc.stop(ctx.currentTime + 0.06);
      } else if (type === "complete") {
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      }
    } catch {
      // Ignore audio context autoplay restrictions
    }
  }

  function downloadJSON(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function createResultCardBlob(data = {}) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not create the result image.");
    const round = (x,y,w,h,r) => { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); };
    const score = Math.max(0, Math.min(100, Number(data.score) || 0));
    const accuracy = Math.max(0, Math.min(100, Number(data.accuracy) || 0));
    const bg = ctx.createLinearGradient(0,0,1200,630);
    bg.addColorStop(0,"#0b1224"); bg.addColorStop(.55,"#172554"); bg.addColorStop(1,"#312e81");
    ctx.fillStyle=bg; round(0,0,1200,630,34); ctx.fill();
    ctx.fillStyle="rgba(99,102,241,.16)"; ctx.beginPath(); ctx.arc(1080,80,220,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="rgba(16,185,129,.10)"; ctx.beginPath(); ctx.arc(70,610,240,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#a5b4fc"; ctx.font="700 23px Arial"; ctx.fillText("QUIZFORGE AI  •  RESULT CARD",76,76);
    ctx.fillStyle="#fff"; ctx.font="700 42px Arial"; ctx.fillText(String(data.title || "Quiz completed").slice(0,48),76,150,1040);
    ctx.fillStyle="#cbd5e1"; ctx.font="22px Arial"; ctx.fillText(String(data.subtitle || "Competitive exam practice").slice(0,90),78,205,1000);
    ctx.fillStyle="rgba(15,23,42,.72)"; round(76,250,1048,265,24); ctx.fill();
    if (Array.isArray(data.leaderboard) && data.leaderboard.length) {
      ctx.fillStyle="#94a3b8"; ctx.font="700 18px Arial"; ctx.fillText("FINAL LEADERBOARD",112,295);
      data.leaderboard.slice(0,4).forEach((p,i)=>{const y=350+i*39;ctx.fillStyle=i===0?"#fbbf24":"#e2e8f0";ctx.font="700 23px Arial";ctx.fillText((i+1)+". "+String(p.name||"Player").slice(0,28),112,y,650);ctx.textAlign="right";ctx.fillStyle="#a5b4fc";ctx.fillText(String(p.score??0)+"%",1080,y);ctx.textAlign="left";});
    } else {
      ctx.fillStyle="#fff";ctx.font="700 86px Arial";ctx.fillText(score+"%",112,425);
      ctx.fillStyle="#a5b4fc";ctx.font="700 20px Arial";ctx.fillText("SCORE",118,463);
      const metrics=[["ACCURACY",accuracy+"%"],["CORRECT",String(data.correct??0)],["INCORRECT",String(data.incorrect??0)],["SKIPPED",String(data.skipped??0)],["TIME",String(data.time||"—")]];
      metrics.forEach((m,i)=>{const x=430+i*135;ctx.fillStyle="#94a3b8";ctx.font="700 15px Arial";ctx.fillText(m[0],x,360);ctx.fillStyle="#f8fafc";ctx.font="700 27px Arial";ctx.fillText(m[1],x,405);});
    }
    ctx.fillStyle="#cbd5e1";ctx.font="18px Arial";ctx.fillText("Practice smarter. Improve every day.",78,575);
    ctx.textAlign="right";ctx.fillStyle="#94a3b8";ctx.fillText("ranjan-builds.github.io/QuizForge",1120,575);ctx.textAlign="left";
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not export the result image.")),"image/png"));
  }
  async function shareResultCard(data, filename="quizforge-result.png", forceDownload=false) {
    const blob=await createResultCardBlob(data);
    const file=new File([blob],filename,{type:"image/png"});
    if(!forceDownload && navigator.share && navigator.canShare?.({files:[file]})) {
      await navigator.share({title:data.title||"QuizForge Result",text:"My QuizForge result",files:[file]});
      return "shared";
    }
    const url=URL.createObjectURL(blob);const link=document.createElement("a");
    link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);return "downloaded";
  }

  return {
    generateId,
    escapeHTML,
    createResultCardBlob,
    shareResultCard,
    formatDuration,
    formatDate,
    shuffleArray,
    toast,
    openModal,
    closeModal,
    playSound,
    downloadJSON,
  };
})();

/**
 * ============================================================================
 * MODULE 2: storage.js — IndexedDB Persistence Layer
 * ============================================================================
 */
const StorageService = (() => {
  const DB_NAME = "quizforge-data";
  const DB_VERSION = 1;
  const STORE_NAME = "key-value";
  let database = null;
  let cache = new Map();
  let usingFallbackStorage = false;

  const KEYS = {
    SETTINGS: "quizforge_settings_v1",
    QUIZZES: "quizforge_saved_quizzes_v1",
    ATTEMPTS: "quizforge_attempts_v1",
    BANK: "quizforge_question_bank_v1",
    MISTAKES: "quizforge_mistakes_v1",
    MISTAKE_HISTORY_MIGRATED: "quizforge_mistake_history_migrated_v1",
    ACTIVE_SESSION: "quizforge_active_session_v1",
    ACTIVE_SESSION_QUIZ: "quizforge_active_session_quiz_v1",
  };

  const DEFAULT_SETTINGS = {
    apiKey: "",
    proxyUrl: "",
    model: "gemini-3-flash-preview",
    theme: "dark",
    defaultLanguage: "English",
    defaultQuestionCount: 10,
    defaultDifficulty: "Medium",
    defaultTimerMinutes: 10,
    negativeMarking: false,
    negativeMarkValue: 0.25,
    soundEffects: true,
    instantFeedback: false,
    shuffleQuestions: false,
    shuffleOptions: false,
  };

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB is unavailable."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () =>
        reject(new Error("IndexedDB upgrade was blocked by another tab."));
    });
  }

  function requestToPromise(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function loadDatabaseValues() {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const [keys, values] = await Promise.all([
      requestToPromise(store.getAllKeys()),
      requestToPromise(store.getAll()),
    ]);
    keys.forEach((key, index) => cache.set(key, values[index]));
  }

  function persist(key, value) {
    if (usingFallbackStorage) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (error) {
        console.error("Storage write error:", error);
        Utils.toast("Local storage is full. Export and clear old data.", "error");
        return false;
      }
    }

    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(value, key);
      transaction.onerror = () => {
        console.error("IndexedDB write error:", transaction.error);
        Utils.toast("Could not save data. Check browser storage permissions.", "error");
      };
      return true;
    } catch (error) {
      console.error("IndexedDB write error:", error);
      Utils.toast("Could not save data. Check browser storage permissions.", "error");
      return false;
    }
  }

  function removePersisted(key) {
    if (usingFallbackStorage) {
      localStorage.removeItem(key);
      return;
    }
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(key);
      transaction.onerror = () =>
        console.error("IndexedDB delete error:", transaction.error);
    } catch (error) {
      console.error("IndexedDB delete error:", error);
    }
  }

  function read(key, fallback) {
    if (!cache.has(key)) return fallback;
    return cache.get(key);
  }

  function write(key, value) {
    cache.set(key, value);
    return persist(key, value);
  }

  async function migrateLegacyStorage() {
    const legacyKeys = Object.values(KEYS);
    const migration = legacyKeys
      .filter((key) => !cache.has(key) && localStorage.getItem(key) !== null)
      .map((key) => {
        try {
          const value = JSON.parse(localStorage.getItem(key));
          cache.set(key, value);
          return { key, value };
        } catch (error) {
          console.error(`Could not migrate ${key}:`, error);
          return null;
        }
      })
      .filter(Boolean);

    if (!migration.length) return;
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    migration.forEach(({ key, value }) => store.put(value, key));
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    migration.forEach(({ key }) => localStorage.removeItem(key));
  }

  async function init() {
    try {
      database = await openDatabase();
      await loadDatabaseValues();
      await migrateLegacyStorage();
    } catch (error) {
      console.error("IndexedDB initialization failed:", error);
      usingFallbackStorage = true;
      Object.values(KEYS).forEach((key) => {
        const raw = localStorage.getItem(key);
        if (raw === null) return;
        try {
          cache.set(key, JSON.parse(raw));
        } catch (parseError) {
          console.error(`Could not read ${key}:`, parseError);
        }
      });
      Utils.toast(
        "IndexedDB is unavailable. Using local storage as a fallback.",
        "warning",
      );
    }
  }

  // Settings
  function getSettings() {
    return { ...DEFAULT_SETTINGS, ...read(KEYS.SETTINGS, {}) };
  }

  function saveSettings(partial) {
    const updated = { ...getSettings(), ...partial };
    write(KEYS.SETTINGS, updated);
    return updated;
  }

  // Saved Quizzes
  function getQuizzes() {
    return read(KEYS.QUIZZES, []);
  }

  function saveQuiz(quiz) {
    const list = getQuizzes();
    const idx = list.findIndex((q) => q.id === quiz.id);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        ...quiz,
        updatedAt: new Date().toISOString(),
      };
    } else {
      list.unshift({
        ...quiz,
        id: quiz.id || Utils.generateId("quiz"),
        createdAt: quiz.createdAt || new Date().toISOString(),
      });
    }
    write(KEYS.QUIZZES, list);
    App.updateSidebarBadges();
    return list[0];
  }

  function deleteQuiz(id) {
    const filtered = getQuizzes().filter((q) => q.id !== id);
    write(KEYS.QUIZZES, filtered);
    App.updateSidebarBadges();
  }

  // Attempts / History
  function getAttempts() {
    return read(KEYS.ATTEMPTS, []);
  }

  function saveAttempt(attempt) {
    const list = getAttempts();
    list.unshift(attempt);
    write(KEYS.ATTEMPTS, list);
    return attempt;
  }

  // Question Bank
  function getBank() {
    return read(KEYS.BANK, []);
  }

  function saveQuestionToBank(question, meta = {}) {
    const bank = getBank();
    const exists = bank.some(
      (item) =>
        item.question.trim().toLowerCase() ===
        question.question.trim().toLowerCase(),
    );
    if (exists) {
      Utils.toast("Question is already in your Question Bank.", "info");
      return false;
    }
    bank.unshift({
      ...question,
      bankId: Utils.generateId("qb"),
      subject: meta.subject || question.subject || "General",
      note: "",
      savedAt: new Date().toISOString(),
    });
    write(KEYS.BANK, bank);
    App.updateSidebarBadges();
    Utils.toast("Question bookmarked to Question Bank.", "success");
    return true;
  }

  function updateBankNote(bankId, note) {
    const bank = getBank().map((item) =>
      item.bankId === bankId ? { ...item, note } : item,
    );
    write(KEYS.BANK, bank);
  }

  function removeFromBank(bankId) {
    const bank = getBank().filter((item) => item.bankId !== bankId);
    write(KEYS.BANK, bank);
    App.updateSidebarBadges();
  }

  // Mistake Notebook
  function getMistakes() {
    return read(KEYS.MISTAKES, []);
  }

  function migrateMistakesFromHistory() {
    if (read(KEYS.MISTAKE_HISTORY_MIGRATED, false) === true) return;
    let migrationSucceeded = true;
    getAttempts()
      .slice()
      .reverse()
      .forEach((attempt) => {
        (attempt.breakdown || [])
          .filter((item) => item.status === "incorrect")
          .forEach((item) => {
            migrationSucceeded =
              recordMistake(item.question, item.userAnswer, {
                subject: attempt.subject,
                quizTitle: attempt.quizTitle,
                language: attempt.language,
                attemptId: attempt.id,
              }) && migrationSucceeded;
          });
      });
    if (migrationSucceeded)
      write(KEYS.MISTAKE_HISTORY_MIGRATED, true);
  }

  function recordMistake(question, userAnswer, meta = {}) {
    const subject = meta.subject || question.subject || "General";
    const questionText = String(question.question || "").trim().toLowerCase();
    const mistakes = getMistakes();
    const existing = mistakes.find(
      (item) =>
        (item.subject || "").toLowerCase() === subject.toLowerCase() &&
        String(item.question?.question || "").trim().toLowerCase() ===
          questionText,
    );
    const now = new Date().toISOString();
    const answer = Array.isArray(userAnswer) ? [...userAnswer] : userAnswer;

    if (existing) {
      if (existing.lastAttemptId !== meta.attemptId) {
        existing.wrongCount = (existing.wrongCount || 0) + 1;
      }
      existing.lastWrongAnswer = answer;
      existing.lastWrongAt = now;
      existing.lastAttemptId = meta.attemptId;
      existing.quizTitle = meta.quizTitle || existing.quizTitle;
      existing.language = meta.language || existing.language;
    } else {
      mistakes.unshift({
        mistakeId: Utils.generateId("mistake"),
        question,
        subject,
        quizTitle: meta.quizTitle || "Quiz practice",
        language: meta.language || "English",
        note: "",
        wrongCount: 1,
        lastWrongAnswer: answer,
        firstWrongAt: now,
        lastWrongAt: now,
        lastAttemptId: meta.attemptId,
      });
    }

    const saved = write(KEYS.MISTAKES, mistakes);
    App.updateSidebarBadges();
    return saved;
  }

  function updateMistakeNote(mistakeId, note) {
    const mistakes = getMistakes().map((item) =>
      item.mistakeId === mistakeId ? { ...item, note } : item,
    );
    return write(KEYS.MISTAKES, mistakes);
  }

  function removeMistake(mistakeId) {
    const mistakes = getMistakes().filter(
      (item) => item.mistakeId !== mistakeId,
    );
    const removed = write(KEYS.MISTAKES, mistakes);
    App.updateSidebarBadges();
    return removed;
  }

  // Active Unfinished Session
  function getActiveSession() {
    const saved = read(KEYS.ACTIVE_SESSION, null);
    if (!saved) return null;
    // Backward compatible with sessions saved before the quiz was split out.
    if (saved.quiz) return saved;
    const quiz = read(KEYS.ACTIVE_SESSION_QUIZ, null);
    return quiz ? { ...saved, quiz } : saved;
  }

  function saveActiveSession(session) {
    const { quiz, ...sessionState } = session || {};
    // Store the large question payload once per session instead of cloning it
    // into IndexedDB on every answer/navigation update.
    if (quiz && read(KEYS.ACTIVE_SESSION_QUIZ, null) !== quiz) {
      write(KEYS.ACTIVE_SESSION_QUIZ, quiz);
    }
    write(KEYS.ACTIVE_SESSION, sessionState);
    App.updateSidebarBadges();
  }

  function clearActiveSession() {
    cache.delete(KEYS.ACTIVE_SESSION);
    cache.delete(KEYS.ACTIVE_SESSION_QUIZ);
    removePersisted(KEYS.ACTIVE_SESSION);
    removePersisted(KEYS.ACTIVE_SESSION_QUIZ);
    App.updateSidebarBadges();
  }

  // Full Export / Import / Reset
  function exportAllData() {
    return {
      exportedAt: new Date().toISOString(),
      version: "2.4",
      quizzes: getQuizzes(),
      attempts: getAttempts(),
      bank: getBank(),
      mistakes: getMistakes(),
      settings: { ...getSettings(), apiKey: "" }, // Never export API secrets in backups
    };
  }

  function importBackupData(payload) {
    if (!payload || typeof payload !== "object")
      throw new Error("Invalid backup file format.");
    if (Array.isArray(payload.quizzes)) write(KEYS.QUIZZES, payload.quizzes);
    if (Array.isArray(payload.attempts)) write(KEYS.ATTEMPTS, payload.attempts);
    if (Array.isArray(payload.bank)) write(KEYS.BANK, payload.bank);
    if (Array.isArray(payload.mistakes)) write(KEYS.MISTAKES, payload.mistakes);
    if (payload.settings && typeof payload.settings === "object") {
      const currentKey = getSettings().apiKey;
      write(KEYS.SETTINGS, {
        ...DEFAULT_SETTINGS,
        ...payload.settings,
        apiKey: currentKey,
      });
    }
    App.updateSidebarBadges();
  }

  function clearHistory() {
    write(KEYS.ATTEMPTS, []);
  }

  function resetAll() {
    cache.clear();
    Object.values(KEYS).forEach(removePersisted);
    DuplicateDetector.clearHistory();
    App.updateSidebarBadges();
  }

  return {
    init,
    getSettings,
    saveSettings,
    getQuizzes,
    saveQuiz,
    deleteQuiz,
    getAttempts,
    saveAttempt,
    getBank,
    saveQuestionToBank,
    updateBankNote,
    removeFromBank,
    getMistakes,
    migrateMistakesFromHistory,
    recordMistake,
    updateMistakeNote,
    removeMistake,
    getActiveSession,
    saveActiveSession,
    clearActiveSession,
    exportAllData,
    importBackupData,
    clearHistory,
    resetAll,
  };
})();

/**
 * ============================================================================
 * MODULE 3: gemini.js — Google Gemini API Client with Retry & Rate-Limit Logic
 * ============================================================================
 */
const GeminiService = (() => {
  let activeRequests = 0;

  function showLoadingDialog() {
    activeRequests += 1;
    const dialog = document.getElementById("ai-loading-dialog");
    if (!dialog) return;
    dialog.classList.remove("hidden");
    dialog.classList.add("flex");
    document.body.setAttribute("aria-busy", "true");
  }

  function hideLoadingDialog() {
    activeRequests = Math.max(0, activeRequests - 1);
    if (activeRequests > 0) return;
    const dialog = document.getElementById("ai-loading-dialog");
    if (!dialog) return;
    dialog.classList.add("hidden");
    dialog.classList.remove("flex");
    document.body.removeAttribute("aria-busy");
  }

  const AVAILABLE_MODELS = [
    {
      id: "gemini-3-flash-preview",
      label: "Gemini 3 Flash Preview (Recommended — Fast & Structured)",
    },
    {
      id: "gemini-2.5-flash",
      label: "Gemini 2.5 Flash (Balanced General Purpose)",
    },
    {
      id: "gemini-2.5-pro",
      label: "Gemini 2.5 Pro (Deep Reasoning & Complex STEM)",
    },
  ];

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function generateContent({
    prompt,
    systemInstruction = "",
    responseSchema = null,
    temperature = 0.4,
    maxRetries = 3,
  }) {
    const settings = StorageService.getSettings();
    const apiKey = (settings.apiKey || "").trim();
    const proxyUrl = (settings.proxyUrl || "").trim();
    const model = settings.model || "gemini-3-flash-preview";

    if (!apiKey && !proxyUrl) {
      throw new Error(
        "Missing Gemini API Key. Please configure your API key in Settings.",
      );
    }

    showLoadingDialog();

    const endpoint = proxyUrl
      ? proxyUrl
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const payload = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: "application/json",
      },
    };

    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }

    if (responseSchema) {
      payload.generationConfig.responseSchema = responseSchema;
    }

    let attempt = 0;
    try {
      while (attempt <= maxRetries) {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (response.status === 429) {
            if (attempt === maxRetries) {
              throw new Error(
                "Gemini API rate limit exceeded (429). Please wait a moment and try again.",
              );
            }
            await sleep(Math.pow(2, attempt) * 1200);
            attempt++;
            continue;
          }

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            const msg =
              errData?.error?.message ||
              `API request failed with HTTP ${response.status}`;
            throw new Error(msg);
          }

          const data = await response.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!text) {
            throw new Error(
              "Gemini returned an empty response. Try adjusting your prompt or model.",
            );
          }
          return text;
        } catch (err) {
          if (
            attempt >= maxRetries ||
            err.message.includes("Missing Gemini API Key") ||
            err.message.includes("API key not valid")
          ) {
            throw err;
          }
          await sleep(Math.pow(2, attempt) * 1000);
          attempt++;
        }
      }
    } finally {
      hideLoadingDialog();
    }
  }

  async function testConnection() {
    const text = await generateContent({
      prompt: 'Return JSON: {"status":"connected"}',
      systemInstruction: "Respond with valid JSON only.",
      temperature: 0,
      maxRetries: 1,
    });
    const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
    return parsed.status === "connected";
  }

  return {
    AVAILABLE_MODELS,
    generateContent,
    testConnection,
  };
})();

/**
 * ============================================================================
 * MODULE 4: prompt-builder.js — Token-Efficient, Schema-Enforced Prompt Engine
 * ============================================================================
 */
const PromptBuilder = (() => {
  function buildSystemInstruction(language) {
    return [
      "You are an expert academic assessment architect and subject-matter educator.",
      "Generate factually accurate, unambiguous, high-yield exam questions.",
      "CRITICAL RULES:",
      "1. Output ONLY valid raw JSON matching the requested structure. Never wrap in markdown code fences.",
      "2. Never invent false statistics, dates, or fake citations.",
      `3. Write all question text, options, hints, and explanations strictly in ${language}.`,
      "4. Ensure zero duplicate questions within the quiz.",
      "5. Question type schemas:",
      '   - "single_select": 4 distinct options, "correctAnswer" is integer index (0..3).',
      '   - "multi_select": 4 distinct options, "correctAnswers" is sorted array of integer indices (e.g. [0, 2]).',
      '   - "true_false": options MUST be ["True", "False"] (or localized equivalent), "correctAnswer" is 0 or 1.',
      '   - "fill_blank": question includes "____", "correctText" is the exact expected short answer string, plus "acceptableAnswers" array of valid variants.',
      '   - "matching": "pairs" is an array of 4 objects [{"left":"Term","right":"Definition"}], and "correctMapping" is [0,1,2,3] corresponding to right indices.',
    ].join("\n");
  }

  function buildQuizPrompt(config) {
    const subject =
      config.subject === "Custom Subject"
        ? config.customSubject
        : config.subject;
    const formatInstruction =
      config.format === "mixed"
        ? "Use a balanced mix of single_select, multi_select, true_false, fill_blank, and matching questions."
        : `All questions MUST use the exact type "${config.format}".`;

    const excludedQuestions = Array.isArray(config.excludedQuestions)
      ? config.excludedQuestions.slice(-150)
      : [];
    const exclusionInstruction = excludedQuestions.length
      ? `\nDo NOT repeat any of these previously generated questions. Avoid exact duplicates, close paraphrases, and questions that test the same fact or concept:\n${excludedQuestions.map((question) => `- ${question}`).join("\n")}\n`
      : "";

    return `Create a ${config.questionCount}-question assessment on Subject: "${subject}"${
      config.topic ? `, Topic: "${config.topic}"` : ""
    }${config.subtopic ? `, Subtopic/Chapter: "${config.subtopic}"` : ""}.
Difficulty Level: ${config.difficulty}.
Language: ${config.language}.
${formatInstruction}
${config.includeHints ? 'Include a helpful non-spoiler "hint" for every question.' : 'Set "hint" to "".'}
${config.includeExplanations ? 'Include a concise, accurate "explanation" for every question.' : 'Set "explanation" to "".'}
${config.includeReferences ? 'Include a real, verifiable textbook/standard reference in "reference" only if certain; otherwise "".' : ""}
${config.customInstructions ? `Additional Educator Instructions: ${config.customInstructions}` : ""}
${exclusionInstruction}
Return a single JSON object with keys:
{
  "title": "Descriptive Quiz Title",
  "subject": "${subject}",
  "difficulty": "${config.difficulty}",
  "language": "${config.language}",
  "questions": [
    {
      "id": 1,
      "type": "single_select | multi_select | true_false | fill_blank | matching",
      "question": "Question prompt",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "correctAnswers": [0, 2],
      "correctText": "Expected text for fill_blank",
      "acceptableAnswers": ["variant1"],
      "pairs": [{"left": "Item 1", "right": "Match 1"}],
      "explanation": "Why the answer is correct",
      "hint": "Conceptual clue",
      "difficulty": "${config.difficulty === "Mixed" ? "Easy|Medium|Hard" : config.difficulty}",
      "topic": "${config.topic || subject}",
      "reference": ""
    }
  ]
}`;
  }

  function buildSingleQuestionRegenPrompt(
    quizMeta,
    existingQuestion,
    allQuestions,
  ) {
    const existingPrompts = allQuestions
      .map((q) => `- ${q.question}`)
      .join("\n");
    return `Generate ONE replacement question for a quiz on "${quizMeta.subject}" (${quizMeta.language}, Difficulty: ${existingQuestion.difficulty || quizMeta.difficulty}).
Question Type MUST be: "${existingQuestion.type}".
Topic tag: "${existingQuestion.topic || quizMeta.subject}".
Do NOT repeat any of these existing questions:
${existingPrompts}

Return ONLY a single valid JSON object representing the question with keys: id, type, question, options, correctAnswer, correctAnswers, correctText, acceptableAnswers, pairs, explanation, hint, difficulty, topic, reference.`;
  }

  return {
    buildSystemInstruction,
    buildQuizPrompt,
    buildSingleQuestionRegenPrompt,
  };
})();

/**
 * ============================================================================
 * MODULE 5: duplicate-detector.js — Persistent Question History & Similarity
 * ============================================================================
 */
const DuplicateDetector = (() => {
  const HISTORY_KEY = "quizforge_question_history_v1";
  const MAX_HISTORY_PER_TOPIC = 500;
  const EXACT_THRESHOLD = 0.92;
  const SIMILAR_THRESHOLD = 0.72;
  const STOP_WORDS = new Set([
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "how",
    "in",
    "is",
    "it",
    "of",
    "on",
    "or",
    "that",
    "the",
    "to",
    "what",
    "when",
    "which",
    "who",
    "why",
    "with",
  ]);

  function normalizeText(text) {
    return String(text || "")
      .normalize("NFKC")
      .toLowerCase()
      // Keep Unicode letters and numbers (including Devanagari) so Hindi
      // questions retain meaningful fingerprints instead of becoming empty.
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
      .replace(/\b([a-z]{3,})s\b/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenSet(text) {
    return new Set(
      normalizeText(text)
        .split(" ")
        .filter((token) => token.length > 2 && !STOP_WORDS.has(token)),
    );
  }

  function getTopicKey(configOrQuiz) {
    return normalizeText(
      [
        configOrQuiz.subject || configOrQuiz.customSubject,
        configOrQuiz.topic,
        configOrQuiz.subtopic,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }

  function getFingerprint(text) {
    return normalizeText(text);
  }

  function readHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      console.error("Could not read question history:", error);
      return {};
    }
  }

  function writeHistory(history) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      return true;
    } catch (error) {
      console.error("Could not save question history:", error);
      Utils.toast("Question history could not be saved.", "error");
      return false;
    }
  }

  function jaccardSimilarity(left, right) {
    const leftTokens = tokenSet(left);
    const rightTokens = tokenSet(right);
    if (!leftTokens.size || !rightTokens.size) return 0;
    let intersection = 0;
    leftTokens.forEach((token) => {
      if (rightTokens.has(token)) intersection++;
    });
    return intersection / new Set([...leftTokens, ...rightTokens]).size;
  }

  function sequenceSimilarity(left, right) {
    const a = normalizeText(left).split(" ");
    const b = normalizeText(right).split(" ");
    if (!a.length || !b.length) return 0;
    const matrix = Array.from({ length: a.length + 1 }, () =>
      new Array(b.length + 1).fill(0),
    );
    let longest = 0;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1] + 1;
          longest = Math.max(longest, matrix[i][j]);
        }
      }
    }
    return longest / Math.max(a.length, b.length);
  }

  function similarity(left, right) {
    const leftFingerprint = getFingerprint(left);
    const rightFingerprint = getFingerprint(right);
    if (!leftFingerprint || !rightFingerprint) return 0;
    if (leftFingerprint === rightFingerprint) return 1;
    const tokenSimilarity = jaccardSimilarity(leftFingerprint, rightFingerprint);
    const sequence = sequenceSimilarity(leftFingerprint, rightFingerprint);
    return Math.max(tokenSimilarity, sequence);
  }

  function getTopicHistory(configOrQuiz) {
    const topicKey = getTopicKey(configOrQuiz);
    return readHistory()[topicKey] || [];
  }

  function getAllHistory() {
    return Object.values(readHistory()).flat().slice(-1500);
  }

  function isDuplicate(questionText, candidates) {
    const fingerprint = getFingerprint(questionText);
    if (!fingerprint) return true;
    return candidates.some((candidate) => {
      const candidateText =
        typeof candidate === "string" ? candidate : candidate.question;
      const candidateFingerprint = getFingerprint(candidateText);
      if (fingerprint === candidateFingerprint) return true;
      const score = similarity(fingerprint, candidateFingerprint);
      return score >= EXACT_THRESHOLD || score >= SIMILAR_THRESHOLD;
    });
  }

  function filterUniqueQuestions(questions, configOrQuiz) {
    // Compare against the selected subject/topic only; unrelated subjects
    // should not suppress valid questions with similar wording.
    const history = getTopicHistory(configOrQuiz);
    const accepted = [];
    questions.forEach((question) => {
      if (isDuplicate(question.question, [...history, ...accepted])) return;
      accepted.push(question);
    });
    return accepted;
  }

  function recordQuestions(questions, configOrQuiz) {
    if (!questions.length) return;
    const history = readHistory();
    const topicKey = getTopicKey(configOrQuiz);
    const existing = Array.isArray(history[topicKey]) ? history[topicKey] : [];
    const combined = [...existing];
    questions.forEach((question) => {
      const text = String(question.question || "").trim();
      if (!text || isDuplicate(text, combined)) return;
      combined.push({
        question: text,
        fingerprint: getFingerprint(text),
        createdAt: new Date().toISOString(),
      });
    });
    history[topicKey] = combined.slice(-MAX_HISTORY_PER_TOPIC);
    writeHistory(history);
  }

  function clearHistory() {
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch (error) {
      console.error("Could not clear question history:", error);
    }
  }

  return {
    getTopicKey,
    getTopicHistory,
    getAllHistory,
    isDuplicate,
    filterUniqueQuestions,
    recordQuestions,
    clearHistory,
  };
})();

/**
 * ============================================================================
 * MODULE 6: quiz-generator.js — JSON Recovery, Validation & Normalization
 * ============================================================================
 */
const QuizGenerator = (() => {
  // Recover valid JSON even if model adds stray prose or markdown fences
  function extractAndParseJSON(rawText) {
    let cleaned = rawText.trim();
    // Strip markdown fences if present
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    try {
      return JSON.parse(cleaned);
    } catch {
      // Fallback: extract outermost JSON object
      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        const slice = cleaned.slice(firstBrace, lastBrace + 1);
        return JSON.parse(slice);
      }
      throw new Error(
        "AI response could not be parsed as valid JSON. Please regenerate.",
      );
    }
  }

  function normalizeAndValidateQuestion(q, index, fallbackMeta) {
    if (
      !q ||
      typeof q !== "object" ||
      !q.question ||
      typeof q.question !== "string"
    ) {
      throw new Error(`Question #${index + 1} is missing valid question text.`);
    }

    const validTypes = [
      "single_select",
      "multi_select",
      "true_false",
      "fill_blank",
      "matching",
    ];
    const type = validTypes.includes(q.type) ? q.type : "single_select";

    const base = {
      id: index + 1,
      type,
      question: q.question.trim(),
      explanation:
        typeof q.explanation === "string" ? q.explanation.trim() : "",
      hint: typeof q.hint === "string" ? q.hint.trim() : "",
      difficulty: q.difficulty || fallbackMeta.difficulty || "Medium",
      topic: q.topic || fallbackMeta.topic || fallbackMeta.subject || "General",
      reference: typeof q.reference === "string" ? q.reference.trim() : "",
    };

    if (type === "single_select") {
      if (!Array.isArray(q.options) || q.options.length < 2) {
        throw new Error(
          `Single-select question #${index + 1} lacks valid options.`,
        );
      }
      const options = q.options.slice(0, 4).map((o) => String(o));
      const ans = q.correctAnswer;
      if (!Number.isInteger(ans) || ans < 0 || ans >= options.length) {
        throw new Error(
          `Single-select question #${index + 1} has a missing or invalid correctAnswer index.`,
        );
      }
      return { ...base, options, correctAnswer: ans };
    }

    if (type === "multi_select") {
      if (!Array.isArray(q.options) || q.options.length < 2) {
        throw new Error(
          `Multi-select question #${index + 1} lacks valid options.`,
        );
      }
      const options = q.options.slice(0, 4).map((o) => String(o));
      if (!Array.isArray(q.correctAnswers) || q.correctAnswers.length === 0) {
        throw new Error(
          `Multi-select question #${index + 1} lacks correctAnswers.`,
        );
      }
      const answers = [...new Set(q.correctAnswers)];
      if (answers.some((i) => !Number.isInteger(i) || i < 0 || i >= options.length)) {
        throw new Error(
          `Multi-select question #${index + 1} has an invalid correctAnswers index.`,
        );
      }
      return {
        ...base,
        options,
        correctAnswers: answers.sort((a, b) => a - b),
      };
    }

    if (type === "true_false") {
      const options =
        Array.isArray(q.options) && q.options.length === 2
          ? q.options.map(String)
          : ["True", "False"];
      const rawAnswer = q.correctAnswer;
      let ans;
      if (rawAnswer === 0 || rawAnswer === 1) {
        ans = rawAnswer;
      } else if (rawAnswer === true || String(rawAnswer).toLowerCase() === "true") {
        ans = 0;
      } else if (rawAnswer === false || String(rawAnswer).toLowerCase() === "false") {
        ans = 1;
      } else {
        throw new Error(
          `True/false question #${index + 1} has a missing or invalid correctAnswer.`,
        );
      }
      return { ...base, options, correctAnswer: ans };
    }

    if (type === "fill_blank") {
      const correctText = String(
        q.correctText || (Array.isArray(q.options) ? q.options[0] : "") || "",
      ).trim();
      if (!correctText) {
        throw new Error(
          `Fill-in-the-blank question #${index + 1} lacks a correct answer.`,
        );
      }
      const acceptable = Array.isArray(q.acceptableAnswers)
        ? q.acceptableAnswers.map((s) => String(s).trim()).filter(Boolean)
        : [correctText];
      if (
        !acceptable.some((a) => a.toLowerCase() === correctText.toLowerCase())
      ) {
        acceptable.unshift(correctText);
      }
      return { ...base, correctText, acceptableAnswers: acceptable };
    }

    if (type === "matching") {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) {
        throw new Error(`Matching question #${index + 1} lacks valid pairs.`);
      }
      const pairs = q.pairs.slice(0, 5).map((p) => ({
        left: String(p.left || "").trim(),
        right: String(p.right || "").trim(),
      }));
      if (pairs.some((pair) => !pair.left || !pair.right)) {
        throw new Error(`Matching question #${index + 1} contains an empty pair.`);
      }
      const normalizedRight = pairs.map((pair) => pair.right.normalize("NFKC").toLowerCase());
      if (new Set(normalizedRight).size !== normalizedRight.length) {
        throw new Error(
          `Matching question #${index + 1} must have unique right-side answers.`,
        );
      }
      // Preserve pair identity while mapping each left item to its shuffled choice.
      const rightItems = pairs.map((p) => p.right);
      const shuffledRight = Utils.shuffleArray(rightItems);
      const correctMapping = pairs.map((p) => shuffledRight.indexOf(p.right));
      return {
        ...base,
        pairs,
        shuffledRight,
        correctMapping,
      };
    }

    return base;
  }

  async function generateUniqueQuestions(config, requestedCount) {
    const history = DuplicateDetector.getTopicHistory(config);
    const excludedQuestions = history.map((item) =>
      typeof item === "string" ? item : item.question,
    );
    const accepted = [];
    let generatedTitle = "";
    const maxAttempts = 3;

    for (
      let attempt = 0;
      attempt < maxAttempts && accepted.length < requestedCount;
      attempt++
    ) {
      const remaining = requestedCount - accepted.length;
      const batchSize = Math.min(
        50,
        Math.max(remaining + 3, Math.ceil(remaining * 1.35)),
      );
      const batchConfig = {
        ...config,
        questionCount: batchSize,
        excludedQuestions,
      };
      const raw = await GeminiService.generateContent({
        prompt: PromptBuilder.buildQuizPrompt(batchConfig),
        systemInstruction: PromptBuilder.buildSystemInstruction(
          config.language,
        ),
        temperature: 0.35 + attempt * 0.08,
      });
      const parsed = extractAndParseJSON(raw);
      if (!Array.isArray(parsed?.questions)) {
        throw new Error("Generated quiz contained no valid questions.");
      }
      if (!generatedTitle && typeof parsed.title === "string") {
        generatedTitle = parsed.title.trim();
      }
      const normalized = parsed.questions.map((q, idx) =>
        normalizeAndValidateQuestion(q, idx, {
          subject:
            config.subject === "Custom Subject"
              ? config.customSubject
              : config.subject,
          topic: config.topic,
          difficulty: config.difficulty,
        }),
      );
      const unique = DuplicateDetector.filterUniqueQuestions(
        normalized,
        config,
      ).filter(
        (question) =>
          !DuplicateDetector.isDuplicate(question.question, accepted),
      );
      accepted.push(...unique.slice(0, remaining));
    }

    DuplicateDetector.recordQuestions(accepted, config);
    return { questions: accepted, title: generatedTitle };
  }

  function prepareQuestions(questions, config) {
    let prepared = [...questions];
    if (config.shuffleQuestions) {
      prepared = Utils.shuffleArray(prepared).map((q, i) => ({
        ...q,
        id: i + 1,
      }));
    }

    if (config.shuffleOptions) {
      prepared = prepared.map((q) => {
        if (q.type === "single_select" || q.type === "true_false") {
          const correctVal = q.options[q.correctAnswer];
          const newOpts = Utils.shuffleArray(q.options);
          return {
            ...q,
            options: newOpts,
            correctAnswer: newOpts.indexOf(correctVal),
          };
        }
        if (q.type === "multi_select") {
          const correctVals = q.correctAnswers.map((idx) => q.options[idx]);
          const newOpts = Utils.shuffleArray(q.options);
          const newAns = correctVals
            .map((v) => newOpts.indexOf(v))
            .sort((a, b) => a - b);
          return { ...q, options: newOpts, correctAnswers: newAns };
        }
        if (q.type === "matching" && Array.isArray(q.shuffledRight)) {
          const newRight = Utils.shuffleArray(q.shuffledRight);
          const newMapping = (q.correctMapping || []).map((oldIndex) =>
            newRight.indexOf(q.shuffledRight[oldIndex]),
          );
          return { ...q, shuffledRight: newRight, correctMapping: newMapping };
        }
        return q;
      });
    }
    return prepared;
  }

  async function generateQuiz(config) {
    const subject =
      config.subject === "Custom Subject"
        ? config.customSubject
        : config.subject;
    const generated = await generateUniqueQuestions(
      config,
      config.questionCount,
    );
    let questions = generated.questions;
    if (!questions.length) {
      throw new Error(
        "Generated quiz contained zero valid questions. Please try again.",
      );
    }

    questions = prepareQuestions(questions, config);

    const quizObj = {
      id: Utils.generateId("quiz"),
      title:
        generated.title ||
        `${subject}${config.topic ? `: ${config.topic}` : ""} Quiz`,
      subject,
      topic: config.topic || "",
      difficulty: config.difficulty,
      language: config.language,
      config: { ...config },
      questions,
      aiGeneratedDisclaimer: true,
      createdAt: new Date().toISOString(),
    };

    StorageService.saveQuiz(quizObj);
    return quizObj;
  }

  async function regenerateSingleQuestion(quiz, questionIndex) {
    const target = quiz.questions[questionIndex];
    const sys = PromptBuilder.buildSystemInstruction(
      quiz.language || "English",
    );
    const prompt = PromptBuilder.buildSingleQuestionRegenPrompt(
      quiz,
      target,
      quiz.questions,
    );

    const raw = await GeminiService.generateContent({
      prompt,
      systemInstruction: sys,
      temperature: 0.5,
    });

    const parsed = extractAndParseJSON(raw);
    const normalized = normalizeAndValidateQuestion(parsed, questionIndex, {
      subject: quiz.subject,
      topic: target.topic,
      difficulty: target.difficulty,
    });

    quiz.questions[questionIndex] = normalized;
    StorageService.saveQuiz(quiz);
    return normalized;
  }

  return {
    generateQuiz,
    generateUniqueQuestions,
    prepareQuestions,
    regenerateSingleQuestion,
  };
})();

/**
 * ============================================================================
 * MODULE 6: quiz-engine.js — Interactive Exam Engine, Palette, Timer & Shortcuts
 * ============================================================================
 */
const QuizEngine = (() => {
  let state = null;
  let timerInterval = null;
  let questionStartTimestamp = null;

  function startQuiz(quiz, options = {}) {
    const settings = StorageService.getSettings();
    const timerMinutes =
      options.timerMinutes !== undefined
        ? options.timerMinutes
        : (quiz.config?.timerMinutes ?? settings.defaultTimerMinutes);
    const totalSeconds = Math.max(0, Number(timerMinutes) * 60);
    quiz = {
      ...quiz,
      questions: QuizGenerator.prepareQuestions(quiz.questions, {
        shuffleQuestions: Boolean(settings.shuffleQuestions),
        shuffleOptions: Boolean(settings.shuffleOptions),
      }),
    };

    state = {
      quiz,
      sessionId: Utils.generateId("quiz_attempt"),
      currentIndex: 0,
      answers: {}, // { [qIndex]: value }
      visited: { 0: true },
      markedForReview: {},
      timeSpentPerQuestion: {}, // { [qIndex]: seconds }
      hintVisible: {},
      instantChecked: {},
      totalSeconds,
      remainingSeconds: totalSeconds,
      hasTimer: totalSeconds > 0,
      isPaused: false,
      negativeMarking:
        options.negativeMarking !== undefined
          ? options.negativeMarking
          : (quiz.config?.negativeMarking ?? settings.negativeMarking),
      negativeMarkValue: settings.negativeMarkValue || 0.25,
      instantFeedback:
        options.instantFeedback !== undefined
          ? options.instantFeedback
          : settings.instantFeedback,
      startedAt: new Date().toISOString(),
      isSubmitting: false,
    };

    questionStartTimestamp = Date.now();
    StorageService.saveActiveSession(state);
    startTimer();
    App.navigate("practice");
  }

  function resumeActiveSession() {
    const saved = StorageService.getActiveSession();
    if (!saved || !saved.quiz) {
      Utils.toast("No active quiz session found.", "warning");
      return false;
    }
    state = {
      ...saved,
      sessionId: saved.sessionId || Utils.generateId("quiz_attempt"),
      isPaused: false,
      isSubmitting: false,
    };
    questionStartTimestamp = Date.now();
    startTimer();
    App.navigate("practice");
    return true;
  }

  function recordTimeOnCurrentQuestion() {
    if (!state || questionStartTimestamp === null) return;
    const elapsed = Math.round((Date.now() - questionStartTimestamp) / 1000);
    const idx = state.currentIndex;
    state.timeSpentPerQuestion[idx] =
      (state.timeSpentPerQuestion[idx] || 0) + elapsed;
    questionStartTimestamp = Date.now();
  }

  function startTimer() {
    stopTimer();
    if (!state || !state.hasTimer) return;
    timerInterval = setInterval(() => {
      if (!state || state.isPaused || state.isSubmitting) return;
      state.remainingSeconds -= 1;

      const timerEl = document.getElementById("quiz-timer-display");
      if (timerEl) {
        timerEl.textContent = Utils.formatDuration(state.remainingSeconds);
        if (state.remainingSeconds <= 60) {
          timerEl.classList.add("text-rose-500");
        }
      }

      if (state.remainingSeconds % 5 === 0) {
        StorageService.saveActiveSession(state);
      }

      if (state.remainingSeconds <= 0) {
        stopTimer();
        Utils.toast("Time expired! Auto-submitting your quiz...", "warning");
        submitQuiz(true);
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function togglePause() {
    if (!state || !state.hasTimer) return;
    if (!state.isPaused) {
      recordTimeOnCurrentQuestion();
      state.isPaused = true;
    } else {
      state.isPaused = false;
      questionStartTimestamp = Date.now();
    }
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function goToQuestion(index) {
    if (!state) return;
    if (index < 0 || index >= state.quiz.questions.length) return;
    recordTimeOnCurrentQuestion();
    state.currentIndex = index;
    state.visited[index] = true;
    StorageService.saveActiveSession(state);
    Utils.playSound("click");
    App.renderCurrentView();
  }

  function isAnswered(index) {
    if (!state) return false;
    const q = state.quiz.questions[index];
    const ans = state.answers[index];
    if (ans === undefined || ans === null) return false;
    if (q.type === "multi_select") return Array.isArray(ans) && ans.length > 0;
    if (q.type === "fill_blank")
      return typeof ans === "string" && ans.trim().length > 0;
    if (q.type === "matching")
      return (
        Array.isArray(ans) &&
        ans.some((v) => v !== null && v !== undefined && v !== "")
      );
    return true;
  }

  function selectSingleAnswer(optionIndex) {
    if (!state || state.isPaused) return;
    state.answers[state.currentIndex] = optionIndex;
    if (state.instantFeedback) state.instantChecked[state.currentIndex] = true;
    recordInstantMistake(state.currentIndex);
    Utils.playSound("click");
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function toggleMultiAnswer(optionIndex) {
    if (!state || state.isPaused) return;
    const curr = Array.isArray(state.answers[state.currentIndex])
      ? [...state.answers[state.currentIndex]]
      : [];
    const pos = curr.indexOf(optionIndex);
    if (pos >= 0) curr.splice(pos, 1);
    else curr.push(optionIndex);
    state.answers[state.currentIndex] = curr.sort((a, b) => a - b);
    if (state.instantFeedback) {
      if (isAnswered(state.currentIndex))
        state.instantChecked[state.currentIndex] = true;
      else delete state.instantChecked[state.currentIndex];
    }
    recordInstantMistake(state.currentIndex);
    Utils.playSound("click");
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function setFillBlankAnswer(text) {
    if (!state || state.isPaused) return;
    state.answers[state.currentIndex] = text;
    StorageService.saveActiveSession(state);
  }

  function setMatchingAnswer(leftIdx, rightIdxValue) {
    if (!state || state.isPaused) return;
    const q = state.quiz.questions[state.currentIndex];
    const curr = Array.isArray(state.answers[state.currentIndex])
      ? [...state.answers[state.currentIndex]]
      : new Array(q.pairs.length).fill(null);
    curr[leftIdx] = rightIdxValue === "" ? null : Number(rightIdxValue);
    state.answers[state.currentIndex] = curr;
    if (
      state.instantFeedback &&
      curr.every((value) => value !== null && value !== undefined)
    ) {
      state.instantChecked[state.currentIndex] = true;
    }
    recordInstantMistake(state.currentIndex);
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function clearCurrentAnswer() {
    if (!state || state.isPaused) return;
    delete state.answers[state.currentIndex];
    delete state.instantChecked[state.currentIndex];
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function toggleMarkForReview() {
    if (!state || state.isPaused) return;
    const idx = state.currentIndex;
    state.markedForReview[idx] = !state.markedForReview[idx];
    Utils.playSound("click");
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function toggleHint() {
    if (!state) return;
    const idx = state.currentIndex;
    state.hintVisible[idx] = !state.hintVisible[idx];
    App.renderCurrentView();
  }

  function checkInstantFeedback() {
    if (!state || !state.instantFeedback || !isAnswered(state.currentIndex))
      return;
    state.instantChecked[state.currentIndex] = true;
    recordInstantMistake(state.currentIndex);
    StorageService.saveActiveSession(state);
    App.renderCurrentView();
  }

  function recordInstantMistake(questionIndex) {
    if (
      !state ||
      !state.instantFeedback ||
      !state.instantChecked[questionIndex]
    )
      return;
    const question = state.quiz.questions[questionIndex];
    const answer = state.answers[questionIndex];
    if (ResultsEngine.isQuestionCorrect(question, answer)) return;
    StorageService.recordMistake(question, answer, {
      subject: state.quiz.subject,
      quizTitle: state.quiz.title,
      language: state.quiz.language,
      attemptId: state.sessionId,
    });
  }

  function confirmSubmit() {
    if (!state) return;
    const total = state.quiz.questions.length;
    let answeredCount = 0;
    let reviewCount = 0;
    for (let i = 0; i < total; i++) {
      if (isAnswered(i)) answeredCount++;
      if (state.markedForReview[i]) reviewCount++;
    }
    const unansweredCount = total - answeredCount;

    Utils.openModal({
      title: "Submit Quiz Attempt?",
      bodyHTML: `
            <div class="space-y-3">
              <p>Are you ready to finalize and grade your responses?</p>
              <div class="grid grid-cols-3 gap-2 p-3 rounded-lg surface-subtle text-center">
                <div>
                  <div class="text-base font-semibold text-emerald-500">${answeredCount}</div>
                  <div class="text-[11px] text-muted-theme">Answered</div>
                </div>
                <div>
                  <div class="text-base font-semibold text-amber-500">${unansweredCount}</div>
                  <div class="text-[11px] text-muted-theme">Unanswered</div>
                </div>
                <div>
                  <div class="text-base font-semibold text-indigo-400">${reviewCount}</div>
                  <div class="text-[11px] text-muted-theme">Marked</div>
                </div>
              </div>
            </div>
          `,
      confirmText: "Submit & View Results",
      cancelText: "Continue Practicing",
      onConfirm: () => submitQuiz(false),
    });
  }

  function submitQuiz(autoSubmitted = false) {
    if (!state || state.isSubmitting) return;
    state.isSubmitting = true;
    stopTimer();
    recordTimeOnCurrentQuestion();

    const result = ResultsEngine.evaluateAttempt(state, autoSubmitted);
    result.breakdown
      .filter((item) => item.status === "incorrect")
      .forEach((item) =>
        StorageService.recordMistake(item.question, item.userAnswer, {
          subject: result.subject,
          quizTitle: result.quizTitle,
          language: result.language,
          attemptId: state.sessionId,
        }),
      );
    StorageService.saveAttempt(result);
    StorageService.clearActiveSession();
    state = null;

    Utils.playSound("complete");
    App.viewResult(result.id);
  }

  function getPaletteStatus(index) {
    const visited = !!state.visited[index];
    const answered = isAnswered(index);
    const marked = !!state.markedForReview[index];

    if (answered && marked) return "answered_marked";
    if (marked) return "marked";
    if (answered) return "answered";
    if (visited) return "not_answered";
    return "not_visited";
  }

  function getState() {
    return state;
  }

  // Keyboard navigation shortcuts during active practice
  document.addEventListener("keydown", (e) => {
    if (!state || App.getCurrentRoute() !== "practice" || state.isPaused)
      return;
    if (
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
    )
      return;

    if (e.key === "ArrowRight" || e.key.toLowerCase() === "n") {
      goToQuestion(state.currentIndex + 1);
    } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") {
      goToQuestion(state.currentIndex - 1);
    } else if (e.key.toLowerCase() === "m") {
      toggleMarkForReview();
    } else if (["1", "2", "3", "4"].includes(e.key)) {
      const optIdx = Number(e.key) - 1;
      const q = state.quiz.questions[state.currentIndex];
      if (
        q.type === "single_select" ||
        (q.type === "true_false" && optIdx < 2)
      ) {
        selectSingleAnswer(optIdx);
      } else if (q.type === "multi_select") {
        toggleMultiAnswer(optIdx);
      }
    }
  });

  return {
    startQuiz,
    resumeActiveSession,
    togglePause,
    goToQuestion,
    isAnswered,
    selectSingleAnswer,
    toggleMultiAnswer,
    setFillBlankAnswer,
    setMatchingAnswer,
    clearCurrentAnswer,
    toggleMarkForReview,
    toggleHint,
    checkInstantFeedback,
    confirmSubmit,
    submitQuiz,
    getPaletteStatus,
    getState,
  };
})();

/**
 * ============================================================================
 * MODULE 6B: multiplayer.js — PeerJS Room Host, Synchronized Quiz & Leaderboard
 * ============================================================================
 */
const Multiplayer = (() => {
  const PEER_PREFIX = "quizforge-";
  const REACTIONS = ["👏", "🎉", "🔥", "💪", "😊"];
  const ANSWER_FIELDS = new Set([
    "correctAnswer",
    "correctAnswers",
    "correctText",
    "acceptableAnswers",
    "correctMapping",
    "explanation",
  ]);
  let peer = null;
  let role = null;
  let roomCode = "";
  let playerId = "";
  let playerName = "";
  let connection = null;
  let hostConnections = new Map();
  let players = new Map();
  let canonicalQuiz = null;
  let publicQuiz = null;
  let roomQuizReference = null;
  let roomQuestionOrder = null;
  let roomQuestionOrderApplied = false;
  let answers = {};
  let status = "idle";
  let networkState = "connected";
  let startAt = 0;
  let deadlineAt = 0;
  let completionMs = null;
  let gameIndex = 0;
  let leaderboard = [];
  let reactionFeed = [];
  let reactionTimers = new Map();
  let lastReactionAt = 0;
  let timerInterval = null;
  let endBroadcastTimer = null;
  let endBroadcastAttempts = 0;
  let endedAcknowledgements = new Set();
  let reconnectTimer = null;
  let connectionAttemptTimer = null;
  let handshakeTimer = null;
  let guestReconnectAttempts = 0;
  let signalingReconnectAttempts = 0;
  let textAnswerTimer = null;
  let pendingTextAnswer = null;
  let hostQuizMode = "saved";
  let hostSetupStep = 1;
  let hostNameDraft = "";
  const PLAYER_NAME_STORAGE_KEY = "quizforge_multiplayer_player_name_v1";

  function getSavedPlayerName() {
    try { return String(localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || "").trim().slice(0, 40); }
    catch (_) { return ""; }
  }

  function requirePlayerName(name) {
    const normalized = String(name || "").trim().replace(/\s+/g, " ").slice(0, 40);
    if (!normalized) {
      Utils.toast("Enter your player name before continuing.", "warning");
      const input = document.getElementById("multiplayer-host-name") || document.getElementById("multiplayer-join-name");
      input?.focus();
      input?.setAttribute("aria-invalid", "true");
      return "";
    }
    try { localStorage.setItem(PLAYER_NAME_STORAGE_KEY, normalized); }
    catch (error) { console.warn("Could not save multiplayer player name:", error); }
    hostNameDraft = normalized;
    return normalized;
  }
  let hostSelectedSavedQuizId = "";
  let hostSelectedPreloadedPath = "";
  let hostPreloadedFolderFilter = "ALL";
  let preloadedCatalogSyncStarted = false;
  let isGeneratingHostQuiz = false;
  let rematchDialogOpen = false;
  let roomLocked = false;
  let isPaused = false;
  let pausedRemainingMs = 0;
  let showQuestionGrid = false;
  let isSpectator = false;
  let shuffleQuestions = false;
  let countdownTimer = null;
  let countdownCount = null;
  let incomingQuizTransfers = new Map();
  let outgoingQuizTransferAcks = new Map();
  let outgoingQuizTransferQueues = new WeakMap();
  let heartbeatTimer = null;
  let heartbeatLastPongAt = 0;
  let heartbeatSequence = 0;
  let endedSendTimes = new WeakMap();
  const QUIZ_TRANSFER_CHUNK_SIZE = 8 * 1024;
  const QUIZ_TRANSFER_WINDOW_CHUNKS = 4;
  const QUIZ_TRANSFER_ACK_TIMEOUT = 8000;
  const QUIZ_TRANSFER_MAX_BYTES = 12 * 1024 * 1024;
  const HEARTBEAT_INTERVAL = 12000;
  const HEARTBEAT_TIMEOUT = 36000;

  // Optional PeerServer config: window.QUIZFORGE_PEER_OPTIONS = { host, port, path, secure, key }
  function getPeerOptions() { return { host: "0.peerjs.com", port: 443, path: "/", secure: true, ...(window.QUIZFORGE_PEER_OPTIONS || {}), debug: 0 }; }

  function makePlayerId(code) {
    const key = `quizforge-player-${code}`;
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = Utils.generateId("player");
      sessionStorage.setItem(key, id);
    }
    return id;
  }

  function safeAnswers(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw).filter(([index, value]) => {
        const idx = Number(index);
        return (
          Number.isInteger(idx) &&
          idx >= 0 &&
          (typeof value === "number" ||
            typeof value === "string" ||
            (Array.isArray(value) &&
              value.every((item) => Number.isInteger(item) || item === null)))
        );
      }),
    );
  }

  function loadSavedAnswers(code) {
    try {
      return safeAnswers(
        JSON.parse(sessionStorage.getItem(`quizforge-answers-${code}`) || "{}"),
      );
    } catch (error) {
      console.warn("Could not restore multiplayer answers:", error);
      return {};
    }
  }

  function loadSavedCompletion(code) {
    const raw = sessionStorage.getItem(`quizforge-completion-${code}`);
    if (raw === null) return null;
    const saved = Number(raw);
    return Number.isFinite(saved) && saved >= 0 ? saved : null;
  }

  function normalizeCompletion(value) {
    if (value === null || value === undefined || value === "") return null;
    const time = Number(value);
    return Number.isFinite(time) && time >= 0 ? time : null;
  }

  function saveAnswers() {
    if (role !== "guest" || !roomCode) return;
    try {
      sessionStorage.setItem(
        `quizforge-answers-${roomCode}`,
        JSON.stringify(answers),
      );
      if (completionMs !== null)
        sessionStorage.setItem(
          `quizforge-completion-${roomCode}`,
          String(completionMs),
        );
    } catch (error) {
      console.warn("Could not save multiplayer answers:", error);
    }
  }

  function stripAnswers(quiz) {
    return {
      ...quiz,
      questions: quiz.questions.map((question) => {
        const safeQuestion = Object.fromEntries(
          Object.entries(question).filter(([key]) => !ANSWER_FIELDS.has(key)),
        );
        if (Array.isArray(question.pairs)) {
          safeQuestion.pairs = question.pairs.map(({ left }) => ({ left }));
        }
        return safeQuestion;
      }),
    };
  }

  function quizContentFingerprint(quiz) {
    const serialized = JSON.stringify(quiz);
    let hash = 2166136261;
    for (let i = 0; i < serialized.length; i += 1) {
      hash ^= serialized.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function buildOptionOrders(originalQuestions, preparedQuestions) {
    return originalQuestions.map((original, index) => {
      const prepared = preparedQuestions[index] || {};
      const orderFor = (before, after) => {
        if (!Array.isArray(before) || !Array.isArray(after) || before.length !== after.length) return null;
        const used = new Set();
        return after.map(value => {
          const found = before.findIndex((item, itemIndex) => !used.has(itemIndex) && JSON.stringify(item) === JSON.stringify(value));
          if (found >= 0) used.add(found);
          return found;
        });
      };
      return { options: orderFor(original.options, prepared.options), shuffledRight: orderFor(original.shuffledRight, prepared.shuffledRight) };
    });
  }

  function applyOptionOrders(quiz, optionOrders) {
    const copy = JSON.parse(JSON.stringify(quiz));
    if (!Array.isArray(optionOrders)) return copy;
    copy.questions = copy.questions.map((question, index) => {
      const order = optionOrders[index] || {};
      const next = { ...question };
      if (Array.isArray(order.options) && Array.isArray(question.options) &&
          order.options.length === question.options.length &&
          order.options.every(value => Number.isInteger(value) && value >= 0 && value < question.options.length) &&
          new Set(order.options).size === order.options.length) {
        const oldCorrect = question.correctAnswer;
        const oldCorrects = Array.isArray(question.correctAnswers) ? question.correctAnswers : null;
        next.options = order.options.map(optionIndex => question.options[optionIndex]);
        if (Number.isInteger(oldCorrect)) next.correctAnswer = order.options.indexOf(oldCorrect);
        if (oldCorrects) next.correctAnswers = oldCorrects.map(value => order.options.indexOf(value)).filter(value => value >= 0).sort((a,b) => a-b);
      }
      if (Array.isArray(order.shuffledRight) && Array.isArray(question.shuffledRight) &&
          order.shuffledRight.length === question.shuffledRight.length &&
          order.shuffledRight.every(value => Number.isInteger(value) && value >= 0 && value < question.shuffledRight.length) &&
          new Set(order.shuffledRight).size === order.shuffledRight.length) {
        const oldMapping = Array.isArray(question.correctMapping) ? question.correctMapping : [];
        next.shuffledRight = order.shuffledRight.map(rightIndex => question.shuffledRight[rightIndex]);
        next.correctMapping = oldMapping.map(oldIndex => order.shuffledRight.indexOf(oldIndex));
      }
      return next;
    });
    return copy;
  }

  function applyRoomQuestionOrder(order) {
    if (!canonicalQuiz || !Array.isArray(order) || roomQuestionOrderApplied) return;
    if (order.length !== canonicalQuiz.questions.length || !order.every(index => Number.isInteger(index) && index >= 0 && index < order.length))
      throw new Error("The host sent an invalid question order.");
    canonicalQuiz.questions = order.map(index => canonicalQuiz.questions[index]);
    publicQuiz = stripAnswers(canonicalQuiz);
    roomQuestionOrder = [...order];
    roomQuestionOrderApplied = true;
  }

  async function loadReferencedRoomQuiz(reference, questionOrder = null) {
    if (!reference || reference.kind !== "github-test-series" || !reference.quizId || !reference.path)
      throw new Error("The host sent an invalid GitHub quiz reference.");
    let quiz = await PreloadedQuestions.loadQuizById(reference.quizId, reference.path);
    if (quizContentFingerprint(quiz) !== reference.fingerprint) {
      quiz = await PreloadedQuestions.loadQuizById(reference.quizId, reference.path, true);
      if (quizContentFingerprint(quiz) !== reference.fingerprint)
        throw new Error("This Test Series quiz has changed since the host created the room. Ask the host to create a new room.");
    }
    canonicalQuiz = applyOptionOrders(quiz, reference.optionOrders);
    publicQuiz = stripAnswers(canonicalQuiz);
    roomQuizReference = reference;
    roomQuestionOrder = null;
    roomQuestionOrderApplied = false;
    if (Array.isArray(questionOrder)) applyRoomQuestionOrder(questionOrder);
    return true;
  }

  // Quiz transfers are paced in small acknowledged windows so a slow WebRTC
  // channel is never flooded with the entire payload at once.
  function waitForDataChannelDrain(conn) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const check = () => {
        if (!conn?.open) return reject(new Error("Connection closed during quiz transfer."));
        if (Number(conn.dataChannel?.bufferedAmount || 0) <= 256 * 1024) return resolve();
        if (Date.now() - startedAt > 30000) return reject(new Error("Data channel remained congested."));
        setTimeout(check, 100);
      };
      check();
    });
  }

  function waitForQuizTransferAck(conn, transferId, expectedReceived) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (outgoingQuizTransferAcks.get(conn)?.transferId === transferId) outgoingQuizTransferAcks.delete(conn);
        reject(new Error("Quiz transfer acknowledgement timed out."));
      }, QUIZ_TRANSFER_ACK_TIMEOUT);
      outgoingQuizTransferAcks.set(conn, {
        transferId, expectedReceived,
        resolve: () => { clearTimeout(timeout); outgoingQuizTransferAcks.delete(conn); resolve(); },
      });
    });
  }

  function sendRoomMessage(conn, message) {
    const previous = outgoingQuizTransferQueues.get(conn) || Promise.resolve();
    const queued = previous.catch(() => false).then(() => sendRoomMessageNow(conn, message));
    outgoingQuizTransferQueues.set(conn, queued);
    return queued;
  }

  async function sendRoomMessageNow(conn, message) {
    if (!conn?.open) return false;
    if (!message?.quiz) {
      try { conn.send(message); return true; }
      catch (error) { console.error("Could not send multiplayer message:", error); return false; }
    }
    let serialized;
    try { serialized = JSON.stringify(message.quiz); }
    catch (error) { console.error("Could not serialize multiplayer quiz:", error); return false; }
    if (serialized.length > QUIZ_TRANSFER_MAX_BYTES) {
      Utils.toast("This quiz is too large to send to players (12 MB maximum).", "error");
      return false;
    }
    if (serialized.length <= 32 * 1024) {
      try { conn.send(message); return true; }
      catch (error) { console.error("Could not send multiplayer quiz:", error); return false; }
    }
    const transferId = String(Date.now().toString(36)) + "-" + Math.random().toString(36).slice(2, 9);
    const metadata = { ...message };
    delete metadata.quiz;
    const totalChunks = Math.ceil(serialized.length / QUIZ_TRANSFER_CHUNK_SIZE);
    try {
      await waitForDataChannelDrain(conn);
      conn.send({ type: "quiz_transfer_start", transferId, originalType: message.type, metadata, totalChunks, totalBytes: serialized.length });
      for (let first = 0; first < totalChunks; first += QUIZ_TRANSFER_WINDOW_CHUNKS) {
        const last = Math.min(totalChunks, first + QUIZ_TRANSFER_WINDOW_CHUNKS);
        let acknowledged = false;
        for (let attempt = 0; attempt < 3 && !acknowledged; attempt += 1) {
          if (!conn.open) throw new Error("Connection closed during quiz transfer.");
          const ackPromise = waitForQuizTransferAck(conn, transferId, last);
          for (let index = first; index < last; index += 1) {
            const offset = index * QUIZ_TRANSFER_CHUNK_SIZE;
            conn.send({ type: "quiz_transfer_chunk", transferId, index, data: serialized.slice(offset, offset + QUIZ_TRANSFER_CHUNK_SIZE) });
          }
          await waitForDataChannelDrain(conn);
          try { await ackPromise; acknowledged = true; }
          catch (error) {
            if (attempt === 2) throw error;
            console.warn("Retrying unacknowledged quiz chunk window:", first, last);
          }
        }
      }
      conn.send({ type: "quiz_transfer_end", transferId });
      return true;
    } catch (error) {
      outgoingQuizTransferAcks.delete(conn);
      console.error("Acknowledged quiz transfer failed:", error);
      Utils.toast("Quiz transfer was interrupted. Reconnect to retry the quiz.", "error");
      return false;
    }
  }

  function reset() {
    clearInterval(timerInterval);
    clearInterval(endBroadcastTimer);
    clearTimeout(reconnectTimer);
    clearTimeout(connectionAttemptTimer);
    clearTimeout(handshakeTimer);
    guestReconnectAttempts = 0;
    signalingReconnectAttempts = 0;
    clearTimeout(textAnswerTimer);
    pendingTextAnswer = null;
    reactionTimers.forEach((timer) => clearTimeout(timer));
    if (peer && !peer.destroyed) peer.destroy();
    peer = null;
    role = null;
    roomCode = "";
    playerId = "";
    playerName = "";
    connection = null;
    hostConnections = new Map();
    players = new Map();
    canonicalQuiz = null;
    publicQuiz = null;
    roomQuizReference = null;
    roomQuestionOrder = null;
    roomQuestionOrderApplied = false;
    answers = {};
    status = "idle";
    networkState = "connected";
    startAt = 0;
    deadlineAt = 0;
    completionMs = null;
    gameIndex = 0;
    leaderboard = [];
    reactionFeed = [];
    reactionTimers = new Map();
    lastReactionAt = 0;
    endBroadcastTimer = null;
    endBroadcastAttempts = 0;
    endedAcknowledgements = new Set();
    rematchDialogOpen = false;
    roomLocked = false; isPaused = false; pausedRemainingMs = 0;
    isSpectator = false; shuffleQuestions = false; countdownCount = null; clearInterval(countdownTimer);
    incomingQuizTransfers.clear();
    outgoingQuizTransferAcks.clear();
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    heartbeatLastPongAt = 0;
    endedSendTimes = new WeakMap();
  }

  function setNetworkState(value) {
    networkState = value;
    if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
  }

  function startGuestHeartbeat(activeConnection) {
    clearInterval(heartbeatTimer);
    heartbeatLastPongAt = Date.now();
    heartbeatTimer = setInterval(() => {
      if (role !== "guest" || connection !== activeConnection || !activeConnection.open) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
        return;
      }
      if (Date.now() - heartbeatLastPongAt > HEARTBEAT_TIMEOUT) {
        console.warn("Multiplayer heartbeat timed out; replacing stale data connection.");
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
        clearTimeout(handshakeTimer);
        try { activeConnection.close(); } catch (_) {}
        return;
      }
      heartbeatSequence += 1;
      try { activeConnection.send({ type: "heartbeat_ping", sequence: heartbeatSequence, at: Date.now() }); }
      catch (error) {
        console.warn("Multiplayer heartbeat failed:", error);
        try { activeConnection.close(); } catch (_) {}
      }
    }, HEARTBEAT_INTERVAL);
  }

  function hasActiveRoomConnection() {
    if (role === "guest") return Boolean(connection?.open);
    if (role === "host") return [...hostConnections.keys()].some((conn) => conn.open);
    return false;
  }

  function handlePeerNetwork(peerInstance) {
    peerInstance.on("disconnected", () => {
      if (peer !== peerInstance || status === "ended") return;
      // Signaling and WebRTC data channels are separate; preserve a live room.
      setNetworkState(hasActiveRoomConnection() ? "connected" : "reconnecting");
      retrySignaling(peerInstance);
    });
    peerInstance.on("open", () => {
      if (peer !== peerInstance) return;
      signalingReconnectAttempts = 0;
      if (role === "guest" && status !== "ended") {
        if (connection?.open) {
          setNetworkState("connected");
        } else {
          setNetworkState("waiting-host");
          if (!connection) connectToHost();
        }
      } else {
        setNetworkState("connected");
      }
      if (role === "host") publishProgress();
    });
  }
  function retrySignaling(peerInstance) {
    clearTimeout(reconnectTimer);
    if (navigator.onLine === false) {
      setNetworkState("reconnecting");
      return;
    }
    if (signalingReconnectAttempts >= 10) {
      setNetworkState("failed");
      return;
    }
    const delay = Math.min(1000 * (2 ** signalingReconnectAttempts), 8000) + Math.floor(Math.random() * 500);
    signalingReconnectAttempts += 1;
    reconnectTimer = setTimeout(() => {
      if (peer !== peerInstance || peerInstance.destroyed || !peerInstance.disconnected) return;
      try {
        peerInstance.reconnect();
      } catch (error) {
        console.error("PeerJS signaling reconnect failed:", error);
        retrySignaling(peerInstance);
      }
    }, delay);
  }

  function createPeer(id) {
    if (typeof window.Peer !== "function") {
      throw new Error(
        "PeerJS could not be loaded. Check your connection and reload the page.",
      );
    }
    const instance = new window.Peer(id, getPeerOptions());
    peer = instance;
    handlePeerNetwork(instance);
    instance.on("error", (error) => {
      if (peer !== instance) return;
      console.error("PeerJS error:", error);
      if (error.type === "unavailable-id" && role === "host") {
        Utils.toast("That room code is already in use. Create the room again.", "warning");
      } else if (error.type === "peer-unavailable" && role === "guest") {
        setNetworkState("reconnecting");
        if (connection) {
          const failedConnection = connection;
          connection = null;
          failedConnection.close();
        }
        scheduleGuestReconnect();
      } else {
        Utils.toast(error.message || "The multiplayer connection failed.", "error");
      }
    });
    return instance;
  }

  function createRoom(quizId, name) {
    const quiz = StorageService.getQuizzes().find((item) => item.id === quizId);
    if (!quiz) {
      Utils.toast("Choose a saved quiz before creating a room.", "warning");
      return;
    }
    createRoomWithQuiz(quiz, name);
  }

  function createRoomWithQuiz(quiz, name, quizReference = null) {
    name = requirePlayerName(name);
    if (!name) return;
    if (!quiz || !Array.isArray(quiz.questions) || !quiz.questions.length) {
      Utils.toast("This quiz has no questions to share.", "error");
      return;
    }
    reset();
    role = "host";
    playerName = name;
    playerId = Utils.generateId("player");
    const shuffleSettings = StorageService.getSettings();
    canonicalQuiz = JSON.parse(JSON.stringify(quiz));
    canonicalQuiz.questions = QuizGenerator.prepareQuestions(canonicalQuiz.questions, {
      shuffleQuestions: false,
      shuffleOptions: Boolean(shuffleSettings.shuffleOptions),
    });
    shuffleQuestions = Boolean(shuffleSettings.shuffleQuestions);
    roomQuizReference = quizReference ? {
      kind: "github-test-series", quizId: String(quiz.id || ""),
      path: String(quizReference.path || ""), fingerprint: quizContentFingerprint(quiz),
      questionCount: quiz.questions.length, optionOrders: buildOptionOrders(quiz.questions, canonicalQuiz.questions),
    } : null;
    roomQuestionOrder = null;
    roomQuestionOrderApplied = false;
    publicQuiz = stripAnswers(canonicalQuiz);
    roomCode = Array.from({ length: 6 }, () =>
      "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".charAt(
        Math.floor(Math.random() * 32),
      ),
    ).join("");
    status = "lobby";
    networkState = "connecting";
    roomLocked = false;
    players.set(playerId, {
      id: playerId,
      name: playerName,
      answers: {},
      completionMs: null,
      connected: true,
      isHost: true,
      // Ready confirmation is no longer required.
      isSpectator: false,
    });
    let instance;
    try {
      instance = createPeer(`${PEER_PREFIX}${roomCode.toLowerCase()}`);
    } catch (error) {
      reset();
      Utils.toast(error.message || "Could not create a room.", "error");
      return;
    }
    instance.on("connection", hostConnection);
    instance.once("open", () => {
      if (peer !== instance) return;
      signalingReconnectAttempts = 0;
      networkState = "connected";
      App.renderCurrentView();
      Utils.toast("Room created. Share the code with your friends!", "success");
      publishProgress();
    });
    instance.once("error", (error) => {
      if (peer !== instance) return;
      if (error.type === "unavailable-id") {
        reset();
        App.renderCurrentView();
      }
    });
  }

  function createSelectedRoom() {
    const name = document.getElementById("multiplayer-host-name")?.value || hostNameDraft;
    if (hostQuizMode === "preloaded") return createRoomFromPreloaded(hostSelectedPreloadedPath, name);
    return createRoom(hostSelectedSavedQuizId, name);
  }

  function setHostSetupStep(step) {
    const next = Math.max(1, Math.min(3, Number(step) || 1));
    if (next >= 2 && hostQuizMode === "preloaded" && !TestSeriesAccess.isOwner()) return;
    if (next === 3) {
      const selected = hostQuizMode === "preloaded" ? hostSelectedPreloadedPath : hostSelectedSavedQuizId;
      if (!selected) { Utils.toast("Select a quiz before continuing.", "warning"); return; }
    }
    hostSetupStep = next;
    App.renderCurrentView();
  }

  function setHostQuizMode(mode) {
    if (mode === "preloaded" && !TestSeriesAccess.isOwner()) { Utils.toast("Test Series is available only to the owner.", "warning"); return; }
    if (isGeneratingHostQuiz) return;
    if (mode === "saved" && !StorageService.getQuizzes().length) {
      Utils.toast("Save a quiz first or choose another source.", "info");
      return;
    }
    if (mode === "preloaded" && !PreloadedQuestions.getQuizSets().length) {
      Utils.toast("No preloaded question sets are available yet. Syncing the library…", "info");
      PreloadedQuestions.sync().then(() => App.renderCurrentView());
    }
    hostQuizMode = mode;
    App.renderCurrentView();
  }

  async function createRoomFromPreloaded(path, name) {
    name = requirePlayerName(name || document.getElementById("multiplayer-host-name")?.value || hostNameDraft);
    if (!name) return;
    if (!TestSeriesAccess.isOwner()) { Utils.toast("Only the owner can host a Test Series.", "warning"); return; }
    path = path || hostSelectedPreloadedPath;
    if (!path) {
      Utils.toast("Choose a preloaded question set first.", "warning");
      return;
    }
    const button = document.getElementById("multiplayer-preloaded-create");
    if (button) {
      button.disabled = true;
      button.textContent = "Loading question set…";
    }
    try {
      const quiz = await PreloadedQuestions.loadQuiz(path);
      if (!quiz.id) throw new Error("This Test Series JSON is missing its quiz ID.");
      createRoomWithQuiz(quiz, name, { path });
    } catch (error) {
      console.error("Could not load preloaded multiplayer quiz:", error);
      Utils.toast(error.message || "Could not load this question set.", "error");
      if (button) {
        button.disabled = false;
        button.textContent = "Create Room";
      }
    }
  }

  function shareResults() {
    if (status !== "ended" || !leaderboard.length) return;
    const text = "QuizForge Multiplayer Results — " + (canonicalQuiz?.title || "Quiz") + "\n" + leaderboard.slice(0, 5).map((p) => p.rank + ". " + p.name + " — " + p.score + "%").join("\n");
    if (navigator.share) navigator.share({ title: "QuizForge Results", text }).catch((e) => { if (e.name !== "AbortError") copyToClipboard(text, "Results copied.", "Could not share results."); });
    else copyToClipboard(text, "Results copied.", "Could not copy results.");
  }

  async function shareResultsCard(forceDownload = false) {
    if (status !== "ended" || !leaderboard.length) return;
    try {
      const mode = await Utils.shareResultCard({
        title: canonicalQuiz?.title || "QuizForge Multiplayer",
        subtitle: "Multiplayer final leaderboard",
        score: leaderboard[0]?.score || 0,
        accuracy: leaderboard[0]?.accuracy || 0,
        leaderboard: leaderboard.slice(0, 4),
      }, "quizforge-multiplayer-results.png", forceDownload);
      Utils.toast(mode === "shared" ? "Result image shared." : "Result image downloaded.", "success");
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Could not share multiplayer result image:", error);
        Utils.toast(error.message || "Could not create the result image.", "error");
      }
    }
  }
  function downloadResultsCard() { return shareResultsCard(true); }
  function openRematchDialog() {
    if (role !== "host" || status !== "ended") return;
    hostQuizMode = StorageService.getQuizzes().length ? "saved" : (PreloadedQuestions.getQuizSets().length ? "preloaded" : "generate");
    rematchDialogOpen = true;
    App.renderCurrentView();
  }

  function closeRematchDialog() {
    rematchDialogOpen = false;
    App.renderCurrentView();
  }

  function updateHostName(name) {
    hostNameDraft = String(name || "").slice(0, 40);
    const input = document.getElementById("multiplayer-host-name");
    if (input) input.setAttribute("aria-invalid", "false");
  }

  async function generateHostQuiz() {
    if (isGeneratingHostQuiz) return;
    const requiredName = requirePlayerName(document.getElementById("multiplayer-host-name")?.value || hostNameDraft);
    if (!requiredName) return;
    const subject = document
      .getElementById("multiplayer-gen-subject")
      ?.value.trim();
    if (!subject) {
      Utils.toast("Enter a subject for the quiz.", "warning");
      return;
    }

    const settings = StorageService.getSettings();
    const questionCount = Number(
      document.getElementById("multiplayer-gen-count")?.value,
    );
    const timerMinutes = Number(
      document.getElementById("multiplayer-gen-timer")?.value,
    );
    if (
      !Number.isInteger(questionCount) ||
      questionCount < 1 ||
      questionCount > 50 ||
      !Number.isFinite(timerMinutes) ||
      timerMinutes < 1 ||
      timerMinutes > 180
    ) {
      Utils.toast("Choose a valid question count and timer.", "warning");
      return;
    }

    const config = {
      subject,
      customSubject: "",
      topic:
        document.getElementById("multiplayer-gen-topic")?.value.trim() || "",
      subtopic: "",
      language: document.getElementById("multiplayer-gen-language").value,
      questionCount,
      difficulty: document.getElementById("multiplayer-gen-difficulty").value,
      format: document.getElementById("multiplayer-gen-format").value,
      timerMinutes,
      includeExplanations: true,
      includeHints: true,
      includeLabels: true,
      includeReferences: false,
      negativeMarking: settings.negativeMarking,
      shuffleQuestions: Boolean(settings.shuffleQuestions),
      shuffleOptions: Boolean(settings.shuffleOptions),
      instantFeedback: false,
      customInstructions: "",
    };
    const hostName = requiredName;
    isGeneratingHostQuiz = true;
    const generateButton = document.getElementById(
      "multiplayer-generate-button",
    );
    if (generateButton) {
      generateButton.disabled = true;
      generateButton.textContent = "Generating quiz…";
    }

    try {
      const quiz = await QuizGenerator.generateQuiz(config);
      if (App.getCurrentRoute() !== "multiplayer") {
        Utils.toast(
          `"${quiz.title}" was saved. Return to Multiplayer to host it.`,
          "info",
        );
        return;
      }
      hostQuizMode = "saved";
      createRoom(quiz.id, hostName);
    } catch (error) {
      console.error("Could not generate a multiplayer quiz:", error);
      Utils.toast(error.message || "Failed to generate quiz.", "error");
    } finally {
      isGeneratingHostQuiz = false;
      if (App.getCurrentRoute() === "multiplayer") {
        if (role === "host") {
          App.renderCurrentView();
        } else {
          const currentButton = document.getElementById(
            "multiplayer-generate-button",
          );
          if (currentButton) {
            currentButton.disabled = false;
            currentButton.textContent = "Generate Quiz & Create Room";
          }
        }
      }
    }
  }

  function beginCurrentQuiz() {
    const configuredMinutes = Number(
      canonicalQuiz.config?.timerMinutes ||
        StorageService.getSettings().defaultTimerMinutes ||
        10,
    );
    const durationMinutes = Math.min(180, Math.max(1, configuredMinutes));
    if (roomQuizReference) {
      const indexes = canonicalQuiz.questions.map((_, index) => index);
      roomQuestionOrder = shuffleQuestions ? Utils.shuffleArray(indexes) : indexes;
      canonicalQuiz.questions = roomQuestionOrder.map(index => canonicalQuiz.questions[index]);
      roomQuestionOrderApplied = true;
    } else if (shuffleQuestions) canonicalQuiz.questions = Utils.shuffleArray(canonicalQuiz.questions);
    publicQuiz = stripAnswers(canonicalQuiz); answers = {};
    const hostPlayer = players.get(playerId); if (hostPlayer) { hostPlayer.answers = {}; hostPlayer.completionMs = null; }
    startAt = Date.now();
    const durationMs = durationMinutes * 60 * 1000;
    deadlineAt = startAt + durationMs;
    status = "playing";
    leaderboard = progressLeaderboard();
    hostConnections.forEach((id, conn) => {
      if (id && conn.open) {
        conn.send({
          type: "start",
          remainingMs: deadlineAt - Date.now(),
          durationMs,
          leaderboard,
          ...(roomQuizReference ? { questionOrder: roomQuestionOrder } : {}),
        });
      }
    });
    startTimerDisplay();
    App.renderCurrentView();
  }

  function startRematch(quiz) {
    if (role !== "host" || status !== "ended" || !quiz?.questions?.length) {
      Utils.toast("Choose a valid quiz to start a rematch.", "warning");
      return;
    }
    clearInterval(endBroadcastTimer);
    endBroadcastTimer = null;
    endedAcknowledgements = new Set();
    const shuffleSettings = StorageService.getSettings();
    canonicalQuiz = JSON.parse(JSON.stringify(quiz));
    canonicalQuiz.questions = QuizGenerator.prepareQuestions(canonicalQuiz.questions, {
      shuffleQuestions: false,
      shuffleOptions: Boolean(shuffleSettings.shuffleOptions),
    });
    shuffleQuestions = Boolean(shuffleSettings.shuffleQuestions);
    roomQuizReference = null;
    roomQuestionOrder = null;
    roomQuestionOrderApplied = false;
    publicQuiz = stripAnswers(canonicalQuiz);
    answers = {};
    completionMs = null;
    gameIndex = 0;
    reactionFeed = [];
    players.forEach((player) => {
      player.answers = {};
      player.completionMs = null;
      player.lastReactionAt = 0;
    });
    rematchDialogOpen = false;
    beginCurrentQuiz();
    Utils.toast("Rematch started with the same connected players.", "success");
  }

  async function startPreloadedRematch() {
    const path = document.getElementById("multiplayer-rematch-preloaded")?.value;
    if (!path) { Utils.toast("Choose a preloaded question set for the rematch.", "warning"); return; }
    try { const quiz = await PreloadedQuestions.loadQuiz(path); startRematch(quiz); }
    catch (error) { console.error("Could not load preloaded rematch:", error); Utils.toast(error.message || "Could not load this preloaded quiz.", "error"); }
  }

  function startSavedRematch() {
    const quizId = document.getElementById("multiplayer-rematch-quiz")?.value;
    const quiz = StorageService.getQuizzes().find((item) => item.id === quizId);
    if (!quiz) {
      Utils.toast("Choose a saved quiz for the rematch.", "warning");
      return;
    }
    startRematch(quiz);
  }

  async function generateRematchQuiz() {
    if (isGeneratingHostQuiz) return;
    const subject = document
      .getElementById("multiplayer-rematch-subject")
      ?.value.trim();
    if (!subject) {
      Utils.toast("Enter a subject for the rematch.", "warning");
      return;
    }
    const questionCount = Number(
      document.getElementById("multiplayer-rematch-count")?.value,
    );
    const timerMinutes = Number(
      document.getElementById("multiplayer-rematch-timer")?.value,
    );
    if (
      !Number.isInteger(questionCount) ||
      questionCount < 1 ||
      questionCount > 50 ||
      !Number.isFinite(timerMinutes) ||
      timerMinutes < 1 ||
      timerMinutes > 180
    ) {
      Utils.toast("Choose a valid question count and timer.", "warning");
      return;
    }
    const settings = StorageService.getSettings();
    const config = {
      subject,
      customSubject: "",
      topic:
        document.getElementById("multiplayer-rematch-topic")?.value.trim() || "",
      subtopic: "",
      language: document.getElementById("multiplayer-rematch-language").value,
      questionCount,
      difficulty:
        document.getElementById("multiplayer-rematch-difficulty").value,
      format: document.getElementById("multiplayer-rematch-format").value,
      timerMinutes,
      includeExplanations: true,
      includeHints: true,
      includeLabels: true,
      includeReferences: false,
      negativeMarking: settings.negativeMarking,
      shuffleQuestions: Boolean(settings.shuffleQuestions),
      shuffleOptions: Boolean(settings.shuffleOptions),
      instantFeedback: false,
      customInstructions: "",
    };
    isGeneratingHostQuiz = true;
    App.renderCurrentView();
    try {
      const quiz = await QuizGenerator.generateQuiz(config);
      startRematch(quiz);
    } catch (error) {
      console.error("Could not generate a rematch quiz:", error);
      Utils.toast(error.message || "Could not generate the rematch.", "error");
    } finally {
      isGeneratingHostQuiz = false;
      if (App.getCurrentRoute() === "multiplayer" && status === "ended")
        App.renderCurrentView();
    }
  }

  function joinRoom(code, name, spectator = false) {
    name = requirePlayerName(name);
    if (!name) return;
    const normalizedCode = String(code || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6);
    if (normalizedCode.length !== 6) {
      Utils.toast("Enter the 6-character room code.", "warning");
      return;
    }
    reset();
    role = "guest";
    roomCode = normalizedCode;
    playerId = makePlayerId(roomCode);
    playerName = name;
    isSpectator = Boolean(spectator);
    answers = loadSavedAnswers(roomCode);
    completionMs = loadSavedCompletion(roomCode);
    status = "connecting";
    networkState = "connecting";
    try {
      createPeer();
    } catch (error) {
      reset();
      Utils.toast(error.message || "Could not join the room.", "error");
      return;
    }
    App.renderCurrentView();
    connectToHost();
  }

  function connectToHost() {
    if (role !== "guest" || status === "ended") return;
    if (navigator.onLine === false) {
      setNetworkState("reconnecting");
      return;
    }
    if (!peer || !peer.open || peer.destroyed || peer.disconnected || connection) return;
    clearTimeout(reconnectTimer);
    clearTimeout(connectionAttemptTimer);
    clearTimeout(handshakeTimer);
    setNetworkState(guestReconnectAttempts ? "reconnecting" : "waiting-host");
    let nextConnection;
    try {
      nextConnection = peer.connect(`${PEER_PREFIX}${roomCode.toLowerCase()}`, { reliable: true, serialization: "json" });
    } catch (error) {
      console.warn("Could not start room connection:", error);
      scheduleGuestReconnect();
      return;
    }
    connection = nextConnection;
    const abandonAttempt = (reason) => {
      if (connection !== nextConnection || role !== "guest" || status === "ended") return;
      clearTimeout(connectionAttemptTimer);
      clearTimeout(handshakeTimer);
      connection = null;
      try { nextConnection.close(); } catch (_) {}
      console.info("Room pairing attempt ended:", reason);
      setNetworkState("reconnecting");
      scheduleGuestReconnect();
    };
    connectionAttemptTimer = setTimeout(() => abandonAttempt("connection timeout"), 9000);
    nextConnection.on("open", () => {
      if (connection !== nextConnection) return;
      clearTimeout(connectionAttemptTimer);
      startGuestHeartbeat(nextConnection);
      networkState = "handshaking";
      try {
        nextConnection.send({ type: "join", playerId, name: playerName, answers, completionMs, spectator: isSpectator });
      } catch (error) {
        abandonAttempt("join handshake send failed");
        return;
      }
      // A large quiz may arrive as multiple ordered chunks; allow time for assembly.
    handshakeTimer = setTimeout(() => abandonAttempt("room handshake timeout"), 45000);
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
    });
    nextConnection.on("data", handleGuestMessage);
    nextConnection.on("close", () => {
      if (connection !== nextConnection || role !== "guest") return;
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      incomingQuizTransfers.clear();
      clearTimeout(connectionAttemptTimer);
      clearTimeout(handshakeTimer);
      connection = null;
      if (status !== "ended") { setNetworkState("reconnecting"); scheduleGuestReconnect(); }
    });
    nextConnection.on("error", (error) => {
      console.error("Multiplayer data connection failed:", error);
      abandonAttempt(error?.message || "data connection error");
    });
  }

  function scheduleGuestReconnect() {
    if (role !== "guest" || status === "ended" || reconnectTimer) return;
    if (navigator.onLine === false) {
      setNetworkState("reconnecting");
      return;
    }
    if (guestReconnectAttempts >= 10) {
      setNetworkState("failed");
      Utils.toast("Could not reach this room. Check the code and connection, then retry.", "error");
      return;
    }
    const delay = Math.min(1000 * (2 ** guestReconnectAttempts), 6000) + 250 + Math.floor(Math.random() * 500);
    guestReconnectAttempts += 1;
    setNetworkState("reconnecting");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (role === "guest" && status !== "ended") {
        if (peer?.disconnected) retrySignaling(peer);
        else connectToHost();
      }
    }, delay);
  }

  function retryConnection() {
    if (!role || status === "ended") return;
    if (navigator.onLine === false) {
      setNetworkState("reconnecting");
      Utils.toast("Your device is offline. QuizForge will retry when you're back online.", "info");
      return;
    }
    clearTimeout(reconnectTimer);
    signalingReconnectAttempts = 0;
    if (role === "host") {
      if (peer?.disconnected) retrySignaling(peer);
      else setNetworkState("connecting");
      return;
    }
    clearTimeout(connectionAttemptTimer);
    clearTimeout(handshakeTimer);
    if (connection) { try { connection.close(); } catch (_) {} connection = null; }
    guestReconnectAttempts = 0;
    if (peer?.disconnected) retrySignaling(peer);
    else connectToHost();
  }

  function hostConnection(conn) {
    hostConnections.set(conn, null);
    conn.on("data", (message) => handleHostMessage(conn, message));
    conn.on("close", () => outgoingQuizTransferAcks.delete(conn));
    conn.on("close", () => {
      const id = hostConnections.get(conn);
      hostConnections.delete(conn);
      if (!id) return;
      const player = players.get(id);
      const stillConnected = [...hostConnections].some(
        ([otherConnection, otherId]) =>
          otherId === id && otherConnection.open,
      );
      if (player) player.connected = stillConnected;
      publishProgress();
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
    });
    conn.on("error", (error) =>
      console.error("Player data connection error:", error),
    );
  }

  function handleHostMessage(conn, message) {
    if (!message || typeof message !== "object") return;
    if (message.type === "join") {
      const id = String(message.playerId || "").slice(0, 80);
      if (!id) return;
      let player = players.get(id);
      if (!player && status === "lobby" && roomLocked) { conn.send({ type: "rejected", reason: "This room is locked." }); conn.close(); return; }
      if (!player && players.size >= 10) { conn.send({ type: "rejected", reason: "This room is full (10 players maximum)." }); conn.close(); return; }
      if (!player) {
        player = {
          id,
          name: String(message.name || "Player").trim().slice(0, 40),
          answers: {},
          completionMs: null,
          connected: true,
          isHost: false,
          isSpectator: Boolean(message.spectator),
          isReady: !roomQuizReference || Boolean(message.spectator),
          // Ready confirmation is no longer required.
          lastReactionAt: 0,
        };
        players.set(id, player);
      } else {
        player.name = String(message.name || player.name)
          .trim()
          .slice(0, 40);
        player.connected = true;
        player.isSpectator = Boolean(message.spectator);
        if (roomQuizReference && !player.isSpectator) player.isReady = false;
      }
      player.answers = {
        ...player.answers,
        ...safeAnswers(message.answers),
      };
      const restoredCompletion = normalizeCompletion(message.completionMs);
      if (
        player.completionMs === null &&
        restoredCompletion !== null &&
        countAnswered(player.answers, canonicalQuiz.questions.length) ===
          canonicalQuiz.questions.length
      ) {
        player.completionMs = restoredCompletion;
      }
      hostConnections.set(conn, id);
      // Send the room snapshot immediately after the join handshake.
      sendSnapshot(conn);
      if (status === "ended") scheduleEndBroadcast();
      publishProgress();
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      return;
    }

    const id = hostConnections.get(conn);
    const player = id && players.get(id);
    if (message.type === "quiz_ready" && id && roomQuizReference && String(message.quizId || "") === roomQuizReference.quizId) {
      player.isReady = true;
      try { conn.send({ type: "quiz_ready_ack", quizId: roomQuizReference.quizId }); } catch (_) {}
      publishProgress();
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      return;
    }
    if (message.type === "quiz_load_failed" && id && roomQuizReference) {
      player.isReady = false;
      console.warn("A guest could not load the assigned GitHub quiz:", message.reason || "Unknown error");
      publishProgress();
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      return;
    }
    if (message.type === "quiz_transfer_ack" && id) {
      const pending = outgoingQuizTransferAcks.get(conn);
      if (pending?.transferId === message.transferId && Number(message.received) >= pending.expectedReceived) pending.resolve();
      return;
    }
    if (message.type === "heartbeat_ping" && id) {
      try { conn.send({ type: "heartbeat_pong", at: message.at }); } catch (_) {}
      return;
    }
    if (message.type === "ended_ack" && id) {
      endedAcknowledgements.add(id);
      if (status === "ended") scheduleEndBroadcast();
      return;
    }
    // Legacy Ready messages are ignored.
    if (!player || !player.connected || status !== "playing" || player.isSpectator) return;
    if (message.type === "reaction") {
      if (!REACTIONS.includes(message.emoji)) return;
      const now = Date.now();
      if (now - (player.lastReactionAt || 0) < 1200) return;
      player.lastReactionAt = now;
      broadcastReaction(player.name, message.emoji);
      return;
    }
    if (
      message.type === "answer" &&
      Number.isInteger(message.index) &&
      message.index >= 0 &&
      message.index < canonicalQuiz.questions.length
    ) {
      const answer = safeAnswers({ [message.index]: message.answer })[
        message.index
      ];
      if (answer !== undefined) {
        player.answers[message.index] = answer;
        const reportedCompletion = normalizeCompletion(message.completionMs);
        if (
          player.completionMs === null &&
          reportedCompletion !== null &&
          countAnswered(player.answers, canonicalQuiz.questions.length) ===
            canonicalQuiz.questions.length
        ) {
          player.completionMs = reportedCompletion;
        }
        publishProgress();
        if (App.getCurrentRoute() === "multiplayer")
          App.renderCurrentView();
      }
    }
  }

  async function handleGuestMessage(message) {
    if (!message || typeof message !== "object") return;
    if (message.type === "quiz_transfer_start") {
      if (!message.transferId || !Number.isInteger(message.totalChunks) ||
          message.totalChunks < 1 || message.totalChunks > 800 ||
          !Number.isFinite(message.totalBytes) || message.totalBytes < 1 ||
          message.totalBytes > QUIZ_TRANSFER_MAX_BYTES) {
        console.warn("Rejected invalid multiplayer quiz transfer header.");
        return;
      }
      incomingQuizTransfers.set(message.transferId, {
        originalType: message.originalType,
        metadata: message.metadata || {},
        totalChunks: message.totalChunks,
        totalBytes: message.totalBytes,
        chunks: new Array(message.totalChunks),
        received: 0,
      });
      return;
    }
    if (message.type === "quiz_transfer_chunk") {
      const transfer = incomingQuizTransfers.get(message.transferId);
      if (!transfer || !Number.isInteger(message.index) ||
          message.index < 0 || message.index >= transfer.totalChunks ||
          typeof message.data !== "string") return;
      if (transfer.chunks[message.index] === undefined) {
        transfer.chunks[message.index] = message.data;
        transfer.received += 1;
      }
      clearTimeout(handshakeTimer);
      handshakeTimer = setTimeout(() => {
        if (connection?.open && networkState === "handshaking") {
          console.warn("Quiz transfer made no progress before the handshake timeout.");
          try { connection.close(); } catch (_) {}
        }
      }, 45000);
      if ((message.index + 1) % QUIZ_TRANSFER_WINDOW_CHUNKS === 0 || message.index + 1 === transfer.totalChunks) {
        try { connection?.send({ type: "quiz_transfer_ack", transferId: message.transferId, received: transfer.received }); }
        catch (error) { console.warn("Could not acknowledge quiz chunks:", error); }
      }
      return;
    }
    if (message.type === "quiz_transfer_end") {
      const transfer = incomingQuizTransfers.get(message.transferId);
      incomingQuizTransfers.delete(message.transferId);
      if (!transfer || transfer.received !== transfer.totalChunks) {
        Utils.toast("The quiz transfer was incomplete. Reconnecting to the host may help.", "error");
        return;
      }
      try {
        const serialized = transfer.chunks.join("");
        if (serialized.length !== transfer.totalBytes) throw new Error("Quiz transfer size did not match.");
        const quiz = JSON.parse(serialized);
        if (!quiz || !Array.isArray(quiz.questions) || !quiz.questions.length) throw new Error("The received quiz is invalid.");
        await handleGuestMessage({ ...transfer.metadata, type: transfer.originalType, quiz });
      } catch (error) {
        console.error("Could not assemble multiplayer quiz:", error);
        Utils.toast("Could not load the complete quiz. Please reconnect.", "error");
      }
      return;
    }
    if (message.type === "heartbeat_pong") {
      heartbeatLastPongAt = Date.now();
      return;
    }
    if (message.type === "snapshot") {
      if (message.quizRef) {
        networkState = "handshaking";
        status = "connecting";
        if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
        try {
          await loadReferencedRoomQuiz(message.quizRef, message.questionOrder);
          if (connection?.open) connection.send({ type: "quiz_ready", quizId: message.quizRef.quizId });
        } catch (error) {
          console.error("Could not resolve the host's GitHub Test Series quiz:", error);
          if (connection?.open) connection.send({ type: "quiz_load_failed", reason: error.message || "Quiz unavailable" });
          networkState = "failed";
          status = "lobby";
          Utils.toast(error.message || "Could not load the host's selected Test Series quiz.", "error");
          if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
          return;
        }
      } else publicQuiz = message.quiz || publicQuiz;
      clearTimeout(connectionAttemptTimer);
      clearTimeout(handshakeTimer);
      guestReconnectAttempts = 0;
      networkState = "connected";
      status = message.status || "lobby";
      leaderboard = Array.isArray(message.leaderboard)
        ? message.leaderboard
        : [];
      // Ready confirmation is no longer part of the room protocol.
      if (message.spectator !== undefined) isSpectator = Boolean(message.spectator);
      if (status === "playing") {
        const remainingMs = Math.max(0, Number(message.remainingMs) || 0);
        const durationMs = Math.max(
          1000,
          Number(message.durationMs) || remainingMs,
        );
        deadlineAt = Date.now() + remainingMs;
        startAt = deadlineAt - durationMs;
        startTimerDisplay();
      }
      if (status === "ended" && (message.quiz || message.quizRef)) {
        if (message.quiz) canonicalQuiz = message.quiz;
        answers = { ...safeAnswers(message.answers), ...answers };
        completionMs =
          normalizeCompletion(message.completionMs) ?? completionMs;
        if (connection?.open)
          connection.send({ type: "ended_ack" });
      }
    } else if (message.type === "start") {
      if (message.questionOrder && canonicalQuiz && !roomQuestionOrderApplied) {
        try { applyRoomQuestionOrder(message.questionOrder); }
        catch (error) { Utils.toast(error.message || "The host's question order is invalid.", "error"); return; }
      }
      status = "playing";
      answers = {};
      completionMs = null;
      gameIndex = 0;
      try {
        sessionStorage.removeItem(`quizforge-answers-${roomCode}`);
        sessionStorage.removeItem(`quizforge-completion-${roomCode}`);
      } catch (error) {
        console.warn("Could not clear multiplayer answers:", error);
      }
      const remainingMs = Math.max(0, Number(message.remainingMs) || 0);
      const durationMs = Math.max(
        1000,
        Number(message.durationMs) || remainingMs,
      );
      deadlineAt = Date.now() + remainingMs;
      startAt = deadlineAt - durationMs;
      leaderboard = Array.isArray(message.leaderboard)
        ? message.leaderboard
        : [];
      startTimerDisplay();
    } else if (message.type === "rejected") { Utils.toast(message.reason || "Room unavailable.", "error"); reset(); App.renderCurrentView(); return;
    } else if (message.type === "removed") { Utils.toast(message.reason || "The host removed you.", "warning"); reset(); App.renderCurrentView(); return;
    } else if (message.type === "room_lock") { roomLocked = Boolean(message.locked);
    } else if (message.type === "paused") { isPaused = true; pausedRemainingMs = Math.max(0, Number(message.remainingMs) || 0); clearInterval(timerInterval);
    } else if (message.type === "resumed") { isPaused = false; deadlineAt = Date.now() + Math.max(0, Number(message.remainingMs) || 0); startAt = deadlineAt - Math.max(0, Number(message.durationMs) || 0); startTimerDisplay();
    } else if (message.type === "countdown") { countdownCount = Number(message.count) > 0 ? Number(message.count) : null; if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
    } else if (message.type === "progress") {
      if (status === "ended") return;
      leaderboard = Array.isArray(message.leaderboard)
        ? message.leaderboard
        : [];
    } else if (message.type === "ended") {
      if (message.quizRef && (!canonicalQuiz || !roomQuizReference)) {
        try { await loadReferencedRoomQuiz(message.quizRef, message.questionOrder); }
        catch (error) {
          console.error("Could not load the completed GitHub quiz:", error);
          Utils.toast(error.message || "Could not load the completed quiz review.", "error");
          return;
        }
      } else if (message.questionOrder && canonicalQuiz && !roomQuestionOrderApplied) {
        try { applyRoomQuestionOrder(message.questionOrder); } catch (error) { console.warn(error); }
      }
      if (status === "ended") {
        if (connection?.open)
          connection.send({ type: "ended_ack" });
        return;
      }
      canonicalQuiz = message.quiz || canonicalQuiz;
      publicQuiz = canonicalQuiz ? stripAnswers(canonicalQuiz) : publicQuiz;
      flushTextAnswer();
      answers = { ...safeAnswers(message.answers), ...answers };
      completionMs =
        normalizeCompletion(message.completionMs) ?? completionMs;
      leaderboard = Array.isArray(message.leaderboard)
        ? message.leaderboard
        : [];
      status = "ended";
      clearInterval(timerInterval);
      if (connection?.open)
        connection.send({ type: "ended_ack" });
      Utils.toast("The quiz has ended. Scores and answers are now revealed.", "success");
    } else if (message.type === "reaction") {
      if (REACTIONS.includes(message.emoji))
        showReaction(message.name, message.emoji);
    } else if (message.type === "closed") {
      status = "closed";
      clearInterval(timerInterval);
    }
    if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
  }

  function sendSnapshot(conn) {
    if (status === "ended") {
      const player = players.get(hostConnections.get(conn));
      void sendRoomMessage(conn, {
        type: "snapshot",
        status,
        ...(roomQuizReference ? { quizRef: roomQuizReference, questionOrder: roomQuestionOrder } : { quiz: canonicalQuiz }),
        leaderboard,
        answers: player?.answers || {},
        completionMs: player?.completionMs ?? null,
      });
      return;
    }
    void sendRoomMessage(conn, {
      type: "snapshot",
      status,
      ...(roomQuizReference ? { quizRef: roomQuizReference, questionOrder: roomQuestionOrder } : { quiz: publicQuiz }),
      remainingMs:
        status === "playing" ? Math.max(0, deadlineAt - Date.now()) : 0,
      durationMs: deadlineAt - startAt,
      // No Ready state is sent to clients.
      spectator: Boolean(players.get(hostConnections.get(conn))?.isSpectator),
      leaderboard: progressLeaderboard(),
    });
  }

  function sendEndedToConnection(conn) {
    if (!conn.open) return;
    const lastSentAt = endedSendTimes.get(conn) || 0;
    if (Date.now() - lastSentAt < 10000) return;
    endedSendTimes.set(conn, Date.now());
    const player = players.get(hostConnections.get(conn));
    void sendRoomMessage(conn, {
      type: "ended",
      ...(roomQuizReference ? { quizRef: roomQuizReference, questionOrder: roomQuestionOrder } : { quiz: canonicalQuiz }),
      leaderboard,
      answers: player?.answers || {},
      completionMs: player?.completionMs ?? null,
    });
  }

  function scheduleEndBroadcast() {
    if (role !== "host" || status !== "ended") return;
    const pendingConnections = [...hostConnections].filter(
      ([conn, id]) =>
        id && conn.open && !endedAcknowledgements.has(id),
    );
    if (!pendingConnections.length) {
      clearInterval(endBroadcastTimer);
      endBroadcastTimer = null;
      return;
    }
    pendingConnections.forEach(([conn]) => sendEndedToConnection(conn));
    if (endBroadcastTimer) return;
    endBroadcastAttempts = 0;
    endBroadcastTimer = setInterval(() => {
      endBroadcastAttempts += 1;
      const pending = [...hostConnections].filter(
        ([conn, id]) =>
          id && conn.open && !endedAcknowledgements.has(id),
      );
      if (!pending.length || endBroadcastAttempts >= 60) {
        clearInterval(endBroadcastTimer);
        endBroadcastTimer = null;
        return;
      }
      pending.forEach(([conn]) => sendEndedToConnection(conn));
    }, 1000);
  }

  function progressLeaderboard() {
    return [...players.values()]
      .map((player) => ({
        id: player.id,
        name: player.name,
        answered: countAnswered(player.answers, canonicalQuiz.questions.length),
        isComplete:
          countAnswered(player.answers, canonicalQuiz.questions.length) ===
          canonicalQuiz.questions.length,
        connected: player.connected,
        isHost: player.isHost,
        isSpectator: Boolean(player.isSpectator),
        isReady: player.isHost || player.isSpectator || !roomQuizReference || Boolean(player.isReady),
        rankProgress: canonicalQuiz.questions.length ? countAnswered(player.answers, canonicalQuiz.questions.length) / canonicalQuiz.questions.length : 0,
      }))
      .sort((a, b) => b.answered - a.answered || a.name.localeCompare(b.name));
  }

  function countAnswered(responses, questionCount) {
    return Object.entries(responses).filter(([index, value]) => {
      if (!Number.isInteger(Number(index)) || Number(index) >= questionCount)
        return false;
      if (Array.isArray(value)) return value.some((item) => item !== null);
      return value !== null && value !== undefined && String(value).trim() !== "";
    }).length;
  }

  function publishProgress() {
    if (role !== "host" || status === "ended") return;
    const progress = progressLeaderboard();
    if (status === "playing") leaderboard = progress;
    hostConnections.forEach((id, conn) => {
      if (id && conn.open) conn.send({ type: "progress", leaderboard: progress });
    });
  }

  function startQuiz() {
    if (role !== "host" || status !== "lobby") return;
    if (roomQuizReference) {
      const waiting = [...players.values()].filter(player => !player.isHost && !player.isSpectator && player.connected && !player.isReady);
      if (waiting.length) {
        Utils.toast("Waiting for " + waiting.map(player => player.name).join(", ") + " to load the selected Test Series quiz.", "info");
        return;
      }
    }
    // Players are eligible to start as soon as they join the room.
    let count = 3;
    const tick = () => {
      countdownCount = count > 0 ? count : null;
      hostConnections.forEach((id, conn) => { if (id && conn.open) conn.send({ type: "countdown", count }); });
      if (count <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        if (roomQuizReference) {
          const stillLoading = [...players.values()].filter(player =>
            !player.isHost && !player.isSpectator && player.connected && !player.isReady
          );
          if (stillLoading.length) {
            countdownCount = null;
            Utils.toast("The quiz was not started because " + stillLoading.map(player => player.name).join(", ") + " is still loading it.", "warning");
            if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
            return;
          }
        }
        if (role === "host" && status === "lobby") beginCurrentQuiz();
        return;
      }
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      count -= 1;
    };
    clearInterval(countdownTimer);
    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  function startTimerDisplay() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
      const timer = document.getElementById("multiplayer-timer");
      if (timer) timer.textContent = Utils.formatDuration(remaining);
      if (role === "host" && status === "playing" && !isPaused && remaining <= 0)
        finishQuiz();
    }, 500);
  }

  function toggleRoomLock() {
    if (role !== "host" || status !== "lobby") return;
    roomLocked = !roomLocked;
    hostConnections.forEach((id, conn) => { if (id && conn.open) conn.send({ type: "room_lock", locked: roomLocked }); });
    App.renderCurrentView(); Utils.toast(roomLocked ? "Room locked." : "Room unlocked.", "success");
  }
  function toggleShuffleQuestions(value) { if (role === "host" && status === "lobby") shuffleQuestions = Boolean(value); }
  function selectHostQuiz(id, type) {
    if (type === "preloaded") hostSelectedPreloadedPath = String(id || "");
    else hostSelectedSavedQuizId = String(id || "");
    App.renderCurrentView();
  }

  function filterHostQuizOptions(query) {
    const term = String(query || "").trim().toLowerCase();
    document.querySelectorAll("[data-host-quiz-option]").forEach((option) => {
      option.hidden = term && !option.dataset.searchText.includes(term);
    });
  }

  function setHostQuizFilter(kind, value) {
    if (kind === "folder") hostPreloadedFolderFilter = value;
    App.renderCurrentView();
  }

  function renderHostQuizPicker(items, type) {
    const preloaded = type === "preloaded";
    const selected = preloaded ? hostSelectedPreloadedPath : hostSelectedSavedQuizId;
    const selectedItem = items.find((item) => (preloaded ? item.path : item.id) === selected);
    const folders = preloaded ? [...new Set(items.map(item => item.folder || "General"))].sort() : [];
    const filteredItems = items.filter(item =>
      !preloaded || hostPreloadedFolderFilter === "ALL" || (item.folder || "General") === hostPreloadedFolderFilter
    );
    const chip = (label, kind, value, active, count) => '<button type="button" data-filter-kind="' + kind + '" data-filter-value="' + Utils.escapeHTML(value) + '" onclick="Multiplayer.setHostQuizFilter(this.dataset.filterKind, this.dataset.filterValue)" aria-pressed="' + active + '" class="shrink-0 px-3 py-2 rounded-xl text-[11px] font-semibold border transition-colors ' + (active ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400' : 'border-theme text-muted-theme hover:border-indigo-500/40') + '">' + Utils.escapeHTML(label) + (count === undefined ? '' : ' <span class="opacity-70">· ' + count + '</span>') + '</button>';
    const cards = filteredItems.map((item) => {
      const id = preloaded ? item.path : item.id;
      const title = preloaded ? item.name : item.title;
      const count = preloaded ? (item.metadataLoaded ? item.questionCount : "…") : item.questions.length;
      const active = id === selected;
      const detail = count + " questions";
      const meta = preloaded ? '<span class="block text-[10px] text-muted-theme mt-1 truncate">' + Utils.escapeHTML((item.folder || "General").replace(/[-_]/g, " ")) + '</span>' : '<span class="block text-[10px] text-muted-theme mt-1 truncate">' + Utils.escapeHTML(item.subject || "General") + '</span>';
      return '<button type="button" data-host-quiz-option data-quiz-id="' + Utils.escapeHTML(id) + '" data-quiz-type="' + type + '" data-search-text="' + Utils.escapeHTML((title + " " + detail + " " + (item.folder || "") + " " + (item.subject || "")).toLowerCase()) + '" aria-pressed="' + active + '" onclick="Multiplayer.selectHostQuiz(this.dataset.quizId, this.dataset.quizType)" class="w-full text-left p-3.5 rounded-xl border transition-colors ' + (active ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30" : "border-theme surface-subtle hover:border-indigo-500/40") + '">' +
        '<span class="flex items-center justify-between gap-3"><span class="min-w-0 text-sm font-semibold truncate">' + Utils.escapeHTML(title) + '</span><span class="text-[10px] text-muted-theme shrink-0">' + detail + '</span></span>' + meta +
        (active ? '<span class="text-[10px] text-indigo-400 mt-1 inline-flex items-center gap-1">✓ Selected</span>' : '') +
        '</button>';
    }).join("");
    const folderFilters = preloaded ? '<div><p class="text-[10px] font-semibold uppercase tracking-wider text-muted-theme mb-2">Folder</p><div class="flex flex-wrap gap-2">' +
      chip("All folders", "folder", "ALL", hostPreloadedFolderFilter === "ALL") +
      folders.map(folder => chip(folder.replace(/[-_]/g, " "), "folder", folder, hostPreloadedFolderFilter === folder)).join("") +
      '</div></div>' : "";
    return '<div class="space-y-4"><div class="flex items-center justify-between gap-2"><label class="text-xs font-semibold text-muted-theme">' + (preloaded ? "Test Series library" : "Saved quizzes") + '</label><span class="text-[10px] text-muted-theme">' + filteredItems.length + ' of ' + items.length + '</span></div>' +
      folderFilters +
      '<input type="search" oninput="Multiplayer.filterHostQuizOptions(this.value)" placeholder="Search quizzes by title or folder…" aria-label="Search quiz library" class="w-full px-3.5 py-3 rounded-xl surface-subtle border border-theme text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40">' +
      '<div data-host-quiz-list class="max-h-72 overflow-y-auto overscroll-contain space-y-2 pr-1">' + (cards || '<p class="text-xs text-muted-theme p-4 text-center rounded-xl surface-subtle">No quizzes found. Try another folder or search term.</p>') + '</div>' +
      '<p class="text-[11px] text-muted-theme">Selected: <strong class="text-current">' + Utils.escapeHTML(selectedItem ? (preloaded ? selectedItem.name : selectedItem.title) : "None") + '</strong></p></div>';
  }

  function removePlayer(id) { if (role !== "host" || (status !== "lobby" && status !== "playing") || !id || id === playerId || !players.has(id)) return; hostConnections.forEach((peerId, conn) => { if (peerId === id) { if (conn.open) conn.send({ type: "removed", reason: "The host removed you from this room." }); conn.close(); } }); players.delete(id); publishProgress(); App.renderCurrentView(); }

  function pauseQuiz() {
    if (role !== "host" || status !== "playing" || isPaused) return;
    pausedRemainingMs = Math.max(0, deadlineAt - Date.now()); isPaused = true; clearInterval(timerInterval);
    hostConnections.forEach((id, conn) => { if (id && conn.open) conn.send({ type: "paused", remainingMs: pausedRemainingMs }); }); App.renderCurrentView();
  }
  function resumeQuiz() {
    if (role !== "host" || status !== "playing" || !isPaused) return;
    isPaused = false; deadlineAt = Date.now() + pausedRemainingMs; const durationMs = Math.max(1000, deadlineAt - startAt);
    hostConnections.forEach((id, conn) => { if (id && conn.open) conn.send({ type: "resumed", remainingMs: pausedRemainingMs, durationMs }); }); startTimerDisplay(); App.renderCurrentView();
  }
  function confirmEndQuiz() {
    if (role !== "host" || status !== "playing") return;
    Utils.openModal({ title: "End this quiz?", bodyHTML: "This reveals final scores and answers for everyone.", confirmText: "End Quiz", cancelText: "Keep Playing", danger: true, onConfirm: finishQuiz });
  }

  function finishQuiz() {
    if (role !== "host" || status !== "playing") return;
    clearInterval(timerInterval);
    const results = [...players.values()].map((player) => {
      const result = ResultsEngine.evaluateAttempt(
        {
          quiz: canonicalQuiz,
          answers: safeAnswers(player.answers),
          timeSpentPerQuestion: {},
          negativeMarking: false,
          negativeMarkValue: 0.25,
        },
        true,
      );
      return {
        id: player.id,
        name: player.name,
        connected: player.connected,
        score: result.scorePercentage,
        accuracy: result.accuracy,
        correct: result.correctCount,
        incorrect: result.incorrectCount,
        unattempted: result.unattemptedCount,
        answered: result.correctCount + result.incorrectCount,
        total: result.totalQuestions,
        completionMs: player.completionMs,
      };
    });
    results.sort(
      (a, b) =>
        b.score - a.score ||
        b.correct - a.correct ||
        a.name.localeCompare(b.name),
    );
    leaderboard = results.map((item, index) => ({ ...item, rank: index + 1 }));
    status = "ended";
    endedAcknowledgements = new Set();
    scheduleEndBroadcast();
    App.renderCurrentView();
  }

  function setAnswer(index, answer) {
    if (isSpectator) return;
    if (
      status !== "playing" ||
      !publicQuiz ||
      index < 0 ||
      index >= publicQuiz.questions.length
    )
      return;
    answers[index] = answer;
    recordCompletion();
    if (role === "host") {
      const host = players.get(playerId);
      if (host) {
        host.answers = { ...answers };
        host.completionMs = completionMs;
      }
      publishProgress();
    } else {
      saveAnswers();
      if (connection?.open)
        connection.send({ type: "answer", index, answer, completionMs });
    }
    App.renderCurrentView();
  }

  function setSingleAnswer(index) {
    setAnswer(gameIndex, index);
  }

  function toggleMultiAnswer(index) {
    if (isSpectator) return;
    const current = Array.isArray(answers[gameIndex])
      ? [...answers[gameIndex]]
      : [];
    const position = current.indexOf(index);
    if (position >= 0) current.splice(position, 1);
    else current.push(index);
    setAnswer(gameIndex, current.sort((a, b) => a - b));
  }

  function setTextAnswer(value) {
    if (isSpectator) return;
    const index = gameIndex;
    answers[index] = value;
    recordCompletion();
    if (role === "guest") {
      saveAnswers();
      clearTimeout(textAnswerTimer);
      pendingTextAnswer = { index, value };
      textAnswerTimer = setTimeout(flushTextAnswer, 250);
    } else {
      const host = players.get(playerId);
      if (host) {
        host.answers = { ...answers };
        host.completionMs = completionMs;
      }
      publishProgress();
    }
  }

  function recordCompletion() {
    if (
      completionMs === null &&
      publicQuiz &&
      countAnswered(answers, publicQuiz.questions.length) ===
        publicQuiz.questions.length
    ) {
      completionMs = Math.max(0, Date.now() - startAt);
    }
  }

  function flushTextAnswer() {
    clearTimeout(textAnswerTimer);
    textAnswerTimer = null;
    if (!pendingTextAnswer) return;
    const pending = pendingTextAnswer;
    pendingTextAnswer = null;
    if (connection?.open)
      connection.send({
        type: "answer",
        index: pending.index,
        answer: pending.value,
        completionMs,
      });
  }

  function setMatchingAnswer(leftIndex, rightIndex) {
    if (isSpectator) return;
    const question = publicQuiz.questions[gameIndex];
    const current = Array.isArray(answers[gameIndex])
      ? [...answers[gameIndex]]
      : new Array(question.pairs.length).fill(null);
    current[leftIndex] = rightIndex === "" ? null : Number(rightIndex);
    setAnswer(gameIndex, current);
  }

  function goToQuestion(index) {
    if (!publicQuiz || index < 0 || index >= publicQuiz.questions.length) return;
    flushTextAnswer();
    gameIndex = index;
    App.renderCurrentView();
  }

  function toggleQuestionGrid() { showQuestionGrid = !showQuestionGrid; App.renderCurrentView(); }

  function launchReactionConfetti(emoji) {
    const layer = document.createElement("div");
    layer.className = "reaction-confetti-layer";
    layer.setAttribute("aria-hidden", "true");
    const pieces = ["✦", "✧", "●", "■", "◆", emoji];
    for (let index = 0; index < 34; index++) {
      const piece = document.createElement("span");
      piece.className = "reaction-confetti-piece";
      piece.textContent = pieces[Math.floor(Math.random() * pieces.length)];
      piece.style.setProperty("--x", Math.random() * 100 + "vw");
      piece.style.setProperty("--size", (10 + Math.random() * 16) + "px");
      piece.style.setProperty("--duration", (1.6 + Math.random() * 1.2) + "s");
      piece.style.setProperty("--delay", (Math.random() * 0.35) + "s");
      piece.style.setProperty("--drift", ((Math.random() - 0.5) * 150) + "px");
      piece.style.setProperty("--rotation", (Math.random() * 360) + "deg");
      layer.appendChild(piece);
    }
    document.body.appendChild(layer);
    window.setTimeout(() => layer.remove(), 3300);
  }

  function showReaction(name, emoji) {
    launchReactionConfetti(emoji);
    const item = {
      id: Utils.generateId("reaction"),
      name: String(name || "Player").slice(0, 40),
      emoji,
    };
    reactionFeed = [...reactionFeed, item].slice(-4);
    const timer = setTimeout(() => {
      reactionFeed = reactionFeed.filter((reaction) => reaction.id !== item.id);
      reactionTimers.delete(item.id);
      if (App.getCurrentRoute() === "multiplayer" && status === "playing")
        App.renderCurrentView();
    }, 3500);
    reactionTimers.set(item.id, timer);
    if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
  }

  function broadcastReaction(name, emoji) {
    hostConnections.forEach((id, conn) => {
      if (id && conn.open)
        conn.send({ type: "reaction", name, emoji });
    });
    showReaction(name, emoji);
  }

  function sendReaction(emoji) {
    if (status !== "playing" || isSpectator || !REACTIONS.includes(emoji)) return;
    if (Date.now() - lastReactionAt < 1000) return;
    lastReactionAt = Date.now();
    if (role === "host") {
      broadcastReaction(playerName, emoji);
    } else if (connection?.open) {
      connection.send({ type: "reaction", emoji });
    } else {
      Utils.toast("Reactions are unavailable while reconnecting.", "warning");
    }
  }

  function inviteUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    return url.toString();
  }

  function copyToClipboard(text, success, fallback) {
    if (!navigator.clipboard?.writeText) {
      Utils.toast(fallback, "info");
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => Utils.toast(success, "success"))
      .catch((error) => {
        console.error("Could not copy multiplayer invite:", error);
        Utils.toast(fallback, "warning");
      });
  }

  function copyRoomCode() {
    copyToClipboard(
      roomCode,
      "Room code copied.",
      `Share room code ${roomCode} with your friends.`,
    );
  }

  function copyInvite() {
    copyToClipboard(
      inviteUrl(),
      "Invite link copied. Room code is included in the link.",
      `Share room code ${roomCode} with your friends.`,
    );
  }

  function shareInvite() {
    if (!navigator.share) {
      copyInvite();
      return;
    }
    navigator
      .share({
        title: "Join my QuizForge quiz",
        text: `Room code: ${roomCode}`,
        url: inviteUrl(),
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        console.error("Could not share multiplayer invite:", error);
        copyInvite();
      });
  }

  function leaveRoom() {
    if (role === "host" && status !== "ended") {
      hostConnections.forEach((id, conn) => {
        if (id && conn.open) conn.send({ type: "closed" });
      });
    }
    reset();
    App.navigate("multiplayer");
  }

  function answerLabel(question) {
    if (question.type === "single_select" || question.type === "true_false")
      return question.options[question.correctAnswer];
    if (question.type === "multi_select")
      return question.correctAnswers.map((idx) => question.options[idx]).join(", ");
    if (question.type === "fill_blank") return question.correctText;
    if (question.type === "matching")
      return question.pairs
        .map((pair) => `${pair.left} → ${pair.right}`)
        .join(" · ");
    return "Answer";
  }

  function hasResponse(question, answer) {
    if (answer === null || answer === undefined) return false;
    if (Array.isArray(answer))
      return answer.some((value) => value !== null && value !== undefined);
    if (typeof answer === "string") return answer.trim().length > 0;
    return true;
  }

  function responseLabel(question, answer) {
    if (!hasResponse(question, answer)) return "Not answered";
    if (question.type === "single_select" || question.type === "true_false")
      return question.options[Number(answer)] || "Invalid response";
    if (question.type === "multi_select")
      return answer.map((index) => question.options[index]).filter(Boolean).join(", ");
    if (question.type === "fill_blank") return String(answer);
    if (question.type === "matching")
      return question.pairs
        .map((pair, index) => {
          const rightIndex = Array.isArray(answer) ? answer[index] : null;
          const right = question.shuffledRight[rightIndex];
          return `${pair.left} → ${right || "No match"}`;
        })
        .join(" · ");
    return String(answer);
  }

  function renderLeaderboard(final = false) {
    const rows = final ? leaderboard : progressLeaderboardForView();
    if (!rows.length)
      return `<p class="text-xs text-muted-theme text-center py-4">Waiting for players to join…</p>`;
    const fastest = final
      ? rows
          .filter((player) => Number.isFinite(player.completionMs))
          .sort((a, b) => a.completionMs - b.completionMs)[0]
      : null;
    return `<div class="live-leaderboard-list space-y-2.5">${rows
      .map((player, index) => {
        const displayName = String(player.name || "").trim() || (player.isHost ? "Host" : "Player");
        const statusLabels = [
          final && fastest?.id === player.id ? '<span class="leaderboard-tag leaderboard-tag-fast">⚡ Fastest</span>' : "",
          !final && player.isHost ? '<span class="leaderboard-tag leaderboard-tag-host">HOST</span>' : "",
          !final && player.isSpectator ? '<span class="leaderboard-tag leaderboard-tag-spectator">Spectator</span>' : "",


          !final && role === "host" && roomQuizReference && !player.isHost && !player.isSpectator
            ? (player.isReady ? '<span class="leaderboard-tag leaderboard-tag-ready">Quiz loaded</span>' : '<span class="leaderboard-tag leaderboard-tag-waiting">Loading quiz</span>') : "",
          !final && player.isComplete ? '<span class="leaderboard-tag leaderboard-tag-ready">Complete</span>' : "",
          !final && !player.connected ? '<span class="leaderboard-tag leaderboard-tag-waiting">Offline</span>' : "",
        ].filter(Boolean).join("");
        const removeButton = !final && role === "host" && (status === "lobby" || status === "playing") && !player.isHost
          ? `<button onclick="Multiplayer.removePlayer('${player.id}')" class="leaderboard-remove">Remove</button>`
          : "";
        const metric = final
          ? `<strong class="leaderboard-score">${player.score}% <span>score</span> <span class="leaderboard-metric-divider">·</span> ${player.accuracy}% <span>accuracy</span></strong><span class="leaderboard-detail">${player.correct} correct · ${player.incorrect} incorrect · ${player.unattempted} skipped · ${Number.isFinite(player.completionMs) ? Utils.formatDuration(Math.ceil(player.completionMs / 1000)) : "No completion time"}</span>`
          : player.isSpectator
            ? '<span class="leaderboard-progress-label">Watching live</span>'
            : `<span class="leaderboard-progress-label">${player.answered || 0}/${publicQuiz?.questions.length || canonicalQuiz?.questions.length || 0} answered</span>${status === "playing" ? `<div class="leaderboard-progress-track"><div class="leaderboard-progress-fill" style="width:${Math.round((player.rankProgress || 0)*100)}%"></div></div>` : ""}`;
        return `
          <article class="leaderboard-player-card ${final && index === 0 ? "leaderboard-winner" : ""}">
            <div class="leaderboard-player-top">
              <span class="leaderboard-rank ${final && index === 0 ? "leaderboard-rank-first" : ""}">${final ? player.rank : index + 1}</span>
              <div class="leaderboard-player-identity">
                <span class="leaderboard-player-name">${Utils.escapeHTML(displayName)}</span>
                <div class="leaderboard-player-tags">${statusLabels}${removeButton}</div>
              </div>
            </div>
            <div class="leaderboard-player-stats">${metric}</div>
          </article>`;
      })
      .join("")}</div>`;
  }

  function progressLeaderboardForView() {
    return role === "host" ? progressLeaderboard() : leaderboard;
  }

  function renderView() {
    if (status === "playing" && publicQuiz) return renderGame();
    if (status === "ended" && canonicalQuiz)
      return `${renderResults()}${renderRematchDialog()}`;
    if (role && status === "closed") {
      return `<div class="multiplayer-view max-w-xl mx-auto surface-card rounded-xl p-8 text-center space-y-4">
        <i data-lucide="wifi-off" class="w-8 h-8 text-rose-400 mx-auto"></i>
        <h2 class="text-lg font-semibold">Room has ended</h2>
        <p class="text-sm text-muted-theme">The host closed this room or disconnected.</p>
        <button onclick="Multiplayer.leaveRoom()" class="px-4 py-2.5 rounded-lg text-xs font-medium bg-indigo-600 text-white">Back to Multiplayer</button>
      </div>`;
    }
    if (role && (status === "lobby" || status === "connecting")) {
      return `<div class="multiplayer-view max-w-3xl mx-auto space-y-5">
        <div class="surface-card rounded-xl p-5 sm:p-7 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-[11px] uppercase tracking-wider text-muted-theme">Room ${role === "host" ? "created" : "joining"}</p>
              <h2 class="font-mono text-3xl sm:text-4xl font-semibold tracking-[0.18em] mt-1">${Utils.escapeHTML(roomCode)}</h2>
              <p class="text-xs text-muted-theme mt-2">${networkState === "reconnecting" ? "Reconnecting to the room…" : networkState === "waiting-host" ? "Waiting for the host to become available…" : networkState === "handshaking" ? "Connected — syncing room details…" : networkState === "failed" ? "Connection failed. Check the room code or retry." : role === "host" ? "Share this code with friends to invite them." : "Waiting for the host to start the quiz."}${networkState === "failed" ? ` <button onclick="Multiplayer.retryConnection()" class="ml-2 underline font-semibold">Retry</button>` : ""}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              ${role === "host" ? `<button onclick="Multiplayer.copyRoomCode()" class="px-3 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5"><i data-lucide="copy" class="w-3.5 h-3.5"></i>Copy Code</button><button onclick="Multiplayer.copyInvite()" class="px-3 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5"><i data-lucide="link-2" class="w-3.5 h-3.5"></i>Copy Link</button><button onclick="Multiplayer.shareInvite()" class="px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-500 inline-flex items-center gap-1.5"><i data-lucide="share-2" class="w-3.5 h-3.5"></i>Share</button>` : ""}
              <button onclick="Multiplayer.leaveRoom()" class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10">Leave</button>
            </div>
          </div>
          <div class="p-4 rounded-lg surface-subtle flex flex-wrap items-center justify-between gap-3">

            <div><p class="text-sm font-medium">${Utils.escapeHTML(canonicalQuiz?.title || publicQuiz?.title || "Quiz room")}</p><p class="text-xs text-muted-theme mt-1">${role === "host" ? `${canonicalQuiz?.questions.length || 0} questions · ${playerName}` : `${playerName} · ${networkState}`}</p></div>
            ${role === "host" ? `<div class="flex gap-2"><button onclick="Multiplayer.toggleRoomLock()" class="px-3 py-2 rounded-lg text-xs border border-theme">${roomLocked ? "Unlock Room" : "Lock Room"}</button><button onclick="Multiplayer.startQuiz()" ${networkState !== "connected" ? "disabled" : ""} class="px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50">Start Quiz</button><label class="flex items-center gap-1.5 text-[11px] text-muted-theme"><input type="checkbox" ${shuffleQuestions ? "checked" : ""} onchange="Multiplayer.toggleShuffleQuestions(this.checked)" /> Shuffle questions for this room</label></div>` : isSpectator ? `<span class="text-xs text-amber-400">Spectator · Watching only</span>` : `<span class="text-xs font-medium ${networkState === "connected" ? "text-emerald-500" : "text-amber-500"}">${networkState === "connected" ? "Connected to room" : "Connecting to room…"}</span>`}
          </div>
          <section><div class="flex items-center justify-between mb-3"><h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Players</h3><span class="text-xs text-muted-theme">${progressLeaderboardForView().length} joined</span></div>${renderLeaderboard()}</section>
          ${role === "host" ? '<p class="text-[11px] text-muted-theme">The quiz starts with a synchronized timer. Scores and correct answers stay hidden until the room ends.</p>' : ""}
        </div>
      </div>`;
    }

    const quizzes = StorageService.getQuizzes();
    const settings = StorageService.getSettings();
    const preloadedSets = typeof PreloadedQuestions !== "undefined"
      ? PreloadedQuestions.getQuizSets()
      : [];
    if (!preloadedSets.some((file) => file.path === hostSelectedPreloadedPath)) hostSelectedPreloadedPath = preloadedSets[0]?.path || "";
    if (!quizzes.some((quiz) => quiz.id === hostSelectedSavedQuizId)) hostSelectedSavedQuizId = quizzes[0]?.id || "";
    if (TestSeriesAccess.isOwner() && !preloadedCatalogSyncStarted && typeof PreloadedQuestions !== "undefined") {
      preloadedCatalogSyncStarted = true;
      PreloadedQuestions.sync().then(() => {
        if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      }).catch(() => {});
    }
    if (!quizzes.length && TestSeriesAccess.isOwner()) hostQuizMode = "preloaded";
    const showHostQuizGenerator = false;
    const showPreloadedQuiz = hostQuizMode === "preloaded" && TestSeriesAccess.isOwner();
    const queryCode = new URLSearchParams(window.location.search).get("room") || "";
    return `<div class="multiplayer-view max-w-4xl mx-auto space-y-6">
      <div>
        <span class="px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-[11px] font-semibold uppercase tracking-wider">Live rooms</span>
        <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight mt-3">Challenge your friends</h2>
        <p class="text-sm text-muted-theme mt-2 max-w-2xl">Choose a saved quiz or a Test Series set, then invite friends with a 6-character code. Everyone answers privately while the host keeps time and shares the final leaderboard.</p>
      </div>
      <div class="${TestSeriesAccess.isOwner() ? "grid lg:grid-cols-2 gap-5" : "grid grid-cols-1 gap-5"}">
        <section class="surface-card rounded-2xl p-5 sm:p-6 space-y-5 border border-indigo-500/30 ring-1 ring-indigo-500/10">
          <div class="flex items-start gap-3">
            <span class="w-11 h-11 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0"><i data-lucide="door-open" class="w-5 h-5"></i></span>
            <div class="min-w-0"><p class="text-[11px] uppercase tracking-wider font-semibold text-indigo-400">Ready to play?</p><h3 class="text-lg font-semibold">Join a room</h3><p class="text-xs text-muted-theme mt-1">Enter the invite code shared by your host.</p></div>
          </div>
          <form onsubmit="event.preventDefault(); Multiplayer.joinRoom(document.getElementById('multiplayer-room-code').value, document.getElementById('multiplayer-join-name').value, document.getElementById('multiplayer-join-spectator').checked)" class="space-y-4">
            <div>
              <div class="flex items-center justify-between mb-2"><label for="multiplayer-room-code" class="text-xs font-semibold text-muted-theme">6-character room code</label><span class="text-[10px] text-muted-theme">Letters & numbers</span></div>
              <input id="multiplayer-room-code" name="roomCode" type="text" maxlength="6" value="${Utils.escapeHTML(queryCode)}" placeholder="ABC123" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" autofocus oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6); document.getElementById('room-code-count').textContent=this.value.length+'/6'; this.setAttribute('aria-invalid','false')" aria-describedby="multiplayer-room-code-help" class="w-full px-4 py-4 rounded-xl surface-subtle border-2 border-indigo-500/35 focus:border-indigo-500 focus:outline-none font-mono text-2xl sm:text-3xl text-center font-bold tracking-[0.32em] uppercase placeholder:text-zinc-600" />
              <div class="flex justify-between mt-2"><p id="multiplayer-room-code-help" class="text-[11px] text-muted-theme">Ask your host for the room code.</p><span id="room-code-count" class="text-[10px] tabular-nums text-muted-theme">${queryCode.length}/6</span></div>
            </div>
            <label for="multiplayer-join-name" class="block text-xs font-medium text-muted-theme">Display name<input id="multiplayer-join-name" name="playerName" type="text" maxlength="40" required value="${Utils.escapeHTML(getSavedPlayerName())}" placeholder="How should others see you?" autocomplete="name" class="mt-1.5 w-full px-3.5 py-3 rounded-xl surface-subtle border border-theme focus:border-indigo-500 focus:outline-none text-sm" /></label>
            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-theme surface-subtle text-xs text-muted-theme"><input id="multiplayer-join-spectator" type="checkbox" class="w-4 h-4 accent-indigo-500" /><span><strong class="block text-current">Join as spectator</strong><span class="text-[11px]">Watch the quiz without answering.</span></span></label>
            <button type="submit" class="w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 active:scale-[.99] text-white inline-flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/15"><i data-lucide="log-in" class="w-4 h-4"></i>Join Quiz Room</button>
          </form>
          <div class="flex items-center gap-2 text-[10px] text-muted-theme"><i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-500"></i>Your answers stay private until the quiz ends.</div>
        </section>
        ${TestSeriesAccess.isOwner() ? `<section class="surface-card rounded-2xl p-5 sm:p-6 space-y-5 border border-emerald-500/25">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3"><span class="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center"><i data-lucide="radio-tower" class="w-5 h-5"></i></span><div><h3 class="font-semibold">Host a Quiz</h3><p class="text-xs text-muted-theme">Set up your room in three simple steps</p></div></div>
            <span class="text-[10px] font-semibold text-emerald-400">STEP ${hostSetupStep} OF 3</span>
          </div>
          <div class="grid grid-cols-3 gap-2" aria-label="Host setup progress">
            ${[1,2,3].map((step) => '<div class="h-1.5 rounded-full ' + (hostSetupStep >= step ? 'bg-emerald-500' : 'surface-subtle') + '"></div>').join("")}
          </div>
          <div class="multiplayer-host-step-actions flex items-center justify-between gap-2 pt-3 border-t border-theme">
            <button type="button" onclick="Multiplayer.setHostSetupStep(${hostSetupStep - 1})" ${hostSetupStep === 1 ? "disabled" : ""} class="px-4 py-2.5 rounded-xl text-xs font-semibold border border-theme disabled:opacity-30">Back</button>
            ${hostSetupStep < 3 ? '<button type="button" onclick="Multiplayer.setHostSetupStep(' + (hostSetupStep + 1) + ')" class="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white">Continue <span aria-hidden="true">→</span></button>' :
              '<button id="multiplayer-create-room" onclick="Multiplayer.createSelectedRoom()" class="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">Create Room</button>'}
          </div>
          ${hostSetupStep === 1 ? `
            <div class="space-y-2"><p class="text-sm font-semibold">1. Choose your quiz source</p><p class="text-xs text-muted-theme">Where should the questions come from?</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button type="button" onclick="Multiplayer.setHostQuizMode('saved')" ${quizzes.length ? "" : "disabled"} class="text-left p-4 rounded-xl border ${hostQuizMode === "saved" ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/20" : "border-theme surface-subtle"} disabled:opacity-40">
                  <span class="flex items-center gap-2 text-sm font-semibold"><i data-lucide="bookmark" class="w-4 h-4"></i>Saved Quizzes</span><span class="block text-[11px] text-muted-theme mt-2">${quizzes.length} quizzes saved on this device</span>
                </button>
                <button type="button" onclick="Multiplayer.setHostQuizMode('preloaded')" class="text-left p-4 rounded-xl border ${showPreloadedQuiz ? "border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/20" : "border-theme surface-subtle"}">
                  <span class="flex items-center gap-2 text-sm font-semibold"><i data-lucide="library" class="w-4 h-4"></i>Test Series</span><span class="block text-[11px] text-muted-theme mt-2">${preloadedSets.length} question sets from your library</span>
                </button>
              </div>
              ${showPreloadedQuiz ? '<p class="text-[11px] text-emerald-400">Private owner library selected. Friends will only see the quiz after you create the room.</p>' : ''}
            </div>
          ` : hostSetupStep === 2 ? `
            <div class="space-y-3"><div><p class="text-sm font-semibold">2. Select a quiz</p><p class="text-xs text-muted-theme mt-1">Use the folder filters or search to find the quiz you want to host.</p></div>
              ${showPreloadedQuiz ? renderHostQuizPicker(preloadedSets, "preloaded") : quizzes.length ? renderHostQuizPicker(quizzes, "saved") : '<p class="text-xs text-muted-theme p-4 rounded-xl surface-subtle">No saved quizzes yet. Go back and choose Test Series.</p>'}
            </div>
          ` : `
            <div class="space-y-4"><div><p class="text-sm font-semibold">3. Review and create your room</p><p class="text-xs text-muted-theme mt-1">Confirm your quiz and enter the name players will see.</p></div>
              <div class="p-4 rounded-xl surface-subtle border border-emerald-500/20"><p class="text-[10px] uppercase tracking-wider text-muted-theme">Selected quiz</p><p class="text-sm font-semibold mt-1">${Utils.escapeHTML((showPreloadedQuiz ? preloadedSets.find(x => x.path === hostSelectedPreloadedPath)?.name : quizzes.find(x => x.id === hostSelectedSavedQuizId)?.title) || "No quiz selected")}</p><p class="text-[11px] text-muted-theme mt-1">${showPreloadedQuiz ? "Test Series" : "Saved Quiz"}</p></div>
              <label class="block text-xs font-medium text-muted-theme">Your display name<input id="multiplayer-host-name" type="text" maxlength="40" required value="${Utils.escapeHTML(hostNameDraft || getSavedPlayerName())}" oninput="Multiplayer.updateHostName(this.value)" placeholder="e.g. Ranjan" class="mt-1.5 w-full px-3.5 py-3 rounded-xl surface-subtle border border-theme text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40" /></label>
              <p class="text-[11px] text-muted-theme">After creating the room, share its code or invite link with your friends.</p>
            </div>
          `}
        </section>` : ""}
      </div>
      <p class="text-[11px] text-muted-theme">Multiplayer uses PeerJS for signaling and WebRTC for direct peer connections. A stable internet connection is required.</p>
    </div>`;
  }

  function renderGame() {
    const quiz = publicQuiz;
    const question = quiz.questions[gameIndex];
    const answer = answers[gameIndex];
    const answeredCount = countAnswered(answers, quiz.questions.length);
    return `<div class="multiplayer-view max-w-6xl mx-auto space-y-4">
      <div class="surface-card rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div class="min-w-0 w-full sm:flex-1"><div class="flex flex-wrap items-center gap-2"><span class="px-2 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-[10px] font-semibold uppercase tracking-wide">${Utils.escapeHTML(quiz.subject || "Quiz")}</span><span class="text-[10px] text-muted-theme rounded-full surface-subtle px-2 py-1">Question ${gameIndex + 1}/${quiz.questions.length}</span></div><h2 class="text-base sm:text-lg font-bold leading-snug mt-2 whitespace-normal break-words">${Utils.escapeHTML(quiz.title)}</h2><p class="text-[11px] sm:text-xs text-muted-theme mt-1">${answeredCount} answered by you</p></div>
        <div class="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2"><button type="button" onclick="App.toggleFullscreen()" class="px-3 py-2 rounded-lg border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5 text-xs font-medium" title="Toggle Focus Mode" aria-label="Toggle Focus Mode"><i data-lucide="maximize-2" class="w-4 h-4"></i><span>Focus Mode</span></button><div class="flex items-center gap-2 px-3 py-2 rounded-lg surface-subtle font-mono text-sm"><i data-lucide="timer" class="w-4 h-4 text-indigo-400"></i><span id="multiplayer-timer">${Utils.formatDuration(Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)))}</span></div><span class="hidden sm:inline text-xs ${networkState === "connected" ? "text-emerald-400" : "text-amber-400"}">${networkState === "connected" ? "Connected" : "Reconnecting…"}</span></div>
      </div>
      <div class="w-full h-1.5 rounded-full bg-zinc-500/20 overflow-hidden"><div class="h-full bg-indigo-600" style="width:${Math.round(((gameIndex + 1) / quiz.questions.length) * 100)}%"></div></div>
      <div class="space-y-1" aria-live="polite">${reactionFeed.map((reaction) => `<div class="inline-flex items-center gap-2 px-3 py-2 mr-2 rounded-full surface-card border border-theme text-sm"><span aria-hidden="true">${reaction.emoji}</span><span>${Utils.escapeHTML(reaction.name)} reacted</span></div>`).join("")}</div>
      ${role === "host" ? `<div class="flex flex-wrap gap-2"><button onclick="Multiplayer.${isPaused ? "resumeQuiz" : "pauseQuiz"}()" class="px-3 py-2 rounded-lg text-xs border border-theme">${isPaused ? "Resume Quiz" : "Pause Quiz"}</button><button onclick="Multiplayer.confirmEndQuiz()" class="px-3 py-2 rounded-lg text-xs border border-rose-500/40 text-rose-400">End Quiz</button></div>` : isPaused ? `<p class="p-3 rounded-lg text-center text-amber-400 border border-amber-500/30">Quiz paused by host</p>` : ""}
      <div class="multiplayer-game-layout">
        <section class="multiplayer-game-main surface-card rounded-xl p-5 sm:p-7 space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-2"><span class="px-2 py-1 rounded surface-subtle text-[11px] uppercase font-mono">${Utils.escapeHTML(question.type.replace("_", " "))}</span><span class="text-xs text-muted-theme">${Utils.escapeHTML(question.topic || "")}</span></div>
          <h3 class="multiplayer-question-text text-base sm:text-lg font-medium leading-relaxed"><span class="font-mono text-indigo-400 mr-2">Q${gameIndex + 1}.</span>${Utils.escapeHTML(question.question)}</h3>
          <div class="space-y-2.5">${isSpectator ? '<p class="p-4 rounded-xl surface-subtle text-center text-sm text-muted-theme">Spectator mode — answers are hidden.</p>' : renderGameControls(question, answer)}</div>
          <div class="multiplayer-action-row pt-4 border-t border-theme"><button onclick="Multiplayer.goToQuestion(${gameIndex - 1})" ${gameIndex === 0 ? "disabled" : ""} class="px-3.5 py-2 rounded-lg text-xs border border-theme disabled:opacity-40">Previous</button>${gameIndex === quiz.questions.length - 1 ? (role === "host" ? `<button onclick="Multiplayer.finishQuiz()" class="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">End Quiz</button>` : `<span class="px-3.5 py-2 rounded-lg text-xs text-muted-theme">Waiting for host to end quiz</span>`) : `<button onclick="Multiplayer.goToQuestion(${gameIndex + 1})" class="px-3.5 py-2 rounded-lg text-xs bg-indigo-600 text-white">Next</button>`}</div>
        </section>
        <aside class="multiplayer-game-side surface-card rounded-xl p-4 sm:p-5 space-y-4 h-fit"><div><h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Live leaderboard</h3><p class="text-[11px] text-muted-theme mt-1">Progress only — scores unlock at the end.</p></div>${renderLeaderboard()}<div class="pt-3 border-t border-theme"><p class="text-[11px] font-medium text-muted-theme mb-2">Send a reaction</p><div class="flex items-center gap-2">${REACTIONS.map((emoji) => `<button type="button" onclick="Multiplayer.sendReaction('${emoji}')" aria-label="Send reaction ${emoji}" title="Send reaction" class="w-9 h-9 rounded-lg border border-theme hover:bg-zinc-500/10 text-lg">${emoji}</button>`).join("")}</div></div><button onclick="Multiplayer.toggleQuestionGrid()" class="w-full px-3 py-2 rounded-lg border border-theme text-xs sm:hidden">${showQuestionGrid ? "Hide question navigator" : "Show question navigator"}</button><div class="multiplayer-question-nav ${showQuestionGrid ? "grid" : "hidden"} sm:grid pt-3 border-t border-theme">${quiz.questions.map((_, index) => `<button onclick="Multiplayer.goToQuestion(${index})" class="h-8 rounded-lg border text-xs font-mono ${index === gameIndex ? "border-indigo-500 bg-indigo-500/15 text-indigo-400" : answers[index] !== undefined ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-theme text-muted-theme"}">${index + 1}</button>`).join("")}</div></aside>
      </div>
    </div>`;
  }

  function renderGameControls(question, answer) {
    if (question.type === "single_select" || question.type === "true_false") {
      return question.options.map((option, index) => `<button onclick="Multiplayer.setSingleAnswer(${index})" class="w-full text-left p-3.5 rounded-xl border flex items-center gap-3 ${Number(answer) === index ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500" : "border-theme surface-subtle hover:border-indigo-500/40"}"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono ${Number(answer) === index ? "bg-indigo-600 text-white" : "border border-theme text-muted-theme"}">${String.fromCharCode(65 + index)}</span><span class="text-sm">${Utils.escapeHTML(option)}</span></button>`).join("");
    }
    if (question.type === "multi_select") {
      const selected = Array.isArray(answer) ? answer : [];
      return `<p class="text-xs text-muted-theme">Select all that apply</p>${question.options.map((option, index) => `<button onclick="Multiplayer.toggleMultiAnswer(${index})" class="w-full text-left p-3.5 rounded-xl border flex items-center gap-3 ${selected.includes(index) ? "border-indigo-500 bg-indigo-500/10" : "border-theme surface-subtle"}"><span class="w-5 h-5 rounded border flex items-center justify-center ${selected.includes(index) ? "bg-indigo-600 border-indigo-600 text-white" : "border-theme"}">${selected.includes(index) ? "✓" : ""}</span><span class="text-sm">${Utils.escapeHTML(option)}</span></button>`).join("")}`;
    }
    if (question.type === "fill_blank") {
      return `<label class="block text-xs text-muted-theme">Your answer<input type="text" value="${Utils.escapeHTML(answer || "")}" oninput="Multiplayer.setTextAnswer(this.value)" placeholder="Type your answer…" class="mt-2 w-full px-4 py-3 rounded-xl surface-subtle border border-theme text-sm" /></label>`;
    }
    if (question.type === "matching") {
      const current = Array.isArray(answer) ? answer : [];
      return `<div class="space-y-2">${question.pairs.map((pair, leftIndex) => `<label class="grid sm:grid-cols-2 gap-2 items-center p-3 rounded-xl border border-theme surface-subtle"><span class="text-sm">${leftIndex + 1}. ${Utils.escapeHTML(pair.left)}</span><select onchange="Multiplayer.setMatchingAnswer(${leftIndex}, this.value)" class="w-full px-3 py-2 rounded-lg surface-card border border-theme text-xs sm:text-sm"><option value="">-- Select Match --</option>${question.shuffledRight.map((item, rightIndex) => `<option value="${rightIndex}" ${Number(current[leftIndex]) === rightIndex && current[leftIndex] !== null ? "selected" : ""}>${Utils.escapeHTML(item)}</option>`).join("")}</select></label>`).join("")}</div>`;
    }
    return `<p class="text-sm text-muted-theme">This question type is not supported in a multiplayer room.</p>`;
  }

  function renderResults() {
    const personalResult = ResultsEngine.evaluateAttempt(
      {
        quiz: canonicalQuiz,
        answers: safeAnswers(answers),
        timeSpentPerQuestion: {},
        negativeMarking: false,
        negativeMarkValue: 0.25,
      },
      true,
    );
    if (!isSpectator && playerId && canonicalQuiz) {
      const historyId = `multiplayer_${roomCode}_${playerId}_${startAt || Date.now()}`;
      if (!StorageService.getAttempts().some((attempt) => attempt.id === historyId)) {
        personalResult.id = historyId;
        personalResult.mode = "multiplayer";
        personalResult.playerName = playerName;
        personalResult.roomCode = roomCode;
        personalResult.completedAt = new Date().toISOString();
        personalResult.quizTitle = personalResult.quizTitle || canonicalQuiz.title || "Multiplayer Quiz";
        personalResult.subject = personalResult.subject || canonicalQuiz.subject || "General";
        personalResult.breakdown.filter((item) => item.status === "incorrect").forEach((item) =>
          StorageService.recordMistake(item.question, item.userAnswer, {
            subject: personalResult.subject, quizTitle: personalResult.quizTitle,
            language: personalResult.language || canonicalQuiz.language, attemptId: historyId,
          }),
        );
        StorageService.saveAttempt(personalResult);
      }
    }
    const personalReview = canonicalQuiz.questions
      .map((question, index) => {
        const answer = answers[index];
        const attempted = hasResponse(question, answer);
        const correct =
          attempted && ResultsEngine.isQuestionCorrect(question, answer);
        const resultLabel = !attempted
          ? "Unanswered"
          : correct
            ? "Correct"
            : "Incorrect";
        const resultClass = !attempted
          ? "text-muted-theme"
          : correct
            ? "text-emerald-400"
            : "text-rose-400";
        return `<article class="p-4 sm:p-5 rounded-xl surface-subtle space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2"><p class="text-sm font-medium"><span class="font-mono text-indigo-400 mr-2">${index + 1}.</span>${Utils.escapeHTML(question.question)}</p><span class="text-[11px] font-semibold ${resultClass}">${resultLabel}</span></div>
          <div class="grid sm:grid-cols-2 gap-3 text-xs"><p><span class="block text-muted-theme mb-1">Your response</span><span>${Utils.escapeHTML(responseLabel(question, answer))}</span></p><p><span class="block text-muted-theme mb-1">Correct answer</span><span class="text-emerald-400">${Utils.escapeHTML(answerLabel(question))}</span></p></div>
          ${question.explanation ? `<p class="pt-3 border-t border-theme text-xs text-muted-theme leading-relaxed"><strong class="text-indigo-400">Explanation:</strong> ${Utils.escapeHTML(question.explanation)}</p>` : ""}
        </article>`;
      })
      .join("");
    return `<div class="max-w-4xl mx-auto space-y-5">
      <section class="surface-card rounded-xl p-5 sm:p-7 text-center space-y-3"><span class="mx-auto w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center"><i data-lucide="trophy" class="w-6 h-6"></i></span><p class="text-[11px] uppercase tracking-wider text-muted-theme">Quiz complete</p><h2 class="text-2xl font-semibold">${Utils.escapeHTML(canonicalQuiz.title)}</h2><p class="text-sm text-muted-theme">The final leaderboard and answer key are now available.</p></section>
      <section class="surface-card rounded-xl p-5 sm:p-6"><h3 class="font-semibold mb-4">Your performance</h3><div class="grid grid-cols-2 sm:grid-cols-4 gap-3"><div class="p-3 rounded-lg surface-subtle"><span class="text-[11px] text-muted-theme">Score</span><strong class="block text-lg text-indigo-400 mt-1">${personalResult.scorePercentage}%</strong></div><div class="p-3 rounded-lg surface-subtle"><span class="text-[11px] text-muted-theme">Accuracy</span><strong class="block text-lg text-emerald-400 mt-1">${personalResult.accuracy}%</strong></div><div class="p-3 rounded-lg surface-subtle"><span class="text-[11px] text-muted-theme">Correct</span><strong class="block text-lg mt-1">${personalResult.correctCount}/${personalResult.totalQuestions}</strong></div><div class="p-3 rounded-lg surface-subtle"><span class="text-[11px] text-muted-theme">Completion time</span><strong class="block text-lg font-mono mt-1">${completionMs === null ? "—" : Utils.formatDuration(Math.ceil(completionMs / 1000))}</strong></div></div></section>
      <section class="surface-card rounded-xl p-5 sm:p-6 space-y-4"><div><h3 class="font-semibold">Winners podium</h3><p class="text-xs text-muted-theme mt-1">Top three players in this round.</p></div><div class="grid grid-cols-3 gap-2 sm:gap-4 items-end">${leaderboard.slice(0,3).map((p,i)=>`<div class="text-center p-3 rounded-xl surface-subtle ${i===0 ? "border border-amber-500/40 -translate-y-1" : "border border-theme"}"><div class="text-xl sm:text-2xl">${["🥇","🥈","🥉"][i]}</div><p class="text-xs font-semibold mt-2 break-words">${Utils.escapeHTML(p.name)}</p><p class="text-sm font-bold text-indigo-400 mt-1">${p.score}%</p><p class="text-[10px] text-muted-theme">${p.correct}/${p.total} correct</p></div>`).join("")}</div></section><section class="surface-card rounded-xl p-5 sm:p-6"><h3 class="font-semibold mb-4">Final leaderboard</h3>${renderLeaderboard(true)}</section>
      <section class="surface-card rounded-xl p-5 sm:p-6 space-y-4"><div><h3 class="font-semibold">Your answer review</h3><p class="text-xs text-muted-theme mt-1">Only your own responses are shown here.</p></div>${personalReview}</section>
      <div class="flex flex-wrap justify-end gap-2">
        <button onclick="Multiplayer.shareResults()" class="px-4 py-2.5 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10">Share Results</button>
        <button onclick="Multiplayer.shareResultsCard()" class="px-4 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white">Share Result Image</button><button onclick="Multiplayer.downloadResultsCard()" class="px-4 py-2.5 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10">Download Result Image</button>
        ${role === "host" ? `<button onclick="Multiplayer.openRematchDialog()" class="px-4 py-2.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-2"><i data-lucide="refresh-cw" class="w-4 h-4"></i>Rematch with Same Players</button>` : ""}
        <button onclick="Multiplayer.leaveRoom()" class="px-4 py-2.5 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10">Back to Multiplayer</button>
      </div>
    </div>`;
  }

  function renderRematchDialog() {
    if (!rematchDialogOpen || role !== "host") return "";
    const quizzes = StorageService.getQuizzes();
    const settings = StorageService.getSettings();
    const preloadedSets = PreloadedQuestions.getQuizSets();
    const showGenerator = hostQuizMode === "generate";
    const showPreloaded = hostQuizMode === "preloaded";
    return `<div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="rematch-dialog-title">
      <div class="surface-card rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-2xl border border-emerald-500/25">
        <div class="flex items-start justify-between gap-4">
          <div><p class="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">Same room · Same players</p><h2 id="rematch-dialog-title" class="text-xl font-semibold mt-1">Host a Rematch</h2><p class="text-xs text-muted-theme mt-1">Choose a saved or preloaded quiz, or generate a fresh round.</p></div>
          <button type="button" onclick="Multiplayer.closeRematchDialog()" aria-label="Close rematch dialog" class="p-2 rounded-lg border border-theme hover:bg-zinc-500/10"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" onclick="Multiplayer.setHostQuizMode(&quot;saved&quot;)" ${quizzes.length ? "" : "disabled"} class="px-2 py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border ${!showGenerator && !showPreloaded ? "border-emerald-500 bg-emerald-500/10 text-emerald-400" : "border-theme text-muted-theme"} disabled:opacity-40">Saved</button>
          <button type="button" onclick="Multiplayer.setHostQuizMode(&quot;preloaded&quot;)" class="px-2 py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border ${showPreloaded ? "border-emerald-500 bg-emerald-500/10 text-emerald-400" : "border-theme text-muted-theme"}">Preloaded</button>
          <button type="button" onclick="Multiplayer.setHostQuizMode(&quot;generate&quot;)" class="px-2 py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border ${showGenerator ? "border-emerald-500 bg-emerald-500/10 text-emerald-400" : "border-theme text-muted-theme"}">AI Generate</button>
        </div>
        ${showGenerator ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block text-xs font-medium text-muted-theme sm:col-span-2">Subject<input id="multiplayer-rematch-subject" type="text" required value="General Knowledge" placeholder="e.g. Biology, World History" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm" /></label>
            <label class="block text-xs font-medium text-muted-theme sm:col-span-2">Topic (optional)<input id="multiplayer-rematch-topic" type="text" placeholder="e.g. Cell structure" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm" /></label>
            <label class="block text-xs font-medium text-muted-theme">Questions<select id="multiplayer-rematch-count" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm">${[5, 10, 15, 20, 30, 50].map((count) => `<option value="${count}" ${Number(settings.defaultQuestionCount) === count ? "selected" : ""}>${count}</option>`).join("")}</select></label>
            <label class="block text-xs font-medium text-muted-theme">Difficulty<select id="multiplayer-rematch-difficulty" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm">${["Beginner", "Easy", "Medium", "Hard", "Expert", "Mixed"].map((difficulty) => `<option value="${difficulty}" ${settings.defaultDifficulty === difficulty ? "selected" : ""}>${difficulty}</option>`).join("")}</select></label>
            <label class="block text-xs font-medium text-muted-theme">Language<select id="multiplayer-rematch-language" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm">${["English", "Hindi", "Hinglish"].map((language) => `<option value="${language}" ${settings.defaultLanguage === language ? "selected" : ""}>${language}</option>`).join("")}</select></label>
            <label class="block text-xs font-medium text-muted-theme">Question format<select id="multiplayer-rematch-format" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm"><option value="single_select">Multiple choice</option><option value="mixed">Mixed types</option><option value="true_false">True / false</option></select></label>
            <label class="block text-xs font-medium text-muted-theme sm:col-span-2">Timer (minutes)<input id="multiplayer-rematch-timer" type="number" min="1" max="180" value="${Math.min(180, Math.max(1, Number(settings.defaultTimerMinutes) || 10))}" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm" /></label>
          </div>
          <button type="button" onclick="Multiplayer.generateRematchQuiz()" ${isGeneratingHostQuiz ? "disabled" : ""} class="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white">${isGeneratingHostQuiz ? "Generating rematch…" : "Generate & Start Rematch"}</button>
        ` : showPreloaded ? `
          <label class="block text-xs font-medium text-muted-theme">Preloaded question set<select id="multiplayer-rematch-preloaded" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm"><option value="">Choose a preloaded set</option>${preloadedSets.map((file) => `<option value="${Utils.escapeHTML(file.path)}">${Utils.escapeHTML(file.name)} · ${file.metadataLoaded ? file.questionCount + " questions" : "Loading details…"}</option>`).join("")}</select></label>
          <button type="button" onclick="Multiplayer.startPreloadedRematch()" class="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">Start Preloaded Rematch</button>
        ` : quizzes.length ? `
          <label class="block text-xs font-medium text-muted-theme">Saved quiz<select id="multiplayer-rematch-quiz" class="mt-1.5 w-full px-3 py-2.5 rounded-xl surface-subtle text-sm">${quizzes.map((quiz) => `<option value="${Utils.escapeHTML(quiz.id)}">${Utils.escapeHTML(quiz.title)} · ${quiz.questions.length} questions</option>`).join("")}</select></label>
          <button type="button" onclick="Multiplayer.startSavedRematch()" class="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">Start Saved Rematch</button>
        ` : `<p class="text-sm text-muted-theme">Choose a preloaded set or generate a new quiz.</p>`}
      </div>
    </div>`;
  }
  // Pause reconnect attempts while offline; resume when connectivity returns.
  window.addEventListener("offline", () => {
    if (!role || status === "ended") return;
    if (role === "guest" && connection) {
      const staleConnection = connection;
      connection = null;
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      try { staleConnection.close(); } catch (_) {}
    }
    setNetworkState("reconnecting");
  });
  window.addEventListener("online", () => {
    if (!role || status === "ended") return;
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    signalingReconnectAttempts = 0;
    guestReconnectAttempts = 0;
    if (peer?.disconnected) retrySignaling(peer);
    else if (role === "guest" && !connection?.open) connectToHost();
    else setNetworkState(hasActiveRoomConnection() ? "connected" : "connecting");
  });

  return {
    createRoom,
    createRoomFromPreloaded,
    setHostQuizMode,
    setHostSetupStep,
    createSelectedRoom,
    openRematchDialog,
    closeRematchDialog,
    startSavedRematch,
    startPreloadedRematch,
    generateRematchQuiz,
    updateHostName,
    generateHostQuiz,
    joinRoom,
    retryConnection,
    startQuiz,
    finishQuiz,
    confirmEndQuiz,
    shareResults,
    shareResultsCard,
    downloadResultsCard,
    toggleRoomLock,
    removePlayer,
    toggleShuffleQuestions,
    selectHostQuiz,
    filterHostQuizOptions,
    setHostQuizFilter,
    pauseQuiz,
    resumeQuiz,
    toggleQuestionGrid,
    setSingleAnswer,
    toggleMultiAnswer,
    setTextAnswer,
    setMatchingAnswer,
    goToQuestion,
    sendReaction,
    copyRoomCode,
    copyInvite,
    shareInvite,
    leaveRoom,
    renderView: () => {
      const view = renderView();
      if (countdownCount === null) return view;
      return view + `<div class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md" role="dialog" aria-modal="true" aria-live="assertive" aria-label="Quiz starting countdown">
        <div class="w-full max-w-xs rounded-3xl border border-indigo-400/30 bg-slate-900 text-white p-8 text-center shadow-2xl shadow-indigo-950/50">
          <div class="mx-auto mb-4 w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center"><i data-lucide="timer" class="w-6 h-6"></i></div>
          <p class="text-xs font-semibold uppercase tracking-[0.22em] text-indigo-200">Get ready</p>
          <p class="text-sm text-slate-300 mt-2">Quiz starts in</p>
          <div class="my-3 text-7xl font-black leading-none tabular-nums text-white animate-pulse">${countdownCount}</div>
          <p class="text-xs text-slate-400">Good luck. Focus and enjoy!</p>
        </div>
      </div>`;
    },
  };
})();

/**
 * ============================================================================
 * MODULE 7: results.js — Scoring, Topic/Difficulty Breakdown & PDF Export
 * ============================================================================
 */
const ResultsEngine = (() => {
  function isQuestionCorrect(q, userAnswer) {
    if (userAnswer === undefined || userAnswer === null) return false;

    if (q.type === "single_select" || q.type === "true_false") {
      return Number(userAnswer) === Number(q.correctAnswer);
    }

    if (q.type === "multi_select") {
      if (!Array.isArray(userAnswer) || userAnswer.length === 0) return false;
      const sortedUser = [...new Set(userAnswer)].sort((a, b) => a - b);
      const sortedCorrect = [...q.correctAnswers].sort((a, b) => a - b);
      return (
        sortedUser.length === sortedCorrect.length &&
        sortedUser.every((v, i) => v === sortedCorrect[i])
      );
    }

    if (q.type === "fill_blank") {
      const cleaned = String(userAnswer).trim().toLowerCase();
      if (!cleaned) return false;
      return (q.acceptableAnswers || [q.correctText]).some(
        (acc) => String(acc).trim().toLowerCase() === cleaned,
      );
    }

    if (q.type === "matching") {
      if (
        !Array.isArray(userAnswer) ||
        userAnswer.length !== q.correctMapping.length
      )
        return false;
      return q.correctMapping.every(
        (expectedRightIdx, leftIdx) =>
          Number(userAnswer[leftIdx]) === Number(expectedRightIdx),
      );
    }

    return false;
  }

  function evaluateAttempt(sessionState, autoSubmitted = false) {
    const {
      quiz,
      answers,
      timeSpentPerQuestion,
      negativeMarking,
      negativeMarkValue,
    } = sessionState;
    const questions = quiz.questions;

    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let totalMarks = 0;
    const maxMarks = questions.length;

    const topicStats = {};
    const difficultyStats = {};

    const questionBreakdown = questions.map((q, idx) => {
      const userAnswer = answers[idx];
      const attempted =
        userAnswer !== undefined &&
        userAnswer !== null &&
        !(
          Array.isArray(userAnswer) &&
          userAnswer.every((v) => v === null || v === undefined)
        ) &&
        !(typeof userAnswer === "string" && userAnswer.trim() === "");

      const correct = attempted && isQuestionCorrect(q, userAnswer);
      const status = !attempted
        ? "unattempted"
        : correct
          ? "correct"
          : "incorrect";

      if (status === "correct") {
        correctCount++;
        totalMarks += 1;
      } else if (status === "incorrect") {
        incorrectCount++;
        if (negativeMarking) totalMarks -= negativeMarkValue;
      } else {
        unattemptedCount++;
      }

      const topic = q.topic || quiz.subject || "General";
      if (!topicStats[topic]) topicStats[topic] = { total: 0, correct: 0 };
      topicStats[topic].total++;
      if (correct) topicStats[topic].correct++;

      const diff = q.difficulty || quiz.difficulty || "Medium";
      if (!difficultyStats[diff])
        difficultyStats[diff] = { total: 0, correct: 0 };
      difficultyStats[diff].total++;
      if (correct) difficultyStats[diff].correct++;

      return {
        questionIndex: idx,
        question: q,
        userAnswer,
        status,
        timeSpent: timeSpentPerQuestion[idx] || 0,
      };
    });

    totalMarks = Math.max(0, Number(totalMarks.toFixed(2)));
    const attemptedCount = correctCount + incorrectCount;
    const accuracy =
      attemptedCount > 0
        ? Math.round((correctCount / attemptedCount) * 100)
        : 0;
    const scorePercentage =
      maxMarks > 0 ? Math.round((totalMarks / maxMarks) * 100) : 0;
    const totalTimeTaken = Object.values(timeSpentPerQuestion).reduce(
      (sum, s) => sum + s,
      0,
    );

    const weakTopics = Object.entries(topicStats)
      .filter(([, s]) => (s.correct / s.total) * 100 < 60)
      .map(([topic]) => topic);

    const strongTopics = Object.entries(topicStats)
      .filter(([, s]) => (s.correct / s.total) * 100 >= 75)
      .map(([topic]) => topic);

    return {
      id: Utils.generateId("attempt"),
      quizId: quiz.id,
      quizTitle: quiz.title,
      subject: quiz.subject,
      difficulty: quiz.difficulty,
      language: quiz.language,
      completedAt: new Date().toISOString(),
      autoSubmitted,
      totalQuestions: questions.length,
      correctCount,
      incorrectCount,
      unattemptedCount,
      totalMarks,
      maxMarks,
      accuracy,
      scorePercentage,
      totalTimeTaken,
      negativeMarking,
      topicStats,
      difficultyStats,
      weakTopics,
      strongTopics,
      breakdown: questionBreakdown,
    };
  }

  function getPerformanceMessage(scorePct) {
    if (scorePct >= 90)
      return "Outstanding mastery! You demonstrated top-tier command of this subject.";
    if (scorePct >= 75)
      return "Strong performance! Review the few missed concepts to reach perfection.";
    if (scorePct >= 50)
      return "Solid foundation. Focused practice on your weak topics will boost your score.";
    return "Good diagnostic baseline. Use the explanations below and retry incorrect questions to build confidence.";
  }

  return {
    isQuestionCorrect,
    evaluateAttempt,
    getPerformanceMessage,
  };
})();

const CertificateManager = (() => {
  function open(attemptId) {
    const attempt = StorageService.getAttempts().find(
      (item) => item.id === attemptId,
    );
    if (!attempt) {
      Utils.toast(
        "Could not find the quiz result for this certificate.",
        "error",
      );
      return;
    }

    const modal = document.getElementById("certificate-modal");
    const nameInput = document.getElementById("certificate-name");
    const recipient = document.getElementById("certificate-recipient");
    const details = document.getElementById("certificate-details");
    if (!modal || !nameInput || !recipient || !details) {
      Utils.toast("Certificate preview is unavailable.", "error");
      return;
    }

    nameInput.value = "";
    recipient.textContent = "QuizForge AI Learner";
    details.innerHTML = `
          <strong>${Utils.escapeHTML(attempt.quizTitle)}</strong>
          <span>${Utils.escapeHTML(attempt.subject)} · ${attempt.scorePercentage}% score</span>
          <span>Completed ${Utils.escapeHTML(Utils.formatDate(attempt.completedAt))}</span>
        `;
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    modal.setAttribute("aria-hidden", "false");
    nameInput.focus();
  }

  function setRecipient(name) {
    const recipient = document.getElementById("certificate-recipient");
    if (recipient)
      recipient.textContent = name.trim() || "QuizForge AI Learner";
  }

  function close() {
    const modal = document.getElementById("certificate-modal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    modal.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("printing-certificate");
  }

  function print() {
    document.documentElement.classList.add("printing-certificate");
    window.print();
  }

  window.addEventListener("afterprint", () => {
    document.documentElement.classList.remove("printing-certificate");
  });

  return { open, setRecipient, close, print };
})();

/**
 * ============================================================================
 * MODULE 8: analytics.js — Real-Data Performance Metrics & Chart.js Renderer
 * ============================================================================
 */
const AnalyticsEngine = (() => {
  let activeCharts = [];

  function destroyCharts() {
    activeCharts.forEach((c) => {
      try {
        c.destroy();
      } catch {}
    });
    activeCharts = [];
  }

  function computeSummary() {
    const quizzes = StorageService.getQuizzes();
    const attempts = StorageService.getAttempts();

    const totalQuizzesGenerated = quizzes.length;
    const totalAttempts = attempts.length;
    const totalQuestionsAttempted = attempts.reduce(
      (sum, a) => sum + (a.correctCount + a.incorrectCount),
      0,
    );
    const avgAccuracy =
      totalAttempts > 0
        ? Math.round(
            attempts.reduce((sum, a) => sum + a.accuracy, 0) / totalAttempts,
          )
        : 0;
    const bestScore =
      totalAttempts > 0
        ? Math.max(...attempts.map((a) => a.scorePercentage))
        : 0;
    const worstScore =
      totalAttempts > 0
        ? Math.min(...attempts.map((a) => a.scorePercentage))
        : 0;

    // Subject-wise aggregation
    const bySubject = {};
    const byDifficulty = {};
    const weakTopicCounts = {};
    const dailyActivity = {};

    attempts.forEach((a) => {
      // Subject
      if (!bySubject[a.subject])
        bySubject[a.subject] = {
          attempts: 0,
          totalAccuracy: 0,
          correct: 0,
          totalQ: 0,
        };
      bySubject[a.subject].attempts++;
      bySubject[a.subject].totalAccuracy += a.accuracy;
      bySubject[a.subject].correct += a.correctCount;
      bySubject[a.subject].totalQ += a.totalQuestions;

      // Difficulty
      Object.entries(a.difficultyStats || {}).forEach(([diff, st]) => {
        if (!byDifficulty[diff]) byDifficulty[diff] = { correct: 0, total: 0 };
        byDifficulty[diff].correct += st.correct;
        byDifficulty[diff].total += st.total;
      });

      // Weak topics
      (a.weakTopics || []).forEach((t) => {
        weakTopicCounts[t] = (weakTopicCounts[t] || 0) + 1;
      });

      // Daily activity
      const dayKey = (a.completedAt || "").slice(0, 10);
      if (dayKey) {
        if (!dailyActivity[dayKey])
          dailyActivity[dayKey] = { quizzes: 0, questions: 0, avgAcc: [] };
        dailyActivity[dayKey].quizzes++;
        dailyActivity[dayKey].questions += a.totalQuestions;
        dailyActivity[dayKey].avgAcc.push(a.accuracy);
      }
    });

    const subjectList = Object.entries(bySubject).map(([subject, data]) => ({
      subject,
      attempts: data.attempts,
      avgAccuracy: Math.round(data.totalAccuracy / data.attempts),
      correct: data.correct,
      totalQ: data.totalQ,
    }));

    const difficultyList = Object.entries(byDifficulty).map(
      ([difficulty, data]) => ({
        difficulty,
        accuracy:
          data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
        total: data.total,
      }),
    );

    const topWeakTopics = Object.entries(weakTopicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([topic, count]) => ({ topic, count }));

    return {
      totalQuizzesGenerated,
      totalAttempts,
      totalQuestionsAttempted,
      avgAccuracy,
      bestScore,
      worstScore,
      subjectList,
      difficultyList,
      topWeakTopics,
      dailyActivity,
      recentAttempts: attempts.slice(0, 8),
    };
  }

  function renderCharts() {
    destroyCharts();
    if (!window.Chart) return;
    const summary = computeSummary();
    const isDark = document.documentElement.classList.contains("dark");
    const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
    const textColor = isDark ? "#a1a1aa" : "#52525b";

    // 1. Score Progression Line Chart
    const trendCanvas = document.getElementById("chart-score-trend");
    if (trendCanvas && summary.recentAttempts.length > 0) {
      const ordered = [...summary.recentAttempts].reverse();
      activeCharts.push(
        new Chart(trendCanvas, {
          type: "line",
          data: {
            labels: ordered.map(
              (a, i) => `#${i + 1} ${a.subject.slice(0, 12)}`,
            ),
            datasets: [
              {
                label: "Score %",
                data: ordered.map((a) => a.scorePercentage),
                borderColor: "#10b981",
                backgroundColor: "rgba(16, 185, 129, 0.15)",
                fill: true,
                tension: 0.35,
              },
              {
                label: "Accuracy %",
                data: ordered.map((a) => a.accuracy),
                borderColor: "#10b981",
                backgroundColor: "transparent",
                borderDash: [4, 4],
                tension: 0.35,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: {
                min: 0,
                max: 100,
                grid: { color: gridColor },
                ticks: { color: textColor },
              },
              x: { grid: { display: false }, ticks: { color: textColor } },
            },
            plugins: { legend: { labels: { color: textColor } } },
          },
        }),
      );
    }

    // 2. Subject Accuracy Bar Chart
    const subjCanvas = document.getElementById("chart-subject-accuracy");
    if (subjCanvas && summary.subjectList.length > 0) {
      activeCharts.push(
        new Chart(subjCanvas, {
          type: "bar",
          data: {
            labels: summary.subjectList.map((s) => s.subject),
            datasets: [
              {
                label: "Avg Accuracy %",
                data: summary.subjectList.map((s) => s.avgAccuracy),
                backgroundColor: "#10b981",
                borderRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: {
                min: 0,
                max: 100,
                grid: { color: gridColor },
                ticks: { color: textColor },
              },
              x: { grid: { display: false }, ticks: { color: textColor } },
            },
            plugins: { legend: { display: false } },
          },
        }),
      );
    }
  }

  return {
    computeSummary,
    renderCharts,
    destroyCharts,
  };
})();

/**
 * ============================================================================
 * MODULE 9: settings.js — Preferences, Theme & API Configuration
 * ============================================================================
 */
const SettingsManager = (() => {
  function applyTheme(theme) {
    const html = document.documentElement;
    if (theme === "dark") {
      html.classList.add("dark");
    } else {
      html.classList.remove("dark");
    }
    const icon = document.getElementById("theme-icon");
    const label = document.getElementById("theme-label");
    if (icon && label) {
      icon.setAttribute("data-lucide", theme === "dark" ? "sun" : "moon");
      label.textContent = theme === "dark" ? "Light" : "Dark";
      if (window.lucide) lucide.createIcons();
    }
  }

  function toggleTheme() {
    const current = StorageService.getSettings().theme;
    const next = current === "dark" ? "light" : "dark";
    StorageService.saveSettings({ theme: next });
    applyTheme(next);
    if (App.getCurrentRoute() === "analytics") AnalyticsEngine.renderCharts();
  }

  function updateApiStatusBadge(verified = null) {
    const settings = StorageService.getSettings();
    const dot = document.getElementById("sidebar-api-dot");
    const statusText = document.getElementById("sidebar-api-status");
    const modelText = document.getElementById("sidebar-model-name");

    if (modelText) modelText.textContent = settings.model;

    if (!dot || !statusText) return;
    if (verified === true) {
      dot.className = "w-2 h-2 rounded-full bg-emerald-500";
      statusText.textContent = "Connected & Verified";
    } else if (settings.apiKey || settings.proxyUrl) {
      dot.className = "w-2 h-2 rounded-full bg-indigo-500";
      statusText.textContent = settings.proxyUrl
        ? "Proxy Configured"
        : "API Key Saved";
    } else {
      dot.className = "w-2 h-2 rounded-full bg-amber-500";
      statusText.textContent = "Not Configured";
    }
  }

  return {
    applyTheme,
    toggleTheme,
    updateApiStatusBadge,
  };
})();

/**
 * ============================================================================
 * MODULE 10: app.js — View Routing, UI Templates & Event Handlers
 * ============================================================================
 */
const App = (() => {
  let currentRoute = "dashboard";
  let currentResultId = null;
  let isGenerating = false;
  let savedFilter = { search: "", subject: "ALL" };
  let bankFilter = { search: "", subject: "ALL", difficulty: "ALL" };
  let mistakesFilter = { search: "", subject: "ALL" };

  const SUBJECTS = [
    "General Knowledge",
    "Geography",
    "History",
    "Indian Polity",
    "General Science",
    "Physics",
    "Chemistry",
    "Biology",
    "Mathematics",
    "Reasoning",
    "Computer Knowledge",
    "English Grammar",
    "Current Affairs",
    "Chhattisgarh GK",
    "Custom Subject",
  ];

  const ROUTE_META = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Overview of your AI quiz studio and learning metrics",
    },
    preloaded: {
      title: "Test Series",
      subtitle: "Browse and practice question sets synced from your GitHub repository",
    },
    generate: {
      title: "AI Quiz Generator",
      subtitle: "Configure structured assessments powered by Google Gemini",
    },
    practice: {
      title: "Practice Session",
      subtitle: "Distraction-free interactive assessment mode",
    },
    multiplayer: {
      title: "Multiplayer Quiz",
      subtitle: "Host a live quiz or join friends in a room",
    },
    saved: {
      title: "Saved Quizzes",
      subtitle: "Manage, retake, export, or import your generated quizzes",
    },
    bank: {
      title: "Question Bank",
      subtitle:
        "Bookmarked questions, personal study notes, and targeted drills",
    },
    mistakes: {
      title: "Mistake Notebook",
      subtitle: "Review missed questions, retry them, and keep personal notes",
    },
    history: {
      title: "Quiz History",
      subtitle: "Complete audit log of your past quiz attempts",
    },
    analytics: {
      title: "Performance Analytics",
      subtitle: "Real-time accuracy trends and weak-topic diagnostics",
    },
    results: {
      title: "Assessment Results",
      subtitle: "Detailed question-wise review and topic insights",
    },
    settings: {
      title: "Platform Settings",
      subtitle: "Configure Gemini API keys, models, defaults, and backups",
    },
  };

  function init() {
    const settings = StorageService.getSettings();
    SettingsManager.applyTheme(settings.theme);
    SettingsManager.updateApiStatusBadge();
    StorageService.migrateMistakesFromHistory();
    updateSidebarBadges();
    const hasRoomInvite = new URLSearchParams(window.location.search).has(
      "room",
    );
    navigate(hasRoomInvite ? "multiplayer" : "dashboard");
  }

  function getCurrentRoute() {
    return currentRoute;
  }

  function toggleSidebar(open) {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("mobile-overlay");
    if (open) {
      sidebar.classList.remove("-translate-x-full");
      overlay.classList.remove("hidden");
    } else {
      sidebar.classList.add("-translate-x-full");
      overlay.classList.add("hidden");
    }
  }

  function updateSidebarBadges() {
    const savedCount = document.getElementById("nav-saved-count");
    const bankCount = document.getElementById("nav-bank-count");
    const mistakeCount = document.getElementById("nav-mistake-count");
    const liveBadge = document.getElementById("nav-active-badge");
    if (savedCount) savedCount.textContent = StorageService.getQuizzes().length;
    if (bankCount) bankCount.textContent = StorageService.getBank().length;
    if (mistakeCount)
      mistakeCount.textContent = StorageService.getMistakes().length;
    if (liveBadge) {
      const hasLive = !!(
        QuizEngine.getState() || StorageService.getActiveSession()
      );
      liveBadge.classList.toggle("hidden", !hasLive);
    }
  }

  function navigate(route) {
    if (route === "preloaded" && !TestSeriesAccess.isOwner()) { Utils.toast("Test Series is private. Ask the host to start a multiplayer room.", "info"); route = "dashboard"; }
    AnalyticsEngine.destroyCharts();
    currentRoute = route;
    toggleSidebar(false);

    const meta = ROUTE_META[route] || ROUTE_META.dashboard;
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.subtitle;

    // Highlight active nav item
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const isMatch = btn.getAttribute("data-nav") === route;
      btn.className = `nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        isMatch
          ? "bg-indigo-600/15 text-indigo-500 border border-indigo-500/25"
          : "text-muted-theme hover:bg-zinc-500/10 hover:text-zinc-900 dark:hover:text-zinc-100"
      }`;
    });

    renderCurrentView();
  }

  function viewResult(attemptId) {
    currentResultId = attemptId;
    navigate("results");
  }

  function renderCurrentView() {
    const main = document.getElementById("app-main");
    if (!main) return;

    switch (currentRoute) {
      case "dashboard":
        main.innerHTML = renderDashboardView();
        break;
      case "preloaded":
        if (!TestSeriesAccess.isOwner()) { main.innerHTML = ""; navigate("dashboard"); return; }
        main.innerHTML = PreloadedQuestions.renderView();
        PreloadedQuestions.bindEvents();
        break;
      case "generate":
        navigate("dashboard");
        return;
      case "practice":
        main.innerHTML = renderPracticeView();
        break;
      case "multiplayer":
        main.innerHTML = Multiplayer.renderView();
        break;
      case "saved":
        main.innerHTML = renderSavedQuizzesView();
        break;
      case "bank":
        main.innerHTML = renderQuestionBankView();
        break;
      case "mistakes":
        main.innerHTML = renderMistakeNotebookView();
        break;
      case "history":
        main.innerHTML = renderHistoryView();
        break;
      case "analytics":
        main.innerHTML = renderAnalyticsView();
        AnalyticsEngine.renderCharts();
        break;
      case "results":
        main.innerHTML = renderResultsView(currentResultId);
        break;
      case "settings":
        main.innerHTML = renderSettingsView();
        break;
    }

    if (window.lucide) lucide.createIcons();
  }

  // ------------------------------------------------------------------------
  // VIEW 1: DASHBOARD
  // ------------------------------------------------------------------------
  function renderDashboardView() {
    const stats = AnalyticsEngine.computeSummary();
    const quizzes = StorageService.getQuizzes().slice(0, 4);
    const activeSession =
      QuizEngine.getState() || StorageService.getActiveSession();
    const settings = StorageService.getSettings();

    return `
          <div class="space-y-6">
            <!-- Resume Unfinished Quiz Banner -->
            ${
              activeSession
                ? `<div class="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="flex items-center gap-3">
                      <i data-lucide="play-circle" class="w-5 h-5 text-emerald-500 shrink-0"></i>
                      <div>
                        <h3 class="text-sm font-semibold">Unfinished Quiz in Progress</h3>
                        <p class="text-xs text-muted-theme">${Utils.escapeHTML(activeSession.quiz.title)} • Question ${(activeSession.currentIndex || 0) + 1} of ${activeSession.quiz.questions.length}</p>
                      </div>
                    </div>
                    <button onclick="QuizEngine.resumeActiveSession()" class="px-3.5 py-2 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 transition-colors">
                      Resume Session
                    </button>
                  </div>`
                : ""
            }

            <!-- Welcome Hero -->
            <div class="surface-card rounded-xl p-6">
              <div>
                <h2 class="text-xl sm:text-2xl font-semibold tracking-tight">Welcome back to QuizForge AI</h2>
                <p class="text-sm text-muted-theme mt-1">Create quizzes, practice, and track your progress in one place.</p>
              </div>
            </div>

            <!-- KPI Metric Cards -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="surface-card rounded-xl p-5">
                <div class="flex items-center justify-between text-muted-theme mb-3">
                  <span class="text-xs font-medium">Quizzes Generated</span>
                  <i data-lucide="layers" class="w-4 h-4 text-indigo-500"></i>
                </div>
                <div class="text-2xl font-semibold tracking-tight">${stats.totalQuizzesGenerated}</div>
                <p class="text-xs text-muted-theme mt-1">Saved locally in studio</p>
              </div>

              <div class="surface-card rounded-xl p-5">
                <div class="flex items-center justify-between text-muted-theme mb-3">
                  <span class="text-xs font-medium">Questions Attempted</span>
                  <i data-lucide="check-square" class="w-4 h-4 text-emerald-500"></i>
                </div>
                <div class="text-2xl font-semibold tracking-tight">${stats.totalQuestionsAttempted}</div>
                <p class="text-xs text-muted-theme mt-1">Across ${stats.totalAttempts} completed runs</p>
              </div>

              <div class="surface-card rounded-xl p-5">
                <div class="flex items-center justify-between text-muted-theme mb-3">
                  <span class="text-xs font-medium">Average Accuracy</span>
                  <i data-lucide="target" class="w-4 h-4 text-sky-500"></i>
                </div>
                <div class="text-2xl font-semibold tracking-tight">${stats.avgAccuracy}%</div>
                <p class="text-xs text-muted-theme mt-1">Calculated from real attempts</p>
              </div>

              <div class="surface-card rounded-xl p-5">
                <div class="flex items-center justify-between text-muted-theme mb-3">
                  <span class="text-xs font-medium">Best Score</span>
                  <i data-lucide="award" class="w-4 h-4 text-amber-500"></i>
                </div>
                <div class="text-2xl font-semibold tracking-tight">${stats.bestScore}%</div>
                <p class="text-xs text-muted-theme mt-1">Personal peak benchmark</p>
              </div>
            </div>

            <!-- Main Two-Column Grid -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <!-- Recent Quiz History (2 cols) -->
              <div class="lg:col-span-2 surface-card rounded-xl p-5">
                <div class="flex items-center justify-between mb-4">
                  <div>
                    <h3 class="text-sm font-semibold">Recent Quiz History</h3>
                    <p class="text-xs text-muted-theme">Your latest evaluated practice attempts</p>
                  </div>
                  <button onclick="App.navigate('history')" class="text-xs font-medium text-indigo-400 hover:text-indigo-300">View all</button>
                </div>

                ${
                  stats.recentAttempts.length === 0
                    ? `<div class="py-10 text-center border border-dashed border-theme rounded-xl">
                        <i data-lucide="clipboard-list" class="w-8 h-8 mx-auto text-muted-theme mb-2"></i>
                        <p class="text-sm font-medium">No attempts recorded yet</p>
                        <p class="text-xs text-muted-theme mt-1 mb-4">Generate your first AI quiz and complete a session to see live analytics.</p>
                        <button onclick="App.navigate('generate')" class="px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">Create First Quiz</button>
                      </div>`
                    : `<div class="divide-y divide-zinc-800/50">
                        ${stats.recentAttempts
                          .slice(0, 5)
                          .map(
                            (a) => `
                          <div class="py-3 flex items-center justify-between gap-3">
                            <div class="min-w-0">
                              <p class="text-sm font-medium truncate">${Utils.escapeHTML(a.quizTitle)}</p>
                              <p class="text-xs text-muted-theme">${Utils.escapeHTML(a.subject)} • ${a.totalQuestions} Qs • ${Utils.formatDate(a.completedAt)}</p>
                            </div>
                            <div class="flex items-center gap-3 shrink-0">
                              <span class="px-2.5 py-1 rounded-md text-xs font-mono font-medium ${
                                a.scorePercentage >= 75
                                  ? "bg-emerald-500/10 text-emerald-500"
                                  : a.scorePercentage >= 50
                                    ? "bg-amber-500/10 text-amber-500"
                                    : "bg-rose-500/10 text-rose-500"
                              }">${a.scorePercentage}%</span>
                              <button onclick="App.viewResult('${a.id}')" class="p-1.5 rounded-lg border border-theme hover:bg-zinc-500/10" title="View Report">
                                <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
                              </button>
                            </div>
                          </div>`,
                          )
                          .join("")}
                      </div>`
                }
              </div>

              <!-- Subject Performance & Quick Saved Quizzes (1 col) -->
              <div class="space-y-6">
                <div class="surface-card rounded-xl p-5">
                  <h3 class="text-sm font-semibold mb-1">Subject-Wise Accuracy</h3>
                  <p class="text-xs text-muted-theme mb-4">Mastery breakdown across subjects</p>
                  ${
                    stats.subjectList.length === 0
                      ? `<p class="text-xs text-muted-theme py-4 text-center">Complete a quiz to unlock subject accuracy metrics.</p>`
                      : `<div class="space-y-3">
                          ${stats.subjectList
                            .slice(0, 5)
                            .map(
                              (s) => `
                            <div>
                              <div class="flex justify-between text-xs mb-1">
                                <span class="font-medium truncate">${Utils.escapeHTML(s.subject)}</span>
                                <span class="font-mono text-muted-theme">${s.avgAccuracy}%</span>
                              </div>
                              <div class="w-full h-1.5 rounded-full bg-zinc-500/20 overflow-hidden">
                                <div class="h-full bg-indigo-500 rounded-full" style="width: ${s.avgAccuracy}%"></div>
                              </div>
                            </div>`,
                            )
                            .join("")}
                        </div>`
                  }
                </div>

                <div class="surface-card rounded-xl p-5">
                  <div class="flex items-center justify-between mb-3">
                    <h3 class="text-sm font-semibold">Quick Access Quizzes</h3>
                    <button onclick="App.navigate('saved')" class="text-xs text-indigo-400">Library</button>
                  </div>
                  ${
                    quizzes.length === 0
                      ? `<p class="text-xs text-muted-theme py-3 text-center">No saved quizzes yet.</p>`
                      : `<div class="space-y-2">
                          ${quizzes
                            .map(
                              (q) => `
                            <div class="p-2.5 rounded-lg surface-subtle flex items-center justify-between gap-2">
                              <div class="min-w-0">
                                <p class="text-xs font-medium truncate">${Utils.escapeHTML(q.title)}</p>
                                <p class="text-[11px] text-muted-theme">${q.questions.length} Qs • ${Utils.escapeHTML(q.difficulty)}</p>
                              </div>
                              <button onclick="App.launchSavedQuiz('${q.id}')" class="px-2.5 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shrink-0">
                                Start
                              </button>
                            </div>`,
                            )
                            .join("")}
                        </div>`
                  }
                </div>
              </div>
            </div>
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // VIEW 2: AI QUIZ GENERATOR
  // ------------------------------------------------------------------------
  function renderGeneratorView() {
    const settings = StorageService.getSettings();

    return `
          <div class="max-w-4xl mx-auto space-y-6">
            <form id="quiz-generator-form" class="space-y-6">
              <!-- Section 1: Topic Configuration -->
              <div class="surface-card rounded-xl p-6 space-y-4">
                <div class="flex items-center gap-2 border-b border-theme pb-3">
                  <i data-lucide="book-open" class="w-4 h-4 text-indigo-500"></i>
                  <h2 class="text-sm font-semibold">1. Topic & Curriculum Configuration</h2>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label for="gen-subject" class="block text-xs font-medium mb-1.5">Subject *</label>
                    <select id="gen-subject" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                      ${SUBJECTS.map((s) => `<option value="${Utils.escapeHTML(s)}">${Utils.escapeHTML(s)}</option>`).join("")}
                    </select>
                  </div>

                  <div id="custom-subject-wrapper" class="hidden">
                    <label for="gen-custom-subject" class="block text-xs font-medium mb-1.5">Custom Subject Name *</label>
                    <input id="gen-custom-subject" type="text" placeholder="e.g., Quantum Computing, Indian Economy" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>

                  <div>
                    <label for="gen-language" class="block text-xs font-medium mb-1.5">Language *</label>
                    <select id="gen-language" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                      ${["English", "Hindi", "Hinglish"]
                        .map(
                          (l) =>
                            `<option value="${l}" ${settings.defaultLanguage === l ? "selected" : ""}>${l}</option>`,
                        )
                        .join("")}
                    </select>
                  </div>

                  <div>
                    <label for="gen-topic" class="block text-xs font-medium mb-1.5">Topic Name</label>
                    <input id="gen-topic" type="text" placeholder="e.g., Fundamental Rights, Thermodynamics, Mahanadi River" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>

                  <div>
                    <label for="gen-subtopic" class="block text-xs font-medium mb-1.5">Specific Chapter or Subtopic</label>
                    <input id="gen-subtopic" type="text" placeholder="e.g., Articles 14-18, Carnot Engine" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>
                </div>
              </div>

              <!-- Section 2: Quiz Structure & Format -->
              <div class="surface-card rounded-xl p-6 space-y-4">
                <div class="flex items-center gap-2 border-b border-theme pb-3">
                  <i data-lucide="sliders" class="w-4 h-4 text-indigo-500"></i>
                  <h2 class="text-sm font-semibold">2. Assessment Structure & Format</h2>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label for="gen-count" class="block text-xs font-medium mb-1.5">Number of Questions</label>
                    <select id="gen-count" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                      ${[5, 10, 15, 20, 30, 50]
                        .map(
                          (n) =>
                            `<option value="${n}" ${Number(settings.defaultQuestionCount) === n ? "selected" : ""}>${n} Questions</option>`,
                        )
                        .join("")}
                    </select>
                  </div>

                  <div>
                    <label for="gen-difficulty" class="block text-xs font-medium mb-1.5">Difficulty Level</label>
                    <select id="gen-difficulty" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                      ${[
                        "Beginner",
                        "Easy",
                        "Medium",
                        "Hard",
                        "Expert",
                        "Mixed",
                      ]
                        .map(
                          (d) =>
                            `<option value="${d}" ${settings.defaultDifficulty === d ? "selected" : ""}>${d}</option>`,
                        )
                        .join("")}
                    </select>
                  </div>

                  <div>
                    <label for="gen-format" class="block text-xs font-medium mb-1.5">Question Format</label>
                    <select id="gen-format" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                      <option value="single_select">Single Correct MCQ</option>
                      <option value="multi_select">Multiple Select</option>
                      <option value="true_false">True / False</option>
                      <option value="fill_blank">Fill in the Blanks</option>
                      <option value="matching">Match the Following</option>
                      <option value="mixed">Mixed Question Types</option>
                    </select>
                  </div>

                  <div>
                    <label for="gen-timer" class="block text-xs font-medium mb-1.5">Timer (Minutes, 0 = Off)</label>
                    <input id="gen-timer" type="number" min="0" max="180" value="${settings.defaultTimerMinutes}" class="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>
                </div>
              </div>

              <!-- Section 3: Pedagogical & Exam Controls -->
              <div class="surface-card rounded-xl p-6 space-y-4">
                <div class="flex items-center gap-2 border-b border-theme pb-3">
                  <i data-lucide="settings-2" class="w-4 h-4 text-indigo-500"></i>
                  <h2 class="text-sm font-semibold">3. Pedagogical & Examination Options</h2>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-explanations" type="checkbox" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Include Explanations</span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-hints" type="checkbox" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Include Hints</span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-labels" type="checkbox" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Difficulty & Topic Tags</span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-references" type="checkbox" class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Include References</span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-negative" type="checkbox" ${settings.negativeMarking ? "checked" : ""} class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Negative Marking (-${settings.negativeMarkValue})</span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-shuffle-q" type="checkbox" ${settings.shuffleQuestions ? "checked" : ""} disabled class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Shuffle Questions <small class="block text-muted-theme mt-0.5">Controlled in Settings</small></span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-shuffle-opt" type="checkbox" ${settings.shuffleOptions ? "checked" : ""} disabled class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Shuffle Options <small class="block text-muted-theme mt-0.5">Controlled in Settings</small></span>
                  </label>
                  <label class="flex items-center gap-2.5 p-3 rounded-lg surface-subtle cursor-pointer">
                    <input id="opt-instant" type="checkbox" ${settings.instantFeedback ? "checked" : ""} class="rounded text-indigo-600 focus:ring-indigo-500" />
                    <span>Instant Feedback Mode</span>
                  </label>
                </div>

                <div>
                  <label for="gen-instructions" class="block text-xs font-medium mb-1.5">Custom AI Instructions (Optional)</label>
                  <textarea id="gen-instructions" rows="2" placeholder="e.g., Focus on UPSC/CGPSC prelims style conceptual statements, avoid trivial trivia." class="w-full px-3 py-2 rounded-lg surface-subtle text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
                </div>

                <div class="p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/20 text-xs text-muted-theme flex items-start gap-2">
                  <i data-lucide="info" class="w-4 h-4 text-indigo-400 shrink-0 mt-0.5"></i>
                  <span>AI-generated questions are produced dynamically via Google Gemini. Always cross-verify critical exam statistics or citations against official textbooks.</span>
                </div>
              </div>

              <!-- Submit Action -->
              <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
                <span class="text-xs text-muted-theme">Active Model: <strong class="font-mono text-indigo-400">${Utils.escapeHTML(settings.model)}</strong></span>
                <button id="btn-generate-submit" type="submit" ${isGenerating ? "disabled" : ""} class="w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white shadow-sm transition-all inline-flex items-center justify-center gap-2">
                  ${
                    isGenerating
                      ? `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Forging Questions with Gemini...</span>`
                      : `<i data-lucide="sparkles" class="w-4 h-4"></i><span>Generate Quiz</span>`
                  }
                </button>
              </div>
            </form>
          </div>
        `;
  }

  function bindGeneratorEvents() {
    const subjectSelect = document.getElementById("gen-subject");
    const customWrapper = document.getElementById("custom-subject-wrapper");
    if (subjectSelect && customWrapper) {
      subjectSelect.addEventListener("change", () => {
        customWrapper.classList.toggle(
          "hidden",
          subjectSelect.value !== "Custom Subject",
        );
      });
    }

    const form = document.getElementById("quiz-generator-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (isGenerating) return;

        const subject = document.getElementById("gen-subject").value;
        const customSubject = document
          .getElementById("gen-custom-subject")
          .value.trim();
        if (subject === "Custom Subject" && !customSubject) {
          Utils.toast("Please enter a custom subject name.", "warning");
          return;
        }

        const config = {
          subject,
          customSubject,
          topic: document.getElementById("gen-topic").value.trim(),
          subtopic: document.getElementById("gen-subtopic").value.trim(),
          language: document.getElementById("gen-language").value,
          questionCount: Number(document.getElementById("gen-count").value),
          difficulty: document.getElementById("gen-difficulty").value,
          format: document.getElementById("gen-format").value,
          timerMinutes: Number(document.getElementById("gen-timer").value),
          includeExplanations:
            document.getElementById("opt-explanations").checked,
          includeHints: document.getElementById("opt-hints").checked,
          includeLabels: document.getElementById("opt-labels").checked,
          includeReferences: document.getElementById("opt-references").checked,
          negativeMarking: document.getElementById("opt-negative").checked,
          shuffleQuestions: Boolean(StorageService.getSettings().shuffleQuestions),
          shuffleOptions: Boolean(StorageService.getSettings().shuffleOptions),
          instantFeedback: document.getElementById("opt-instant").checked,
          customInstructions: document
            .getElementById("gen-instructions")
            .value.trim(),
        };

        isGenerating = true;
        renderCurrentView();

        try {
          const quiz = await QuizGenerator.generateQuiz(config);
          Utils.toast(
            `Generated "${quiz.title}" (${quiz.questions.length} questions)!`,
            "success",
          );
          QuizEngine.startQuiz(quiz, {
            timerMinutes: config.timerMinutes,
            negativeMarking: config.negativeMarking,
            instantFeedback: config.instantFeedback,
          });
        } catch (err) {
          Utils.toast(err.message || "Failed to generate quiz.", "error");
        } finally {
          isGenerating = false;
          if (currentRoute === "generate") renderCurrentView();
        }
      });
    }
  }

  // ------------------------------------------------------------------------
  // VIEW 3: INTERACTIVE PRACTICE ENGINE
  // ------------------------------------------------------------------------
  function renderPracticeView() {
    const state = QuizEngine.getState();
    if (!state) {
      const savedSession = StorageService.getActiveSession();
      const savedQuizzes = StorageService.getQuizzes();
      return `
            <div class="max-w-xl mx-auto surface-card rounded-xl p-8 text-center space-y-4">
              <div class="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto">
                <i data-lucide="play" class="w-6 h-6"></i>
              </div>
              <h2 class="text-lg font-semibold">No Active Practice Session</h2>
              <p class="text-sm text-muted-theme">Start a newly generated quiz, resume an unfinished attempt, or launch a saved quiz from your library.</p>
              <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
                ${
                  savedSession
                    ? `<button onclick="QuizEngine.resumeActiveSession()" class="px-4 py-2.5 rounded-lg text-xs font-medium bg-emerald-600 text-white">Resume Unfinished Quiz</button>`
                    : ""
                }
                <button onclick="App.navigate('generate')" class="px-4 py-2.5 rounded-lg text-xs font-medium bg-indigo-600 text-white">Generate New Quiz</button>
                ${
                  savedQuizzes.length > 0
                    ? `<button onclick="App.navigate('saved')" class="px-4 py-2.5 rounded-lg text-xs font-medium border border-theme">Choose Saved Quiz</button>`
                    : ""
                }
              </div>
            </div>
          `;
    }

    const {
      quiz,
      currentIndex,
      answers,
      markedForReview,
      hintVisible,
      instantChecked,
      isPaused,
      hasTimer,
      remainingSeconds,
    } = state;
    const q = quiz.questions[currentIndex];
    const total = quiz.questions.length;
    const progressPct = Math.round(((currentIndex + 1) / total) * 100);
    const userAns = answers[currentIndex];
    const showInstant = state.instantFeedback && instantChecked[currentIndex];

    const paletteColors = {
      not_visited: "surface-subtle text-muted-theme",
      not_answered: "border-rose-500/40 bg-rose-500/10 text-rose-400",
      answered: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
      marked: "border-amber-500/40 bg-amber-500/15 text-amber-400",
      answered_marked: "border-indigo-500/50 bg-indigo-500/20 text-indigo-300",
    };

    return `
          <div class="space-y-4">
            <!-- Top Exam Control Header -->
            <div class="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-xs text-muted-theme">Question ${currentIndex + 1} of ${total}</p>
                <h2 class="text-sm sm:text-base font-semibold truncate mt-1">${Utils.escapeHTML(quiz.title)}</h2>
              </div>

              <div class="flex items-center gap-2.5">
                ${
                  hasTimer
                    ? `<div class="flex items-center gap-2 px-3 py-1.5 rounded-lg surface-subtle font-mono text-sm">
                        <i data-lucide="timer" class="w-4 h-4 text-indigo-400"></i>
                        <span id="quiz-timer-display">${Utils.formatDuration(remainingSeconds)}</span>
                        <button onclick="QuizEngine.togglePause()" class="ml-1 p-1 rounded hover:bg-zinc-500/10" title="${isPaused ? "Resume" : "Pause"}">
                          <i data-lucide="${isPaused ? "play" : "pause"}" class="w-3.5 h-3.5"></i>
                        </button>
                      </div>`
                    : ""
                }
                <button onclick="App.toggleFullscreen()" class="px-3 py-2 rounded-lg border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5 text-xs font-medium" title="Toggle focused quiz mode" aria-label="Toggle focused quiz mode">
                  <i data-lucide="maximize-2" class="w-4 h-4"></i><span class="hidden sm:inline">Focus mode</span>
                </button>
                <button onclick="QuizEngine.confirmSubmit()" class="px-3.5 py-2 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition-colors">
                  Submit Quiz
                </button>
              </div>
            </div>

            <!-- Progress Bar -->
            <div class="w-full h-1.5 rounded-full bg-zinc-500/20 overflow-hidden">
              <div class="h-full bg-indigo-600 transition-all duration-300" style="width: ${progressPct}%"></div>
            </div>

            ${
              isPaused
                ? `<div class="surface-card rounded-xl p-12 text-center space-y-4">
                    <i data-lucide="pause-circle" class="w-10 h-10 text-amber-500 mx-auto"></i>
                    <h3 class="text-lg font-semibold">Assessment Paused</h3>
                    <p class="text-sm text-muted-theme">Your countdown timer is paused. Resume whenever you are ready.</p>
                    <button onclick="QuizEngine.togglePause()" class="px-5 py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white">Resume Quiz</button>
                  </div>`
                : `<div class="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    <!-- Question Area (3 Cols) -->
                    <div class="quiz-question-card lg:col-span-3 surface-card rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-6">
                      <div class="space-y-5">
                        <!-- Question Meta & Bookmark -->
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div class="flex items-center gap-1.5">
                            ${
                              q.hint
                                ? `<button onclick="QuizEngine.toggleHint()" class="px-2.5 py-1 rounded-lg text-xs border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1">
                                    <i data-lucide="lightbulb" class="w-3.5 h-3.5 text-amber-400"></i>
                                    <span>Hint</span>
                                  </button>`
                                : ""
                            }
                            <button onclick="App.bookmarkQuestionFromPractice(${currentIndex})" class="p-1.5 rounded-lg border border-theme hover:bg-zinc-500/10" title="Save to Question Bank">
                              <i data-lucide="bookmark" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="App.regenerateQuestionInQuiz(${currentIndex})" class="p-1.5 rounded-lg border border-theme hover:bg-zinc-500/10" title="Regenerate this question with AI">
                              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
                            </button>
                          </div>
                        </div>

                        <!-- Question Text -->
                        <div class="text-base sm:text-lg font-medium leading-relaxed">
                          <span class="text-indigo-400 font-mono mr-1.5">Q${currentIndex + 1}.</span>
                          ${Utils.escapeHTML(q.question)}
                        </div>

                        ${
                          hintVisible[currentIndex] && q.hint
                            ? `<div class="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2">
                                <i data-lucide="lightbulb" class="w-4 h-4 text-amber-400 shrink-0 mt-0.5"></i>
                                <span><strong>Hint:</strong> ${Utils.escapeHTML(q.hint)}</span>
                              </div>`
                            : ""
                        }

                        <!-- Answer Input Controls by Question Type -->
                        <div class="space-y-2.5">
                          ${renderQuestionControls(q, userAns, showInstant)}
                        </div>

                        <!-- Instant Feedback Box -->
                        ${
                          showInstant
                            ? (() => {
                                const correct = ResultsEngine.isQuestionCorrect(
                                  q,
                                  userAns,
                                );
                                return `
                                  <div class="p-4 rounded-xl border ${
                                    correct
                                      ? "border-emerald-500/30 bg-emerald-500/10"
                                      : "border-rose-500/30 bg-rose-500/10"
                                  } space-y-1.5">
                                    <div class="text-xs font-semibold ${correct ? "text-emerald-400" : "text-rose-400"}">
                                      ${correct ? "Correct Answer!" : "Incorrect Answer"}
                                    </div>
                                    <p class="text-xs leading-relaxed">${Utils.escapeHTML(q.explanation || "Review the highlighted solution above.")}</p>
                                  </div>
                                `;
                              })()
                            : ""
                        }
                      </div>

                      <!-- Question utilities remain in the scrollable content; navigation is pinned on mobile. -->
                      <div class="quiz-utility-actions flex flex-wrap items-center gap-2 pt-4">
                        <div class="flex items-center gap-2">
                          <button onclick="QuizEngine.toggleMarkForReview()" class="px-3 py-2 rounded-lg text-xs font-medium border ${
                            markedForReview[currentIndex]
                              ? "border-amber-500/50 bg-amber-500/15 text-amber-400"
                              : "border-theme hover:bg-zinc-500/10"
                          } inline-flex items-center gap-1.5">
                            <i data-lucide="flag" class="w-3.5 h-3.5"></i>
                            <span>${markedForReview[currentIndex] ? "Marked for Review" : "Mark for Review"}</span>
                          </button>
                          <button onclick="QuizEngine.clearCurrentAnswer()" class="px-3 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 text-muted-theme">
                            Clear
                          </button>
                        </div>
                      </div>

                      <!-- Bottom Question Navigation -->
                      <div class="quiz-action-bar pt-4 border-t border-theme flex items-center justify-end gap-3">
                        <div class="flex items-center justify-between gap-2 w-full">
                          <button onclick="QuizEngine.goToQuestion(${currentIndex - 1})" ${currentIndex === 0 ? "disabled" : ""} class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 disabled:opacity-40 inline-flex items-center gap-1">
                            <i data-lucide="chevron-left" class="w-4 h-4"></i>
                            <span>Previous</span>
                          </button>
                          ${
                            currentIndex < total - 1
                              ? `<button onclick="QuizEngine.goToQuestion(${currentIndex + 1})" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center gap-1">
                                  <span>Next</span>
                                  <i data-lucide="chevron-right" class="w-4 h-4"></i>
                                </button>`
                              : `<button onclick="QuizEngine.confirmSubmit()" class="px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white">
                                  Finish & Submit
                                </button>`
                          }
                        </div>
                      </div>

                    </div>

                    <!-- Question Palette Sidebar (1 Col) -->
                    <div class="quiz-palette-panel surface-card rounded-xl p-4 space-y-4 h-fit">
                      <div class="flex items-center justify-between">
                        <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Question Palette</h3>
                        <span class="text-[11px] font-mono text-muted-theme">Keys: 1-4, ←/→</span>
                      </div>

                      <div class="quiz-palette-grid grid grid-cols-5 gap-2">
                        ${quiz.questions
                          .map((_, idx) => {
                            const status = QuizEngine.getPaletteStatus(idx);
                            const isCurr = idx === currentIndex;
                            return `
                              <button onclick="QuizEngine.goToQuestion(${idx})" class="h-9 rounded-lg border text-xs font-mono font-medium transition-all ${
                                paletteColors[status]
                              } ${isCurr ? "ring-2 ring-indigo-500" : ""}">
                                ${idx + 1}
                              </button>
                            `;
                          })
                          .join("")}
                      </div>

                      <!-- Legend -->
                      <div class="pt-3 border-t border-theme grid grid-cols-2 gap-2 text-[11px] text-muted-theme">
                        <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-xs bg-emerald-500/40"></span>Answered</div>
                        <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-xs bg-rose-500/40"></span>Not Answered</div>
                        <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-xs bg-amber-500/40"></span>Review</div>
                        <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-xs bg-zinc-500/30"></span>Not Visited</div>
                      </div>
                    </div>
                  </div>`
            }
          </div>
        `;
  }

  function renderQuestionControls(q, userAns, showInstant = false) {
    if (q.type === "single_select" || q.type === "true_false") {
      return q.options
        .map((opt, idx) => {
          const selected = Number(userAns) === idx;
          const isCorrectOption = idx === Number(q.correctAnswer);
          const answerStateClass = showInstant
            ? selected
              ? isCorrectOption
                ? "border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500"
                : "border-rose-500 bg-rose-500/15 ring-1 ring-rose-500"
              : isCorrectOption
                ? "border-emerald-500/70 bg-emerald-500/10"
                : "border-theme surface-subtle"
            : selected
              ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500"
              : "border-theme surface-subtle hover:border-indigo-500/40";
          const letter = String.fromCharCode(65 + idx);
          return `
                <button type="button" onclick="QuizEngine.selectSingleAnswer(${idx})" class="quiz-answer-option w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${answerStateClass}">
                  <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-semibold shrink-0 ${
                    showInstant && selected
                      ? isCorrectOption
                        ? "bg-emerald-600 text-white"
                        : "bg-rose-600 text-white"
                      : showInstant && isCorrectOption
                        ? "bg-emerald-600 text-white"
                        : selected
                          ? "bg-indigo-600 text-white"
                          : "border border-theme text-muted-theme"
                  }">${letter}</span>
                  <span class="text-sm">${Utils.escapeHTML(opt)}</span>
                </button>
              `;
        })
        .join("");
    }

    if (q.type === "multi_select") {
      const selectedSet = Array.isArray(userAns) ? userAns : [];
      const correctSet = Array.isArray(q.correctAnswers) ? q.correctAnswers : [];
      return `
            <p class="text-xs text-muted-theme mb-1">Select all options that apply:</p>
            ${q.options
              .map((opt, idx) => {
                const selected = selectedSet.includes(idx);
                const isCorrectOption = correctSet.includes(idx);
                const answerStateClass = showInstant
                  ? selected
                    ? isCorrectOption
                      ? "border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500"
                      : "border-rose-500 bg-rose-500/15 ring-1 ring-rose-500"
                    : isCorrectOption
                      ? "border-emerald-500/70 bg-emerald-500/10"
                      : "border-theme surface-subtle"
                  : selected
                    ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500"
                    : "border-theme surface-subtle hover:border-indigo-500/40";
                return `
                  <button type="button" onclick="QuizEngine.toggleMultiAnswer(${idx})" class="quiz-answer-option w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${answerStateClass}">
                    <span class="w-5 h-5 rounded flex items-center justify-center border shrink-0 ${
                      showInstant && selected
                        ? isCorrectOption
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-rose-600 border-rose-600 text-white"
                        : showInstant && isCorrectOption
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : selected
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-theme"
                    }">
                      ${selected ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ""}
                    </span>
                    <span class="text-sm">${Utils.escapeHTML(opt)}</span>
                  </button>
                `;
              })
              .join("")}
          `;
    }

    if (q.type === "fill_blank") {
      const answerCorrect = showInstant && ResultsEngine.isQuestionCorrect(q, userAns);
      const answerStateClass = showInstant
        ? answerCorrect
          ? "border-emerald-500 ring-1 ring-emerald-500"
          : "border-rose-500 ring-1 ring-rose-500"
        : "border-theme focus:ring-2 focus:ring-indigo-500";
      return `
            <div class="space-y-2">
              <label class="block text-xs text-muted-theme">Type your exact answer below:</label>
              <input
                type="text"
                value="${Utils.escapeHTML(userAns || "")}"
                oninput="QuizEngine.setFillBlankAnswer(this.value)"
                onchange="QuizEngine.checkInstantFeedback()"
                placeholder="Enter missing word or phrase..."
                class="w-full px-4 py-3 rounded-xl surface-subtle border ${answerStateClass} text-sm focus:outline-none"
              />
            </div>
          `;
    }

    if (q.type === "matching") {
      const currentMatches = Array.isArray(userAns) ? userAns : [];
      return `
            <div class="space-y-2.5">
              <p class="text-xs text-muted-theme">Match each item on the left with its corresponding option on the right:</p>
              ${q.pairs
                .map(
                  (pair, leftIdx) => {
                    const selectedRight = Number(currentMatches[leftIdx]);
                    const isCorrectMatch =
                      showInstant &&
                      currentMatches[leftIdx] !== null &&
                      selectedRight === Number(q.correctMapping[leftIdx]);
                    const isIncorrectMatch =
                      showInstant &&
                      currentMatches[leftIdx] !== null &&
                      selectedRight !== Number(q.correctMapping[leftIdx]);
                    const matchStateClass = isCorrectMatch
                      ? "border-emerald-500 bg-emerald-500/10"
                      : isIncorrectMatch
                        ? "border-rose-500 bg-rose-500/10"
                        : "border-theme surface-subtle";
                    return `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center p-3 rounded-xl border ${matchStateClass}">
                  <div class="text-sm font-medium">${leftIdx + 1}. ${Utils.escapeHTML(pair.left)}</div>
                  <select onchange="QuizEngine.setMatchingAnswer(${leftIdx}, this.value)" class="w-full px-3 py-2 rounded-lg surface-card border border-theme text-xs sm:text-sm">
                    <option value="">-- Select Match --</option>
                    ${q.shuffledRight
                      .map(
                        (rText, rIdx) =>
                          `<option value="${rIdx}" ${Number(currentMatches[leftIdx]) === rIdx && currentMatches[leftIdx] !== null ? "selected" : ""}>${Utils.escapeHTML(rText)}</option>`,
                      )
                      .join("")}
                  </select>
                </div>
              `;
                  },
                )
                .join("")}
            </div>
          `;
    }

    return "";
  }

  // ------------------------------------------------------------------------
  // VIEW 4: QUIZ RESULTS & QUESTION-WISE REVIEW
  // ------------------------------------------------------------------------
  async function shareResultCard(attemptId) {
    const attempts = StorageService.getAttempts();
    const attempt = attempts.find((item) => item.id === attemptId) || attempts[0];
    if (!attempt) { Utils.toast("No quiz result is available to share.", "warning"); return; }
    try {
      const mode = await Utils.shareResultCard({
        title: attempt.quizTitle,
        subtitle: `${attempt.subject || "General"} · ${attempt.difficulty || "Mixed"} · ${Utils.formatDate(attempt.completedAt)}`,
        score: attempt.scorePercentage,
        accuracy: attempt.accuracy,
        correct: attempt.correctCount,
        incorrect: attempt.incorrectCount,
        skipped: attempt.unattemptedCount,
        time: Utils.formatDuration(attempt.totalTimeTaken),
      }, "quizforge-result.png");
      Utils.toast(mode === "shared" ? "Result image shared." : "Result image downloaded. You can now attach it to a message.", "success");
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Could not share result image:", error);
        Utils.toast(error.message || "Could not create the result image.", "error");
      }
    }
  }

  function renderResultsView(attemptId) {
    const attempts = StorageService.getAttempts();
    const attempt = attempts.find((a) => a.id === attemptId) || attempts[0];

    if (!attempt) {
      return `<div class="surface-card rounded-xl p-8 text-center">No attempt results available.</div>`;
    }

    const msg = ResultsEngine.getPerformanceMessage(attempt.scorePercentage);

    return `
          <div class="space-y-6">
            <!-- Summary Hero Card -->
            <div class="surface-card rounded-xl p-6 space-y-5">
              <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-theme pb-5">
                <div>
                  <div class="flex items-center gap-2 text-xs text-muted-theme mb-1">
                    <span>${Utils.escapeHTML(attempt.subject)}</span>
                    <span>•</span>
                    <span>${Utils.escapeHTML(attempt.difficulty)}</span>
                    <span>•</span>
                    <span>${Utils.formatDate(attempt.completedAt)}</span>
                  </div>
                  <h2 class="text-xl font-semibold">${Utils.escapeHTML(attempt.quizTitle)}</h2>
                  <p class="text-sm text-muted-theme mt-1">${Utils.escapeHTML(msg)}</p>
                </div>

                <div class="flex flex-wrap items-center gap-2 no-print">
                  <button onclick="App.practiceIncorrect('${attempt.id}')" class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5">
                    <i data-lucide="rotate-ccw" class="w-3.5 h-3.5 text-amber-400"></i>
                    <span>Practice Incorrect</span>
                  </button>
                  <button onclick="CertificateManager.open('${attempt.id}')" class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5">
                    <i data-lucide="award" class="w-3.5 h-3.5"></i>
                    <span>Certificate</span>
                  </button>
                  <button onclick="App.shareResultCard(&quot;${attempt.id}&quot;)" class="px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center gap-1.5"><i data-lucide="image" class="w-3.5 h-3.5"></i><span>Share Result Image</span></button><button onclick="window.print()" class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5">
                    <i data-lucide="printer" class="w-3.5 h-3.5"></i>
                    <span>Print</span>
                  </button>
                  <button onclick="App.launchSavedQuiz('${attempt.quizId}')" class="px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white">
                    Retake Quiz
                  </button>
                </div>
              </div>

              <!-- Key Score Metrics -->
              <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div class="p-3.5 rounded-xl surface-subtle">
                  <div class="text-xs text-muted-theme">Score</div>
                  <div class="text-xl font-semibold text-indigo-400 mt-0.5">${attempt.scorePercentage}%</div>
                  <div class="text-[11px] text-muted-theme">${attempt.totalMarks} / ${attempt.maxMarks} marks</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle">
                  <div class="text-xs text-muted-theme">Accuracy</div>
                  <div class="text-xl font-semibold text-sky-400 mt-0.5">${attempt.accuracy}%</div>
                  <div class="text-[11px] text-muted-theme">On attempted Qs</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle">
                  <div class="text-xs text-muted-theme">Correct</div>
                  <div class="text-xl font-semibold text-emerald-500 mt-0.5">${attempt.correctCount}</div>
                  <div class="text-[11px] text-muted-theme">Right answers</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle">
                  <div class="text-xs text-muted-theme">Incorrect</div>
                  <div class="text-xl font-semibold text-rose-500 mt-0.5">${attempt.incorrectCount}</div>
                  <div class="text-[11px] text-muted-theme">${attempt.negativeMarking ? "Neg. marking on" : "No penalty"}</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle">
                  <div class="text-xs text-muted-theme">Unattempted</div>
                  <div class="text-xl font-semibold text-amber-500 mt-0.5">${attempt.unattemptedCount}</div>
                  <div class="text-[11px] text-muted-theme">Skipped</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle">
                  <div class="text-xs text-muted-theme">Time Taken</div>
                  <div class="text-xl font-semibold mt-0.5 font-mono">${Utils.formatDuration(attempt.totalTimeTaken)}</div>
                  <div class="text-[11px] text-muted-theme">Avg ${Math.round(attempt.totalTimeTaken / Math.max(1, attempt.totalQuestions))}s / Q</div>
                </div>
              </div>

              <!-- Topic & Difficulty Breakdown -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div class="p-4 rounded-xl surface-subtle space-y-2.5">
                  <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Topic Breakdown</h3>
                  ${Object.entries(attempt.topicStats || {})
                    .map(([topic, st]) => {
                      const pct = Math.round((st.correct / st.total) * 100);
                      return `
                        <div>
                          <div class="flex justify-between text-xs mb-1">
                            <span>${Utils.escapeHTML(topic)}</span>
                            <span class="font-mono">${st.correct}/${st.total} (${pct}%)</span>
                          </div>
                          <div class="w-full h-1.5 rounded-full bg-zinc-500/20 overflow-hidden">
                            <div class="h-full ${pct >= 70 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-rose-500"}" style="width:${pct}%"></div>
                          </div>
                        </div>
                      `;
                    })
                    .join("")}
                </div>

                <div class="p-4 rounded-xl surface-subtle space-y-3">
                  <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Diagnostic Insights</h3>
                  <div class="text-xs space-y-2">
                    <p>
                      <strong class="text-emerald-400">Strong Topics:</strong>
                      ${attempt.strongTopics.length ? Utils.escapeHTML(attempt.strongTopics.join(", ")) : "Keep practicing to establish strongholds."}
                    </p>
                    <p>
                      <strong class="text-rose-400">Needs Improvement:</strong>
                      ${attempt.weakTopics.length ? Utils.escapeHTML(attempt.weakTopics.join(", ")) : "No weak topics detected in this run!"}
                    </p>
                    ${
                      attempt.weakTopics.length > 0
                        ? `<button onclick="App.generateWeakTopicDrill('${Utils.escapeHTML(attempt.subject)}', '${Utils.escapeHTML(attempt.weakTopics[0])}')" class="mt-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white no-print">
                            Practice Weak Topic: ${Utils.escapeHTML(attempt.weakTopics[0])}
                          </button>`
                        : ""
                    }
                  </div>
                </div>
              </div>
            </div>

            <!-- Question-Wise Detailed Review -->
            <section class="question-review-section w-full space-y-4">
              <h3 class="block w-full border-b border-theme pb-3 text-base font-semibold">Question-Wise Solutions & Review</h3>
              <div class="review-print-meta">
                <strong>${Utils.escapeHTML(attempt.quizTitle)}</strong>
                <span>${Utils.escapeHTML(attempt.subject)} · ${Utils.formatDate(attempt.completedAt)} · Score ${attempt.scorePercentage}%</span>
              </div>
              ${attempt.breakdown
                .map((item, idx) => {
                  const q = item.question;
                  const statusBadge = {
                    correct:
                      "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
                    incorrect:
                      "bg-rose-500/15 text-rose-400 border-rose-500/30",
                    unattempted:
                      "bg-amber-500/15 text-amber-400 border-amber-500/30",
                  }[item.status];

                  return `
                    <div class="surface-card rounded-xl p-5 space-y-3">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                          <span class="px-2.5 py-0.5 rounded-md border text-xs font-medium capitalize ${statusBadge}">${item.status}</span>
                          <span class="text-xs text-muted-theme">${Utils.escapeHTML(q.difficulty)} • ${Utils.escapeHTML(q.topic)} • ${item.timeSpent}s</span>
                        </div>
                        <button onclick="App.bookmarkFromResult('${attempt.id}', ${idx})" class="text-xs text-muted-theme hover:text-indigo-400 inline-flex items-center gap-1 no-print">
                          <i data-lucide="bookmark" class="w-3.5 h-3.5"></i>
                          <span>Save to Bank</span>
                        </button>
                      </div>

                      <p class="text-sm sm:text-base font-medium">
                        <span class="font-mono text-indigo-400 mr-1">Q${idx + 1}.</span>
                        ${Utils.escapeHTML(q.question)}
                      </p>

                      ${renderReviewAnswerComparison(q, item.userAnswer)}

                      ${
                        q.explanation
                          ? `<div class="p-3.5 rounded-lg surface-subtle text-xs leading-relaxed">
                              <strong class="text-indigo-400">Explanation:</strong> ${Utils.escapeHTML(q.explanation)}
                              ${q.reference ? `<div class="mt-1 text-muted-theme">Source: ${Utils.escapeHTML(q.reference)}</div>` : ""}
                            </div>`
                          : ""
                      }
                    </div>
                  `;
                })
                .join("")}
            </section>
          </div>
        `;
  }

  function renderReviewAnswerComparison(q, userAnswer) {
    if (q.type === "single_select" || q.type === "true_false") {
      return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            ${q.options
              .map((opt, idx) => {
                const isCorrect = idx === Number(q.correctAnswer);
                const isUser =
                  userAnswer !== undefined &&
                  userAnswer !== null &&
                  idx === Number(userAnswer);
                let cls = "surface-subtle border-theme";
                if (isCorrect)
                  cls =
                    "border-emerald-500/50 bg-emerald-500/10 text-emerald-300";
                else if (isUser)
                  cls = "border-rose-500/50 bg-rose-500/10 text-rose-300";
                return `<div class="p-2.5 rounded-lg border ${cls} flex items-center justify-between gap-2">
                  <span>${Utils.escapeHTML(opt)}</span>
                  ${isCorrect ? '<span class="text-[10px] font-semibold uppercase">Correct</span>' : isUser ? '<span class="text-[10px] font-semibold uppercase">Your Choice</span>' : ""}
                </div>`;
              })
              .join("")}
          </div>`;
    }

    if (q.type === "multi_select") {
      const userArr = Array.isArray(userAnswer) ? userAnswer : [];
      return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            ${q.options
              .map((opt, idx) => {
                const isCorrect = q.correctAnswers.includes(idx);
                const isUser = userArr.includes(idx);
                let cls = "surface-subtle border-theme";
                if (isCorrect)
                  cls =
                    "border-emerald-500/50 bg-emerald-500/10 text-emerald-300";
                else if (isUser)
                  cls = "border-rose-500/50 bg-rose-500/10 text-rose-300";
                return `<div class="p-2.5 rounded-lg border ${cls} flex items-center justify-between gap-2">
                  <span>${Utils.escapeHTML(opt)}</span>
                  <span class="text-[10px] font-semibold">${isCorrect ? "CORRECT" : isUser ? "SELECTED" : ""}</span>
                </div>`;
              })
              .join("")}
          </div>`;
    }

    if (q.type === "fill_blank") {
      return `<div class="text-xs space-y-1 p-3 rounded-lg surface-subtle">
            <div><span class="text-muted-theme">Your Answer:</span> <strong>${Utils.escapeHTML(userAnswer || "Unattempted")}</strong></div>
            <div><span class="text-emerald-400">Accepted Answer:</span> <strong>${Utils.escapeHTML(q.correctText)}</strong></div>
          </div>`;
    }

    if (q.type === "matching") {
      const userArr = Array.isArray(userAnswer) ? userAnswer : [];
      return `<div class="space-y-1.5 text-xs">
            ${q.pairs
              .map((pair, idx) => {
                const chosenIdx = userArr[idx];
                const chosenText =
                  chosenIdx !== null && chosenIdx !== undefined
                    ? q.shuffledRight[chosenIdx]
                    : "Unmatched";
                return `<div class="p-2.5 rounded-lg surface-subtle flex flex-wrap justify-between gap-2">
                  <span><strong>${Utils.escapeHTML(pair.left)}</strong> → ${Utils.escapeHTML(pair.right)}</span>
                  <span class="text-muted-theme">Your match: ${Utils.escapeHTML(chosenText)}</span>
                </div>`;
              })
              .join("")}
          </div>`;
    }

    return "";
  }

  // ------------------------------------------------------------------------
  // VIEW 5: SAVED QUIZZES LIBRARY
  // ------------------------------------------------------------------------
  function renderSavedQuizzesView() {
    const allQuizzes = StorageService.getQuizzes();
    const subjects = ["ALL", ...new Set(allQuizzes.map((q) => q.subject))];

    const filtered = allQuizzes.filter((q) => {
      const matchesSubject =
        savedFilter.subject === "ALL" || q.subject === savedFilter.subject;
      const matchesSearch =
        !savedFilter.search ||
        q.title.toLowerCase().includes(savedFilter.search.toLowerCase()) ||
        q.subject.toLowerCase().includes(savedFilter.search.toLowerCase());
      return matchesSubject && matchesSearch;
    });

    return `
          <div class="space-y-5">
            <!-- Toolbar -->
            <div class="surface-card rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div class="flex flex-1 flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value="${Utils.escapeHTML(savedFilter.search)}"
                  oninput="App.setSavedSearch(this.value)"
                  placeholder="Search saved quizzes..."
                  class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <select onchange="App.setSavedSubject(this.value)" class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm">
                  ${subjects.map((s) => `<option value="${Utils.escapeHTML(s)}" ${savedFilter.subject === s ? "selected" : ""}>${s === "ALL" ? "All Subjects" : Utils.escapeHTML(s)}</option>`).join("")}
                </select>
              </div>

              <div class="flex items-center gap-2">
                <label class="px-3 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 cursor-pointer inline-flex items-center gap-1.5">
                  <i data-lucide="upload" class="w-3.5 h-3.5"></i>
                  <span>Import JSON</span>
                  <input type="file" accept=".json" class="hidden" onchange="App.importQuizJSON(event)" />
                </label>
                <button onclick="App.navigate('generate')" class="px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">
                  + New Quiz
                </button>
              </div>
            </div>

            ${
              filtered.length === 0
                ? `<div class="surface-card rounded-xl p-12 text-center space-y-3">
                    <i data-lucide="folder-open" class="w-9 h-9 mx-auto text-muted-theme"></i>
                    <h3 class="text-base font-semibold">No Saved Quizzes Found</h3>
                    <p class="text-xs text-muted-theme">Generate a new AI quiz or import a shared JSON quiz file.</p>
                  </div>`
                : `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    ${filtered
                      .map(
                        (q) => `
                      <div class="surface-card rounded-xl p-5 flex flex-col justify-between gap-4">
                        <div>
                          <div class="flex items-center justify-between gap-2 mb-2">
                            <span class="px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-500/10 text-indigo-400">${Utils.escapeHTML(q.subject)}</span>
                            <span class="text-[11px] text-muted-theme">${Utils.formatDate(q.createdAt)}</span>
                          </div>
                          <h3 class="text-sm font-semibold line-clamp-2">${Utils.escapeHTML(q.title)}</h3>
                          <p class="text-xs text-muted-theme mt-1.5">${q.questions.length} Questions • ${Utils.escapeHTML(q.difficulty)} • ${Utils.escapeHTML(q.language)}</p>
                        </div>

                        <div class="pt-3 border-t border-theme flex items-center justify-between gap-2">
                          <button onclick="App.launchSavedQuiz('${q.id}')" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white">
                            Start Practice
                          </button>
                          <div class="flex items-center gap-1">
                            <button onclick="App.renameSavedQuiz('${q.id}')" class="p-1.5 rounded-lg hover:bg-zinc-500/10 text-muted-theme" title="Rename">
                              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="App.exportSingleQuizJSON('${q.id}')" class="p-1.5 rounded-lg hover:bg-zinc-500/10 text-muted-theme" title="Export JSON">
                              <i data-lucide="download" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="App.confirmDeleteQuiz('${q.id}')" class="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-400" title="Delete">
                              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    `,
                      )
                      .join("")}
                  </div>`
            }
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // VIEW 6: QUESTION BANK
  // ------------------------------------------------------------------------
  function renderQuestionBankView() {
    const bank = StorageService.getBank();
    const subjects = ["ALL", ...new Set(bank.map((b) => b.subject))];

    const filtered = bank.filter((item) => {
      const matchSubj =
        bankFilter.subject === "ALL" || item.subject === bankFilter.subject;
      const matchDiff =
        bankFilter.difficulty === "ALL" ||
        item.difficulty === bankFilter.difficulty;
      const matchSearch =
        !bankFilter.search ||
        item.question.toLowerCase().includes(bankFilter.search.toLowerCase()) ||
        (item.note || "")
          .toLowerCase()
          .includes(bankFilter.search.toLowerCase());
      return matchSubj && matchDiff && matchSearch;
    });

    return `
          <div class="space-y-5">
            <div class="surface-card rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div class="flex flex-1 flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value="${Utils.escapeHTML(bankFilter.search)}"
                  oninput="App.setBankFilter('search', this.value)"
                  placeholder="Search bookmarked questions or personal notes..."
                  class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm flex-1"
                />
                <select onchange="App.setBankFilter('subject', this.value)" class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm">
                  ${subjects.map((s) => `<option value="${Utils.escapeHTML(s)}" ${bankFilter.subject === s ? "selected" : ""}>${s === "ALL" ? "All Subjects" : Utils.escapeHTML(s)}</option>`).join("")}
                </select>
                <select onchange="App.setBankFilter('difficulty', this.value)" class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm">
                  ${["ALL", "Beginner", "Easy", "Medium", "Hard", "Expert"]
                    .map(
                      (d) =>
                        `<option value="${d}" ${bankFilter.difficulty === d ? "selected" : ""}>${d === "ALL" ? "All Difficulties" : d}</option>`,
                    )
                    .join("")}
                </select>
              </div>

              ${
                filtered.length > 0
                  ? `<button onclick="App.practiceQuestionBank()" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shrink-0">
                      Practice Filtered (${filtered.length})
                    </button>`
                  : ""
              }
            </div>

            ${
              filtered.length === 0
                ? `<div class="surface-card rounded-xl p-12 text-center space-y-2">
                    <i data-lucide="bookmark" class="w-8 h-8 mx-auto text-muted-theme"></i>
                    <h3 class="text-base font-semibold">Your Question Bank is Empty</h3>
                    <p class="text-xs text-muted-theme">Bookmark important questions during practice or review to build a personalized revision deck.</p>
                  </div>`
                : `<div class="space-y-3">
                    ${filtered
                      .map(
                        (item) => `
                      <div class="surface-card rounded-xl p-5 space-y-3">
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2 text-xs">
                            <span class="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 font-medium">${Utils.escapeHTML(item.subject)}</span>
                            <span class="px-2 py-0.5 rounded surface-subtle">${Utils.escapeHTML(item.difficulty)}</span>
                          </div>
                          <button onclick="App.removeBankItem('${item.bankId}')" class="text-xs text-rose-400 hover:underline">Remove</button>
                        </div>

                        <p class="text-sm font-medium">${Utils.escapeHTML(item.question)}</p>

                        ${
                          item.explanation
                            ? `<p class="text-xs text-muted-theme p-3 rounded-lg surface-subtle">${Utils.escapeHTML(item.explanation)}</p>`
                            : ""
                        }

                        <div>
                          <label class="block text-[11px] text-muted-theme mb-1">Personal Study Note:</label>
                          <input
                            type="text"
                            value="${Utils.escapeHTML(item.note || "")}"
                            onchange="StorageService.updateBankNote('${item.bankId}', this.value); Utils.toast('Note saved.', 'success');"
                            placeholder="Add mnemonic or revision note..."
                            class="w-full px-3 py-1.5 rounded-lg surface-subtle text-xs border border-theme"
                          />
                        </div>
                      </div>
                    `,
                      )
                      .join("")}
                  </div>`
            }
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // VIEW 7: MISTAKE NOTEBOOK
  // ------------------------------------------------------------------------
  function renderMistakeNotebookView() {
    const mistakes = StorageService.getMistakes();
    const subjects = ["ALL", ...new Set(mistakes.map((item) => item.subject))];
    const search = mistakesFilter.search.trim().toLowerCase();
    const filtered = mistakes.filter((item) => {
      const questionText = item.question.question || "";
      const matchesSubject =
        mistakesFilter.subject === "ALL" ||
        item.subject === mistakesFilter.subject;
      const matchesSearch =
        !search ||
        questionText.toLowerCase().includes(search) ||
        (item.note || "").toLowerCase().includes(search) ||
        (item.quizTitle || "").toLowerCase().includes(search);
      return matchesSubject && matchesSearch;
    });

    return `
          <div class="space-y-5">
            <div class="surface-card rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 class="text-sm font-semibold">Questions to revisit</h2>
                <p class="text-xs text-muted-theme mt-1">${mistakes.length} saved ${mistakes.length === 1 ? "mistake" : "mistakes"} · Add notes and retry whenever you're ready.</p>
              </div>
              <div class="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="mistakes-search"
                  type="search"
                  value="${Utils.escapeHTML(mistakesFilter.search)}"
                  oninput="App.setMistakeFilter('search', this.value)"
                  placeholder="Search questions or notes..."
                  aria-label="Search mistakes"
                  class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm"
                />
                <select onchange="App.setMistakeFilter('subject', this.value)" aria-label="Filter mistakes by subject" class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm">
                  ${subjects.map((subject) => `<option value="${Utils.escapeHTML(subject)}" ${mistakesFilter.subject === subject ? "selected" : ""}>${subject === "ALL" ? "All Subjects" : Utils.escapeHTML(subject)}</option>`).join("")}
                </select>
                ${
                  mistakes.length > 0
                    ? `<button onclick="App.practiceMistakes()" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white">
                        Retry All (${mistakes.length})
                      </button>`
                    : ""
                }
              </div>
            </div>

            ${
              filtered.length === 0
                ? `<div class="surface-card rounded-xl p-12 text-center space-y-2">
                    <i data-lucide="${mistakes.length ? "search-x" : "notebook-pen"}" class="w-8 h-8 mx-auto text-muted-theme"></i>
                    <h3 class="text-base font-semibold">${mistakes.length ? "No Matching Mistakes" : "Your Notebook Is Empty"}</h3>
                    <p class="text-xs text-muted-theme">${mistakes.length ? "Try another search or subject filter." : "Incorrectly answered questions will appear here automatically after feedback or quiz submission."}</p>
                  </div>`
                : `<div class="space-y-3">
                    ${filtered
                      .map((item) => {
                        const mistakeId = Utils.escapeHTML(item.mistakeId);
                        const mistakeIdArg = Utils.escapeHTML(
                          JSON.stringify(item.mistakeId),
                        );
                        return `
                      <article class="surface-card rounded-xl p-4 sm:p-5 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div class="flex flex-wrap items-center gap-2 text-xs">
                            <span class="px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 font-medium">${Utils.escapeHTML(item.subject)}</span>
                            <span class="px-2 py-0.5 rounded surface-subtle">${Utils.escapeHTML(item.question.difficulty || "Mixed")}</span>
                            <span class="text-muted-theme">Missed ${item.wrongCount} ${item.wrongCount === 1 ? "time" : "times"} · ${Utils.formatDate(item.lastWrongAt)}</span>
                          </div>
                          <div class="flex items-center gap-3">
                            <button onclick="App.practiceMistake(${mistakeIdArg})" class="text-xs font-medium text-indigo-400 hover:text-indigo-300">Retry</button>
                            <button onclick="App.removeMistake(${mistakeIdArg})" class="text-xs text-rose-400 hover:underline">Remove</button>
                          </div>
                        </div>

                        <p class="text-sm font-medium">${Utils.escapeHTML(item.question.question)}</p>
                        ${renderReviewAnswerComparison(item.question, item.lastWrongAnswer)}
                        ${
                          item.question.explanation
                            ? `<p class="p-3 rounded-lg surface-subtle text-xs leading-relaxed"><strong class="text-indigo-400">Explanation:</strong> ${Utils.escapeHTML(item.question.explanation)}</p>`
                            : ""
                        }

                        <div>
                          <label for="mistake-note-${mistakeId}" class="block text-[11px] text-muted-theme mb-1">Personal note</label>
                          <textarea
                            id="mistake-note-${mistakeId}"
                            rows="2"
                            onchange="App.updateMistakeNote(${mistakeIdArg}, this.value)"
                            placeholder="Add a reminder, mnemonic, or what to review..."
                            class="w-full px-3 py-2 rounded-lg surface-subtle text-xs border border-theme resize-y"
                          >${Utils.escapeHTML(item.note || "")}</textarea>
                        </div>
                      </article>
                    `;
                      })
                      .join("")}
                  </div>`
            }
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // VIEW 8: QUIZ HISTORY
  // ------------------------------------------------------------------------
  function renderHistoryView() {
    const attempts = StorageService.getAttempts();

    if (attempts.length === 0) {
      return `
            <div class="surface-card rounded-xl p-12 text-center space-y-3">
              <i data-lucide="history" class="w-9 h-9 mx-auto text-muted-theme"></i>
              <h3 class="text-base font-semibold">No Quiz Attempts Yet</h3>
              <p class="text-xs text-muted-theme">Complete a quiz session to view detailed scorecards and historical performance.</p>
              <button onclick="App.navigate('generate')" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">Generate Quiz</button>
            </div>
          `;
    }

    return `
          <div class="surface-card rounded-xl overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr class="border-b border-theme surface-subtle text-xs text-muted-theme">
                    <th class="py-3 px-4 font-medium">Quiz Title</th>
                    <th class="py-3 px-4 font-medium">Subject</th>
                    <th class="py-3 px-4 font-medium">Score</th>
                    <th class="py-3 px-4 font-medium">Accuracy</th>
                    <th class="py-3 px-4 font-medium">Time</th>
                    <th class="py-3 px-4 font-medium">Date</th>
                    <th class="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-zinc-800/40">
                  ${attempts
                    .map(
                      (a) => `
                    <tr class="hover:bg-zinc-500/5">
                      <td class="py-3 px-4 font-medium max-w-xs truncate">${Utils.escapeHTML(a.quizTitle)}</td>
                      <td class="py-3 px-4 text-muted-theme">${Utils.escapeHTML(a.subject)}</td>
                      <td class="py-3 px-4 font-mono">${a.totalMarks}/${a.maxMarks} (${a.scorePercentage}%)</td>
                      <td class="py-3 px-4 font-mono">${a.accuracy}%</td>
                      <td class="py-3 px-4 font-mono text-muted-theme">${Utils.formatDuration(a.totalTimeTaken)}</td>
                      <td class="py-3 px-4 text-muted-theme">${Utils.formatDate(a.completedAt)}</td>
                      <td class="py-3 px-4 text-right space-x-2">
                        <button onclick="App.viewResult('${a.id}')" class="px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600/15 text-indigo-400 hover:bg-indigo-600/25">Report</button>
                        <button onclick="App.launchSavedQuiz('${a.quizId}')" class="px-2.5 py-1 rounded-md text-xs font-medium border border-theme hover:bg-zinc-500/10">Retake</button>
                      </td>
                    </tr>
                  `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // VIEW 9: PERFORMANCE ANALYTICS
  // ------------------------------------------------------------------------
  function renderAnalyticsView() {
    const stats = AnalyticsEngine.computeSummary();

    if (stats.totalAttempts === 0) {
      return `
            <div class="surface-card rounded-xl p-12 text-center space-y-3">
              <i data-lucide="bar-chart-3" class="w-9 h-9 mx-auto text-muted-theme"></i>
              <h3 class="text-base font-semibold">Analytics Awaiting Your First Attempt</h3>
              <p class="text-xs text-muted-theme max-w-md mx-auto">All charts and insights on this dashboard are computed strictly from your real quiz attempts—zero dummy data.</p>
              <button onclick="App.navigate('generate')" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">Take a Quiz</button>
            </div>
          `;
    }

    return `
          <div class="space-y-6">
            <!-- Top KPI Strip -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="surface-card rounded-xl p-4">
                <span class="text-xs text-muted-theme">Completed Attempts</span>
                <div class="text-2xl font-semibold mt-1">${stats.totalAttempts}</div>
              </div>
              <div class="surface-card rounded-xl p-4">
                <span class="text-xs text-muted-theme">Overall Accuracy</span>
                <div class="text-2xl font-semibold text-indigo-400 mt-1">${stats.avgAccuracy}%</div>
              </div>
              <div class="surface-card rounded-xl p-4">
                <span class="text-xs text-muted-theme">Peak Score</span>
                <div class="text-2xl font-semibold text-emerald-500 mt-1">${stats.bestScore}%</div>
              </div>
              <div class="surface-card rounded-xl p-4">
                <span class="text-xs text-muted-theme">Lowest Score</span>
                <div class="text-2xl font-semibold text-amber-500 mt-1">${stats.worstScore}%</div>
              </div>
            </div>

            <!-- Charts Grid -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div class="surface-card rounded-xl p-5">
                <h3 class="text-sm font-semibold mb-1">Score & Accuracy Progression</h3>
                <p class="text-xs text-muted-theme mb-4">Trajectory across your latest completed sessions</p>
                <div class="h-64">
                  <canvas id="chart-score-trend"></canvas>
                </div>
              </div>

              <div class="surface-card rounded-xl p-5">
                <h3 class="text-sm font-semibold mb-1">Subject-Wise Accuracy</h3>
                <p class="text-xs text-muted-theme mb-4">Comparative mastery by subject domain</p>
                <div class="h-64">
                  <canvas id="chart-subject-accuracy"></canvas>
                </div>
              </div>
            </div>

            <!-- Difficulty Accuracy & Weak Topic Identification -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div class="surface-card rounded-xl p-5 space-y-3">
                <h3 class="text-sm font-semibold">Difficulty-Wise Accuracy</h3>
                ${stats.difficultyList
                  .map(
                    (d) => `
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <span class="font-medium">${Utils.escapeHTML(d.difficulty)} (${d.total} Qs)</span>
                      <span class="font-mono">${d.accuracy}%</span>
                    </div>
                    <div class="w-full h-2 rounded-full bg-zinc-500/20 overflow-hidden">
                      <div class="h-full bg-indigo-500" style="width:${d.accuracy}%"></div>
                    </div>
                  </div>
                `,
                  )
                  .join("")}
              </div>

              <div class="surface-card rounded-xl p-5 space-y-3">
                <h3 class="text-sm font-semibold">Identified Weak Topics (&lt;60% Accuracy)</h3>
                ${
                  stats.topWeakTopics.length === 0
                    ? `<p class="text-xs text-muted-theme py-4">No recurring weak topics detected yet.</p>`
                    : `<div class="space-y-2">
                        ${stats.topWeakTopics
                          .map(
                            (w) => `
                          <div class="p-3 rounded-lg surface-subtle flex items-center justify-between gap-2">
                            <div>
                              <span class="text-xs font-medium">${Utils.escapeHTML(w.topic)}</span>
                              <span class="text-[11px] text-muted-theme block">Flagged in ${w.count} attempt(s)</span>
                            </div>
                            <button onclick="App.generateWeakTopicDrill('General Knowledge', '${Utils.escapeHTML(w.topic)}')" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white">
                              Drill Topic
                            </button>
                          </div>
                        `,
                          )
                          .join("")}
                      </div>`
                }
              </div>
            </div>
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // VIEW 10: SETTINGS & API CONFIGURATION
  // ------------------------------------------------------------------------
  function renderSettingsView() {
    const s = StorageService.getSettings();

    return `
          <div class="max-w-4xl mx-auto space-y-6">
            <!-- Default Quiz Preferences -->
            <div class="surface-card rounded-xl p-6 space-y-4">
              <h2 class="text-sm font-semibold border-b border-theme pb-3">Default Assessment Preferences</h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label class="block text-xs font-medium mb-1.5">Theme</label>
                  <select id="pref-theme" class="w-full px-3 py-2 rounded-lg surface-subtle text-sm">
                    <option value="dark" ${s.theme === "dark" ? "selected" : ""}>Dark Mode</option>
                    <option value="light" ${s.theme === "light" ? "selected" : ""}>Light Mode</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1.5">Default Language</label>
                  <select id="pref-lang" class="w-full px-3 py-2 rounded-lg surface-subtle text-sm">
                    ${["English", "Hindi", "Hinglish"].map((l) => `<option value="${l}" ${s.defaultLanguage === l ? "selected" : ""}>${l}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1.5">Default Question Count</label>
                  <select id="pref-count" class="w-full px-3 py-2 rounded-lg surface-subtle text-sm">
                    ${[5, 10, 15, 20, 30, 50].map((n) => `<option value="${n}" ${Number(s.defaultQuestionCount) === n ? "selected" : ""}>${n}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1.5">Default Difficulty</label>
                  <select id="pref-diff" class="w-full px-3 py-2 rounded-lg surface-subtle text-sm">
                    ${["Beginner", "Easy", "Medium", "Hard", "Expert", "Mixed"]
                      .map(
                        (d) =>
                          `<option value="${d}" ${s.defaultDifficulty === d ? "selected" : ""}>${d}</option>`,
                      )
                      .join("")}
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <label class="flex items-center gap-2 p-3 rounded-lg surface-subtle cursor-pointer">
                  <input id="pref-neg" type="checkbox" ${s.negativeMarking ? "checked" : ""} />
                  <span>Enable Negative Marking</span>
                </label>
                <label class="flex items-center gap-2 p-3 rounded-lg surface-subtle cursor-pointer">
                  <input id="pref-sound" type="checkbox" ${s.soundEffects ? "checked" : ""} />
                  <span>UI Sound Effects</span>
                </label>
                <label class="flex items-center gap-2 p-3 rounded-lg surface-subtle cursor-pointer">
                  <input id="pref-instant" type="checkbox" ${s.instantFeedback ? "checked" : ""} />
                  <span>Instant Feedback by Default</span>
                </label>
                <label class="flex items-center gap-2 p-3 rounded-lg surface-subtle cursor-pointer">
                  <input id="pref-shuffle-q" type="checkbox" ${s.shuffleQuestions ? "checked" : ""} />
                  <span><strong>Shuffle Questions</strong><small class="block text-muted-theme mt-0.5">Randomize question order in tests and multiplayer</small></span>
                </label>
                <label class="flex items-center gap-2 p-3 rounded-lg surface-subtle cursor-pointer">
                  <input id="pref-shuffle-opt" type="checkbox" ${s.shuffleOptions ? "checked" : ""} />
                  <span><strong>Shuffle Options</strong><small class="block text-muted-theme mt-0.5">Randomize answer choices in tests and multiplayer</small></span>
                </label>
              </div>

              <button type="button" onclick="App.saveGeneralPreferences()" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white">
                Save Preferences
              </button>
            </div>

            <!-- Backup & Data Management -->
            <div class="surface-card rounded-xl p-6 space-y-4">
              <h2 class="text-sm font-semibold border-b border-theme pb-3">Data Backup & Destructive Actions</h2>
              <div class="flex flex-wrap items-center gap-3">
                <button type="button" onclick="Utils.downloadJSON(StorageService.exportAllData(), 'quizforge_backup.json')" class="px-4 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i>
                  <span>Export All Data (JSON)</span>
                </button>
                <label class="px-4 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 cursor-pointer inline-flex items-center gap-1.5">
                  <i data-lucide="upload" class="w-3.5 h-3.5"></i>
                  <span>Import Backup</span>
                  <input type="file" accept=".json" class="hidden" onchange="App.importFullBackup(event)" />
                </label>
                <button type="button" onclick="App.confirmClearHistory()" class="px-4 py-2 rounded-lg text-xs font-medium border border-amber-500/30 text-amber-400 hover:bg-amber-500/10">
                  Clear History
                </button>
                <button type="button" onclick="App.confirmResetApp()" class="px-4 py-2 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white">
                  Reset Application
                </button>
              </div>
            </div>
          </div>
        `;
  }

  // ------------------------------------------------------------------------
  // ACTION HANDLERS & PREMIUM FEATURES
  // ------------------------------------------------------------------------
  function toggleApiKeyVisibility() {
    const input = document.getElementById("set-api-key");
    const icon = document.getElementById("api-eye-icon");
    if (!input) return;
    const isPass = input.type === "password";
    input.type = isPass ? "text" : "password";
    if (icon) {
      icon.setAttribute("data-lucide", isPass ? "eye-off" : "eye");
      if (window.lucide) lucide.createIcons();
    }
  }

  function saveApiConfiguration() {
    const apiKey = document.getElementById("set-api-key").value.trim();
    const model = document.getElementById("set-model").value;
    const proxyUrl = document.getElementById("set-proxy-url").value.trim();
    StorageService.saveSettings({ apiKey, model, proxyUrl });
    SettingsManager.updateApiStatusBadge();
    Utils.toast("API configuration saved.", "success");
  }

  async function testApiConnection() {
    saveApiConfiguration();
    const btn = document.getElementById("btn-test-api");
    if (btn) btn.disabled = true;
    try {
      const ok = await GeminiService.testConnection();
      if (ok) {
        SettingsManager.updateApiStatusBadge(true);
        Utils.toast("Gemini API connection verified successfully!", "success");
      }
    } catch (err) {
      SettingsManager.updateApiStatusBadge(false);
      Utils.toast(err.message || "API connection test failed.", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function clearSavedApiKey() {
    StorageService.saveSettings({ apiKey: "" });
    SettingsManager.updateApiStatusBadge(false);
    renderCurrentView();
    Utils.toast("Saved API key removed from browser storage.", "info");
  }

  function saveGeneralPreferences() {
    const updated = StorageService.saveSettings({
      theme: document.getElementById("pref-theme").value,
      defaultLanguage: document.getElementById("pref-lang").value,
      defaultQuestionCount: Number(document.getElementById("pref-count").value),
      defaultDifficulty: document.getElementById("pref-diff").value,
      negativeMarking: document.getElementById("pref-neg").checked,
      soundEffects: document.getElementById("pref-sound").checked,
      instantFeedback: document.getElementById("pref-instant").checked,
      shuffleQuestions: document.getElementById("pref-shuffle-q").checked,
      shuffleOptions: document.getElementById("pref-shuffle-opt").checked,
    });
    SettingsManager.applyTheme(updated.theme);
    Utils.toast("Default preferences saved.", "success");
  }

  function launchSavedQuiz(quizId) {
    const quiz = StorageService.getQuizzes().find((q) => q.id === quizId);
    if (!quiz) {
      Utils.toast(
        "Original quiz definition not found in Saved Quizzes.",
        "warning",
      );
      return;
    }
    QuizEngine.startQuiz(quiz);
  }

  function renameSavedQuiz(quizId) {
    const quiz = StorageService.getQuizzes().find((q) => q.id === quizId);
    if (!quiz) return;
    Utils.openModal({
      title: "Rename Quiz",
      bodyHTML: `<input id="rename-quiz-input" type="text" value="${Utils.escapeHTML(quiz.title)}" class="w-full px-3 py-2 rounded-lg surface-subtle border border-theme text-sm" />`,
      confirmText: "Save Name",
      onConfirm: () => {
        const val = document.getElementById("rename-quiz-input")?.value.trim();
        if (val) {
          StorageService.saveQuiz({ ...quiz, title: val });
          renderCurrentView();
          Utils.toast("Quiz renamed.", "success");
        }
      },
    });
  }

  function confirmDeleteQuiz(quizId) {
    Utils.openModal({
      title: "Delete Saved Quiz?",
      bodyHTML:
        "<p>This will permanently remove the quiz from your Saved Quizzes library.</p>",
      confirmText: "Delete",
      danger: true,
      onConfirm: () => {
        StorageService.deleteQuiz(quizId);
        renderCurrentView();
        Utils.toast("Quiz deleted.", "info");
      },
    });
  }

  function exportSingleQuizJSON(quizId) {
    const quiz = StorageService.getQuizzes().find((q) => q.id === quizId);
    if (!quiz) return;
    Utils.downloadJSON(
      quiz,
      `${quiz.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.json`,
    );
  }

  function importQuizJSON(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (
          !parsed ||
          !Array.isArray(parsed.questions) ||
          parsed.questions.length === 0
        ) {
          throw new Error("Invalid quiz JSON structure.");
        }
        parsed.id = Utils.generateId("quiz");
        parsed.createdAt = new Date().toISOString();
        StorageService.saveQuiz(parsed);
        renderCurrentView();
        Utils.toast(`Imported "${parsed.title}"!`, "success");
      } catch (err) {
        Utils.toast(err.message || "Failed to import JSON file.", "error");
      }
    };
    reader.readAsText(file);
  }

  function importFullBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        StorageService.importBackupData(parsed);
        SettingsManager.applyTheme(StorageService.getSettings().theme);
        renderCurrentView();
        Utils.toast("Backup restored successfully.", "success");
      } catch (err) {
        Utils.toast(err.message || "Invalid backup file.", "error");
      }
    };
    reader.readAsText(file);
  }

  function setSavedSearch(val) {
    savedFilter.search = val;
    renderCurrentView();
  }

  function setSavedSubject(val) {
    savedFilter.subject = val;
    renderCurrentView();
  }

  function setBankFilter(key, val) {
    bankFilter[key] = val;
    renderCurrentView();
  }

  function setMistakeFilter(key, val) {
    const searchInput = document.getElementById("mistakes-search");
    const cursorPosition =
      key === "search" && searchInput ? searchInput.selectionStart : null;
    mistakesFilter[key] = val;
    renderCurrentView();
    if (key === "search") {
      const updatedInput = document.getElementById("mistakes-search");
      if (updatedInput) {
        updatedInput.focus();
        const cursor = Math.min(cursorPosition ?? val.length, val.length);
        updatedInput.setSelectionRange(cursor, cursor);
      }
    }
  }

  function updateMistakeNote(mistakeId, note) {
    if (!StorageService.updateMistakeNote(mistakeId, note)) return;
    Utils.toast("Notebook note saved.", "success");
    renderCurrentView();
  }

  function removeMistake(mistakeId) {
    const removed = StorageService.removeMistake(mistakeId);
    renderCurrentView();
    if (removed) Utils.toast("Question removed from Mistake Notebook.", "info");
  }

  function bookmarkQuestionFromPractice(qIndex) {
    const state = QuizEngine.getState();
    if (!state) return;
    StorageService.saveQuestionToBank(state.quiz.questions[qIndex], {
      subject: state.quiz.subject,
    });
  }

  function bookmarkFromResult(attemptId, qIndex) {
    const attempt = StorageService.getAttempts().find(
      (a) => a.id === attemptId,
    );
    if (!attempt) return;
    StorageService.saveQuestionToBank(attempt.breakdown[qIndex].question, {
      subject: attempt.subject,
    });
  }

  function removeBankItem(bankId) {
    StorageService.removeFromBank(bankId);
    renderCurrentView();
    Utils.toast("Removed from Question Bank.", "info");
  }

  function practiceQuestionBank() {
    const bank = StorageService.getBank();
    if (bank.length === 0) return;
    const quiz = {
      id: Utils.generateId("bank_drill"),
      title: "Question Bank Revision Drill",
      subject: "Mixed Revision",
      difficulty: "Mixed",
      language: "English",
      questions: Utils.shuffleArray(bank).map((q, idx) => ({
        ...q,
        id: idx + 1,
      })),
      createdAt: new Date().toISOString(),
    };
    QuizEngine.startQuiz(quiz, { timerMinutes: 0 });
  }

  function practiceIncorrect(attemptId) {
    const attempt = StorageService.getAttempts().find(
      (a) => a.id === attemptId,
    );
    if (!attempt) return;
    const missed = attempt.breakdown
      .filter((b) => b.status !== "correct")
      .map((b, i) => ({ ...b.question, id: i + 1 }));
    if (missed.length === 0) {
      Utils.toast(
        "You answered every question correctly in this attempt!",
        "success",
      );
      return;
    }
    const retryQuiz = {
      id: Utils.generateId("retry"),
      title: `Retry Missed: ${attempt.quizTitle}`,
      subject: attempt.subject,
      difficulty: attempt.difficulty,
      language: attempt.language || "English",
      questions: missed,
      createdAt: new Date().toISOString(),
    };
    QuizEngine.startQuiz(retryQuiz, { timerMinutes: 0 });
  }

  function practiceMistake(mistakeId) {
    const mistake = StorageService.getMistakes().find(
      (item) => item.mistakeId === mistakeId,
    );
    if (!mistake) {
      Utils.toast("That notebook question could not be found.", "warning");
      return;
    }
    startMistakeQuiz([mistake], `Notebook Retry: ${mistake.subject}`);
  }

  function practiceMistakes() {
    const mistakes = StorageService.getMistakes();
    if (mistakes.length === 0) {
      Utils.toast("Your Mistake Notebook is empty.", "info");
      return;
    }
    startMistakeQuiz(mistakes, "Mistake Notebook Revision");
  }

  function startMistakeQuiz(mistakes, title) {
    const subjects = [...new Set(mistakes.map((item) => item.subject))];
    const quiz = {
      id: Utils.generateId("mistake_drill"),
      title,
      subject: subjects.length === 1 ? subjects[0] : "Mixed Revision",
      difficulty: "Mixed",
      language: mistakes[0].language || "English",
      questions: Utils.shuffleArray(mistakes).map((item, index) => ({
        ...item.question,
        id: index + 1,
      })),
      createdAt: new Date().toISOString(),
    };
    QuizEngine.startQuiz(quiz, { timerMinutes: 0 });
  }

  async function regenerateQuestionInQuiz(qIndex) {
    const state = QuizEngine.getState();
    if (!state) return;
    Utils.toast("Regenerating question via Gemini...", "info");
    try {
      await QuizGenerator.regenerateSingleQuestion(state.quiz, qIndex);
      delete state.answers[qIndex];
      delete state.instantChecked[qIndex];
      StorageService.saveActiveSession(state);
      renderCurrentView();
      Utils.toast("Question replaced with a fresh AI question.", "success");
    } catch (err) {
      Utils.toast(err.message || "Could not regenerate question.", "error");
    }
  }

  async function startDailyChallenge() {
    const todaySubject = SUBJECTS[new Date().getDate() % (SUBJECTS.length - 1)];
    Utils.toast(
      `Generating 5-Question Daily Challenge (${todaySubject})...`,
      "info",
    );
    try {
      const quiz = await QuizGenerator.generateQuiz({
        subject: todaySubject,
        topic: "Daily Mixed Concept Challenge",
        language: StorageService.getSettings().defaultLanguage,
        questionCount: 5,
        difficulty: "Mixed",
        format: "mixed",
        timerMinutes: 5,
        includeExplanations: true,
        includeHints: true,
        shuffleQuestions: Boolean(settings.shuffleQuestions),
      shuffleOptions: Boolean(settings.shuffleOptions),
      });
      QuizEngine.startQuiz(quiz);
    } catch (err) {
      Utils.toast(err.message || "Failed to launch Daily Challenge.", "error");
      navigate("settings");
    }
  }

  async function generateWeakTopicDrill(subject, topic) {
    Utils.toast(`Generating targeted drill for "${topic}"...`, "info");
    try {
      const quiz = await QuizGenerator.generateQuiz({
        subject,
        topic,
        language: StorageService.getSettings().defaultLanguage,
        questionCount: 5,
        difficulty: "Medium",
        format: "single_select",
        timerMinutes: 5,
        includeExplanations: true,
        includeHints: true,
        shuffleQuestions: Boolean(settings.shuffleQuestions),
      shuffleOptions: Boolean(settings.shuffleOptions),
      });
      QuizEngine.startQuiz(quiz);
    } catch (err) {
      Utils.toast(err.message || "Could not generate topic drill.", "error");
    }
  }

  function toggleFullscreen() {
    const entering = !document.body.classList.contains("quiz-focus-mode");
    document.body.classList.toggle("quiz-focus-mode", entering);
    if (!document.__quizFocusListenerAttached) {
      document.addEventListener("fullscreenchange", () => {
        if (!document.fullscreenElement) document.body.classList.remove("quiz-focus-mode");
      });
      document.__quizFocusListenerAttached = true;
    }
    if (entering && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!entering && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function confirmClearHistory() {
    Utils.openModal({
      title: "Clear All Quiz History?",
      bodyHTML:
        "<p>This will permanently delete all past attempt scores and reset your analytics charts.</p>",
      confirmText: "Clear History",
      danger: true,
      onConfirm: () => {
        StorageService.clearHistory();
        renderCurrentView();
        Utils.toast("Quiz history cleared.", "info");
      },
    });
  }

  function confirmResetApp() {
    Utils.openModal({
      title: "Factory Reset QuizForge AI?",
      bodyHTML:
        "<p>This will erase all saved quizzes, attempts, bookmarked questions, and settings from browser storage.</p>",
      confirmText: "Reset Everything",
      danger: true,
      onConfirm: () => {
        StorageService.resetAll();
        SettingsManager.applyTheme("dark");
        SettingsManager.updateApiStatusBadge(false);
        navigate("dashboard");
        Utils.toast("Application reset to factory defaults.", "info");
      },
    });
  }

  return {
    init,
    navigate,
    getCurrentRoute,
    toggleSidebar,
    updateSidebarBadges,
    renderCurrentView,
    viewResult,
    shareResultCard,
    toggleApiKeyVisibility,
    saveApiConfiguration,
    testApiConnection,
    clearSavedApiKey,
    saveGeneralPreferences,
    launchSavedQuiz,
    renameSavedQuiz,
    confirmDeleteQuiz,
    exportSingleQuizJSON,
    importQuizJSON,
    importFullBackup,
    setSavedSearch,
    setSavedSubject,
    setBankFilter,
    setMistakeFilter,
    updateMistakeNote,
    removeMistake,
    bookmarkQuestionFromPractice,
    bookmarkFromResult,
    removeBankItem,
    practiceQuestionBank,
    practiceIncorrect,
    practiceMistake,
    practiceMistakes,
    regenerateQuestionInQuiz,
    startDailyChallenge,
    generateWeakTopicDrill,
    toggleFullscreen,
    confirmClearHistory,
    confirmResetApp,
  };
})();

const PWA = (() => {
  let installPromptEvent = null;

  function init() {
    const installButton = document.getElementById("install-app-button");
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      installPromptEvent = event;
      installButton?.classList.remove("hidden");
      installButton?.classList.add("inline-flex");
    });
    window.addEventListener("appinstalled", () => {
      installPromptEvent = null;
      installButton?.classList.add("hidden");
      installButton?.classList.remove("inline-flex");
    });

    if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
      window.addEventListener(
        "load",
        () => {
          navigator.serviceWorker
            .register("./service-worker.js", { scope: "./" })
            .catch((error) =>
              console.error("QuizForge service worker registration failed:", error),
            );
        },
        { once: true },
      );
    }
  }

  async function install() {
    if (!installPromptEvent) return;
    const promptEvent = installPromptEvent;
    const installButton = document.getElementById("install-app-button");
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted")
        Utils.toast("QuizForge was installed successfully.", "success");
    } catch (error) {
      console.error("QuizForge installation prompt failed:", error);
      Utils.toast("Could not start the QuizForge installation.", "error");
    } finally {
      installPromptEvent = null;
      installButton?.classList.add("hidden");
      installButton?.classList.remove("inline-flex");
    }
  }

  return { init, install };
})();

window.addEventListener("DOMContentLoaded", async () => {
  await StorageService.init();
  App.init();
  PWA.init();
});

/**
 * ============================================================================
 * MODULE 1: utils.js — Shared Helper Functions, Sanitization, Sound & Modals
 * ============================================================================
 */
const Utils = (() => {
  let modalConfirmCallback = null;
  let modalReturnFocus = null;

  function generateId(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
  }

  // Safely escape text to prevent XSS when building templates
  function escapeHTML(str) {
    if (str === null || str === undefined) return "";
    const escaped = String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  // Render explicit line breaks in question text while keeping HTML escaped.
  function escapeHTMLWithLineBreaks(str) {
    return escapeHTML(str).replace(/\\n|\r\n|\r|\n/g, "<br>");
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

  function normalizeSearchText(value) {
    return String(value ?? "").normalize("NFKC").toLocaleLowerCase("hi")
      .replace(/[़ًٌٍَُِّْٰ]/g, "").replace(/[ँं]/g, "n")
      .replace(/[।॥]/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  }
  function transliterateHindi(value) {
    const chars=[...String(value ?? "").normalize("NFKC")];
    const consonants={"क":"k","ख":"kh","ग":"g","घ":"gh","ङ":"ng","च":"ch","छ":"chh","ज":"j","झ":"jh","ञ":"ny","ट":"t","ठ":"th","ड":"d","ढ":"dh","ण":"n","त":"t","थ":"th","द":"d","ध":"dh","न":"n","प":"p","फ":"ph","ब":"b","भ":"bh","म":"m","य":"y","र":"r","ल":"l","व":"v","श":"sh","ष":"sh","स":"s","ह":"h","ड़":"r","ढ़":"rh","क़":"q","ख़":"kh","ग़":"gh","ज़":"z","फ़":"f"};
    const vowels={"अ":"a","आ":"aa","इ":"i","ई":"ee","उ":"u","ऊ":"oo","ऋ":"ri","ए":"e","ऐ":"ai","ओ":"o","औ":"au"};
    const matras={"ा":"a","ि":"i","ी":"ee","ु":"u","ू":"oo","ृ":"ri","े":"e","ै":"ai","ो":"o","ौ":"au","ॅ":"e","ॉ":"o"};
    let out="";
    for(let i=0;i<chars.length;i++){const ch=chars[i];if(consonants[ch]){out+=consonants[ch];const next=chars[i+1];if(matras[next]){out+=matras[next];i++;}else if(next==="्"){i++;}else out+="a";}else if(vowels[ch])out+=vowels[ch];else if(matras[ch])out+=matras[ch];else if(ch==="ं"||ch==="ँ")out+="n";else if(ch==="ः")out+="h";else if(ch!=="़"&&ch!=="्")out+=ch;}
    return normalizeSearchText(out.replace(/a\b/g,""));
  }
  function buildSearchIndex(fields) {
    const source=String(fields ?? "");
    return normalizeSearchText(source)+" "+transliterateHindi(source);
  }
  function searchIndexMatches(query, index) {
    const normalized=normalizeSearchText(query);if(!normalized)return true;
    const latinized=transliterateHindi(query);
    const terms=[...new Set((normalized+" "+latinized).split(/\s+/).filter(Boolean))];
    const haystack=String(index ?? "");
    return terms.every(term=>haystack.includes(term));
  }
  function searchMatches(query, fields) {
    return searchIndexMatches(query,buildSearchIndex(fields));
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
    if (modal.classList.contains("hidden")) modalReturnFocus = document.activeElement;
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
      confirmBtn.onclick = async () => {
        if (confirmBtn.disabled) return;
        if (typeof onConfirm !== "function") {
          closeModal();
          return;
        }
        let result;
        try {
          result = onConfirm();
          if (result && typeof result.then === "function") {
            confirmBtn.disabled = true;
            confirmBtn.classList.add("opacity-70", "cursor-wait");
            confirmBtn.innerHTML = '<span class="inline-flex items-center gap-2"><i data-lucide="loader-circle" class="w-3.5 h-3.5 animate-spin"></i>Processing…</span>';
            if (window.lucide) lucide.createIcons({ nodes: [confirmBtn] });
            result = await result;
          }
          if (result !== false) closeModal();
        } catch (error) {
          console.error("Modal action failed:", error);
          Utils.toast(error.message || "Something went wrong. Please try again.", "error");
        } finally {
          if (document.body.contains(confirmBtn)) {
            confirmBtn.disabled = false;
            confirmBtn.classList.remove("opacity-70", "cursor-wait");
            confirmBtn.textContent = confirmText;
          }
        }
      };
      actionsEl.appendChild(confirmBtn);
    }

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    if (window.lucide) lucide.createIcons({ nodes: [modal] });

    // Keep keyboard users inside the dialog and support the standard Escape key.
    modal.onkeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [...modal.querySelectorAll(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      )].filter((el) => !el.hasAttribute("hidden") && el.getClientRects().length);
      if (!focusable.length) {
        event.preventDefault();
        modal.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const initialFocus = modal.querySelector("#modal-actions button:not(:disabled)") ||
      modal.querySelector("button:not(:disabled)");
    (initialFocus || modal).focus();
  }

  function closeModal() {
    const modal = document.getElementById("custom-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    modal.onkeydown = null;
    const returnTarget = modalReturnFocus;
    modalReturnFocus = null;
    if (returnTarget && typeof returnTarget.focus === "function" && document.contains(returnTarget)) {
      requestAnimationFrame(() => returnTarget.focus());
    }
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
    canvas.width = 1200; canvas.height = 1000;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not create the result image.");
    const round = (x,y,w,h,r) => { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); };
    const score = Math.max(0, Math.min(100, Number(data.score) || 0));
    const accuracy = Math.max(0, Math.min(100, Number(data.accuracy) || 0));
    const rows = Array.isArray(data.leaderboard) ? data.leaderboard.slice(0, 5) : [];
    const correct = Math.max(0, Number(data.correct) || 0);
    const incorrect = Math.max(0, Number(data.incorrect) || 0);
    const skipped = Math.max(0, Number(data.skipped) || 0);
    const total = Math.max(1, correct + incorrect + skipped);
    const bg = ctx.createLinearGradient(0,0,1200,1000);
    bg.addColorStop(0,"#111827"); bg.addColorStop(1,"#312e81");
    ctx.fillStyle=bg; round(0,0,1200,1000,38); ctx.fill();
    ctx.fillStyle="#1e1b4b"; round(34,34,1132,932,30); ctx.fill();
    ctx.strokeStyle="rgba(196,181,253,.55)"; ctx.lineWidth=3; round(34,34,1132,932,30); ctx.stroke();
    ctx.fillStyle="#a7f3d0"; round(78,72,300,46,14); ctx.fill();
    ctx.fillStyle="#10251f"; ctx.font="800 20px Arial"; ctx.fillText("QUIZLY  /  RESULT REPORT",98,102);
    ctx.fillStyle="#ffffff"; ctx.font="800 48px Arial"; ctx.fillText(String(data.title||"Quiz completed").slice(0,42),78,190,1030);
    ctx.fillStyle="#cbd5e1"; ctx.font="22px Arial";
    ctx.fillText([data.subtitle,data.date].filter(Boolean).join("  •  ").slice(0,100),80,230,1030);

    ctx.fillStyle="#f8fafc"; round(78,270,1044,250,24); ctx.fill();
    ctx.fillStyle="#64748b"; ctx.font="800 17px Arial"; ctx.fillText(rows.length?"FINAL PERFORMANCE":"YOUR ASSESSMENT SCORE",112,316);
    ctx.fillStyle="#312e81"; ctx.font="900 92px Arial"; ctx.fillText(score+"%",108,420);
    ctx.fillStyle="#64748b"; ctx.font="20px Arial"; ctx.fillText("Overall score",114,460);
    ctx.fillStyle="#e2e8f0"; round(520,330,550,22,11); ctx.fill();
    ctx.fillStyle="#6366f1"; round(520,330,550*score/100,22,11); ctx.fill();
    const metrics=rows.length
      ? [["ACCURACY",accuracy+"%"],["QUESTIONS",String(data.questionCount??"—")],["PLAYERS",String(data.playerCount??rows.length)],["TIME",String(data.time||"—")]]
      : [["ACCURACY",accuracy+"%"],["CORRECT",String(correct)],["INCORRECT",String(incorrect)],["TIME",String(data.time||"—")]];
    metrics.forEach((m,i)=>{
      const x=520+(i%2)*280, y=390+Math.floor(i/2)*66;
      ctx.fillStyle="#475569";ctx.font="700 14px Arial";ctx.fillText(m[0],x,y);
      ctx.fillStyle="#0f172a";ctx.font="800 27px Arial";ctx.fillText(m[1].slice(0,16),x,y+30,245);
    });

    if(rows.length){
      ctx.fillStyle="#fff";ctx.font="800 25px Arial";ctx.fillText("FINAL STANDINGS",82,590);
      rows.forEach((p,i)=>{
        const y=640+i*62,pct=Math.max(0,Math.min(100,Number(p.score)||0));
        ctx.fillStyle=i===0?"#fef3c7":"#f8fafc";round(82,y-30,1036,48,13);ctx.fill();
        ctx.fillStyle="#0f172a";ctx.font="800 19px Arial";ctx.fillText((i+1)+". "+String(p.name||"Player").slice(0,22),102,y+1,250);
        ctx.fillStyle="#e2e8f0";round(390,y-12,500,14,7);ctx.fill();
        ctx.fillStyle=i===0?"#7c3aed":"#0ea5e9";round(390,y-12,500*pct/100,14,7);ctx.fill();
        ctx.textAlign="right";ctx.fillStyle="#0f172a";ctx.font="800 18px Arial";ctx.fillText(pct+"%",1090,y+1);ctx.textAlign="left";
      });
    } else {
      ctx.fillStyle="#fff";ctx.font="800 25px Arial";ctx.fillText("ANSWER BREAKDOWN",82,590);
      const parts=[["Correct",correct,"#34d399"],["Incorrect",incorrect,"#fb7185"],["Skipped",skipped,"#fbbf24"]];
      let x=82;
      parts.forEach(([label,value,color])=>{
        const width=1036*value/total;
        if(width>0){ctx.fillStyle=color;round(x,620,width,24,8);ctx.fill();x+=width;}
      });
      parts.forEach((part,i)=>{
        const x=92+i*350;
        ctx.fillStyle=part[2];round(x,690,22,22,7);ctx.fill();
        ctx.fillStyle="#fff";ctx.font="700 18px Arial";ctx.fillText(part[0],x+34,708);
        ctx.font="900 34px Arial";ctx.fillText(String(part[1]),x+34,755);
      });
      ctx.fillStyle="#cbd5e1";ctx.font="18px Arial";ctx.fillText("Keep reviewing mistakes and build consistency with every attempt.",84,850,1000);
    }
    ctx.fillStyle="#a7f3d0";ctx.font="800 18px Arial";ctx.fillText("PRACTICE SMARTER. IMPROVE EVERY DAY.",82,930);
    ctx.textAlign="right";ctx.fillStyle="#c4b5fd";ctx.font="17px Arial";ctx.fillText("ranjan-builds.github.io/QuizForge",1115,930);ctx.textAlign="left";
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not export the result image.")),"image/png"));
  }

  async function shareResultCard(data, filename="quizly-result.png", forceDownload=false) {
    const blob=await createResultCardBlob(data);
    const file=new File([blob],filename,{type:"image/png"});
    if(!forceDownload && navigator.share && navigator.canShare?.({files:[file]})) {
      await navigator.share({title:data.title||"quizly Result",text:"My quizly result",files:[file]});
      return "shared";
    }
    const url=URL.createObjectURL(blob);const link=document.createElement("a");
    link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);return "downloaded";
  }

  return {
    generateId,
    escapeHTML,
    escapeHTMLWithLineBreaks,
    createResultCardBlob,
    shareResultCard,
    formatDuration,
    formatDate,
    shuffleArray,
    normalizeSearchText,
    transliterateHindi,
    searchMatches,
    buildSearchIndex,
    searchIndexMatches,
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
  let storageUnavailableNotified = false;

  const KEYS = {
    SETTINGS: "quizforge_settings_v1",
    QUIZZES: "quizforge_saved_quizzes_v1",
    ATTEMPTS: "quizforge_attempts_v1",
    BANK: "quizforge_question_bank_v1",
    MISTAKES: "quizforge_mistakes_v1",
    MISTAKE_HISTORY_MIGRATED: "quizforge_mistake_history_migrated_v1",
    ACTIVE_SESSION: "quizforge_active_session_v1",
    ACTIVE_SESSION_QUIZ: "quizforge_active_session_quiz_v1",
    CORRUPTED_QUIZZES: "quizforge_corrupted_quizzes_v1",
  };

  const DEFAULT_SETTINGS = {
    theme: "light",
    defaultTimerMinutes: 10,
    negativeMarking: false,
    negativeMarkValue: 0.25,
    soundEffects: false,
    instantFeedback: true,
    shuffleQuestions: false,
    shuffleOptions: false,
    maxRoomParticipants: 10,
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
        Utils.toast("Could not save data. Local storage may be full or blocked.", "error");
        return false;
      }
    }
    if (!database) {
      if (!storageUnavailableNotified) {
        storageUnavailableNotified = true;
        Utils.toast("Browser storage is unavailable. Changes will be lost when you close this page.", "error");
      }
      return false;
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
      try { localStorage.removeItem(key); }
      catch (error) { console.error("Local storage delete error:", error); }
      return;
    }
    if (!database) return;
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
    let legacyStorage;
    try { legacyStorage = window.localStorage; }
    catch (error) {
      console.warn("Legacy local storage is unavailable; skipping migration.", error);
      return;
    }
    const migration = [];
    for (const key of Object.values(KEYS)) {
      if (cache.has(key)) continue;
      try {
        const raw = legacyStorage.getItem(key);
        if (raw !== null) migration.push({ key, value: JSON.parse(raw) });
      } catch (error) {
        console.warn(`Could not read legacy storage key ${key}:`, error);
      }
    }
    if (!migration.length) return;
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    migration.forEach(({ key, value }) => {
      cache.set(key, value);
      store.put(value, key);
    });
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    migration.forEach(({ key }) => {
      try { legacyStorage.removeItem(key); }
      catch (error) { console.warn(`Could not remove migrated key ${key}:`, error); }
    });
  }

  function removeLegacyAISettings() {
    const saved = read(KEYS.SETTINGS, {});
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
    const cleaned = { ...saved };
    const hadLegacySettings = ["apiKey", "proxyUrl", "model"].some((key) =>
      Object.prototype.hasOwnProperty.call(cleaned, key),
    );
    if (!hadLegacySettings) return;
    delete cleaned.apiKey;
    delete cleaned.proxyUrl;
    delete cleaned.model;
    write(KEYS.SETTINGS, cleaned);
  }

  async function init() {
    try {
      database = await openDatabase();
      await loadDatabaseValues();
    } catch (error) {
      console.error("IndexedDB initialization failed:", error);
      database = null;
      try {
        const fallbackStorage = window.localStorage;
        usingFallbackStorage = true;
        Object.values(KEYS).forEach((key) => {
          const raw = fallbackStorage.getItem(key);
          if (raw === null) return;
          try { cache.set(key, JSON.parse(raw)); }
          catch (parseError) { console.error(`Could not read ${key}:`, parseError); }
        });
        Utils.toast("IndexedDB is unavailable. Using local storage as a fallback.", "warning");
      } catch (fallbackError) {
        usingFallbackStorage = false;
        storageUnavailableNotified = true;
        console.error("Browser storage is unavailable:", fallbackError);
        Utils.toast("Browser storage is unavailable. Quiz progress cannot be saved.", "error");
      }
    }
    if (database) {
      try { await migrateLegacyStorage(); }
      catch (error) {
        console.error("Legacy storage migration failed:", error);
        Utils.toast("Some older data could not be migrated.", "warning");
      }
    }
    removeLegacyAISettings();
  }

  // Settings
  function getSettings() {
    const settings = { ...DEFAULT_SETTINGS, ...(read(KEYS.SETTINGS, {}) || {}) };
    delete settings.apiKey;
    delete settings.proxyUrl;
    delete settings.model;
    delete settings.defaultLanguage;
    delete settings.defaultQuestionCount;
    delete settings.defaultDifficulty;
    return settings;
  }

  function saveSettings(partial) {
    const updated = { ...getSettings(), ...partial };
    delete updated.apiKey;
    delete updated.proxyUrl;
    delete updated.model;
    delete updated.defaultLanguage;
    delete updated.defaultQuestionCount;
    delete updated.defaultDifficulty;
    write(KEYS.SETTINGS, updated);
    return updated;
  }

  // Saved Quizzes
  function inspectQuizRecord(quiz) {
    if (!quiz || typeof quiz !== "object" || Array.isArray(quiz)) return "Quiz record is not an object.";
    if (typeof quiz.title !== "string" || !quiz.title.trim()) return "Quiz title is missing.";
    if (!Array.isArray(quiz.questions) || !quiz.questions.length) return "Questions array is missing or empty.";
    for (let index=0; index<quiz.questions.length; index++) {
      const question=quiz.questions[index];
      if (!question || typeof question !== "object" || typeof question.question !== "string" || !question.question.trim()) return `Question ${index+1} is missing valid question text.`;
      if(question.type==="assertion_reason"&&(!String(question.assertion||"").trim()||!String(question.reason||"").trim()||!Array.isArray(question.options)||question.options.length!==4||!Number.isInteger(Number(question.correctAnswer))||Number(question.correctAnswer)<0||Number(question.correctAnswer)>3))return `Question ${index+1} has invalid Assertion & Reason data.`;
      if(question.type==="multi_select"&&(!Array.isArray(question.options)||question.options.length<2||!Array.isArray(question.correctAnswers)||!question.correctAnswers.length||question.correctAnswers.some(x=>!Number.isInteger(x)||x<0||x>=question.options.length)))return `Question ${index+1} has invalid Multi Select data.`;
      if(question.type==="matching"&&(!Array.isArray(question.pairs)||question.pairs.length<2||!Array.isArray(question.correctMapping)||question.correctMapping.length!==question.pairs.length||question.correctMapping.some(x=>!Number.isInteger(x)||x<0||x>=question.pairs.length)))return `Question ${index+1} has invalid Match Following data.`;
      if (question.options !== undefined && (!Array.isArray(question.options) || question.options.length<2)) return `Question ${index+1} has an invalid options array.`;
      if (Array.isArray(question.options) && question.options.some(option => typeof option !== "string" && (!option || typeof option !== "object" || typeof (option.label ?? option.text ?? option.value) !== "string"))) return `Question ${index+1} contains a malformed answer option.`;
    }
    return "";
  }
  function getCorruptedQuizzes(){return read(KEYS.CORRUPTED_QUIZZES,[]);}
  function getQuizzes() {
    const raw=read(KEYS.QUIZZES,[]);
    if(!Array.isArray(raw)){const existing=getCorruptedQuizzes();if(!existing.some(item=>item.id==="collection"))write(KEYS.CORRUPTED_QUIZZES,[...existing,{id:"collection",title:"Saved quiz collection",reason:"Saved quiz collection is not an array.",detectedAt:new Date().toISOString(),raw}]);return [];}
    const valid=[],bad=[];
    raw.forEach((quiz,index)=>{const reason=inspectQuizRecord(quiz);if(!reason)valid.push(quiz);else bad.push({id:quiz?.id||`corrupt-${index}`,title:quiz?.title||`Quiz record ${index+1}`,reason,detectedAt:new Date().toISOString(),raw:quiz});});
    if(bad.length){const old=getCorruptedQuizzes(),known=new Set(old.map(item=>item.id));write(KEYS.CORRUPTED_QUIZZES,[...old,...bad.filter(item=>!known.has(item.id))]);write(KEYS.QUIZZES,valid);console.warn("[QuizForge] Corrupted saved quiz records quarantined.",bad);}
    return valid;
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
                quizId: attempt.quizId,
                sourceQuizId: attempt.quizId,
                sourceQuizTitle: attempt.quizTitle,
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
      existing.sourceQuizId = meta.sourceQuizId || meta.quizId || existing.sourceQuizId || "";
      existing.sourceQuizTitle = meta.sourceQuizTitle || meta.quizTitle || existing.sourceQuizTitle || existing.quizTitle;
      existing.language = meta.language || existing.language;
    } else {
      mistakes.unshift({
        mistakeId: Utils.generateId("mistake"),
        question,
        subject,
        quizTitle: meta.quizTitle || "Quiz practice",
        sourceQuizId: meta.sourceQuizId || meta.quizId || "",
        sourceQuizTitle: meta.sourceQuizTitle || meta.quizTitle || "Quiz practice",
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
      settings: getSettings(),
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
      saveSettings(payload.settings);
    }
    App.updateSidebarBadges();
  }

  function clearHistory() {
    write(KEYS.ATTEMPTS, []);
  }

  function resetAll() {
    cache.clear();
    Object.values(KEYS).forEach(removePersisted);
    App.updateSidebarBadges();
  }

  return {
    init,
    getSettings,
    saveSettings,
    getQuizzes,
    getCorruptedQuizzes,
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
 * MODULE 3: quiz-utils.js - Question Ordering Helpers
 * ============================================================================
 */
const QuizUtils = (() => {
  function prepareQuestions(questions, config) {
    let prepared = [...questions];
    if (config.shuffleQuestions) {
      prepared = Utils.shuffleArray(prepared).map((q, i) => ({ ...q, id: i + 1 }));
    }
    if (config.shuffleOptions) {
      prepared = prepared.map((q) => {
        if (q.type === "single_select" || q.type === "true_false" || q.type === "assertion_reason") {
          const correctVal = q.options[q.correctAnswer];
          const newOpts = Utils.shuffleArray(q.options);
          return { ...q, options: newOpts, correctAnswer: newOpts.indexOf(correctVal) };
        }
        if (q.type === "multi_select") {
          const correctVals = q.correctAnswers.map((idx) => q.options[idx]);
          const newOpts = Utils.shuffleArray(q.options);
          const newAns = correctVals.map((value) => newOpts.indexOf(value)).sort((a, b) => a - b);
          return { ...q, options: newOpts, correctAnswers: newAns };
        }
        if (q.type === "matching") {
          const pairs = Array.isArray(q.pairs) ? q.pairs : [];
          const baseRight = pairs.map(pair => String(pair?.right ?? ""));
          const originalMapping = Array.isArray(q.correctMapping) && q.correctMapping.length === pairs.length
            ? q.correctMapping.map(Number)
            : pairs.map((_, index) => index);
          const newRight = config.shuffleOptions ? Utils.shuffleArray(baseRight) : [...baseRight];
          const newMapping = originalMapping.map(oldIndex => newRight.indexOf(baseRight[oldIndex]));
          return { ...q, pairs, shuffledRight: newRight, correctMapping: newMapping };
        }
        return q;
      });
    }
    return prepared;
  }
  return { prepareQuestions };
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

  async function buildRandomQuiz(count = 20) {
    const requested = Math.max(1, Math.min(100, Math.floor(Number(count) || 20)));
    try {
      if (typeof PreloadedQuestions === "undefined") throw new Error("Test Series library is unavailable.");
      let sets = PreloadedQuestions.getQuizSets().filter(file => file.metadataLoaded !== false && !file.corrupt);
      if (!sets.length) {
        await PreloadedQuestions.sync();
        sets = PreloadedQuestions.getQuizSets().filter(file => file.metadataLoaded !== false && !file.corrupt);
      }
      if (!sets.length) throw new Error("No Test Series are available. Refresh the Test Series library and try again.");
      const loaded = [];
      let cursor = 0;
      const workers = Array.from({ length: Math.min(5, sets.length) }, async () => {
        while (cursor < sets.length) {
          const file = sets[cursor++];
          try { const quiz = await PreloadedQuestions.loadQuiz(file.path); if (Array.isArray(quiz.questions)) loaded.push({ file, quiz }); }
          catch (error) { console.warn("Random quiz skipped an unavailable Test Series:", file.path, error); }
        }
      });
      await Promise.all(workers);
      const candidates = [];
      loaded.forEach(({ file, quiz }) => {
        quiz.questions.forEach(question => {
          if (!question || typeof question.question !== "string" || !question.question.trim()) return;
          const topic = String(question.topic || question.subtopic || question.chapter || quiz.topic || quiz.subtopic || quiz.chapter || quiz.subject || quiz.category || file.folder || file.name || "General").trim();
          candidates.push({ question: JSON.parse(JSON.stringify(question)), topic, sourceTitle: quiz.title || quiz.name || file.name });
        });
      });
      const shuffled = Utils.shuffleArray(candidates);
      const seenTopics = new Set();
      const selected = [];
      for (const item of shuffled) {
        const topicKey = Utils.normalizeSearchText(item.topic);
        if (!topicKey || seenTopics.has(topicKey)) continue;
        seenTopics.add(topicKey);
        selected.push(item);
        if (selected.length >= requested) break;
      }
      if (!selected.length) throw new Error("No usable questions were found in the Test Series library.");
      const quiz = {
        id: Utils.generateId("random_mix"),
        title: "Random Mixed Quiz",
        subject: "Mixed Topics",
        difficulty: "Mixed",
        config: { timerMinutes: StorageService.getSettings().defaultTimerMinutes || 10 },
        questions: selected.map(({ question, topic, sourceTitle }, index) => ({
          ...question,
          id: question.id || `random_${index + 1}`,
          topic: question.topic || topic,
          sourceTestSeries: sourceTitle,
        })),
        randomMixed: true,
        randomTopics: selected.map(item => item.topic),
      };
      if (selected.length < requested) quiz.randomCountNotice = "Only " + selected.length + " unique topics were available.";
      return quiz;
    } catch (error) {
      console.error("Could not build random quiz:", error);
      throw error;
    }
  }

  async function startRandomPractice(count = 20) {
    try {
      const quiz = await buildRandomQuiz(count);
      if (quiz.randomCountNotice) Utils.toast(quiz.randomCountNotice + " The quiz was shortened.", "info");
      startQuiz(quiz);
    } catch (error) { Utils.toast(error.message || "Could not create a random quiz.", "error"); }
  }

  function startQuiz(quiz, options = {}) {
    const settings = StorageService.getSettings();
    const timerMinutes =
      options.timerMinutes !== undefined
        ? options.timerMinutes
        : (quiz.config?.timerMinutes ?? settings.defaultTimerMinutes);
    const totalSeconds = Math.max(0, Number(timerMinutes) * 60);
    quiz = {
      ...quiz,
      questions: QuizUtils.prepareQuestions(quiz.questions, {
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
      negativeMarkValue: Number.isFinite(Number(quiz.config?.negativeMarkValue)) ? Number(quiz.config.negativeMarkValue) : (settings.negativeMarkValue || 0.25),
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
    if (!state || state.isSubmitting || !Number.isInteger(index)) return;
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
    // Instant feedback commits the first single-select choice for this question.
    if (state.instantFeedback && state.instantChecked?.[state.currentIndex]) return;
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

  function setMatchingSelection(side, index) {
    if (!state || state.isPaused) return;
    const question = state.quiz.questions[state.currentIndex];
    const pairCount = Array.isArray(question?.pairs) ? question.pairs.length : 0;
    if (!pairCount || !Number.isInteger(index) || index < 0 || index >= pairCount) return;

    if (side === "left") {
      state.pendingMatchingLeftIndex = index;
      App.renderCurrentView();
      return;
    }
    if (side !== "right" || !Number.isInteger(state.pendingMatchingLeftIndex)) return;

    const leftIndex = state.pendingMatchingLeftIndex;
    const current = Array.isArray(state.answers[state.currentIndex])
      ? [...state.answers[state.currentIndex]]
      : new Array(pairCount).fill(null);
    const previousRight = current[leftIndex];
    const occupiedLeft = current.findIndex((value, idx) => idx !== leftIndex && Number(value) === index);
    current[leftIndex] = index;
    if (occupiedLeft >= 0) current[occupiedLeft] = previousRight ?? null;

    state.answers[state.currentIndex] = current;
    state.pendingMatchingLeftIndex = null;
    if (state.instantFeedback && current.every(value => value !== null && value !== undefined)) {
      state.instantChecked[state.currentIndex] = true;
    }
    recordInstantMistake(state.currentIndex);
    Utils.playSound("click");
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
      quizId: state.quiz.id,
      sourceQuizId: state.quiz.id,
      sourceQuizTitle: state.quiz.title,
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
          quizId: result.quizId,
          sourceQuizId: result.quizId,
          sourceQuizTitle: result.quizTitle,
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
      if (e.key.startsWith("Arrow")) e.preventDefault();
      goToQuestion(state.currentIndex + 1);
    } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") {
      if (e.key.startsWith("Arrow")) e.preventDefault();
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
    startRandomPractice,
    buildRandomQuiz,
    resumeActiveSession,
    togglePause,
    goToQuestion,
    isAnswered,
    selectSingleAnswer,
    toggleMultiAnswer,
    setFillBlankAnswer,
    setMatchingSelection,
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
  let visitedQuestions = {};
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
  let peerOpenTimer = null;
  let guestReconnectAttempts = 0;
  let signalingReconnectAttempts = 0;
  let textAnswerTimer = null;
  let pendingTextAnswer = null;
  let hostQuizMode = "preloaded";
  let multiplayerReviewFilter = "all";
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
  let hostPreloadedBatchFilter = "ALL";
  let preloadedCatalogSyncStarted = false;
  let rematchDialogOpen = false;
  let rematchSelectedPath = "";
  let pendingHostRematch = null;
  let pendingGuestRematch = null;
  let roomLocked = false;
  let roomMaxParticipants = 10;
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
  const PEER_CONNECTION_TIMEOUT = 20000;
  const ROOM_HANDSHAKE_TIMEOUT = 60000;
  const MAX_RECONNECT_DELAY = 15000;
  const TRANSIENT_PEER_ERRORS = new Set(["network", "server-error", "socket-error", "socket-closed", "disconnected"]);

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
          // Guests need the left prompts and the right-side choices, but never the answer mapping.
          safeQuestion.pairs = question.pairs.map(pair => ({ left: pair?.left ?? "" }));
          const shuffledRight = Array.isArray(question.shuffledRight) && question.shuffledRight.length === question.pairs.length
            ? question.shuffledRight
            : question.pairs.map(pair => pair?.right ?? "");
          safeQuestion.shuffledRight = shuffledRight.map(item =>
            typeof item === "string" ? item : item?.label ?? item?.text ?? item?.value ?? ""
          );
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
    clearTimeout(peerOpenTimer);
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
    visitedQuestions = {};
    leaderboard = [];
    reactionFeed = [];
    reactionTimers = new Map();
    lastReactionAt = 0;
    endBroadcastTimer = null;
    endBroadcastAttempts = 0;
    endedAcknowledgements = new Set();
    rematchDialogOpen = false;
    pendingHostRematch = null;
    pendingGuestRematch = null;
    roomLocked = false; roomMaxParticipants = 10; isPaused = false; pausedRemainingMs = 0;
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
      if (document.visibilityState === "hidden") {
        heartbeatLastPongAt = Date.now();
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
      if (peer !== peerInstance || (status === "ended" && !pendingGuestRematch)) return;
      // Signaling and WebRTC data channels are separate; preserve a live room.
      setNetworkState(hasActiveRoomConnection() ? "connected" : "reconnecting");
      retrySignaling(peerInstance);
    });
    peerInstance.on("open", () => {
      if (peer !== peerInstance) return;
      clearTimeout(peerOpenTimer);
      peerOpenTimer = null;
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
      signalingReconnectAttempts = 0;
      if (role === "guest" && (status !== "ended" || pendingGuestRematch)) {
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
    const delay = Math.min(1000 * (2 ** Math.min(signalingReconnectAttempts, 4)), MAX_RECONNECT_DELAY) + Math.floor(Math.random() * 500);
    signalingReconnectAttempts += 1;
    setNetworkState(hasActiveRoomConnection() ? "connected" : "reconnecting");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (peer !== peerInstance || peerInstance.destroyed || !peerInstance.disconnected) return;
      try {
        peerInstance.reconnect();
        if (peerInstance.disconnected) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            if (peer === peerInstance && peerInstance.disconnected) retrySignaling(peerInstance);
          }, MAX_RECONNECT_DELAY + 1000);
        }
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
    clearTimeout(peerOpenTimer);
    peerOpenTimer = setTimeout(() => {
      if (peer !== instance || instance.open || instance.destroyed) return;
      setNetworkState("failed");
    }, PEER_CONNECTION_TIMEOUT);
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
          try { failedConnection.close(); } catch (_) {}
        }
        scheduleGuestReconnect();
      } else if (TRANSIENT_PEER_ERRORS.has(error.type)) {
        setNetworkState(hasActiveRoomConnection() ? "connected" : "reconnecting");
        if (instance.disconnected) retrySignaling(instance);
        if (role === "guest" && !connection?.open) scheduleGuestReconnect();
      } else {
        Utils.toast(error.message || "The multiplayer connection failed.", "error");
      }
    });
    return instance;
  }

  function restartPeerConnection() {
    const previousPeer = peer;
    peer = null;
    clearTimeout(peerOpenTimer);
    peerOpenTimer = null;
    if (previousPeer && !previousPeer.destroyed) previousPeer.destroy();
    try {
      const peerId = role === "host" ? `${PEER_PREFIX}${roomCode.toLowerCase()}` : undefined;
      const instance = createPeer(peerId);
      if (role === "host") {
        instance.on("connection", hostConnection);
        instance.once("error", (error) => {
          if (peer !== instance || error.type !== "unavailable-id") return;
          reset();
          App.renderCurrentView();
        });
      }
    } catch (error) {
      setNetworkState("failed");
      Utils.toast(error.message || "Could not restart the multiplayer connection.", "error");
    }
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
    canonicalQuiz.questions = QuizUtils.prepareQuestions(canonicalQuiz.questions, {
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
    roomMaxParticipants = Math.max(2, Math.min(50, Number(StorageService.getSettings().maxRoomParticipants) || 10));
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
    const maxSteps = 2;
    const next = Math.max(1, Math.min(maxSteps, Number(step) || 1));
    if (next >= 2 && hostQuizMode === "preloaded" && !TestSeriesAccess.isOwner()) return;
    if (
      (TestSeriesAccess.isOwner() && next === 3) ||
      (!TestSeriesAccess.isOwner() && next === 2)
    ) {
      const selected = hostQuizMode === "random" ? true : (hostQuizMode === "preloaded" ? hostSelectedPreloadedPath : hostSelectedSavedQuizId);
      if (!selected) { Utils.toast("Select a quiz before continuing.", "warning"); return; }
    }
    hostSetupStep = next;
    App.renderCurrentView();
  }

  function setHostQuizMode(mode) {
    if (mode === "preloaded" && !TestSeriesAccess.isOwner()) { Utils.toast("Test Series is available only to the owner.", "warning"); return; }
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

  function hostTestSeries(path) {
    if (!TestSeriesAccess.isOwner()) { Utils.toast("Test Series is private.", "warning"); return; }
    if (!path) { Utils.toast("Choose a Test Series first.", "warning"); return; }
    hostQuizMode = "preloaded"; hostSelectedPreloadedPath = path; hostSetupStep = 2;
    App.navigate("multiplayer"); App.renderCurrentView();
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
    const text = "quizly Multiplayer Results — " + (canonicalQuiz?.title || "Quiz") + "\n" + leaderboard.slice(0, 5).map((p) => p.rank + ". " + p.name + " — " + p.score + "%").join("\n");
    if (navigator.share) navigator.share({ title: "quizly Results", text }).catch((e) => { if (e.name !== "AbortError") copyToClipboard(text, "Results copied.", "Could not share results."); });
    else copyToClipboard(text, "Results copied.", "Could not copy results.");
  }

  async function shareResultsCard(forceDownload = false) {
    if (status !== "ended" || !leaderboard.length) return;
    try {
      const winner = leaderboard[0] || {};
      const roundSeconds = startAt ? Math.max(0, Math.ceil((Date.now() - startAt) / 1000)) : null;
      const mode = await Utils.shareResultCard({
        title: canonicalQuiz?.title || "quizly Multiplayer",
        subtitle: [canonicalQuiz?.subject || "General", canonicalQuiz?.difficulty || "Mixed", roomCode ? "Room " + roomCode : ""].filter(Boolean).join(" · "),
        date: new Date().toLocaleString(),
        score: winner.score || 0,
        accuracy: winner.accuracy || 0,
        questionCount: canonicalQuiz?.questions?.length || 0,
        playerCount: leaderboard.length,
        time: roundSeconds === null ? "—" : Utils.formatDuration(roundSeconds),
        leaderboard: leaderboard.slice(0, 5),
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
    hostQuizMode = StorageService.getQuizzes().length ? "saved" : (TestSeriesAccess.isOwner() && PreloadedQuestions.getQuizSets().length ? "preloaded" : "saved");
    rematchSelectedPath = "";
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
    visitedQuestions = { 0: true };
    leaderboard = progressLeaderboard();
    hostConnections.forEach((id, conn) => {
      if (!id || !conn.open) return;
      if (pendingHostRematch && !pendingHostRematch.acceptedIds.has(id)) return;
      const startMessage = {
        type: "start", remainingMs: deadlineAt - Date.now(), durationMs, leaderboard,
        ...(roomQuizReference ? { questionOrder: roomQuestionOrder } : {}),
        ...(pendingHostRematch ? { ...(roomQuizReference ? { quizRef: roomQuizReference } : { quiz: publicQuiz }), rematchId: pendingHostRematch.id } : {}),
      };
      void sendRoomMessage(conn, startMessage);
    });
    if (pendingHostRematch) pendingHostRematch = null;
    startTimerDisplay();
    App.renderCurrentView();
  }

  function startRematch(quiz, quizReference = null) {
    if (role !== "host" || status !== "ended" || !quiz?.questions?.length) {
      Utils.toast("Choose a valid quiz to start a rematch.", "warning"); return;
    }
    if (pendingHostRematch) { Utils.toast("A rematch invitation is already awaiting responses.", "warning"); return; }
    const settings = StorageService.getSettings();
    const nextQuiz = JSON.parse(JSON.stringify(quiz));
    if (!quizReference && JSON.stringify(stripAnswers(nextQuiz)).length > 32 * 1024) {
      Utils.toast("This quiz is too large to send directly. Select its GitHub Test Series version so players can fetch it by quiz ID.", "warning");
      return;
    }
    nextQuiz.questions = QuizUtils.prepareQuestions(nextQuiz.questions, { shuffleQuestions: false, shuffleOptions: Boolean(settings.shuffleOptions) });
    const eligible = [...hostConnections].filter(([conn, id]) => id && conn.open && players.get(id) && !players.get(id).isSpectator);
    const rematchId = Utils.generateId("rematch");
    pendingHostRematch = { id: rematchId, quiz: nextQuiz, quizReference, fingerprint: quizContentFingerprint(quiz), optionOrders: buildOptionOrders(quiz.questions, nextQuiz.questions), acceptedIds: new Set(), respondedIds: new Set(), expectedIds: new Set(eligible.map(([, id]) => id)) };
    clearInterval(endBroadcastTimer); endBroadcastTimer = null;
    rematchDialogOpen = false;
    eligible.forEach(([conn]) => {
      void sendRoomMessage(conn, { type: "rematch_offer", rematchId, quizTitle: nextQuiz.title || "Untitled quiz", hostName: playerName, roomCode, questionCount: nextQuiz.questions.length });
    });
    if (!eligible.length) commitPendingHostRematch();
    App.renderCurrentView();
    Utils.toast(eligible.length ? "Rematch invitation sent. Waiting for players to respond." : "Starting rematch.", "info");
  }

  function commitPendingHostRematch() {
    const pending = pendingHostRematch;
    if (!pending || role !== "host") return;
    canonicalQuiz = pending.quiz;
    const settings = StorageService.getSettings();
    shuffleQuestions = Boolean(settings.shuffleQuestions);
    roomQuizReference = pending.quizReference ? {
      kind: "github-test-series", quizId: String(canonicalQuiz.id || ""),
      path: String(pending.quizReference.path || ""), fingerprint: pending.fingerprint,
      questionCount: canonicalQuiz.questions.length,
      optionOrders: pending.optionOrders,
    } : null;
    roomQuestionOrder = null; roomQuestionOrderApplied = false;
    publicQuiz = stripAnswers(canonicalQuiz); answers = {}; completionMs = null; gameIndex = 0;
    visitedQuestions = {}; reactionFeed = []; leaderboard = []; endedAcknowledgements = new Set();
    reactionTimers.forEach((timer) => clearTimeout(timer)); reactionTimers.clear();
    isPaused = false; pausedRemainingMs = 0; countdownCount = null; clearInterval(countdownTimer); countdownTimer = null;
    clearInterval(endBroadcastTimer); endBroadcastTimer = null;
    pending.expectedIds.forEach((id) => {
      const player = players.get(id); if (!player) return;
      player.answers = {}; player.completionMs = null; player.lastReactionAt = 0;
    });
    status = "lobby";
    beginCurrentQuiz();
    Utils.toast("Rematch started with the players who accepted.", "success");
  }

  function respondToRematch(id, accepted) {
    if (role !== "host" || !pendingHostRematch || !pendingHostRematch.expectedIds.has(id)) return;
    pendingHostRematch.respondedIds.add(id);
    if (accepted) pendingHostRematch.acceptedIds.add(id);
    if ([...pendingHostRematch.expectedIds].every((playerId) => pendingHostRematch.respondedIds.has(playerId))) {
      if (!pendingHostRematch.acceptedIds.size) { pendingHostRematch = null; Utils.toast("No players accepted the rematch.", "info"); App.renderCurrentView(); return; }
      commitPendingHostRematch();
    }
  }
  function filterRematchTestSeries(query) {
    const term = String(query || "").trim().toLowerCase();
    const options = [...document.querySelectorAll("#multiplayer-rematch-results .rematch-series-option")];
    let visible = 0;
    options.forEach((option) => {
      const match = !term || String(option.dataset.searchText || option.textContent).toLowerCase().includes(term);
      option.hidden = !match;
      if (match) visible++;
    });
    const empty = document.getElementById("multiplayer-rematch-search-empty");
    if (empty) empty.classList.toggle("hidden", visible > 0);
  }

  function selectRematchTestSeries(path) {
    const entry = PreloadedQuestions.getQuizSets().find((item) => item.path === path);
    if (!entry) return;
    rematchSelectedPath = path;
    document.querySelectorAll("#multiplayer-rematch-results .rematch-series-option").forEach((option) => {
      const selected = option.dataset.rematchPath === path;
      option.setAttribute("aria-pressed", String(selected));
      option.classList.toggle("border-emerald-500", selected);
      option.classList.toggle("bg-emerald-500/10", selected);
      option.querySelector("[data-lucide]")?.setAttribute("data-lucide", selected ? "check-circle-2" : "circle");
    });
    const start = document.getElementById("multiplayer-rematch-start");
    if (start) start.disabled = false;
    if (window.lucide) lucide.createIcons();
  }

  async function startPreloadedRematch() {
    const path = rematchSelectedPath;
    if (!path) { Utils.toast("Manually select a Test Series for the rematch.", "warning"); return; }
    try { const quiz = await PreloadedQuestions.loadQuiz(path); startRematch(quiz, { path }); }
    catch (error) { console.error("Could not load preloaded rematch:", error); Utils.toast(error.message || "Could not load this preloaded quiz.", "error"); }
  }

  function startSavedRematch() {
    const quizId = document.getElementById("multiplayer-rematch-quiz")?.value;
    const quiz = StorageService.getQuizzes().find((item) => item.id === quizId);
    if (!quiz) {
      Utils.toast("Choose a saved quiz for the rematch.", "warning");
      return;
    }
    const sharedSet = PreloadedQuestions.getQuizSets().find((item) => String(item.id) === String(quiz.id));
    startRematch(quiz, sharedSet ? { path: sharedSet.path } : null);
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
    if (role !== "guest" || (status === "ended" && !pendingGuestRematch)) return;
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
      if (connection !== nextConnection || role !== "guest" || (status === "ended" && !pendingGuestRematch)) return;
      clearTimeout(connectionAttemptTimer);
      clearTimeout(handshakeTimer);
      connection = null;
      try { nextConnection.close(); } catch (_) {}
      console.info("Room pairing attempt ended:", reason);
      setNetworkState("reconnecting");
      scheduleGuestReconnect();
    };
    connectionAttemptTimer = setTimeout(() => abandonAttempt("connection timeout"), PEER_CONNECTION_TIMEOUT);
    nextConnection.on("open", () => {
      if (connection !== nextConnection) return;
      clearTimeout(connectionAttemptTimer);
      startGuestHeartbeat(nextConnection);
      networkState = "handshaking";
      try {
        nextConnection.send({ type: "join", playerId, name: playerName, answers, completionMs, spectator: isSpectator });
        if (pendingGuestRematch?.acceptRequested) nextConnection.send({ type: "rematch_accept", rematchId: pendingGuestRematch.id });
      } catch (error) {
        abandonAttempt("join handshake send failed");
        return;
      }
      // A large quiz may arrive as multiple ordered chunks; allow time for assembly.
      handshakeTimer = setTimeout(() => abandonAttempt("room handshake timeout"), ROOM_HANDSHAKE_TIMEOUT);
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
      if (status !== "ended" || pendingGuestRematch) { setNetworkState("reconnecting"); scheduleGuestReconnect(); }
    });
    nextConnection.on("error", (error) => {
      console.error("Multiplayer data connection failed:", error);
      abandonAttempt(error?.message || "data connection error");
    });
  }

  function scheduleGuestReconnect() {
    if (role !== "guest" || (status === "ended" && !pendingGuestRematch) || reconnectTimer) return;
    if (navigator.onLine === false) {
      setNetworkState("reconnecting");
      return;
    }
    const delay = Math.min(1000 * (2 ** Math.min(guestReconnectAttempts, 4)), MAX_RECONNECT_DELAY) + 250 + Math.floor(Math.random() * 500);
    guestReconnectAttempts += 1;
    setNetworkState("reconnecting");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (role === "guest" && (status !== "ended" || pendingGuestRematch)) {
        if (peer?.disconnected) retrySignaling(peer);
        else connectToHost();
      }
    }, delay);
  }

  function retryConnection() {
    if (!role || (status === "ended" && !(role === "guest" && pendingGuestRematch))) return;
    if (navigator.onLine === false) {
      setNetworkState("reconnecting");
      Utils.toast("Your device is offline. QuizForge will retry when you're back online.", "info");
      return;
    }
    clearTimeout(reconnectTimer);
    signalingReconnectAttempts = 0;
    if (role === "host") {
      if (peer?.disconnected) retrySignaling(peer);
      else if (peer?.open) setNetworkState("connected");
      else if (!hasActiveRoomConnection()) restartPeerConnection();
      else setNetworkState("connected");
      return;
    }
    clearTimeout(connectionAttemptTimer);
    clearTimeout(handshakeTimer);
    if (connection) { try { connection.close(); } catch (_) {} connection = null; }
    guestReconnectAttempts = 0;
    if (peer?.disconnected) retrySignaling(peer);
    else if (!peer || !peer.open) restartPeerConnection();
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
      // Keep a pending rematch invitation alive across a guest disconnect.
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
      if (!player && players.size >= roomMaxParticipants) { conn.send({ type: "rejected", reason: `This room is full (${roomMaxParticipants} participants maximum, including the host).` }); conn.close(); return; }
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
      if (pendingHostRematch && pendingHostRematch.expectedIds.has(id)) {
        void sendRoomMessage(conn, { type: "rematch_offer", rematchId: pendingHostRematch.id, quizTitle: pendingHostRematch.quiz.title || "Untitled quiz", hostName: playerName, roomCode, questionCount: pendingHostRematch.quiz.questions.length });
      }
      if (status === "ended") scheduleEndBroadcast();
      publishProgress();
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      return;
    }

    const id = hostConnections.get(conn);
    const player = id && players.get(id);
    if (message.type === "rematch_accept" && id) { if (pendingHostRematch && message.rematchId === pendingHostRematch.id) respondToRematch(id, true); return; }
    if (message.type === "rematch_decline" && id) { if (pendingHostRematch && message.rematchId === pendingHostRematch.id) respondToRematch(id, false); return; }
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
      !isPaused &&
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
      }, ROOM_HANDSHAKE_TIMEOUT);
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
    if (message.type === "rematch_offer") {
      if (!message.rematchId) return;
      const previousOffer = pendingGuestRematch;
      pendingGuestRematch = { id: String(message.rematchId), quiz: null, quizTitle: String(message.quizTitle || "New quiz"), hostName: String(message.hostName || "Host"), roomCode: String(message.roomCode || roomCode), questionCount: Math.max(0, Number(message.questionCount) || 0), acceptRequested: previousOffer?.id === String(message.rematchId) && Boolean(previousOffer.acceptRequested) };
      if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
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
      if (message.rematchId && pendingGuestRematch?.id === message.rematchId) {
        if (message.quizRef) {
          networkState = "handshaking";
          try {
            await loadReferencedRoomQuiz(message.quizRef, message.questionOrder || null);
            if (connection?.open) connection.send({ type: "quiz_ready", quizId: message.quizRef.quizId });
          } catch (error) {
            console.error("Could not load the rematch Test Series quiz:", error);
            if (connection?.open) connection.send({ type: "quiz_load_failed", reason: error.message || "Quiz unavailable" });
            networkState = "failed";
            Utils.toast(error.message || "Could not load the selected rematch quiz.", "error");
            return;
          }
        } else if (message.quiz) {
          canonicalQuiz = message.quiz; publicQuiz = stripAnswers(message.quiz);
          roomQuizReference = null; roomQuestionOrder = null; roomQuestionOrderApplied = false;
        }
        pendingGuestRematch = null;
      }
      if (message.questionOrder && canonicalQuiz && !roomQuestionOrderApplied) {
        try { applyRoomQuestionOrder(message.questionOrder); }
        catch (error) { Utils.toast(error.message || "The host's question order is invalid.", "error"); return; }
      }
      status = "playing";
      isPaused = false; pausedRemainingMs = 0; countdownCount = null; clearInterval(countdownTimer); countdownTimer = null;
      answers = {};
      completionMs = null;
      gameIndex = 0;
      visitedQuestions = { 0: true };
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
      const wasAlreadyEnded = status === "ended";
      canonicalQuiz = message.quiz || canonicalQuiz;
      publicQuiz = canonicalQuiz ? stripAnswers(canonicalQuiz) : publicQuiz;
      flushTextAnswer();
      // The host's final answer snapshot is authoritative for this player.
      answers = safeAnswers(message.answers);
      completionMs =
        normalizeCompletion(message.completionMs) ?? completionMs;
      leaderboard = Array.isArray(message.leaderboard)
        ? message.leaderboard
        : leaderboard;
      status = "ended";
      clearInterval(timerInterval);
      // Render the result view before acknowledging delivery. Repeated end
      // broadcasts also refresh the view instead of returning early.
      if (App.getCurrentRoute() === "multiplayer" && canonicalQuiz) {
        try {
          App.renderCurrentView();
        } catch (error) {
          console.error("Could not render multiplayer results:", error);
          return;
        }
      }
      if (connection?.open) {
        try { connection.send({ type: "ended_ack" }); }
        catch (error) { console.warn("Could not acknowledge quiz results:", error); }
      }
      if (!wasAlreadyEnded)
        Utils.toast("The quiz has ended. Scores and answers are now revealed.", "success");
      return;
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
    if (kind === "batch") hostPreloadedBatchFilter = value;
    App.renderCurrentView();
  }

  function renderHostQuizPicker(items, type) {
    const preloaded = type === "preloaded";
    const availableItems = preloaded
      ? items.filter(item => item.aiGenerated !== true).sort((left, right) => {
          const leftDate = left.createdAt || left.lastUpdated;
          const rightDate = right.createdAt || right.lastUpdated;
          return (rightDate ? new Date(rightDate).getTime() : 0) - (leftDate ? new Date(leftDate).getTime() : 0);
        })
      : items;
    const selected = preloaded ? hostSelectedPreloadedPath : hostSelectedSavedQuizId;
    const selectedItem = availableItems.find(item => (preloaded ? item.path : item.id) === selected);
    const cards = availableItems.map(item => {
      const id = preloaded ? item.path : item.id;
      const title = preloaded ? item.name : item.title;
      const count = preloaded ? (item.metadataLoaded ? item.questionCount : "…") : item.questions.length;
      const active = id === selected;
      const detail = count + " questions";
      const meta = preloaded
        ? '<span class="block text-[11px] text-muted-theme mt-1">Premium · ' + Utils.escapeHTML((item.folder || "General").replace(/[-_]/g, " ")) + '</span>'
        : '<span class="block text-[11px] text-muted-theme mt-1">' + Utils.escapeHTML(item.subject || "General") + '</span>';
      return '<button type="button" data-host-quiz-option data-quiz-id="' + Utils.escapeHTML(id) + '" data-quiz-type="' + type + '" aria-pressed="' + active + '" onclick="Multiplayer.selectHostQuiz(this.dataset.quizId, this.dataset.quizType)" class="group w-full flex items-center gap-3 text-left p-3.5 rounded-2xl border transition-all ' +
        (active ? "border-indigo-500/50 bg-indigo-500/10 shadow-sm" : "border-theme surface-subtle hover:border-indigo-500/35") + '">' +
        '<span class="min-w-0 flex-1"><span class="block text-sm font-semibold leading-snug">' + Utils.escapeHTML(title) + '</span>' + meta +
        '<span class="block text-[10px] text-muted-theme mt-1">' + detail + '</span></span>' +
        '<span class="shrink-0 w-7 h-7 rounded-full flex items-center justify-center border transition-colors ' +
        (active ? "border-indigo-500 bg-indigo-600 text-white" : "border-theme text-transparent group-hover:border-indigo-500/50") +
        '" aria-hidden="true"><i data-lucide="check" class="w-4 h-4"></i></span></button>';
    }).join("");
    return '<div class="space-y-3">' +
      '<div class="flex items-center justify-between gap-2"><label class="text-sm font-semibold">' + (preloaded ? "Premium Test Series" : "Saved quizzes") + '</label>' +
      '<span class="text-[11px] text-muted-theme">' + availableItems.length + ' available</span></div>' +
      '<div data-host-quiz-list class="max-h-80 overflow-y-auto overscroll-contain space-y-2 pr-1">' +
      (cards || '<div class="rounded-2xl border border-dashed border-theme p-6 text-center"><i data-lucide="library" class="w-7 h-7 mx-auto text-muted-theme"></i><p class="text-sm font-medium mt-2">No Premium tests available</p><p class="text-xs text-muted-theme mt-1">Only Premium Test Series appear here.</p></div>') +
      '</div><p class="text-[11px] text-muted-theme">Selected: <strong class="text-current">' +
      Utils.escapeHTML(selectedItem ? (preloaded ? selectedItem.name : selectedItem.title) : "None") +
      '</strong></p></div>';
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
      isPaused ||
      !publicQuiz ||
      !Number.isInteger(index) ||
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
    if (isSpectator || status !== "playing" || isPaused || !publicQuiz) return;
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

  let pendingMatchingLeftIndex = null;

  function setMatchingSelection(side, index) {
    const question = publicQuiz?.questions?.[gameIndex];
    const pairCount = Array.isArray(question?.pairs) ? question.pairs.length : 0;
    if (isSpectator || status !== "playing" || isPaused || !pairCount ||
        !(question.type === "matching" || question.type === "match_following") ||
        !Number.isInteger(index) || index < 0 || index >= pairCount) return;

    if (side === "left") {
      pendingMatchingLeftIndex = index;
      App.renderCurrentView();
      return;
    }
    if (side !== "right" || !Number.isInteger(pendingMatchingLeftIndex)) return;

    const leftIndex = pendingMatchingLeftIndex;
    const current = Array.isArray(answers[gameIndex])
      ? [...answers[gameIndex]]
      : new Array(pairCount).fill(null);
    const previousRight = current[leftIndex];
    const occupiedLeft = current.findIndex((value, idx) => idx !== leftIndex && Number(value) === index);
    current[leftIndex] = index;
    if (occupiedLeft >= 0) current[occupiedLeft] = previousRight ?? null;
    pendingMatchingLeftIndex = null;
    setAnswer(gameIndex, current);
  }

  function goToQuestion(index) {
    if (
      status !== "playing" ||
      !publicQuiz ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= publicQuiz.questions.length
    )
      return;
    flushTextAnswer();
    gameIndex = index;
    visitedQuestions[index] = true;
    App.renderCurrentView();
  }

  function toggleQuestionGrid() { showQuestionGrid = !showQuestionGrid; App.renderCurrentView(); }

  function showReaction(name, emoji) {
    if (!document.getElementById("quizforge-reaction-motion-style")) {
      const style = document.createElement("style");
      style.id = "quizforge-reaction-motion-style";
      style.textContent = "@keyframes qfReactionPop{0%{opacity:0;transform:translateY(9px) scale(.92)}65%{opacity:1;transform:translateY(-2px) scale(1.02)}100%{opacity:1;transform:translateY(0) scale(1)}}.qf-reaction-pop{animation:qfReactionPop .32s cubic-bezier(.2,.8,.2,1) both;will-change:transform,opacity}@media(prefers-reduced-motion:reduce){.qf-reaction-pop{animation:none}}";
      document.head.appendChild(style);
    }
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
        title: "Join my quizly quiz",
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
    const optionText = value => typeof value === "string" ? value : value?.label ?? value?.text ?? value?.value ?? "";
    if (question.type === "single_select" || question.type === "true_false" || question.type === "assertion_reason")
      return optionText(question.options?.[Number(question.correctAnswer)]) || "Answer unavailable";
    if (question.type === "multi_select")
      return (Array.isArray(question.correctAnswers) ? question.correctAnswers : []).map(idx => optionText(question.options?.[idx])).filter(Boolean).join(", ") || "Answer unavailable";
    if (question.type === "fill_blank") return question.correctText || "Answer unavailable";
    if (question.type === "matching" || question.type === "match_following") {
      const pairs = Array.isArray(question.pairs) ? question.pairs : [];
      const storedRight = Array.isArray(question.shuffledRight) ? question.shuffledRight : [];
      const rightOptions = storedRight.length === pairs.length && storedRight.every(item => item !== undefined && item !== null && String(optionText(item)).trim())
        ? storedRight : pairs.map(pair => pair?.right ?? "");
      const mapping = Array.isArray(question.correctMapping) ? question.correctMapping : pairs.map((_, idx) => idx);
      return pairs.map((pair, idx) => {
        const right = rightOptions[Number(mapping[idx])] ?? pair?.right ?? "Answer unavailable";
        return String(pair?.left ?? "") + " → " + String(optionText(right));
      }).join(" · ");
    }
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
    // Results can contain legacy, partially saved, or multiplayer answer shapes.
    // Normalize every collection before indexing so one malformed response cannot
    // prevent the entire results screen from rendering.
    if (!question || typeof question !== "object") return "Answer unavailable";
    if (!hasResponse(question, answer)) return "Not answered";
    const options = Array.isArray(question.options) ? question.options : [];
    const optionText = value => {
      if (typeof value === "string" || typeof value === "number") return String(value);
      if (!value || typeof value !== "object") return "";
      return String(value.label ?? value.text ?? value.value ?? "");
    };
    if (question.type === "single_select" || question.type === "true_false" || question.type === "assertion_reason") {
      const selectedIndex = Number(answer);
      return Number.isInteger(selectedIndex) && selectedIndex >= 0
        ? optionText(options[selectedIndex]) || "Invalid response"
        : "Invalid response";
    }
    if (question.type === "multi_select") {
      const selected = Array.isArray(answer) ? answer : [];
      return selected.map(value => {
        const index = Number(value);
        return Number.isInteger(index) && index >= 0 ? optionText(options[index]) : "";
      }).filter(Boolean).join(", ") || "Invalid response";
    }
    if (question.type === "fill_blank") return String(answer);
    if (question.type === "matching" || question.type === "match_following") {
      const pairs = Array.isArray(question.pairs) ? question.pairs : [];
      const storedRight = Array.isArray(question.shuffledRight) ? question.shuffledRight : [];
      const rightOptions = storedRight.length === pairs.length && storedRight.every(item => item !== null && item !== undefined && optionText(item).trim())
        ? storedRight : pairs.map(pair => pair && typeof pair === "object" ? pair.right ?? "" : "");
      const selected = Array.isArray(answer) ? answer : [];
      return pairs.map((pair, index) => {
        const rawIndex = selected[index];
        const rightIndex = rawIndex === null || rawIndex === undefined || rawIndex === "" ? -1 : Number(rawIndex);
        const right = Number.isInteger(rightIndex) && rightIndex >= 0 ? rightOptions[rightIndex] : null;
        const left = pair && typeof pair === "object" ? pair.left ?? "" : "";
        return String(left) + " → " + (optionText(right).trim() || "No match");
      }).join(" · ");
    }
    return Array.isArray(answer) ? answer.map(String).join(", ") : String(answer);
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

  function networkStatusLabel() {
    if (navigator.onLine === false) return "Offline";
    return ({
      connected: "Connected",
      connecting: role === "host" ? "Starting room" : "Connecting",
      "waiting-host": "Finding host",
      handshaking: "Syncing quiz",
      reconnecting: "Reconnecting",
      failed: "Connection issue",
    })[networkState] || "Connecting";
  }

  function networkStatusMessage() {
    if (navigator.onLine === false) return "You’re offline. Keep this page open; QuizForge will reconnect when you’re back online.";
    if (networkState === "connecting") return role === "host" ? "Connecting to the room service…" : "Connecting to the host…";
    if (networkState === "waiting-host") return "The host may still be starting the room. We’ll keep looking for it.";
    if (networkState === "handshaking") return "Connected. Syncing the quiz and room progress…";
    if (networkState === "reconnecting") return "Connection interrupted. Reconnecting automatically…";
    if (networkState === "failed") return "The room could not sync. Check your connection, then try again.";
    return role === "host" ? "Room is live. Share the code or invite link with your players." : "You’re in. Waiting for the host to start the quiz.";
  }

  function renderNetworkStatus(showRetry = false) {
    const tone = networkState === "connected" && navigator.onLine !== false
      ? "connected"
      : networkState === "failed" || navigator.onLine === false
        ? "issue"
        : "pending";
    const canRetry = showRetry && role && !["connected", "connecting", "handshaking"].includes(networkState);
    return `<span class="multiplayer-network-status multiplayer-network-status-${tone}" role="status" aria-live="polite"><span class="multiplayer-network-dot" aria-hidden="true"></span>${networkStatusLabel()}</span>${canRetry ? `<button type="button" onclick="Multiplayer.retryConnection()" class="multiplayer-retry-button">Retry now</button>` : ""}`;
  }

  function renderView() {
    if (status === "playing" && publicQuiz) return `${renderGame()}${renderGuestRematchDialog()}`;
    if (status === "ended" && canonicalQuiz)
      return `${renderResults()}${renderRematchDialog()}${renderGuestRematchDialog()}`;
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
              <p class="text-xs text-muted-theme mt-2" role="status" aria-live="polite">${networkStatusMessage()}</p>
              <div class="multiplayer-room-connection">${renderNetworkStatus(true)}</div>
            </div>
            <div class="flex flex-wrap gap-2">
              ${role === "host" ? `<button onclick="Multiplayer.copyRoomCode()" class="px-3 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5"><i data-lucide="copy" class="w-3.5 h-3.5"></i>Copy Code</button><button onclick="Multiplayer.copyInvite()" class="px-3 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5"><i data-lucide="link-2" class="w-3.5 h-3.5"></i>Copy Link</button><button onclick="Multiplayer.shareInvite()" class="px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-500 inline-flex items-center gap-1.5"><i data-lucide="share-2" class="w-3.5 h-3.5"></i>Share</button>` : ""}
              <button onclick="Multiplayer.leaveRoom()" class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10">Leave</button>
            </div>
          </div>
          <div class="p-4 rounded-lg surface-subtle flex flex-wrap items-center justify-between gap-3">

            <div><p class="text-sm font-medium">${Utils.escapeHTML(canonicalQuiz?.title || publicQuiz?.title || "Quiz room")}</p><p class="text-xs text-muted-theme mt-1">${role === "host" ? `${canonicalQuiz?.questions.length || 0} questions · ${playerName}` : `${playerName}${isSpectator ? " · Spectator" : ""}`}</p></div>
            ${role === "host" ? `<div class="flex gap-2"><button onclick="Multiplayer.toggleRoomLock()" class="px-3 py-2 rounded-lg text-xs border border-theme">${roomLocked ? "Unlock Room" : "Lock Room"}</button><button onclick="Multiplayer.startQuiz()" ${networkState !== "connected" ? "disabled" : ""} class="px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50">Start Quiz</button></div>` : isSpectator ? `<span class="text-xs text-amber-400">Spectator · Watching only</span>` : `<span class="text-xs font-medium ${networkState === "connected" ? "text-emerald-500" : "text-amber-500"}">${networkState === "connected" ? "Connected to room" : "Connecting to room…"}</span>`}
          </div>
          <section><div class="flex items-center justify-between mb-3"><h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Players</h3><span class="text-xs text-muted-theme">${progressLeaderboardForView().length} joined</span></div>${renderLeaderboard()}</section>
          ${role === "host" ? '<p class="text-[11px] text-muted-theme">The quiz starts with a synchronized timer. Scores and correct answers stay hidden until the room ends.</p>' : ""}
        </div>
      </div>`;
    }

    const quizzes = StorageService.getQuizzes();
    const preloadedSets = typeof PreloadedQuestions !== "undefined"
      ? PreloadedQuestions.getQuizSets()
      : [];
    // Preserve the exact Test Series path passed by the Host button. Do not silently
    // replace it with the first item when the catalog is still syncing or filtered.
    if (!hostSelectedPreloadedPath) {
      hostSelectedPreloadedPath = preloadedSets.find(file => file.aiGenerated !== true)?.path || "";
    }
    if (!quizzes.some((quiz) => quiz.id === hostSelectedSavedQuizId)) hostSelectedSavedQuizId = quizzes[0]?.id || "";
    const isOwner = TestSeriesAccess.isOwner();
    if (!isOwner) {
      hostQuizMode = "saved";
      if (hostSetupStep > 2) hostSetupStep = 1;
    } else if (hostQuizMode !== "random" && hostQuizMode !== "preloaded") {
      hostQuizMode = "preloaded";
    }
    if (TestSeriesAccess.isOwner() && !preloadedCatalogSyncStarted && typeof PreloadedQuestions !== "undefined") {
      preloadedCatalogSyncStarted = true;
      PreloadedQuestions.sync().then(() => {
        if (App.getCurrentRoute() === "multiplayer") App.renderCurrentView();
      }).catch(() => {});
    }
    if (!quizzes.length && isOwner) hostQuizMode = "preloaded";
    const showPreloadedQuiz = hostQuizMode === "preloaded" && TestSeriesAccess.isOwner();
    const hostStepCount = 2;
    const quizSelectionStep = 1;
    const hostReviewStep = 2;
    const queryCode = (new URLSearchParams(window.location.search).get("room") || "")
      .toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    return `<div class="multiplayer-view multiplayer-entry-view max-w-6xl mx-auto space-y-6">
      <header class="multiplayer-entry-hero">
        <span class="px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-[11px] font-semibold uppercase tracking-wider">Live rooms</span>
        <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight mt-3">Challenge your friends</h2>
        <p class="text-sm text-muted-theme mt-2 max-w-2xl">Join with a room code or host a quiz of your own. Answers stay private while everyone plays.</p>
      </header>
      <div class="multiplayer-entry-grid">
        <section class="multiplayer-entry-card surface-card rounded-2xl p-5 sm:p-6 space-y-5" aria-labelledby="multiplayer-join-title">
          <div class="multiplayer-entry-card-heading">
            <span class="w-11 h-11 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0"><i data-lucide="door-open" class="w-5 h-5"></i></span>
            <div class="min-w-0"><p class="multiplayer-entry-kicker">Join a game</p><h3 id="multiplayer-join-title" class="text-lg font-semibold">Enter room code</h3><p class="text-xs text-muted-theme mt-1">Use the 6-character code your host shared.</p></div>
          </div>
          <form onsubmit="event.preventDefault(); Multiplayer.joinRoom(document.getElementById('multiplayer-room-code').value, document.getElementById('multiplayer-join-name').value, document.getElementById('multiplayer-join-spectator').checked)" class="space-y-4">
            <div>
              <div class="flex items-center justify-between mb-2"><label for="multiplayer-room-code" class="text-xs font-semibold text-muted-theme">Room code</label><span class="text-[10px] text-muted-theme">6 letters or numbers</span></div>
              <input id="multiplayer-room-code" name="roomCode" type="text" maxlength="24" required pattern="[A-Za-z0-9]{6}" title="Enter a 6-character room code." aria-invalid="false" value="${Utils.escapeHTML(queryCode)}" placeholder="ABC123" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6); document.getElementById('room-code-count').textContent=this.value.length+'/6'; this.setAttribute('aria-invalid','false')" aria-describedby="multiplayer-room-code-help" class="multiplayer-room-code-input w-full px-4 py-4 rounded-xl surface-subtle border-2 border-indigo-500/35 focus:border-indigo-500 focus:outline-none font-mono text-2xl sm:text-3xl text-center font-bold tracking-[0.32em] uppercase placeholder:text-zinc-600" />
              <div class="flex justify-between mt-2"><p id="multiplayer-room-code-help" class="text-[11px] text-muted-theme">Ask your host for the room code.</p><span id="room-code-count" class="text-[10px] tabular-nums text-muted-theme">${queryCode.length}/6</span></div>
            </div>
            <label for="multiplayer-join-name" class="block text-xs font-medium text-muted-theme">Display name<input id="multiplayer-join-name" name="playerName" type="text" maxlength="40" required value="${Utils.escapeHTML(getSavedPlayerName())}" placeholder="How should others see you?" autocomplete="name" class="mt-1.5 w-full px-3.5 py-3 rounded-xl surface-subtle border border-theme focus:border-indigo-500 focus:outline-none text-sm" /></label>
            <label class="multiplayer-spectator-option flex items-center gap-2.5 p-3 rounded-xl border border-theme surface-subtle text-xs text-muted-theme"><input id="multiplayer-join-spectator" type="checkbox" class="w-4 h-4 accent-indigo-500" /><span><strong class="block text-current">Join as spectator</strong><span class="text-[11px]">Watch the quiz without answering.</span></span></label>
            <button type="submit" class="multiplayer-join-submit w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 active:scale-[.99] text-white inline-flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/15"><i data-lucide="log-in" class="w-4 h-4"></i>Join room</button>
          </form>
          <div class="multiplayer-entry-footnote flex items-center gap-2 text-[10px] text-muted-theme"><i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-500"></i>Your answers stay private until the quiz ends.</div>
        </section>
        <section class="multiplayer-entry-card multiplayer-host-card surface-card rounded-2xl p-5 sm:p-6 space-y-5" aria-labelledby="multiplayer-host-title">
          <div class="flex items-center justify-between gap-3">
            <div class="multiplayer-entry-card-heading"><span class="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0"><i data-lucide="radio-tower" class="w-5 h-5"></i></span><div><p class="multiplayer-entry-kicker multiplayer-host-kicker">Create a game</p><h3 id="multiplayer-host-title" class="text-lg font-semibold">Host a quiz</h3><p class="text-xs text-muted-theme mt-1">${isOwner ? "Pick a quiz and invite your friends." : "Choose one of your saved quizzes to host."}</p></div></div>
            <span class="multiplayer-host-step-count">STEP ${hostSetupStep} OF ${hostStepCount}</span>
          </div>
          <div class="multiplayer-setup-progress-track grid gap-2" style="grid-template-columns: repeat(${hostStepCount}, minmax(0, 1fr))" role="progressbar" aria-label="Host setup progress" aria-valuemin="1" aria-valuemax="${hostStepCount}" aria-valuenow="${hostSetupStep}">
            ${Array.from({ length: hostStepCount }, (_, index) => '<div aria-hidden="true" class="multiplayer-setup-progress ' + (hostSetupStep >= index + 1 ? 'is-active' : '') + '"></div>').join("")}
          </div>
          ${hostSetupStep === quizSelectionStep ? `
            <div class="space-y-3"><div><p class="text-sm font-semibold">1. Choose quiz type</p><p class="text-xs text-muted-theme mt-1">Pick a Test Series or one of your saved quizzes.</p></div>
              ${isOwner ? `<div class="grid grid-cols-2 gap-2"><button type="button" onclick="Multiplayer.setHostQuizMode('preloaded')" class="px-3 py-2.5 rounded-xl text-xs font-semibold border ${showPreloadedQuiz ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-theme'}">Test Series</button><button type="button" onclick="Multiplayer.setHostQuizMode('saved')" class="px-3 py-2.5 rounded-xl text-xs font-semibold border ${!showPreloadedQuiz ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-theme'}">Saved Quizzes</button></div>` : ''}
              ${showPreloadedQuiz ? renderHostQuizPicker(preloadedSets, "preloaded") : quizzes.length ? renderHostQuizPicker(quizzes, "saved") : '<div class="multiplayer-host-empty"><i data-lucide="library" class="w-5 h-5"></i><p>No quizzes available.</p></div>'}
              ${showPreloadedQuiz ? '<p class="text-[11px] text-emerald-400">Your private Test Series is shared only after you create the room.</p>' : ''}
            </div>
          ` : `
            <div class="space-y-4"><div><p class="text-sm font-semibold">${hostReviewStep}. Review and create your room</p><p class="text-xs text-muted-theme mt-1">Confirm your quiz and enter the name players will see.</p></div>
              <div class="p-4 rounded-xl surface-subtle border border-emerald-500/20"><p class="text-[10px] uppercase tracking-wider text-muted-theme">Selected quiz</p><p class="text-sm font-semibold mt-1">${Utils.escapeHTML((showPreloadedQuiz ? preloadedSets.find(x => x.path === hostSelectedPreloadedPath)?.name : quizzes.find(x => x.id === hostSelectedSavedQuizId)?.title) || "No quiz selected")}</p><p class="text-[11px] text-muted-theme mt-1">${showPreloadedQuiz ? "Test Series" : "Saved Quiz"}</p></div>
              <label class="block text-xs font-medium text-muted-theme">Your display name<input id="multiplayer-host-name" type="text" maxlength="40" required value="${Utils.escapeHTML(hostNameDraft || getSavedPlayerName())}" oninput="Multiplayer.updateHostName(this.value)" placeholder="e.g. Ranjan" class="mt-1.5 w-full px-3.5 py-3 rounded-xl surface-subtle border border-theme text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40" /></label>
              <p class="text-[11px] text-muted-theme">After creating the room, share its code or invite link with your friends.</p>
            </div>
          `}
          <div class="multiplayer-host-step-actions ${hostSetupStep === 1 ? "is-first-step" : ""} flex items-center justify-between gap-2 pt-3 border-t border-theme">
            ${hostSetupStep > 1 ? `<button type="button" onclick="Multiplayer.setHostSetupStep(${hostSetupStep - 1})" class="px-4 py-2.5 rounded-xl text-xs font-semibold border border-theme">Back</button>` : ""}
            ${hostSetupStep < hostStepCount ? '<button type="button" onclick="Multiplayer.setHostSetupStep(' + (hostSetupStep + 1) + ')" ' + (!isOwner && !quizzes.length ? "disabled" : "") + ' class="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40">Continue <span aria-hidden="true">→</span></button>' :
              '<button id="multiplayer-create-room" onclick="Multiplayer.createSelectedRoom()" class="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">Create Room</button>'}
          </div>
        </section>
      </div>
      <p class="multiplayer-entry-network-note">Rooms use PeerJS signaling and direct WebRTC connections. Reconnection is automatic; TURN relay is not bundled, so restrictive firewalls or carrier-grade NAT may require a network that provides it.</p>
    </div>`;
  }

  function renderGame() {
    const quiz = publicQuiz;
    const question = quiz.questions[gameIndex];
    const answer = answers[gameIndex];
    const answeredCount = countAnswered(answers, quiz.questions.length);
    return `<div class="multiplayer-view max-w-6xl mx-auto space-y-4">
      <div class="multiplayer-game-header surface-card rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div class="min-w-0 w-full sm:flex-1"><div class="flex flex-wrap items-center gap-2"><span class="multiplayer-accent-badge px-2 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide">${Utils.escapeHTML(quiz.subject || "Quiz")}</span><span class="text-[10px] text-muted-theme rounded-full surface-subtle px-2 py-1">Question ${gameIndex + 1}/${quiz.questions.length}</span></div><h2 class="text-base sm:text-lg font-bold leading-snug mt-2 whitespace-normal break-words">${Utils.escapeHTML(quiz.title)}</h2><p class="text-[11px] sm:text-xs text-muted-theme mt-1">${answeredCount} answered by you</p></div>
        <div class="w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-end gap-2"><button type="button" onclick="App.toggleFullscreen()" class="px-3 py-2 rounded-lg border border-theme hover:bg-zinc-500/10 inline-flex items-center gap-1.5 text-xs font-medium" title="Toggle Focus Mode" aria-label="Toggle Focus Mode"><i data-lucide="maximize-2" class="w-4 h-4"></i><span>Focus Mode</span></button><div class="multiplayer-timer-badge flex items-center gap-2 px-3 py-2 rounded-lg surface-subtle font-mono text-sm"><i data-lucide="timer" class="multiplayer-accent-text w-4 h-4"></i><span id="multiplayer-timer">${Utils.formatDuration(Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)))}</span></div>${renderNetworkStatus(true)}</div>
      </div>
      <div class="quiz-progress-track" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${quiz.questions.length}" aria-valuenow="${gameIndex + 1}"><div class="quiz-progress-fill" style="width:${Math.round(((gameIndex + 1) / quiz.questions.length) * 100)}%"></div></div>
      <div class="flex flex-wrap items-start gap-2 min-h-0" aria-live="polite" aria-label="Player reactions">${reactionFeed.map((reaction) => `<div class="qf-reaction-pop inline-flex items-center gap-2.5 px-3 py-2 mr-1 rounded-2xl surface-card border border-theme shadow-sm text-sm"><span class="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-500/10 text-2xl" aria-hidden="true">${reaction.emoji}</span><span class="min-w-0"><span class="block text-[10px] uppercase tracking-wide text-muted-theme">Reaction</span><span class="block font-semibold truncate max-w-[150px]">${Utils.escapeHTML(reaction.name)}</span></span></div>`).join("")}</div>
      ${role === "host" ? `<div class="flex flex-wrap gap-2"><button onclick="Multiplayer.${isPaused ? "resumeQuiz" : "pauseQuiz"}()" class="px-3 py-2 rounded-lg text-xs border border-theme">${isPaused ? "Resume Quiz" : "Pause Quiz"}</button><button onclick="Multiplayer.confirmEndQuiz()" class="px-3 py-2 rounded-lg text-xs border border-rose-500/40 text-rose-400">End Quiz</button></div>` : ""}
      <div class="multiplayer-game-layout">
        <section class="multiplayer-game-main surface-card rounded-xl p-5 sm:p-7 space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-2"><span class="px-2 py-1 rounded surface-subtle text-[11px] uppercase font-mono">${Utils.escapeHTML(question.type.replace("_", " "))}</span><span class="text-xs text-muted-theme">${Utils.escapeHTML(question.topic || "")}</span></div>
          <h3 class="multiplayer-question-text text-base sm:text-lg font-medium leading-relaxed"><span class="multiplayer-accent-text font-mono mr-2">Q${gameIndex + 1}.</span>${Utils.escapeHTMLWithLineBreaks(question.question)}</h3>
          ${question.type==="assertion_reason"?`<div class="rounded-xl border border-theme surface-subtle p-3 text-sm space-y-2"><p><b class="text-indigo-400">Assertion (A):</b> ${Utils.escapeHTML(question.assertion||"")}</p><p><b class="text-indigo-400">Reason (R):</b> ${Utils.escapeHTML(question.reason||"")}</p></div>`:""}
          <div class="space-y-2.5">${isSpectator ? '<p class="p-4 rounded-xl surface-subtle text-center text-sm text-muted-theme">Spectator mode — answers are hidden.</p>' : isPaused ? '<p class="p-4 rounded-xl surface-subtle text-center text-sm text-muted-theme" role="status">Answering is paused until the quiz resumes.</p>' : renderGameControls(question, answer)}</div>
          <div class="multiplayer-action-row pt-4 border-t border-theme" role="group" aria-label="Question navigation"><button type="button" aria-label="Previous question" onclick="Multiplayer.goToQuestion(${gameIndex - 1})" ${gameIndex === 0 ? "disabled" : ""} class="px-3.5 py-2 rounded-lg text-xs border border-theme disabled:opacity-40">Previous</button>${gameIndex === quiz.questions.length - 1 ? (role === "host" ? `<button type="button" onclick="Multiplayer.finishQuiz()" class="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">End Quiz</button>` : `<span class="px-3.5 py-2 rounded-lg text-xs text-muted-theme">Waiting for host to end quiz</span>`) : `<button type="button" aria-label="Next question" onclick="Multiplayer.goToQuestion(${gameIndex + 1})" class="multiplayer-accent-button px-3.5 py-2 rounded-lg text-xs">Next</button>`}</div>
        </section>
        <aside class="multiplayer-game-side surface-card rounded-xl p-4 sm:p-5 space-y-4 h-fit" aria-label="Live quiz tools">
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Live leaderboard</h3>
            <p class="text-[11px] text-muted-theme mt-1">Progress only — scores unlock at the end.</p>
          </div>
          ${renderLeaderboard()}
          <div class="pt-3 border-t border-theme">
            <p class="text-[11px] font-medium text-muted-theme mb-2">Send a reaction</p>
            <div class="flex items-center gap-2">${REACTIONS.map((emoji) => `<button type="button" onclick="Multiplayer.sendReaction('${emoji}')" aria-label="Send reaction ${emoji}" title="Send reaction" class="w-9 h-9 rounded-lg border border-theme hover:bg-zinc-500/10 text-lg">${emoji}</button>`).join("")}</div>
          </div>
          <button type="button" onclick="Multiplayer.toggleQuestionGrid()" aria-expanded="${showQuestionGrid}" aria-controls="multiplayer-question-nav" class="multiplayer-question-grid-toggle w-full px-3 py-2 rounded-lg border border-theme text-xs sm:hidden">${showQuestionGrid ? "Hide question navigator" : "Show question navigator"}</button>
          <div id="multiplayer-question-nav" class="multiplayer-question-nav ${showQuestionGrid ? "grid" : "hidden"} sm:grid pt-3 border-t border-theme" aria-label="Question navigator">
            ${quiz.questions.map((_, index) => {
              const isCurrent = index === gameIndex;
              const isAnswered =
                countAnswered({ 0: answers[index] }, 1) > 0;
              const stateClass = isCurrent
                ? "is-current"
                : isAnswered
                  ? "is-answered"
                  : visitedQuestions[index]
                    ? "is-visited"
                    : "is-unvisited";
              return `<button type="button" aria-label="Go to question ${index + 1}" ${isCurrent ? 'aria-current="step"' : ""} onclick="Multiplayer.goToQuestion(${index})" class="h-8 rounded-lg border text-xs font-mono multiplayer-question-nav-item ${stateClass}">${index + 1}</button>`;
            }).join("")}
          </div>
        </aside>
      </div>
    </div>`;
  }

  function renderGameControls(question, answer) {
    if (question.type === "single_select" || question.type === "true_false" || question.type === "assertion_reason") {
      const options = Array.isArray(question.options) ? question.options : [];
      if (!options.length) return '<p class="text-sm text-rose-400">This question is missing its answer options.</p>';
      return options.map((option, index) => {
        const label = typeof option === "string" ? option : (option?.label ?? option?.text ?? option?.value ?? "");
        const selected = Number(answer) === index;
        return `<button type="button" onclick="Multiplayer.setSingleAnswer(${index})" class="multiplayer-answer-option w-full text-left p-3.5 rounded-xl border flex items-center gap-3 ${selected ? "is-selected" : "surface-subtle"}"><span class="multiplayer-answer-marker w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono ${selected ? "is-selected" : "border border-theme text-muted-theme"}">${String.fromCharCode(65 + index)}</span><span class="text-sm">${Utils.escapeHTML(label)}</span></button>`;
      }).join("");
    }
    if (question.type === "multi_select") {
      const options = Array.isArray(question.options) ? question.options : [];
      if (!options.length) return '<p class="text-sm text-rose-400">This question is missing its answer options.</p>';
      const selected = Array.isArray(answer) ? answer : [];
      return `<p class="text-xs text-muted-theme">Select all that apply</p>${options.map((option, index) => {
        const label = typeof option === "string" ? option : (option?.label ?? option?.text ?? option?.value ?? "");
        const isSelected = selected.includes(index);
        return `<button type="button" onclick="Multiplayer.toggleMultiAnswer(${index})" class="multiplayer-answer-option w-full text-left p-3.5 rounded-xl border flex items-center gap-3 ${isSelected ? "is-selected" : "surface-subtle"}"><span class="multiplayer-answer-marker w-5 h-5 rounded border flex items-center justify-center ${isSelected ? "is-selected" : "border-theme"}">${isSelected ? "✓" : ""}</span><span class="text-sm">${Utils.escapeHTML(label)}</span></button>`;
      }).join("")}`;
    }
    if (question.type === "fill_blank") {
      return `<label class="block text-xs text-muted-theme">Your answer<input type="text" value="${Utils.escapeHTML(answer || "")}" oninput="Multiplayer.setTextAnswer(this.value)" placeholder="Type your answer…" class="mt-2 w-full px-4 py-3 rounded-xl surface-subtle border border-theme text-sm" /></label>`;
    }
    if (question.type === "matching" || question.type === "match_following") {
      const pairs = Array.isArray(question.pairs) ? question.pairs : [];
      const storedRight = Array.isArray(question.shuffledRight) ? question.shuffledRight : [];
      const optionLabel = item => String(typeof item === "string" ? item : item?.label ?? item?.text ?? item?.value ?? "").trim();
      const rightOptions = storedRight.length === pairs.length && storedRight.every(item => optionLabel(item))
        ? storedRight
        : pairs.map(pair => pair?.right ?? "");
      if (!pairs.length || rightOptions.length !== pairs.length || rightOptions.some(item => !optionLabel(item))) {
        return '<p class="text-sm text-rose-400">This matching question has incomplete pair data.</p>';
      }
      const current = Array.isArray(answer) ? answer : [];
      const leftCards = pairs.map((pair, leftIndex) => {
        const selectedRight = current[leftIndex];
        const hasMatch = selectedRight !== null && selectedRight !== undefined && Number.isInteger(Number(selectedRight));
        const isActive = pendingMatchingLeftIndex === leftIndex;
        return `<button type="button" onclick="Multiplayer.setMatchingSelection('left', ${leftIndex})" aria-pressed="${isActive}" class="w-full text-left p-3 rounded-xl border transition-all ${isActive ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500" : hasMatch ? "border-emerald-500/50 bg-emerald-500/10" : "border-theme surface-subtle hover:border-indigo-500/50"}">
          <span class="flex items-center justify-between gap-2 text-[10px] text-muted-theme"><span>LEFT ${leftIndex + 1}</span><span class="${hasMatch ? "text-emerald-400" : isActive ? "text-indigo-300" : ""}">${hasMatch ? "Matched ✓" : isActive ? "Choose a match →" : "Tap to select"}</span></span>
          <span class="block mt-1 text-sm font-medium">${Utils.escapeHTML(pair?.left ?? "")}</span>
          ${hasMatch ? `<span class="block mt-2 text-xs text-indigo-300">↳ ${Utils.escapeHTML(optionLabel(rightOptions[Number(selectedRight)]))}</span>` : ""}
        </button>`;
      }).join("");
      const rightCards = rightOptions.map((item, rightIndex) => {
        const assignedLeft = current.findIndex(value => value !== null && value !== undefined && Number(value) === rightIndex);
        const isAssigned = assignedLeft >= 0;
        return `<button type="button" onclick="Multiplayer.setMatchingSelection('right', ${rightIndex})" ${pendingMatchingLeftIndex === null ? "disabled" : ""} class="w-full text-left p-3 rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${isAssigned ? "border-emerald-500/50 bg-emerald-500/10" : "border-theme surface-subtle hover:border-indigo-500/50"}">
          <span class="flex items-center justify-between gap-2 text-[10px] text-muted-theme"><span>RIGHT ${String.fromCharCode(65 + rightIndex)}</span><span class="${isAssigned ? "text-emerald-400" : ""}">${isAssigned ? "Assigned" : "Available"}</span></span>
          <span class="block mt-1 text-sm">${Utils.escapeHTML(optionLabel(item))}</span>
        </button>`;
      }).join("");
      const matchedCount = current.filter(value => value !== null && value !== undefined).length;
      return `<div class="space-y-3">
        <p class="text-xs text-muted-theme">Tap a left item, then tap its matching option on the right. Select another left item to change a match.</p>
        <div class="grid grid-cols-2 gap-2.5"><div class="space-y-2">${leftCards}</div><div class="space-y-2">${rightCards}</div></div>
        <p class="text-xs text-muted-theme text-right">${matchedCount} of ${pairs.length} matched</p>
      </div>`;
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
            quizId: personalResult.quizId || canonicalQuiz.id,
            sourceQuizId: personalResult.quizId || canonicalQuiz.id,
            sourceQuizTitle: personalResult.quizTitle,
            language: personalResult.language || canonicalQuiz.language, attemptId: historyId,
          }),
        );
        StorageService.saveAttempt(personalResult);
      }
    }
    const personalReviewItems = canonicalQuiz.questions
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
        const statusClass = !attempted
          ? "text-muted-theme"
          : correct
            ? "text-emerald-400"
            : "text-rose-400";
        return { status: !attempted ? "unattempted" : correct ? "correct" : "incorrect", html: `<article class="p-4 sm:p-5 rounded-xl space-y-3 border-2 ${!attempted ? "border-amber-500/50 bg-amber-500/5" : correct ? "border-emerald-500/50 bg-emerald-500/5" : "border-rose-600 bg-rose-600/10 shadow-sm shadow-rose-900/10"}">
          <div class="flex flex-wrap items-start gap-2">
            <span class="multiplayer-review-number">${index + 1}</span>
            <p class="flex-1 min-w-0 text-sm font-medium">${Utils.escapeHTMLWithLineBreaks(question.question)}</p>
            <span class="px-2 py-1 rounded-full text-xs font-semibold ${statusClass}">${resultLabel}</span>
            <span class="px-2 py-1 rounded-full text-[11px] font-bold border ${correct ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-theme surface-subtle text-muted-theme"}">${correct ? "+1" : "0"} / 1 mark</span>
          </div>
          <div class="grid sm:grid-cols-2 gap-3 text-xs">
            <div class="p-3.5 rounded-lg surface-card border border-theme">
              <span class="block text-muted-theme mb-1">Your response</span>
              <p class="m-0 leading-relaxed">${Utils.escapeHTML(responseLabel(question, answer))}</p>
            </div>
            <div class="multiplayer-review-answer-correct p-3.5 rounded-lg border">
              <span class="block mb-1 text-[10px] font-bold uppercase tracking-wide">Correct answer</span>
              <p class="m-0 leading-relaxed font-semibold">${Utils.escapeHTML(answerLabel(question))}</p>
            </div>
          </div>
          ${question.explanation ? `<details class="multiplayer-review-explanation pt-3 border-t border-theme text-xs text-muted-theme leading-relaxed"><summary class="multiplayer-explanation-toggle cursor-pointer font-semibold">Show explanation</summary><p class="mt-2">${Utils.escapeHTML(question.explanation)}</p></details>` : ""}
        </article>` };
      });
    const reviewCounts = { all: personalReviewItems.length, correct: personalReviewItems.filter(x=>x.status==="correct").length, incorrect: personalReviewItems.filter(x=>x.status==="incorrect").length, unattempted: personalReviewItems.filter(x=>x.status==="unattempted").length };
    const personalReview = personalReviewItems.filter(x=>multiplayerReviewFilter==="all" || x.status===multiplayerReviewFilter).map(x=>x.html).join("");
    return `<div class="multiplayer-results max-w-4xl mx-auto space-y-5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          ${role === "host" ? `<button type="button" onclick="Multiplayer.openRematchDialog()" aria-label="Rematch" title="Rematch" class="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center justify-center"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>` : ""}
          <button type="button" onclick="Multiplayer.leaveRoom()" aria-label="Back to Multiplayer" title="Back to Multiplayer" class="w-10 h-10 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center"><i data-lucide="arrow-left" class="w-4 h-4"></i></button>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="Multiplayer.shareResults()" aria-label="Share results" title="Share results" class="w-10 h-10 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center"><i data-lucide="share-2" class="w-4 h-4"></i></button>
          <button type="button" onclick="Multiplayer.shareResultsCard()" aria-label="Share result image" title="Share result image" class="w-10 h-10 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center"><i data-lucide="image" class="w-4 h-4"></i></button>
          <button type="button" onclick="Multiplayer.downloadResultsCard()" aria-label="Download result image" title="Download result image" class="w-10 h-10 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center"><i data-lucide="download" class="w-4 h-4"></i></button>
        </div>
      </div>
      <section class="surface-card rounded-xl p-5 sm:p-7 text-center space-y-3"><span class="mx-auto w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center"><i data-lucide="trophy" class="w-6 h-6"></i></span><p class="text-[11px] uppercase tracking-wider text-muted-theme">Quiz complete</p><h2 class="text-2xl font-semibold">${Utils.escapeHTML(canonicalQuiz.title)}</h2><p class="text-sm text-muted-theme">The final leaderboard and answer key are now available.</p></section>
      <section class="surface-card rounded-xl p-5 sm:p-6"><h3 class="font-semibold mb-4">Your performance</h3><div class="grid grid-cols-2 sm:grid-cols-4 gap-3"><div class="multiplayer-accent-card p-3 rounded-lg surface-subtle score-sticker"><span class="text-[11px] text-muted-theme">Total marks</span><strong class="multiplayer-accent-text block text-lg mt-1">${personalResult.totalMarks} / ${personalResult.maxMarks}</strong><span class="text-[10px] text-muted-theme">${personalResult.scorePercentage}% score · 1 mark/question</span></div><div class="p-3 rounded-lg surface-subtle score-sticker score-sticker-sky"><span class="text-[11px] text-muted-theme">Accuracy</span><strong class="block text-lg text-emerald-400 mt-1">${personalResult.accuracy}%</strong></div><div class="p-3 rounded-lg surface-subtle"><span class="text-[11px] text-muted-theme">Correct</span><strong class="block text-lg mt-1">${personalResult.correctCount}/${personalResult.totalQuestions}</strong></div><div class="p-3 rounded-lg surface-subtle"><span class="text-[11px] text-muted-theme">Completion time</span><strong class="block text-lg font-mono mt-1">${completionMs === null ? "—" : Utils.formatDuration(Math.ceil(completionMs / 1000))}</strong></div></div></section>
      <section class="surface-card rounded-xl p-5 sm:p-6 space-y-5">
        <div><h3 class="font-semibold">Winners podium</h3><p class="text-xs text-muted-theme mt-1">Ranked by score, then correct answers. Bar lengths compare final scores.</p></div>
        <div class="grid grid-cols-3 gap-2 sm:gap-4 items-end">
          ${[leaderboard[1], leaderboard[0], leaderboard[2]].map((p,slot)=>p ? `<div class="text-center min-w-0">
            <div class="text-2xl mb-2">${["🥈","🥇","🥉"][slot]}</div>
            <div class="rounded-t-xl border border-theme ${slot===1 ? "bg-amber-500/10 border-amber-500/40" : "surface-subtle"} px-2 pt-3 pb-2" style="height:${Math.max(92, Math.round(105 + (Number(p.score)||0)*1.25))}px">
              <p class="text-xs font-bold break-words line-clamp-2">${Utils.escapeHTML(p.name || "Player")}</p>
              <p class="text-lg font-extrabold mt-2">${Number(p.score)||0}%</p>
              <p class="text-[10px] text-muted-theme">${p.correct||0} correct</p>
            </div>
          </div>` : `<div></div>`).join("")}
        </div>
        <div class="space-y-3 pt-2">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Score comparison</h4>
          ${leaderboard.map((p,i)=>`<div class="space-y-1.5">
            <div class="flex justify-between gap-3 text-xs"><span class="font-medium truncate">${i+1}. ${Utils.escapeHTML(p.name || "Player")}</span><span class="font-mono font-semibold">${Number(p.score)||0}%</span></div>
            <div class="h-3 rounded-full bg-zinc-500/15 overflow-hidden"><div class="h-full rounded-full ${i===0 ? "bg-amber-500" : "bg-indigo-500"}" style="width:${Math.max(0,Math.min(100,Number(p.score)||0))}%"></div></div>
            <p class="text-[10px] text-muted-theme">${p.accuracy||0}% accuracy · ${p.correct||0} correct · ${p.incorrect||0} incorrect · ${p.unattempted||0} skipped · ${Number.isFinite(p.completionMs) ? Utils.formatDuration(Math.ceil(p.completionMs/1000)) : "Completion time unavailable"}</p>
          </div>`).join("")}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
          <div class="rounded-lg surface-subtle p-3"><p class="text-[10px] text-muted-theme">Top accuracy</p><p class="text-sm font-semibold mt-1">${Utils.escapeHTML([...leaderboard].sort((a,b)=>(b.accuracy||0)-(a.accuracy||0))[0]?.name || "—")}</p><p class="text-xs text-emerald-400">${[...leaderboard].sort((a,b)=>(b.accuracy||0)-(a.accuracy||0))[0]?.accuracy ?? "—"}%</p></div>
          <div class="rounded-lg surface-subtle p-3"><p class="text-[10px] text-muted-theme">Fastest finisher</p><p class="text-sm font-semibold mt-1">${Utils.escapeHTML([...leaderboard].filter(p=>Number.isFinite(p.completionMs)).sort((a,b)=>a.completionMs-b.completionMs)[0]?.name || "—")}</p><p class="text-xs text-sky-400">${(()=>{const p=[...leaderboard].filter(x=>Number.isFinite(x.completionMs)).sort((a,b)=>a.completionMs-b.completionMs)[0];return p?Utils.formatDuration(Math.ceil(p.completionMs/1000)):"Not recorded";})()}</p></div>
          <div class="rounded-lg surface-subtle p-3"><p class="text-[10px] text-muted-theme">Score difference</p><p class="text-sm font-semibold mt-1">${leaderboard.length>1 ? Math.max(0,(leaderboard[0].score||0)-(leaderboard[1].score||0))+" points" : "Solo round"}</p><p class="text-xs text-muted-theme">Winner vs. runner-up</p></div>
        </div>
      </section><section class="surface-card rounded-xl p-5 sm:p-6"><h3 class="font-semibold mb-4">Final leaderboard</h3>${renderLeaderboard(true)}</section>
      <section class="surface-card rounded-xl p-5 sm:p-6 space-y-4" aria-labelledby="multiplayer-answer-review-title">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div><h3 id="multiplayer-answer-review-title" class="font-semibold">Your answer review</h3><p class="text-xs text-muted-theme mt-1">Only your own responses are shown here.</p></div>
          <span class="multiplayer-accent-badge px-2.5 py-1 rounded-full text-[11px] font-semibold">${canonicalQuiz.questions.length} questions</span>
        </div>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Filter your answer review">
          ${[["all","All"],["correct","Correct"],["incorrect","Incorrect"],["unattempted","Unanswered"]].map(([key,label])=>`<button type="button" data-filter="${key}" onclick="Multiplayer.setReviewFilter(this.dataset.filter)" aria-pressed="${multiplayerReviewFilter===key}" class="px-3 py-1.5 rounded-full border text-xs font-semibold ${multiplayerReviewFilter===key ? "bg-indigo-600 border-indigo-500 text-white" : "border-theme surface-subtle"}">${label} <span class="opacity-75">${reviewCounts[key]}</span></button>`).join("")}
        </div>
        <div class="space-y-3">${personalReview || '<p class="text-xs text-muted-theme py-3">No questions match this filter.</p>'}</div>
      </section>

    </div>`;
  }

  function setReviewFilter(filter) {
    multiplayerReviewFilter = ["all", "correct", "incorrect", "unattempted"].includes(filter) ? filter : "all";
    App.renderCurrentView();
  }

  function acceptGuestRematch() {
    if (!pendingGuestRematch || role !== "guest") return;
    pendingGuestRematch.acceptRequested = true;
    if (connection?.open) {
      try {
        connection.send({ type: "rematch_accept", rematchId: pendingGuestRematch.id });
        Utils.toast("Rematch accepted. Waiting for the host to start the new round.", "success");
      } catch (error) {
        console.warn("Could not send rematch acceptance; reconnecting:", error);
        connection = null;
        if (peer?.disconnected) retrySignaling(peer);
        else connectToHost();
        Utils.toast("Connection interrupted. Your acceptance will be sent after reconnecting.", "warning");
      }
      return;
    }
    if (connection && !connection.open) connection = null;
    if (peer?.disconnected) retrySignaling(peer);
    else connectToHost();
    Utils.toast("Reconnecting to send your rematch acceptance…", "info");
  }

  function declineGuestRematch() {
    if (!pendingGuestRematch || role !== "guest") return;
    if (connection?.open) connection.send({ type: "rematch_decline", rematchId: pendingGuestRematch.id });
    pendingGuestRematch = null; App.renderCurrentView(); Utils.toast("Rematch declined.", "info");
  }

  function renderGuestRematchDialog() {
    if (!pendingGuestRematch || role !== "guest") return "";
    const offer = pendingGuestRematch;
    return `<div class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="guest-rematch-title">
      <div class="surface-card w-full max-w-md rounded-2xl border border-emerald-500/30 p-5 sm:p-6 shadow-2xl space-y-4">
        <div class="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center"><i data-lucide="refresh-cw" class="w-5 h-5"></i></div>
        <div><p class="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">Rematch invitation</p><h2 id="guest-rematch-title" class="text-xl font-semibold mt-1">Play another round?</h2><p class="text-sm text-muted-theme mt-1">The host has invited you to a new quiz in the same room.</p></div>
        <dl class="rounded-xl surface-subtle p-3 space-y-2 text-sm">
          <div class="flex justify-between gap-3"><dt class="text-muted-theme">Quiz</dt><dd class="font-semibold text-right break-words">${Utils.escapeHTML(offer.quizTitle)}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-muted-theme">Host</dt><dd class="font-medium text-right">${Utils.escapeHTML(offer.hostName)}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-muted-theme">Room</dt><dd class="font-mono font-semibold">${Utils.escapeHTML(offer.roomCode)}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-muted-theme">Questions</dt><dd class="font-medium">${offer.questionCount}</dd></div>
        </dl>
        <div class="grid grid-cols-2 gap-2"><button onclick="Multiplayer.declineGuestRematch()" class="px-3 py-3 rounded-xl border border-theme text-sm font-semibold hover:bg-zinc-500/10">Decline</button><button onclick="Multiplayer.acceptGuestRematch()" class="px-3 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold">Accept Rematch</button></div>
      </div>
    </div>`;
  }
  function startSameQuizRematch() {
    if (!canonicalQuiz) {
      Utils.toast("The current quiz is unavailable for a rematch.", "error");
      return;
    }
    startRematch(canonicalQuiz);
  }

  function renderRematchDialog() {
    if (!rematchDialogOpen || role !== "host") return "";
    const quizzes = StorageService.getQuizzes();
    const preloadedSets = PreloadedQuestions.getQuizSets();
    const showPreloaded = hostQuizMode === "preloaded" && TestSeriesAccess.isOwner();
    return `<div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="rematch-dialog-title">
      <div class="surface-card rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-2xl border border-emerald-500/25">
        <div class="flex items-start justify-between gap-4">
          <div><p class="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">Same room - Same players</p><h2 id="rematch-dialog-title" class="text-xl font-semibold mt-1">Host a Rematch</h2><p class="text-xs text-muted-theme mt-1">Choose a Test Series question set for the next round.</p></div>
          <button type="button" onclick="Multiplayer.closeRematchDialog()" aria-label="Close rematch dialog" class="p-2 rounded-lg border border-theme hover:bg-zinc-500/10"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <div class="space-y-3">
          <label class="block text-xs font-medium text-muted-theme">Search Test Series<input id="multiplayer-rematch-search" type="search" oninput="Multiplayer.filterRematchTestSeries(this.value)" placeholder="Search English title, topic or folder…" class="mt-1.5 w-full px-3.5 py-3 rounded-xl surface-subtle border border-theme text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" /></label>
          <div id="multiplayer-rematch-results" class="max-h-64 overflow-y-auto space-y-2 pr-1" aria-label="Test Series results">
            ${preloadedSets.map((entry) => {
              const title = entry.title || entry.name || entry.path;
              const searchText = [title, entry.name, entry.folder, entry.path, entry.subject, ...(entry.topics || [])].join(" ").toLowerCase();
              const selected = rematchSelectedPath === entry.path;
              return `<button type="button" data-rematch-path="${Utils.escapeHTML(entry.path)}" data-search-text="${Utils.escapeHTML(searchText)}" aria-pressed="${selected}" onclick="Multiplayer.selectRematchTestSeries(this.dataset.rematchPath)" class="rematch-series-option w-full text-left rounded-xl border ${selected ? "border-emerald-500 bg-emerald-500/10" : "border-theme surface-subtle"} px-3.5 py-3 hover:border-emerald-500/60 transition-colors">
                <span class="flex items-center justify-between gap-3"><span class="min-w-0"><span class="block text-sm font-semibold truncate">${Utils.escapeHTML(title)}</span><span class="block text-[11px] text-muted-theme mt-1">${Utils.escapeHTML((entry.folder || "General").replace(/[-_]/g, " "))} · ${entry.metadataLoaded ? entry.questionCount + " questions" : "Loading details..."}</span></span><i data-lucide="${selected ? "check-circle-2" : "circle"}" class="w-4 h-4 shrink-0"></i></span>
              </button>`;
            }).join("")}
          </div>
          <p id="multiplayer-rematch-search-empty" class="${preloadedSets.length ? "hidden" : ""} text-xs text-muted-theme">${preloadedSets.length ? "No matching Test Series found." : "No Test Series available. Sync the library and try again."}</p>
          <button id="multiplayer-rematch-start" type="button" onclick="Multiplayer.startPreloadedRematch()" ${rematchSelectedPath ? "" : "disabled"} class="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:cursor-not-allowed">Start Test Series Rematch</button>
        </div>
      </div>
    </div>`;
  }
  // Pause reconnect attempts while offline; resume when connectivity returns.
  window.addEventListener("offline", () => {
    if (!role || (status === "ended" && !(role === "guest" && pendingGuestRematch))) return;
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
    if (!role || (status === "ended" && !(role === "guest" && pendingGuestRematch))) return;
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
    hostTestSeries,
    setHostQuizMode,
    setHostSetupStep,
    createSelectedRoom,
    setReviewFilter,
    openRematchDialog,
    closeRematchDialog,
    acceptGuestRematch,
    declineGuestRematch,
    startSavedRematch,
    startPreloadedRematch,
    filterRematchTestSeries,
    selectRematchTestSeries,
    startSameQuizRematch,
    updateHostName,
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
    setMatchingSelection,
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

    if (q.type === "single_select" || q.type === "true_false" || q.type === "assertion_reason") {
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
      negativeMarkValue: negativeMarking ? Number(negativeMarkValue) || 0 : 0,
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
    recipient.textContent = "quizly Learner";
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
      recipient.textContent = name.trim() || "quizly Learner";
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

    const totalSavedQuizzes = quizzes.length;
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
      totalSavedQuizzes,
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
    const rootStyles = getComputedStyle(document.documentElement);
    const themeColor = (name) => rootStyles.getPropertyValue(name).trim();
    const gridColor = themeColor("--neo-chart-grid");
    const textColor = themeColor("--text-muted");
    const violet = themeColor("--neo-violet");
    const violetSoft = themeColor("--neo-violet-soft");
    const sky = themeColor("--neo-sky");
    const mint = themeColor("--neo-mint");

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
                borderColor: violet,
                backgroundColor: violetSoft,
                fill: true,
                tension: 0.35,
              },
              {
                label: "Accuracy %",
                data: ordered.map((a) => a.accuracy),
                borderColor: sky,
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
                backgroundColor: mint,
                borderRadius: 2,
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
    if (theme === "dark") html.classList.add("dark");
    else html.classList.remove("dark");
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
  return { applyTheme, toggleTheme };
})();

/**
 * ============================================================================
 * MODULE 10: app.js — View Routing, UI Templates & Event Handlers
 * ============================================================================
 */
const App = (() => {
  let currentRoute = "dashboard";
  let currentResultId = null;
  let savedFilter = { search: "", subject: "ALL" };
  let resultReviewFilter = "all";
  let bankFilter = { search: "", subject: "ALL", difficulty: "ALL" };
  let mistakesFilter = { search: "", subject: "ALL" };
  let manualBuilder = null;
  function createManualBuilderQuestion() { return { type:"single_select",question:"",assertion:"",reason:"",options:["","","",""],correctAnswer:0,correctAnswers:[0],pairs:[{left:"",right:""},{left:"",right:""},{left:"",right:""},{left:"",right:""}],correctMapping:[0,1,2,3],explanation:"" }; }
  function resetManualBuilder() { manualBuilder = { title: "", subject: "", difficulty: "Medium", language: "Hindi", timerMinutes: 10, negativeMarking: false, negativeMarkValue: 0.25, questions: [createManualBuilderQuestion()] }; }

  const ROUTE_META = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Practice quizzes and track your learning progress",
    },
    preloaded: {
      title: "Test Series",
      subtitle: "Browse and practice question sets synced from your GitHub repository",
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
      subtitle: "Manage, practice, export, or import quizzes",
    },
    builder: { title: "Manual Quiz Builder", subtitle: "Create a custom quiz and save it to Saved Quizzes" },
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
      subtitle: "Manage preferences, backups, and local data",
    },
    about: {
      title: "About the Developer",
      subtitle: "Meet the builder behind QuizForge and explore public GitHub activity",
    },
  };

  function init() {
    const settings = StorageService.getSettings();
    SettingsManager.applyTheme(settings.theme);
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
    const preloadedQuestionCount = document.getElementById("nav-preloaded-question-count");
    const liveBadge = document.getElementById("nav-active-badge");
    if (savedCount) savedCount.textContent = StorageService.getQuizzes().length;
    if (bankCount) bankCount.textContent = StorageService.getBank().length;
    if (mistakeCount)
      mistakeCount.textContent = StorageService.getMistakes().length;
    if (preloadedQuestionCount) {
      const sets = typeof PreloadedQuestions !== "undefined" ? PreloadedQuestions.getQuizSets() : [];
      const total = sets.reduce((sum, item) => sum + (item.metadataLoaded && Number.isFinite(Number(item.questionCount)) ? Number(item.questionCount) : 0), 0);
      preloadedQuestionCount.textContent = total.toLocaleString();
      preloadedQuestionCount.title = `Total available questions across ${sets.length} Test Series`;
      preloadedQuestionCount.setAttribute("aria-label", `${total} available questions`);
    }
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
      btn.className = `nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-sm font-medium transition-colors ${ 
        isMatch
          ? "bg-indigo-500/10 text-indigo-400"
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

    // Clear MathJax's cached nodes before replacing dynamic quiz content.
    if (window.MathJax?.typesetClear) window.MathJax.typesetClear([main]);

    switch (currentRoute) {
      case "dashboard":
        main.innerHTML = renderDashboardView();
        break;
      case "preloaded":
        if (!TestSeriesAccess.isOwner()) { main.innerHTML = ""; navigate("dashboard"); return; }
        main.innerHTML = PreloadedQuestions.renderView();
        PreloadedQuestions.bindEvents();
        break;
      case "practice":
        main.innerHTML = renderPracticeView();
        break;
      case "multiplayer":
        main.innerHTML = Multiplayer.renderView();
        break;
      case "saved":
        main.innerHTML = renderSavedQuizzesView();
        break;
      case "builder":
        main.innerHTML = renderManualQuizBuilderView();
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
      case "about":
        main.innerHTML = renderAboutView();
        loadDeveloperActivity(false);
        break;
    }

    if (window.lucide) lucide.createIcons();
    if(window.MathJax?.typesetPromise)window.MathJax.typesetPromise([main]).catch(error=>console.warn("MathJax typesetting failed:",error));
  }

  // ------------------------------------------------------------------------
  // VIEW 1: DASHBOARD
  // ------------------------------------------------------------------------
  function renderDashboardView() {
    const stats = AnalyticsEngine.computeSummary();
    const quizzes = StorageService.getQuizzes().slice(0, 4);
    const activeSession =
      QuizEngine.getState() || StorageService.getActiveSession();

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
                <h2 class="text-xl sm:text-2xl font-semibold tracking-tight">Welcome back to quizly</h2>
                <p class="text-sm text-muted-theme mt-1">Browse quizzes, practice, and track your progress in one place.</p>
              </div>
            </div>

            <!-- KPI Metric Cards -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="surface-card rounded-xl p-5">
                <div class="flex items-center justify-between text-muted-theme mb-3">
                  <span class="text-xs font-medium">Saved Quizzes</span>
                  <i data-lucide="layers" class="w-4 h-4 text-indigo-500"></i>
                </div>
                <div class="text-2xl font-semibold tracking-tight">${stats.totalSavedQuizzes}</div>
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
                  <button onclick="App.navigate('history')" class="text-link-control text-xs font-medium text-indigo-400 hover:text-indigo-300">View all</button>
                </div>

                ${
                  stats.recentAttempts.length === 0
                    ? `<div class="py-10 text-center border border-dashed border-theme rounded-xl">
                        <i data-lucide="clipboard-list" class="w-8 h-8 mx-auto text-muted-theme mb-2"></i>
                        <p class="text-sm font-medium">No attempts recorded yet</p>
                        <p class="text-xs text-muted-theme mt-1 mb-4">Import a quiz or choose one from your library to begin.</p>
                        <button onclick="App.navigate('saved')" class="px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">Open Quiz Library</button>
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
                    <button onclick="App.navigate('saved')" class="text-link-control text-xs text-indigo-400">Library</button>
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
  // ------------------------------------------------------------------------
  // VIEW 3: INTERACTIVE PRACTICE ENGINE
  // ------------------------------------------------------------------------
  function renderPracticeView() {
    const state = QuizEngine.getState();
    if (!state) {
      const savedSession = StorageService.getActiveSession();
      const savedQuizzes = StorageService.getQuizzes();
      return `
            <div class="max-w-3xl mx-auto space-y-4">
              <section class="surface-card rounded-2xl p-6 sm:p-8 text-center space-y-4">
                <div class="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto">
                  <i data-lucide="play" class="w-6 h-6"></i>
                </div>
                <h2 class="text-lg font-semibold">Practice Session</h2>
                <p class="text-sm text-muted-theme">Resume your unfinished quiz or choose a test to practice.</p>
                <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
                  ${
                    savedSession
                      ? `<button onclick="QuizEngine.resumeActiveSession()" class="px-4 py-2.5 rounded-lg text-xs font-medium bg-emerald-600 text-white">Resume Unfinished Quiz</button>`
                      : ""
                  }
                  <button onclick="App.navigate('saved')" class="px-4 py-2.5 rounded-lg text-xs font-medium bg-indigo-600 text-white">Choose a Quiz</button>
                </div>
              </section>
              <section class="surface-card rounded-2xl p-5 sm:p-6 space-y-4 border border-indigo-500/20">
                <div class="flex items-start gap-3"><span class="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0"><i data-lucide="shuffle" class="w-5 h-5"></i></span><div><h3 class="text-base font-semibold">Random Mixed Quiz</h3><p class="text-xs text-muted-theme mt-1">Questions are picked randomly across all Test Series, with no repeated topic in one session.</p></div></div>
                <div class="flex flex-wrap items-end gap-3">
                  <label class="text-xs font-medium text-muted-theme flex-1 min-w-28">Number of questions<input id="practice-random-count" type="number" min="1" max="100" value="20" class="mt-1.5 w-full px-3 py-2.5 rounded-lg surface-subtle border border-theme text-sm" /></label>
                  <button type="button" onclick="QuizEngine.startRandomPractice(Number(document.getElementById('practice-random-count')?.value || 20))" class="px-5 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"><i data-lucide="shuffle" class="w-3.5 h-3.5 inline mr-1"></i>Start Random Quiz</button>
                </div>
                <p class="text-[11px] text-muted-theme">Only one question is selected from each topic. Available question count depends on your synced Test Series library.</p>
              </section>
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
      answered_marked: "border-amber-500/40 bg-amber-500/15 text-amber-400",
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
                    ? `<div class="quiz-timer-badge flex items-center gap-2 px-3 py-1.5 rounded-lg surface-subtle font-mono text-sm">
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
            <div class="quiz-progress-track" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${currentIndex + 1}">
              <div class="quiz-progress-fill" style="width: ${progressPct}%"></div>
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
                          </div>
                        </div>

                        <!-- Question Text -->
                        <div class="text-base sm:text-lg font-medium leading-relaxed">
                          <span class="text-indigo-400 font-mono mr-1.5">Q${currentIndex + 1}.</span>
                          ${Utils.escapeHTMLWithLineBreaks(q.question)}
                        </div>
                        ${q.type==="assertion_reason"?`<div class="rounded-xl border border-theme surface-subtle p-3 text-sm space-y-2"><p><b class="text-indigo-400">Assertion (A):</b> ${Utils.escapeHTML(q.assertion||"")}</p><p><b class="text-indigo-400">Reason (R):</b> ${Utils.escapeHTML(q.reason||"")}</p></div>`:""}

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
                          <button onclick="QuizEngine.toggleMarkForReview()" class="quiz-review-toggle px-3 py-2 rounded-lg text-xs font-medium border ${
                            markedForReview[currentIndex]
                              ? "is-marked"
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
                      <div class="quiz-action-bar pt-4 border-t border-theme flex items-center justify-end gap-3" role="group" aria-label="Question navigation">
                        <div class="flex items-center justify-between gap-2 w-full">
                          <button type="button" aria-label="Previous question" onclick="QuizEngine.goToQuestion(${currentIndex - 1})" ${currentIndex === 0 ? "disabled" : ""} class="px-3.5 py-2 rounded-lg text-xs font-medium border border-theme hover:bg-zinc-500/10 disabled:opacity-40 inline-flex items-center gap-1">
                            <i data-lucide="chevron-left" class="w-4 h-4"></i>
                            <span>Previous</span>
                          </button>
                          ${
                            currentIndex < total - 1
                              ? `<button type="button" aria-label="Next question" onclick="QuizEngine.goToQuestion(${currentIndex + 1})" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center gap-1">
                                  <span>Next</span>
                                  <i data-lucide="chevron-right" class="w-4 h-4"></i>
                                </button>`
                              : `<button type="button" aria-label="Submit quiz" onclick="QuizEngine.confirmSubmit()" class="px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white">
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
    const feedbackIcon = (kind) => kind === "correct"
      ? '<span class="quiz-feedback-icon quiz-feedback-correct" role="img" aria-label="Correct answer"><svg class="quiz-feedback-check-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="quiz-feedback-check-ring" cx="12" cy="12" r="9.25"></circle><path class="quiz-feedback-check-path" d="m7.5 12.3 3 3 6.2-6.6"></path></svg></span>'
      : '<span class="quiz-feedback-icon quiz-feedback-incorrect" aria-label="Incorrect answer"><i data-lucide="x-circle" class="w-5 h-5"></i></span>';

    if (q.type === "single_select" || q.type === "true_false" || q.type === "assertion_reason") {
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
          const statusIcon = showInstant && isCorrectOption
            ? feedbackIcon("correct")
            : showInstant && selected
              ? feedbackIcon("incorrect")
              : "";
          return `
                <button type="button" onclick="QuizEngine.selectSingleAnswer(${idx})" class="quiz-answer-option w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${answerStateClass} ${showInstant && selected && isCorrectOption ? "quiz-answer-success" : showInstant && selected ? "quiz-answer-error" : ""}">
                  <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-semibold shrink-0 ${
                    showInstant && isCorrectOption
                      ? "bg-emerald-600 text-white"
                      : showInstant && selected
                        ? "bg-rose-600 text-white"
                        : selected
                          ? "bg-indigo-600 text-white"
                          : "border border-theme text-muted-theme"
                  }">${letter}</span>
                  <span class="text-sm flex-1">${Utils.escapeHTML(opt)}</span>
                  ${statusIcon}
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
                const statusIcon = showInstant && isCorrectOption
                  ? feedbackIcon("correct")
                  : showInstant && selected
                    ? feedbackIcon("incorrect")
                    : "";
                return `
                  <button type="button" onclick="QuizEngine.toggleMultiAnswer(${idx})" class="quiz-answer-option w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 ${answerStateClass} ${showInstant && selected && isCorrectOption ? "quiz-answer-success" : showInstant && selected ? "quiz-answer-error" : ""}">
                    <span class="w-5 h-5 rounded flex items-center justify-center border shrink-0 ${
                      showInstant && isCorrectOption
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : showInstant && selected
                          ? "bg-rose-600 border-rose-600 text-white"
                          : selected
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-theme"
                    }">
                      ${selected ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ""}
                    </span>
                    <span class="text-sm flex-1">${Utils.escapeHTML(opt)}</span>
                    ${statusIcon}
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
              <div class="relative">
                <input
                  type="text"
                  value="${Utils.escapeHTML(userAns || "")}"
                  oninput="QuizEngine.setFillBlankAnswer(this.value)"
                  onchange="QuizEngine.checkInstantFeedback()"
                  placeholder="Enter missing word or phrase..."
                  class="w-full px-4 py-3 pr-12 rounded-xl surface-subtle border ${answerStateClass} text-sm focus:outline-none"
                />
                ${showInstant ? feedbackIcon(answerCorrect ? "correct" : "incorrect") : ""}
              </div>
            </div>
          `;
    }

    if (q.type === "matching") {
      const pairs = Array.isArray(q.pairs) ? q.pairs : [];
      const rightOptions = Array.isArray(q.shuffledRight) ? q.shuffledRight : pairs.map(pair => pair.right);
      const correctMapping = Array.isArray(q.correctMapping) ? q.correctMapping : pairs.map((_, index) => index);
      if (!pairs.length || rightOptions.length !== pairs.length) return '<p class="text-xs text-rose-400">This matching question has incomplete pair data.</p>';
      const currentMatches = Array.isArray(userAns) ? userAns : [];
      const activeLeft = Number.isInteger(QuizEngine.getState()?.pendingMatchingLeftIndex) ? QuizEngine.getState().pendingMatchingLeftIndex : null;
      const leftCards = pairs.map((pair, leftIdx) => {
        const selectedRight = currentMatches[leftIdx];
        const hasMatch = selectedRight !== null && selectedRight !== undefined;
        const isCorrect = showInstant && hasMatch && Number(selectedRight) === Number(correctMapping[leftIdx]);
        const isWrong = showInstant && hasMatch && !isCorrect;
        const active = activeLeft === leftIdx;
        return `<button type="button" onclick="QuizEngine.setMatchingSelection('left', ${leftIdx})" aria-pressed="${active}" class="w-full text-left p-3 rounded-xl border transition-all ${active ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500" : isCorrect ? "border-emerald-500 bg-emerald-500/10" : isWrong ? "border-rose-500 bg-rose-500/10" : "border-theme surface-subtle"}"><span class="flex items-center justify-between gap-2 text-[10px] text-muted-theme"><span>LEFT ${leftIdx + 1}</span><span>${hasMatch ? "Matched ✓" : active ? "Choose a match →" : "Tap to select"}</span></span><span class="block mt-1 text-sm font-medium">${Utils.escapeHTML(pair.left)}</span>${hasMatch ? `<span class="block mt-2 text-xs text-indigo-300">↳ ${Utils.escapeHTML(rightOptions[Number(selectedRight)] ?? "")}</span>` : ""}${showInstant && hasMatch ? feedbackIcon(isCorrect ? "correct" : "incorrect") : ""}</button>`;
      }).join("");
      const rightCards = rightOptions.map((label, rightIdx) => {
        const assigned = currentMatches.findIndex(value => value !== null && value !== undefined && Number(value) === rightIdx);
        return `<button type="button" onclick="QuizEngine.setMatchingSelection('right', ${rightIdx})" ${activeLeft === null ? "disabled" : ""} class="w-full text-left p-3 rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${assigned >= 0 ? "border-emerald-500/50 bg-emerald-500/10" : "border-theme surface-subtle hover:border-indigo-500/50"}"><span class="flex items-center justify-between gap-2 text-[10px] text-muted-theme"><span>RIGHT ${String.fromCharCode(65 + rightIdx)}</span><span>${assigned >= 0 ? "Assigned" : "Available"}</span></span><span class="block mt-1 text-sm">${Utils.escapeHTML(label)}</span></button>`;
      }).join("");
      const matched = currentMatches.filter(value => value !== null && value !== undefined).length;
      return `<div class="space-y-3"><p class="text-xs text-muted-theme">Tap a left item, then tap its matching option on the right. Select another left item to change a match.</p><div class="grid grid-cols-2 gap-2.5"><div class="space-y-2">${leftCards}</div><div class="space-y-2">${rightCards}</div></div><div class="flex items-center justify-between text-xs text-muted-theme"><span>${matched} of ${pairs.length} matched</span><button type="button" onclick="QuizEngine.clearCurrentAnswer()" class="text-rose-400">Clear all</button></div></div>`;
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
      }, "quizly-result.png");
      Utils.toast(mode === "shared" ? "Result image shared." : "Result image downloaded. You can now attach it to a message.", "success");
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Could not share result image:", error);
        Utils.toast(error.message || "Could not create the result image.", "error");
      }
    }
  }

  function setResultReviewFilter(filter) {
    resultReviewFilter = ["all", "correct", "incorrect", "unattempted"].includes(filter) ? filter : "all";
    renderCurrentView();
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

                <div class="flex flex-wrap items-center gap-2 no-print" role="group" aria-label="Assessment result actions">
                  <button type="button" onclick="App.practiceIncorrect('${attempt.id}')" aria-label="Practice incorrect answers" title="Practice incorrect answers" class="w-9 h-9 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center">
                    <i data-lucide="rotate-ccw" class="w-4 h-4 text-amber-400"></i>
                  </button>
                  <button type="button" onclick="CertificateManager.open('${attempt.id}')" aria-label="Certificate" title="Certificate" class="w-9 h-9 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center">
                    <i data-lucide="award" class="w-4 h-4"></i>
                  </button>
                  <button type="button" onclick="App.shareResultCard(&quot;${attempt.id}&quot;)" aria-label="Share result image" title="Share result image" class="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center justify-center">
                    <i data-lucide="image" class="w-4 h-4"></i>
                  </button>
                  <button type="button" onclick="window.print()" aria-label="Print" title="Print" class="w-9 h-9 rounded-xl border border-theme hover:bg-zinc-500/10 inline-flex items-center justify-center">
                    <i data-lucide="printer" class="w-4 h-4"></i>
                  </button>
                  <button type="button" onclick="App.launchSavedQuiz('${attempt.quizId}')" aria-label="Retake quiz" title="Retake quiz" class="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center justify-center">
                    <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                  </button>
                </div>
              </div>

              <!-- Clear total marks summary: every question carries one base mark. -->
              <div class="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p class="text-xs font-semibold uppercase tracking-wider text-muted-theme">Final marks</p>
                  <p class="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">${Number(attempt.totalMarks || 0).toFixed(2).replace(/\.00$/,"")} <span class="text-base font-semibold text-muted-theme">/ ${attempt.maxMarks || attempt.totalQuestions}</span></p>
                  <p class="text-xs text-muted-theme mt-1">1 mark per question${attempt.negativeMarking ? " · negative marking applied to incorrect answers" : ""}</p>
                </div>
                <div class="sm:text-right">
                  <p class="text-2xl font-bold text-emerald-400">${attempt.scorePercentage}%</p>
                  <p class="text-xs text-muted-theme">Overall score</p>
                </div>
              </div>

              <!-- Key Score Metrics -->
              <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div class="p-3.5 rounded-xl surface-subtle score-sticker score-sticker-violet">
                  <div class="text-xs text-muted-theme">Score</div>
                  <div class="text-xl font-semibold text-indigo-400 mt-0.5">${attempt.scorePercentage}%</div>
                  <div class="text-[11px] text-muted-theme">${attempt.totalMarks} / ${attempt.maxMarks} marks</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle score-sticker score-sticker-sky">
                  <div class="text-xs text-muted-theme">Accuracy</div>
                  <div class="text-xl font-semibold text-sky-400 mt-0.5">${attempt.accuracy}%</div>
                  <div class="text-[11px] text-muted-theme">On attempted Qs</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle score-sticker score-sticker-mint">
                  <div class="text-xs text-muted-theme">Correct</div>
                  <div class="text-xl font-semibold text-emerald-500 mt-0.5">${attempt.correctCount}</div>
                  <div class="text-[11px] text-muted-theme">Right answers</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle score-sticker score-sticker-yellow">
                  <div class="text-xs text-muted-theme">Incorrect</div>
                  <div class="text-xl font-semibold text-rose-500 mt-0.5">${attempt.incorrectCount}</div>
                  <div class="text-[11px] text-muted-theme">${attempt.negativeMarking ? "Neg. marking on" : "No penalty"}</div>
                </div>
                <div class="p-3.5 rounded-xl surface-subtle score-sticker score-sticker-coral">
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
                        ? `<button onclick="App.navigate('mistakes')" class="mt-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white no-print">
                            Review Mistake Notebook ${Utils.escapeHTML(attempt.weakTopics[0])}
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
              <div class="flex flex-wrap gap-2 no-print" role="group" aria-label="Filter answer review">
                ${[["all","All",attempt.breakdown.length],["correct","Correct",attempt.correctCount],["incorrect","Incorrect",attempt.incorrectCount],["unattempted","Unanswered",attempt.unattemptedCount]].map(([key,label,count]) => `<button type="button" data-filter="${key}" onclick="App.setResultReviewFilter(this.dataset.filter)" aria-pressed="${resultReviewFilter===key}" class="px-3 py-1.5 rounded-full border text-xs font-semibold ${resultReviewFilter===key ? "bg-indigo-600 border-indigo-500 text-white" : "border-theme surface-subtle"}">${label} <span class="opacity-75">${count}</span></button>`).join("")}
              </div>
              ${attempt.breakdown
                .map((item, idx) => ({item,idx}))
                .filter(({item}) => resultReviewFilter === "all" || item.status === resultReviewFilter)
                .map(({item,idx}) => {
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
                    <div class="review-question-card surface-card rounded-xl p-4 sm:p-5 space-y-3 review-status-${item.status}">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="review-status-pill review-status-pill-${item.status}"><i data-lucide="${item.status === "correct" ? "check-circle-2" : item.status === "incorrect" ? "x-circle" : "minus-circle"}" class="w-3.5 h-3.5"></i>${item.status === "unattempted" ? "Skipped" : item.status === "correct" ? "Correct answer" : "Incorrect answer"}</span>
                          <span class="px-2.5 py-1 rounded-full text-[11px] font-bold border ${item.status === "correct" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : item.status === "incorrect" ? "border-rose-500/30 bg-rose-500/10 text-rose-400" : "border-theme surface-subtle text-muted-theme"}">${item.status === "correct" ? "+1" : item.status === "incorrect" && attempt.negativeMarking ? "-" + Number(attempt.negativeMarkValue || 0).toFixed(2).replace(/0+$/,"").replace(/\\.$/,"") : "0"} / 1 mark</span>
                          <span class="text-xs text-muted-theme">${Utils.escapeHTML(q.difficulty)} • ${Utils.escapeHTML(q.topic)} • ${item.timeSpent}s</span>
                        </div>
                        <button onclick="App.bookmarkFromResult('${attempt.id}', ${idx})" class="mistake-action-chip mistake-save-chip no-print"><i data-lucide="bookmark-plus" class="w-3.5 h-3.5"></i><span>Save to Bank</span></button>
                      </div>

                      <p class="text-sm sm:text-base font-medium">
                        <span class="font-mono text-indigo-400 mr-1">Q${idx + 1}.</span>
                        ${Utils.escapeHTMLWithLineBreaks(q.question)}
                      </p>
                      ${q.type==="assertion_reason"?`<div class="rounded-xl border border-theme surface-subtle p-3 text-xs space-y-2"><p><strong class="text-indigo-400">Assertion (A):</strong> ${Utils.escapeHTML(q.assertion||"")}</p><p><strong class="text-indigo-400">Reason (R):</strong> ${Utils.escapeHTML(q.reason||"")}</p></div>`:""}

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
    if (q.type === "single_select" || q.type === "true_false" || q.type === "assertion_reason") {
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
                  cls = "review-option-correct";
                else if (isUser)
                  cls = "review-option-incorrect";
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
                  cls = "review-option-correct";
                else if (isUser)
                  cls = "review-option-incorrect";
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

    if (q.type === "matching" || q.type === "match_following") {
      const pairs = Array.isArray(q.pairs) ? q.pairs : [];
      const userArr = Array.isArray(userAnswer) ? userAnswer : [];
      const rightOptions = Array.isArray(q.shuffledRight) && q.shuffledRight.length
        ? q.shuffledRight
        : pairs.map(pair => pair?.right ?? "");
      const correctMapping = Array.isArray(q.correctMapping) ? q.correctMapping : pairs.map((_, idx) => idx);
      return `<div class="space-y-1.5 text-xs">
        ${pairs.map((pair, idx) => {
          const chosenIdx = userArr[idx];
          const chosenText = chosenIdx !== null && chosenIdx !== undefined && rightOptions[Number(chosenIdx)] !== undefined
            ? rightOptions[Number(chosenIdx)]
            : "Unmatched";
          const correctIdx = Number(correctMapping[idx]);
          const isCorrect = chosenIdx !== null && chosenIdx !== undefined && Number(chosenIdx) === correctIdx;
          const correctText = rightOptions[correctIdx] ?? pair?.right ?? "Correct match unavailable";
          return `<div class="p-2.5 rounded-lg border ${isCorrect ? "review-option-correct" : "surface-subtle border-theme"} flex flex-wrap justify-between gap-2">
            <span><strong>${Utils.escapeHTML(pair?.left ?? "")}</strong> → ${Utils.escapeHTML(correctText)}</span>
            <span class="${isCorrect ? "text-emerald-400" : "text-muted-theme"}">Your match: ${Utils.escapeHTML(chosenText)} ${isCorrect ? "✓" : ""}</span>
          </div>`;
        }).join("")}
      </div>`;
    }
    return "";
  }

  // ------------------------------------------------------------------------
  // VIEW 5: SAVED QUIZZES LIBRARY
  // ------------------------------------------------------------------------

  function renderManualQuizBuilderView() {
    if(!manualBuilder)resetManualBuilder();const state=manualBuilder;
    const kinds={single_select:"Single Choice",multi_select:"Multi Select",matching:"Match Following",assertion_reason:"Assertion & Reason"};
    return `<div class="max-w-4xl mx-auto space-y-5 pb-8">
      <div class="surface-card rounded-2xl p-4 space-y-3"><h2 class="font-bold">Quiz details</h2>
      <div class="grid sm:grid-cols-2 gap-3">
      <label class="text-xs">Quiz name *<input id="builder-title" value="${Utils.escapeHTML(state.title)}" oninput="App.updateManualQuizField('title',this.value)" class="w-full mt-1 p-2.5 rounded-xl surface-subtle border border-theme"/></label>
      <label class="text-xs">Subject *<input value="${Utils.escapeHTML(state.subject)}" oninput="App.updateManualQuizField('subject',this.value)" class="w-full mt-1 p-2.5 rounded-xl surface-subtle border border-theme"/></label>
      <label class="text-xs">Difficulty<select onchange="App.updateManualQuizField('difficulty',this.value)" class="w-full mt-1 p-2.5 rounded-xl surface-subtle border border-theme">${["Easy","Medium","Hard"].map(v=>`<option ${state.difficulty===v?"selected":""}>${v}</option>`).join("")}</select></label>
      <label class="text-xs">Language<select onchange="App.updateManualQuizField('language',this.value)" class="w-full mt-1 p-2.5 rounded-xl surface-subtle border border-theme">${["Hindi","English","Hinglish"].map(v=>`<option ${state.language===v?"selected":""}>${v}</option>`).join("")}</select></label></div></div>
      <div class="flex justify-between"><h2 class="font-bold">Questions</h2><span class="text-xs text-muted-theme">${state.questions.length}/200</span></div>
      ${state.questions.map((q,i)=>`<section class="surface-card rounded-2xl p-4 space-y-3">
        <div class="flex justify-between"><b class="text-sm">Question ${i+1}</b><button onclick="App.removeManualBuilderQuestion(${i})" class="text-xs text-rose-400">Remove</button></div>
        <label class="block text-xs">Question type<select onchange="App.updateManualQuestion(${i},'type',this.value);App.renderCurrentView()" class="w-full mt-1 p-2 rounded-xl surface-subtle border border-theme">${Object.entries(kinds).map(([v,n])=>`<option value="${v}" ${(q.type||"single_select")===v?"selected":""}>${n}</option>`).join("")}</select></label>
        <label class="block text-xs">Question text<textarea rows="2" oninput="App.updateManualQuestion(${i},'question',this.value)" class="w-full mt-1 p-2 rounded-xl surface-subtle border border-theme">${Utils.escapeHTMLWithLineBreaks(q.question)}</textarea></label>
        ${q.type==="assertion_reason"?`
          <label class="block text-xs">Assertion (A)<textarea oninput="App.updateManualQuestion(${i},'assertion',this.value)" class="w-full mt-1 p-2 rounded-xl surface-subtle border border-theme">${Utils.escapeHTML(q.assertion||"")}</textarea></label>
          <label class="block text-xs">Reason (R)<textarea oninput="App.updateManualQuestion(${i},'reason',this.value)" class="w-full mt-1 p-2 rounded-xl surface-subtle border border-theme">${Utils.escapeHTML(q.reason||"")}</textarea></label>
          <label class="block text-xs">Correct choice<select onchange="App.updateManualQuestion(${i},'correctAnswer',this.value)" class="w-full mt-1 p-2 rounded-xl surface-subtle border border-theme">${["Both A and R are true, and R explains A","Both A and R are true, but R does not explain A","A is true, but R is false","A is false, but R is true"].map((v,j)=>`<option value="${j}" ${Number(q.correctAnswer)===j?"selected":""}>${String.fromCharCode(65+j)}. ${v}</option>`).join("")}</select></label>
        `:q.type==="matching"?`
          ${q.pairs.map((p,j)=>`<div class="grid sm:grid-cols-3 gap-2"><input value="${Utils.escapeHTML(p.left)}" placeholder="Left ${j+1}" oninput="App.updateManualPair(${i},${j},'left',this.value)" class="min-w-0 p-2 rounded-lg surface-subtle border border-theme text-xs"/><input value="${Utils.escapeHTML(p.right)}" placeholder="Right ${j+1}" oninput="App.updateManualPair(${i},${j},'right',this.value)" class="min-w-0 p-2 rounded-lg surface-subtle border border-theme text-xs"/><select onchange="App.updateManualMapping(${i},${j},this.value)" class="p-2 rounded-lg surface-subtle border border-theme text-xs">${q.pairs.map((_,k)=>`<option value="${k}" ${Number(q.correctMapping?.[j])===k?"selected":""}>Match ${k+1}</option>`).join("")}</select></div>`).join("")}
        `:`
          <div class="grid sm:grid-cols-2 gap-2">${q.options.map((v,j)=>`<label class="text-xs">Option ${String.fromCharCode(65+j)}<input value="${Utils.escapeHTML(v)}" oninput="App.updateManualOption(${i},${j},this.value)" class="w-full mt-1 p-2 rounded-lg surface-subtle border border-theme"/></label>`).join("")}</div>
          ${q.type==="multi_select"?`<div class="text-xs font-semibold">Correct options: ${q.options.map((_,j)=>`<label class="inline-flex gap-1 mr-3 mt-2"><input type="checkbox" ${(q.correctAnswers||[]).includes(j)?"checked":""} onchange="App.updateManualCorrectMulti(${i},${j},this.checked)"/>${String.fromCharCode(65+j)}</label>`).join("")}</div>`:`<label class="text-xs">Correct answer<select onchange="App.updateManualQuestion(${i},'correctAnswer',this.value)" class="w-full mt-1 p-2 rounded-lg surface-subtle border border-theme">${q.options.map((_,j)=>`<option value="${j}" ${Number(q.correctAnswer)===j?"selected":""}>Option ${j+1}</option>`).join("")}</select></label>`}
        `}
        <label class="block text-xs">Explanation<textarea rows="2" oninput="App.updateManualQuestion(${i},'explanation',this.value)" class="w-full mt-1 p-2 rounded-xl surface-subtle border border-theme">${Utils.escapeHTML(q.explanation||"")}</textarea></label>
      </section>`).join("")}
      <p class="text-xs text-muted-theme">Maths: inline \\\\(x^2\\\\), display \\\\[...\\\\].</p>
      <button onclick="App.addManualBuilderQuestion()" class="w-full p-3 rounded-xl border border-dashed border-indigo-500/40 text-indigo-400 font-bold">＋ Add question</button>
      <div class="flex justify-end gap-2"><button onclick="App.navigate('saved')" class="px-4 py-3 rounded-xl border border-theme">Cancel</button><button onclick="App.saveManualQuiz()" class="px-4 py-3 rounded-xl bg-indigo-600 text-white font-bold">Save Quiz</button></div>
    </div>`;
  }

  async function refreshStorageUsage() {
    const label=document.getElementById("storage-usage-label"),detail=document.getElementById("storage-usage-detail"),bar=document.getElementById("storage-usage-bar");
    if(!label||!detail||!bar)return;
    try {
      if(!navigator.storage?.estimate)throw new Error("unsupported");
      const estimate=await navigator.storage.estimate(),usage=Number(estimate.usage||0),quota=Number(estimate.quota||0),pct=quota?Math.min(100,usage/quota*100):0;
      const bytes=value=>value<1048576?(value/1024).toFixed(1)+" KB":(value/1048576).toFixed(2)+" MB";
      label.textContent=quota?`${bytes(usage)} used · ${pct.toFixed(1)}%`:bytes(usage)+" used";
      detail.textContent=quota?`Estimated site storage: ${bytes(usage)} of ${bytes(quota)}. This may include cached assets.`:"Browser-reported storage usage for this site.";
      bar.style.width=pct+"%";bar.setAttribute("aria-valuenow",String(Math.round(pct)));
    } catch(error){label.textContent="Unavailable";detail.textContent="This browser does not expose a storage quota estimate.";}
  }

  function renderSavedQuizzesView() {
    const allQuizzes = StorageService.getQuizzes();
    requestAnimationFrame(refreshStorageUsage);
    const subjects = ["ALL", ...new Set(allQuizzes.map((q) => q.subject))];

    const filtered = allQuizzes.filter((q) => {
      const matchesSubject =
        savedFilter.subject === "ALL" || q.subject === savedFilter.subject;
      const searchable = [q.title,q.subject,q.topic,q.folder,q.language,...(Array.isArray(q.topics)?q.topics:[]),...(Array.isArray(q.questions)?q.questions.flatMap(item=>[item.question,item.explanation,...(Array.isArray(item.options)?item.options.map(option=>typeof option==="string"?option:option?.label||option?.text||option?.value||""):[])]):[])].filter(Boolean).join(" ");
      const matchesSearch = Utils.searchMatches(savedFilter.search, searchable);
      return matchesSubject && matchesSearch;
    });

    return `
          <div class="space-y-5">
            <div class="surface-card rounded-xl p-4 space-y-2">
              <div class="flex items-center justify-between gap-3"><div class="flex items-center gap-2 text-xs font-semibold"><i data-lucide="hard-drive" class="w-4 h-4 text-indigo-400"></i>Browser storage</div><span id="storage-usage-label" class="text-[11px] text-muted-theme">Checking usage…</span></div>
              <div class="h-2 rounded-full bg-zinc-500/15 overflow-hidden"><div id="storage-usage-bar" class="h-full rounded-full bg-indigo-500 transition-all" style="width:0%"></div></div>
              <p id="storage-usage-detail" class="text-[10px] text-muted-theme">Usage estimate includes this website's browser data where supported.</p>
              ${StorageService.getCorruptedQuizzes().length ? `<div class="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs"><strong>${StorageService.getCorruptedQuizzes().length} corrupted quiz record(s) detected.</strong><ul class="mt-1 text-muted-theme list-disc pl-4">${StorageService.getCorruptedQuizzes().slice(0,3).map(item=>`<li>${Utils.escapeHTML(item.title+": "+item.reason)}</li>`).join("")}</ul></div>` : ""}
            </div>

            <!-- Toolbar -->
            <div class="surface-card rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div class="flex flex-1 flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value="${Utils.escapeHTML(savedFilter.search)}"
                  oninput="App.setSavedSearch(this.value)"
                  placeholder="Search Hindi, English or Hinglish..."
                  class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <select onchange="App.setSavedSubject(this.value)" class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm">
                  ${subjects.map((s) => `<option value="${Utils.escapeHTML(s)}" ${savedFilter.subject === s ? "selected" : ""}>${s === "ALL" ? "All Subjects" : Utils.escapeHTML(s)}</option>`).join("")}
                </select>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="App.openManualQuizBuilder()" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500"><i data-lucide="square-pen" class="w-3.5 h-3.5"></i><span>Create manually</span></button>
                <button type="button" onclick="App.openPasteQuizJSON()" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 transition-colors">
                  <i data-lucide="clipboard-paste" class="w-3.5 h-3.5"></i><span>Paste JSON</span>
                </button>
                <label class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-zinc-500/10 text-muted-theme hover:bg-zinc-500/15 cursor-pointer transition-colors">
                  <i data-lucide="file-up" class="w-3.5 h-3.5"></i><span>Import file</span>
                  <input type="file" accept=".json" class="hidden" onchange="App.importQuizJSON(event)" />
                </label>
              </div>
            </div>

            ${
              filtered.length === 0
                ? `<div class="surface-card rounded-xl p-12 text-center space-y-3">
                    <i data-lucide="folder-open" class="w-9 h-9 mx-auto text-muted-theme"></i>
                    <h3 class="text-base font-semibold">No Saved Quizzes Found</h3>
                    <p class="text-xs text-muted-theme">Import a quiz JSON file to add it to your library.</p>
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
                            <button onclick="App.editSavedQuizJSON('${q.id}')" class="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-400" title="Edit questions" aria-label="Edit questions in visual editor">
                              <i data-lucide="code" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="App.renameSavedQuiz('${q.id}')" class="p-1.5 rounded-lg hover:bg-zinc-500/10 text-muted-theme" title="Rename">
                              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="App.exportSingleQuizJSON('${q.id}')" class="p-1.5 rounded-lg hover:bg-zinc-500/10 text-muted-theme" title="Export JSON">
                              <i data-lucide="download" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="App.commitSavedQuizToGitHub('${q.id}')" class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-colors" title="Commit this quiz to GitHub" aria-label="Commit this quiz to GitHub">
                              <i data-lucide="git-commit" class="w-4 h-4"></i>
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
    const subjects = ["ALL", ...new Set(mistakes.map(item => item.subject || "General"))];
    const search = mistakesFilter.search.trim().toLowerCase();
    const filtered = mistakes.filter(item => {
      const questionText = item.question?.question || "";
      const matchesSubject = mistakesFilter.subject === "ALL" || item.subject === mistakesFilter.subject;
      const matchesSearch = !search ||
        questionText.toLowerCase().includes(search) ||
        (item.note || "").toLowerCase().includes(search) ||
        (item.quizTitle || "").toLowerCase().includes(search);
      return matchesSubject && matchesSearch;
    });

    const grouped = new Map();
    filtered.forEach(item => {
      const sourceTitle = item.sourceQuizTitle || item.quizTitle || "Quiz practice";
      const groupKey = item.sourceQuizId
        ? "quiz:" + item.sourceQuizId
        : "title:" + (item.subject || "General") + "::" + sourceTitle;
      if (!grouped.has(groupKey)) grouped.set(groupKey, {
        key: groupKey, title: sourceTitle, subject: item.subject || "General", items: []
      });
      grouped.get(groupKey).items.push(item);
    });
    const groups = [...grouped.values()].sort((a,b) => a.title.localeCompare(b.title, undefined, {sensitivity:"base"}));
    const groupButton = key => Utils.escapeHTML(JSON.stringify(key));

    return `
      <div class="space-y-5">
        <div class="surface-card rounded-xl p-4 flex flex-col gap-3">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 class="text-sm font-semibold">Mistakes grouped by test</h2>
              <p class="text-xs text-muted-theme mt-1">${mistakes.length} saved mistakes across ${new Set(mistakes.map(item => item.sourceQuizId || item.sourceQuizTitle || item.quizTitle || "Quiz practice")).size} test groups. Open a test to review only its missed questions.</p>
            </div>
            ${mistakes.length ? `<button onclick="App.practiceMistakes()" class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white whitespace-nowrap"><i data-lucide="list-restart" class="w-3.5 h-3.5"></i>Retry all (${mistakes.length})</button>` : ""}
          </div>
          <div class="flex flex-col sm:flex-row gap-2.5">
            <input id="mistakes-search" type="search" value="${Utils.escapeHTML(mistakesFilter.search)}" oninput="App.setMistakeFilter('search', this.value)" placeholder="Search questions or tests..." aria-label="Search mistakes" class="min-w-0 flex-1 px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm" />
            <select onchange="App.setMistakeFilter('subject', this.value)" aria-label="Filter mistakes by subject" class="px-3 py-2 rounded-lg surface-subtle text-xs sm:text-sm">
              ${subjects.map(subject => `<option value="${Utils.escapeHTML(subject)}" ${mistakesFilter.subject === subject ? "selected" : ""}>${subject === "ALL" ? "All Subjects" : Utils.escapeHTML(subject)}</option>`).join("")}
            </select>
          </div>
        </div>

        ${groups.length === 0
          ? `<div class="surface-card rounded-xl p-12 text-center space-y-2">
              <i data-lucide="${mistakes.length ? "search-x" : "notebook-pen"}" class="w-8 h-8 mx-auto text-muted-theme"></i>
              <h3 class="text-base font-semibold">${mistakes.length ? "No Matching Mistakes" : "Your Notebook Is Empty"}</h3>
              <p class="text-xs text-muted-theme">${mistakes.length ? "Try another search or subject filter." : "Incorrectly answered questions will appear here automatically after feedback or quiz submission."}</p>
            </div>`
          : `<div class="space-y-3">
              ${groups.map(group => {
                const keyArg = groupButton(group.key);
                return `
                  <section class="surface-card rounded-xl p-4 sm:p-5 space-y-3">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="px-2 py-0.5 rounded bg-rose-500/10 text-rose-500 text-[10px] font-semibold">${Utils.escapeHTML(group.subject)}</span>
                          <span class="text-[11px] text-muted-theme">${group.items.length} missed ${group.items.length === 1 ? "question" : "questions"}</span>
                        </div>
                        <h3 class="text-sm sm:text-base font-semibold mt-1 break-words">${Utils.escapeHTML(group.title)}</h3>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <button onclick="App.practiceMistakeGroup(${keyArg})" class="mistake-action-chip mistake-retry-chip"><i data-lucide="play" class="w-3.5 h-3.5"></i>Retry ${group.items.length}</button>
                      </div>
                    </div>
                    <details class="group border-t border-theme pt-2">
                      <summary class="cursor-pointer list-none inline-flex items-center gap-2 text-xs font-medium text-muted-theme hover:text-theme">
                        <i data-lucide="chevron-down" class="w-4 h-4"></i>Review missed questions
                      </summary>
                      <div class="space-y-3 pt-3">
                        ${group.items.map(item => {
                          const mistakeId = Utils.escapeHTML(item.mistakeId);
                          const mistakeIdArg = Utils.escapeHTML(JSON.stringify(item.mistakeId));
                          return `
                            <article class="rounded-xl border border-theme surface-subtle p-3 sm:p-4 space-y-3">
                              <div class="flex items-start justify-between gap-2">
                                <p class="text-sm font-medium min-w-0">${Utils.escapeHTML(item.question?.question || "Question unavailable")}</p>
                                <button onclick="App.removeMistake(${mistakeIdArg})" class="mistake-action-chip mistake-remove-chip shrink-0" title="Remove mistake"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span class="sr-only">Remove</span></button>
                              </div>
                              <div class="flex flex-wrap items-center gap-2 text-[11px] text-muted-theme">
                                <span>Missed ${item.wrongCount || 1} ${(item.wrongCount || 1) === 1 ? "time" : "times"}</span>
                                <span>·</span><span>${Utils.formatDate(item.lastWrongAt)}</span>
                              </div>
                              ${renderReviewAnswerComparison(item.question, item.lastWrongAnswer)}
                              ${item.question?.explanation ? `<p class="p-3 rounded-lg surface-card text-xs leading-relaxed"><strong class="text-indigo-400">Explanation:</strong> ${Utils.escapeHTML(item.question.explanation)}</p>` : ""}
                              <div>
                                <label for="mistake-note-${mistakeId}" class="block text-[11px] text-muted-theme mb-1">Personal note</label>
                                <textarea id="mistake-note-${mistakeId}" rows="2" onchange="App.updateMistakeNote(${mistakeIdArg}, this.value)" placeholder="Add a reminder, mnemonic, or what to review..." class="w-full px-3 py-2 rounded-lg surface-card text-xs border border-theme resize-y">${Utils.escapeHTML(item.note || "")}</textarea>
                              </div>
                            </article>`;
                        }).join("")}
                      </div>
                    </details>
                  </section>`;
              }).join("")}
            </div>`}
      </div>`;
  }

  // ------------------------------------------------------------------------
  // VIEW 8: QUIZ HISTORY
  // ------------------------------------------------------------------------
  function renderHistoryView() {
    const attempts = StorageService.getAttempts();
    if (!attempts.length) return `
      <div class="surface-card rounded-xl p-12 text-center space-y-3">
        <i data-lucide="history" class="w-9 h-9 mx-auto text-muted-theme"></i>
        <h3 class="text-base font-semibold">No Quiz Attempts Yet</h3>
        <p class="text-xs text-muted-theme">Complete a quiz session to view detailed scorecards and historical performance.</p>
        <button onclick="App.navigate('saved')" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">Choose Quiz</button>
      </div>`;
    return `
      <div class="space-y-3">
        <div class="hidden md:block surface-card rounded-xl overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
              <thead><tr class="border-b border-theme surface-subtle text-xs text-muted-theme">
                <th class="py-3 px-4 font-medium">Quiz Title</th><th class="py-3 px-4 font-medium">Subject</th><th class="py-3 px-4 font-medium">Score</th><th class="py-3 px-4 font-medium">Accuracy</th><th class="py-3 px-4 font-medium">Time</th><th class="py-3 px-4 font-medium">Date</th><th class="py-3 px-4 font-medium text-right">Actions</th>
              </tr></thead>
              <tbody class="divide-y divide-zinc-800/40">
                ${attempts.map(a => `
                  <tr class="hover:bg-zinc-500/5">
                    <td class="py-3 px-4 font-medium max-w-xs truncate">${Utils.escapeHTML(a.quizTitle)}</td>
                    <td class="py-3 px-4 text-muted-theme">${Utils.escapeHTML(a.subject)}</td>
                    <td class="py-3 px-4 font-mono">${a.totalMarks}/${a.maxMarks} (${a.scorePercentage}%)</td>
                    <td class="py-3 px-4 font-mono">${a.accuracy}%</td>
                    <td class="py-3 px-4 font-mono text-muted-theme">${Utils.formatDuration(a.totalTimeTaken)}</td>
                    <td class="py-3 px-4 text-muted-theme">${Utils.formatDate(a.completedAt)}</td>
                    <td class="py-3 px-4 text-right space-x-2"><button onclick="App.viewResult('${a.id}')" class="px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600/15 text-indigo-400">Report</button><button onclick="App.launchSavedQuiz('${a.quizId}')" class="px-2.5 py-1 rounded-md text-xs font-medium border border-theme">Retake</button></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="grid grid-cols-1 gap-3 md:hidden">
          ${attempts.map(a => `
            <article class="history-mobile-card surface-card rounded-2xl p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0"><h3 class="font-semibold text-sm leading-snug break-words">${Utils.escapeHTML(a.quizTitle)}</h3><p class="text-xs text-muted-theme mt-1">${Utils.escapeHTML(a.subject)} · ${Utils.formatDate(a.completedAt)}</p></div>
                <span class="history-score-pill">${a.scorePercentage}%</span>
              </div>
              <div class="grid grid-cols-3 gap-2">
                <div class="history-stat"><span>Accuracy</span><strong>${a.accuracy}%</strong></div>
                <div class="history-stat"><span>Marks</span><strong>${a.totalMarks}/${a.maxMarks}</strong></div>
                <div class="history-stat"><span>Time</span><strong>${Utils.formatDuration(a.totalTimeTaken)}</strong></div>
              </div>
              <div class="flex gap-2 pt-1">
                <button onclick="App.viewResult('${a.id}')" class="history-action-primary flex-1"><i data-lucide="file-chart-column" class="w-3.5 h-3.5"></i>View Report</button>
                <button onclick="App.launchSavedQuiz('${a.quizId}')" class="history-action-secondary flex-1"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>Retake</button>
              </div>
            </article>`).join("")}
        </div>
      </div>`;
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
              <button onclick="App.navigate('saved')" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white">Take a Quiz</button>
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
                            <button onclick="App.navigate('mistakes')" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white">
                              Review Mistakes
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
  // VIEW 10: ABOUT THE DEVELOPER
  // ------------------------------------------------------------------------
  function renderAboutView() {
    return `
      <div class="max-w-5xl mx-auto space-y-5 sm:space-y-6">
        <!-- Profile hero -->
        <section class="surface-card rounded-2xl overflow-hidden border border-theme">
          <div class="relative min-h-44 sm:min-h-52 overflow-hidden bg-zinc-950">
            <div class="absolute inset-0 opacity-80" aria-hidden="true">
              <svg viewBox="0 0 1000 260" preserveAspectRatio="xMidYMid slice" class="w-full h-full">
                <defs>
                  <pattern id="about-grid" width="34" height="34" patternUnits="userSpaceOnUse">
                    <path d="M34 0H0V34" fill="none" stroke="#a3e635" stroke-opacity=".12" stroke-width="1"/>
                  </pattern>
                  <radialGradient id="about-glow">
                    <stop offset="0" stop-color="#84cc16" stop-opacity=".25"/>
                    <stop offset="1" stop-color="#84cc16" stop-opacity="0"/>
                  </radialGradient>
                </defs>
                <rect width="1000" height="260" fill="url(#about-grid)"/>
                <circle cx="780" cy="105" r="230" fill="url(#about-glow)"/>
                <g fill="none" stroke="#a3e635" stroke-opacity=".55" stroke-width="1.4">
                  <path d="M570 185 670 105 770 145 870 52 965 100"/>
                  <path d="M670 105 700 28 810 22 870 52"/>
                  <path d="M770 145 820 220 930 205 965 100"/>
                </g>
                <g fill="#bef264">
                  <circle cx="570" cy="185" r="4"/><circle cx="670" cy="105" r="5"/>
                  <circle cx="770" cy="145" r="4"/><circle cx="870" cy="52" r="5"/>
                  <circle cx="965" cy="100" r="4"/><circle cx="700" cy="28" r="3"/>
                  <circle cx="810" cy="22" r="3"/><circle cx="820" cy="220" r="3"/>
                  <circle cx="930" cy="205" r="3"/>
                </g>
                <g transform="translate(635 78)" fill="none" stroke="#d9f99d" stroke-opacity=".8">
                  <rect x="0" y="0" width="190" height="112" rx="12" stroke-width="1.2"/>
                  <path d="M18 26h62M18 42h105M18 58h78" stroke-width="3" stroke-linecap="round"/>
                  <rect x="18" y="76" width="42" height="18" rx="5" fill="#84cc16" fill-opacity=".25"/>
                  <path d="M142 25v67M126 42h32M126 58h32M126 74h32" stroke-width="1.5"/>
                </g>
              </svg>
            </div>
            <div class="absolute top-4 left-5 sm:left-8 flex items-center gap-2 text-lime-300 text-[10px] sm:text-xs font-semibold tracking-[.18em] uppercase">
              <span class="w-2 h-2 rounded-full bg-lime-400 shadow-[0_0_12px_#a3e635]"></span> Independent builder · Open source
            </div>
            <div class="absolute bottom-4 right-5 sm:right-8 text-[10px] font-mono text-lime-200/60 tracking-widest">BUILD / LEARN / IMPROVE</div>
          </div>
          <div class="px-5 sm:px-8 pb-6 sm:pb-8">
            <div class="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 sm:-mt-14 relative">
              <div class="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-[5px] border-[var(--bg-card)] bg-zinc-800 overflow-hidden shadow-xl shrink-0">
                <img id="developer-avatar" src="https://github.com/ranjan-builds.png" alt="Ranjan Kashyap GitHub avatar" class="w-full h-full object-cover" loading="lazy" />
              </div>
              <div class="min-w-0 flex-1 pb-1">
                <p class="text-[10px] uppercase tracking-[.2em] font-bold text-lime-600 dark:text-lime-400">The person behind the projects</p>
                <h2 id="developer-profile-name" class="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Ranjan Kashyap</h2>
                <p class="text-sm text-muted-theme mt-1">Student · Tech enthusiast · Web developer</p>
              </div>
              <a href="https://github.com/ranjan-builds" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold bg-zinc-900 text-white dark:bg-lime-300 dark:text-zinc-950 hover:opacity-90 transition-opacity">
                <i data-lucide="github" class="w-4 h-4"></i> Explore GitHub <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
              </a>
            </div>
            <p id="developer-profile-bio" class="text-sm text-muted-theme leading-7 mt-5 max-w-3xl">I enjoy exploring technology and turning ideas into practical digital experiences. I’m building tools that make learning, practice and progress more engaging.</p>
            <div class="flex flex-wrap gap-2 mt-4 text-[11px]">
              <span class="rounded-lg border border-theme px-3 py-1.5 surface-subtle">HTML & CSS</span>
              <span class="rounded-lg border border-theme px-3 py-1.5 surface-subtle">JavaScript</span>
              <span class="rounded-lg border border-theme px-3 py-1.5 surface-subtle">Frontend development</span>
              <span class="rounded-lg border border-theme px-3 py-1.5 surface-subtle">EdTech</span>
              <span id="developer-profile-location" class="rounded-lg border border-theme px-3 py-1.5 surface-subtle hidden"></span>
            </div>
          </div>
        </section>

        <!-- Projects and contact -->
        <section class="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div class="surface-card rounded-2xl p-5 sm:p-6 lg:col-span-3 border border-theme space-y-4">
            <div class="flex items-center justify-between gap-3">
              <div><p class="text-[10px] uppercase tracking-[.18em] font-bold text-muted-theme">Featured project</p><h3 class="text-lg font-bold mt-1">Things I’m creating</h3></div>
              <span class="rounded-lg surface-subtle p-2 text-lime-600 dark:text-lime-400"><i data-lucide="code-2" class="w-5 h-5"></i></span>
            </div>
            <div class="rounded-xl border border-theme overflow-hidden">
              <div class="relative h-28 sm:h-32 bg-zinc-950 overflow-hidden">
                <svg viewBox="0 0 600 160" class="w-full h-full" aria-hidden="true">
                  <defs><pattern id="quiz-dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#a3e635" fill-opacity=".25"/></pattern></defs>
                  <rect width="600" height="160" fill="url(#quiz-dots)"/>
                  <g transform="translate(48 25)">
                    <rect width="210" height="112" rx="12" fill="#18181b" stroke="#52525b"/>
                    <rect x="16" y="16" width="82" height="7" rx="3.5" fill="#a3e635"/>
                    <rect x="16" y="34" width="150" height="5" rx="2.5" fill="#71717a"/>
                    <rect x="16" y="52" width="178" height="20" rx="6" fill="#27272a" stroke="#84cc16"/>
                    <rect x="16" y="80" width="178" height="20" rx="6" fill="#27272a"/>
                    <circle cx="28" cy="62" r="4" fill="#a3e635"/>
                  </g>
                  <g transform="translate(330 34)" fill="none" stroke="#a3e635" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m0 38 30-30 30 30M30 8v75M75 8h74v75H75z" opacity=".6"/>
                    <path d="m90 49 14 14 30-34"/>
                    <path d="M75 102h74" opacity=".5"/>
                  </g>
                </svg>
                <span class="absolute bottom-3 left-4 text-[10px] font-mono tracking-widest text-lime-200/80">QUIZFORGE / LEARNING PLATFORM</span>
              </div>
              <div class="p-4 space-y-2">
                <div class="flex flex-wrap items-center gap-2"><h4 class="font-bold">QuizForge</h4><span class="rounded-full bg-lime-500/10 text-lime-700 dark:text-lime-300 px-2 py-0.5 text-[10px] font-semibold">In development</span></div>
                <p class="text-xs text-muted-theme leading-6">A browser-based quiz platform for test series, custom assessments, multiplayer practice, mistake revision and performance insights.</p>
                <div class="flex flex-wrap gap-2 pt-2">
                  <a href="https://ranjan-builds.github.io/QuizForge/" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 bg-lime-400 text-zinc-950 text-xs font-bold hover:opacity-90"><i data-lucide="external-link" class="w-3.5 h-3.5"></i> Visit project</a>
                  <a href="https://github.com/ranjan-builds/QuizForge" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 surface-subtle border border-theme text-xs font-semibold"><i data-lucide="github" class="w-3.5 h-3.5"></i> Source code</a>
                  <a href="https://github.com/ranjan-builds/QuizForgeQuestions" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 surface-subtle border border-theme text-xs font-semibold"><i data-lucide="database" class="w-3.5 h-3.5"></i> Question bank</a>
                </div>
              </div>
            </div>
          </div>
          <div class="surface-card rounded-2xl p-5 sm:p-6 lg:col-span-2 border border-theme space-y-4">
            <div><p class="text-[10px] uppercase tracking-[.18em] font-bold text-muted-theme">Say hello</p><h3 class="text-lg font-bold mt-1">Get in touch</h3><p class="text-xs text-muted-theme mt-1">Have an idea, feedback or collaboration in mind?</p></div>
            <a href="mailto:ranjan.sandbox@gmail.com" class="group flex items-center gap-3 rounded-xl border border-theme surface-subtle p-3.5 text-xs hover:border-lime-500/50 transition-colors">
              <span class="rounded-lg bg-indigo-500/10 text-indigo-400 p-2"><i data-lucide="mail" class="w-4 h-4"></i></span>
              <span class="min-w-0 flex-1"><small class="block text-muted-theme mb-1">Email</small><strong class="break-all">ranjan.sandbox@gmail.com</strong></span><i data-lucide="arrow-up-right" class="w-3.5 h-3.5 text-muted-theme"></i>
            </a>
            <a href="tel:+916266245085" class="group flex items-center gap-3 rounded-xl border border-theme surface-subtle p-3.5 text-xs hover:border-lime-500/50 transition-colors">
              <span class="rounded-lg bg-emerald-500/10 text-emerald-500 p-2"><i data-lucide="phone" class="w-4 h-4"></i></span>
              <span class="min-w-0 flex-1"><small class="block text-muted-theme mb-1">Phone</small><strong>+91 62662 45085</strong></span><i data-lucide="arrow-up-right" class="w-3.5 h-3.5 text-muted-theme"></i>
            </a>
            <a href="https://github.com/ranjan-builds" target="_blank" rel="noopener noreferrer" class="group flex items-center gap-3 rounded-xl border border-theme surface-subtle p-3.5 text-xs hover:border-lime-500/50 transition-colors">
              <span class="rounded-lg bg-zinc-500/10 p-2"><i data-lucide="github" class="w-4 h-4"></i></span>
              <span class="min-w-0 flex-1"><small class="block text-muted-theme mb-1">GitHub</small><strong>github.com/ranjan-builds</strong></span><i data-lucide="arrow-up-right" class="w-3.5 h-3.5 text-muted-theme"></i>
            </a>
          </div>
        </section>

        <!-- Live open source activity -->
        <section class="surface-card rounded-2xl p-5 sm:p-6 border border-theme space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div><p class="text-[10px] uppercase tracking-[.18em] font-bold text-muted-theme">Open source footprint</p><h3 class="text-lg font-bold mt-1">GitHub activity</h3><p class="text-xs text-muted-theme mt-1">A live snapshot of public work and project updates.</p></div>
            <button type="button" onclick="App.loadDeveloperActivity(false)" class="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold surface-subtle border border-theme hover:border-lime-500/50"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Refresh activity</button>
          </div>
          <div id="developer-github-stats" class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div class="surface-subtle rounded-xl border border-theme p-4 text-xs text-muted-theme col-span-2 sm:col-span-4">Loading public GitHub statistics…</div>
          </div>
          <div class="border-t border-theme pt-5 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"><div><p class="text-[10px] uppercase tracking-[.18em] font-bold text-muted-theme">Recent work</p><h3 class="text-sm font-bold mt-1">QuizForge commit timeline</h3></div><a href="https://github.com/ranjan-builds/QuizForge/commits/main/" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-indigo-400 hover:underline">Browse all commits ↗</a></div>
            <div id="developer-github-commits" class="space-y-2"><p class="text-xs text-muted-theme">Loading recent commits…</p></div>
            <button id="developer-load-more" type="button" onclick="App.loadDeveloperActivity(true)" class="hidden w-full rounded-xl border border-theme px-3 py-2.5 text-xs font-semibold hover:bg-zinc-500/10">Load older commits</button>
            <p class="text-[10px] text-muted-theme">Stats and commit history are provided by GitHub’s public API. Older commits load in pages.</p>
          </div>
        </section>
      </div>
    `;
  }

  // ------------------------------------------------------------------------
  // VIEW 11: SETTINGS
  // ------------------------------------------------------------------------
  function renderSettingsView() {
    const s = StorageService.getSettings();

    return `
          <div class="max-w-4xl mx-auto space-y-6">
            <!-- Default Quiz Preferences -->
            <div class="surface-card rounded-xl p-6 space-y-4">
              <h2 class="text-sm font-semibold border-b border-theme pb-3">Default Assessment Preferences</h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-medium mb-1.5">Theme</label>
                  <select id="pref-theme" class="w-full px-3 py-2 rounded-lg surface-subtle text-sm">
                    <option value="dark" ${s.theme === "dark" ? "selected" : ""}>Dark Mode</option>
                    <option value="light" ${s.theme === "light" ? "selected" : ""}>Light Mode</option>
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

            <!-- Multiplayer Hosting -->
            <div class="surface-card rounded-xl p-6 space-y-4">
              <div>
                <h2 class="text-sm font-semibold border-b border-theme pb-3">Multiplayer Hosting</h2>
                <p class="text-xs text-muted-theme mt-3">Set the maximum number of participants allowed in rooms you host. The host is included in this limit.</p>
              </div>
              <div class="max-w-xs">
                <label class="block text-xs font-medium mb-1.5" for="pref-max-room-participants">Maximum participants</label>
                <input id="pref-max-room-participants" type="number" min="2" max="50" step="1" value="${Math.max(2, Math.min(50, Number(s.maxRoomParticipants) || 10))}" class="w-full px-3 py-2.5 rounded-xl surface-subtle border border-theme text-sm" />
                <p class="text-[11px] text-muted-theme mt-1.5">Choose between 2 and 50 people, including you as host. Default: 10.</p>
              </div>
              <button type="button" onclick="App.saveMultiplayerPreferences()" class="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white">Save Hosting Settings</button>
            </div>
            </div>

            <!-- GitHub Integration -->
            <div class="surface-card rounded-xl p-6 space-y-4">
              <div>
                <h2 class="text-sm font-semibold border-b border-theme pb-3">GitHub Integration</h2>
                <p class="text-xs text-muted-theme mt-3">Save a fine-grained token for committing quizzes to QuizForgeQuestions. It stays in this browser only.</p>
              </div>
              <div>
                <label class="block text-xs font-medium mb-1.5" for="github-integration-token">GitHub Personal Access Token</label>
                <input id="github-integration-token" type="password" autocomplete="new-password" placeholder="github_pat_…" class="w-full px-3 py-2.5 rounded-xl surface-subtle border border-theme text-sm" />
                <p class="text-[11px] text-muted-theme mt-1.5">Use a fine-grained token restricted to <strong>ranjan-builds/QuizForgeQuestions</strong> with Contents: Read and write. Browser storage is not encrypted.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="App.saveGitHubToken()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20">
                  <i data-lucide="save" class="w-3.5 h-3.5"></i><span>Save Token Locally</span>
                </button>
                <button type="button" onclick="App.removeGitHubToken()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 hover:bg-rose-500/20">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span>Remove Token</span>
                </button>
                <span class="text-[11px] text-muted-theme">${localStorage.getItem("quizforge_github_token") ? "Token saved in this browser" : "No token saved"}</span>
              </div>
            </div>

            <!-- Backup & Data Management -->
            <div class="surface-card rounded-xl p-6 space-y-4">
              <h2 class="text-sm font-semibold border-b border-theme pb-3">Data Backup & Destructive Actions</h2>
              <p class="text-xs text-muted-theme">Quizzes and progress stay in this browser. Export a backup to move them to another device; automatic cross-device sync is not available.</p>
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
  async function loadDeveloperActivity(loadMore = false) {
    const statsEl = document.getElementById("developer-github-stats");
    const commitsEl = document.getElementById("developer-github-commits");
    const moreButton = document.getElementById("developer-load-more");
    if (!statsEl || !commitsEl) return;
    const page = loadMore ? Number(commitsEl.dataset.page || 1) + 1 : 1;
    const api = "https://api.github.com";
    const headers = { Accept: "application/vnd.github+json" };
    if (!loadMore) {
      statsEl.innerHTML = '<div class="surface-subtle rounded-lg p-3 text-xs text-muted-theme col-span-2 sm:col-span-4">Loading public GitHub statistics…</div>';
      commitsEl.innerHTML = '<p class="text-xs text-muted-theme">Loading recent commits…</p>';
      commitsEl.dataset.page = "0";
      if (moreButton) moreButton.classList.add("hidden");
    }
    try {
      const [profileResponse, reposResponse, commitsResponse] = await Promise.all([
        fetch(`${api}/users/ranjan-builds`, { headers }),
        fetch(`${api}/users/ranjan-builds/repos?per_page=100&type=owner&sort=updated`, { headers }),
        fetch(`${api}/repos/ranjan-builds/QuizForge/commits?per_page=10&page=${page}`, { headers })
      ]);
      if (!profileResponse.ok || !reposResponse.ok || !commitsResponse.ok) {
        const failed = [profileResponse, reposResponse, commitsResponse].find(response => !response.ok);
        throw new Error(failed ? `GitHub API returned ${failed.status}. Please try again later.` : "GitHub data is unavailable.");
      }
      const [profile, repos, commits] = await Promise.all([
        profileResponse.json(), reposResponse.json(), commitsResponse.json()
      ]);
      if (!loadMore) {
        const avatar = document.getElementById("developer-avatar");
        if (avatar && profile.avatar_url) avatar.src = profile.avatar_url;
        const profileName = document.getElementById("developer-profile-name");
        if (profileName) profileName.textContent = profile.name || profile.login || "Ranjan Kashyap";
        const profileBio = document.getElementById("developer-profile-bio");
        if (profileBio && profile.bio) profileBio.textContent = profile.bio;
        const profileLocation = document.getElementById("developer-profile-location");
        if (profileLocation && profile.location) {
          profileLocation.textContent = profile.location;
          profileLocation.classList.remove("hidden");
        }
        const totalStars = repos.reduce((sum, repo) => sum + (Number(repo.stargazers_count) || 0), 0);
        const totalForks = repos.reduce((sum, repo) => sum + (Number(repo.forks_count) || 0), 0);
        const metrics = [
          ["Public repos", profile.public_repos ?? repos.length, "book-open"],
          ["Followers", profile.followers ?? 0, "users"],
          ["Stars earned", totalStars, "star"],
          ["Forks", totalForks, "git-fork"]
        ];
        statsEl.innerHTML = metrics.map(([label, value, icon]) => `
          <div class="surface-subtle rounded-lg p-3">
            <div class="flex items-center gap-1.5 text-muted-theme"><i data-lucide="${icon}" class="w-3.5 h-3.5"></i><span>${label}</span></div>
            <strong class="block text-lg mt-1">${Number(value).toLocaleString()}</strong>
          </div>`).join("");
      }
      const rows = commits.map(commit => {
        const message = String(commit.commit?.message || "Commit").split("\n")[0];
        const date = commit.commit?.author?.date ? new Date(commit.commit.author.date).toLocaleDateString() : "";
        const sha = String(commit.sha || "").slice(0, 7);
        const url = commit.html_url || "https://github.com/ranjan-builds/QuizForge/commits/main/";
        return `<a href="${Utils.escapeHTML(url)}" target="_blank" rel="noopener noreferrer" class="surface-subtle rounded-lg p-3 flex items-start justify-between gap-3 hover:bg-zinc-500/10">
          <span class="min-w-0"><strong class="block text-xs font-medium break-words">${Utils.escapeHTML(message)}</strong><small class="text-muted-theme">${Utils.escapeHTML(commit.commit?.author?.name || "Contributor")} · ${Utils.escapeHTML(date)}</small></span>
          <code class="text-[10px] text-indigo-400 shrink-0">${Utils.escapeHTML(sha)}</code>
        </a>`;
      }).join("");
      if (loadMore) commitsEl.insertAdjacentHTML("beforeend", rows);
      else commitsEl.innerHTML = rows || '<p class="text-xs text-muted-theme">No commits found.</p>';
      commitsEl.dataset.page = String(page);
      if (moreButton) {
        moreButton.classList.toggle("hidden", commits.length < 10);
        moreButton.disabled = commits.length < 10;
      }
      if (window.lucide) lucide.createIcons({ nodes: [statsEl, commitsEl] });
    } catch (error) {
      if (!loadMore) {
        statsEl.innerHTML = `<p class="text-xs text-rose-400 col-span-2 sm:col-span-4">${Utils.escapeHTML(error.message || "Could not load GitHub statistics.")}</p>`;
        commitsEl.innerHTML = '<p class="text-xs text-muted-theme">Could not load commits. You can open the commit history on GitHub.</p>';
      } else {
        Utils.toast(error.message || "Could not load more commits.", "error");
      }
      if (moreButton) moreButton.classList.add("hidden");
    }
  }

  function saveGeneralPreferences() {
    const updated = StorageService.saveSettings({
      theme: document.getElementById("pref-theme").value,
      negativeMarking: document.getElementById("pref-neg").checked,
      soundEffects: document.getElementById("pref-sound").checked,
      instantFeedback: document.getElementById("pref-instant").checked,
      shuffleQuestions: document.getElementById("pref-shuffle-q").checked,
      shuffleOptions: document.getElementById("pref-shuffle-opt").checked,
    });
    SettingsManager.applyTheme(updated.theme);
    Utils.toast("Default preferences saved.", "success");
  }

  function saveMultiplayerPreferences() {
    const input = document.getElementById("pref-max-room-participants");
    const raw = Number(input?.value);
    if (!Number.isInteger(raw) || raw < 2 || raw > 50) {
      Utils.toast("Choose a whole number between 2 and 50.", "warning");
      input?.focus();
      return;
    }
    StorageService.saveSettings({ maxRoomParticipants: raw });
    Utils.toast("Multiplayer hosting settings saved.", "success");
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

  let savedQuizEditor = null;

  function editSavedQuizJSON(quizId) {
    const quiz = StorageService.getQuizzes().find(item => item.id === quizId);
    if (!quiz) return;
    savedQuizEditor = JSON.parse(JSON.stringify(quiz));
    savedQuizEditor.currentIndex = 0;
    Utils.openModal({
      title: "Edit Saved Quiz",
      bodyHTML: renderSavedQuizEditor(),
      confirmText: "Save Quiz Changes",
      cancelText: "Cancel",
      onConfirm: () => saveSavedQuizEditor(quizId),
    });
  }

  function renderSavedQuizEditor() {
    if (!savedQuizEditor) return "";
    const quiz = savedQuizEditor;
    const index = Math.max(0, Math.min(quiz.currentIndex || 0, quiz.questions.length - 1));
    const q = quiz.questions[index] || {};
    const type = q.type || "single_select";
    const options = Array.isArray(q.options) ? q.options : ["", "", "", ""];
    const correct = Number.isInteger(Number(q.correctAnswer)) ? Number(q.correctAnswer) : 0;
    const typeOptions = [
      ["single_select","Single choice"],["multi_select","Multiple choice"],["yes_no","Yes / No"],
      ["matching","Match the following"],["assertion_reason","Assertion & Reason"]
    ];
    const optionEditor = type === "matching" ? "" : type === "assertion_reason" ? `
      <div class="grid sm:grid-cols-2 gap-3">
        <label class="block text-xs font-medium text-muted-theme">Assertion<textarea oninput="App.updateSavedQuizEditorField('assertion',this.value)" rows="3" class="mt-1 w-full px-3 py-2 rounded-xl surface-subtle border border-theme text-sm">${Utils.escapeHTML(q.assertion || "")}</textarea></label>
        <label class="block text-xs font-medium text-muted-theme">Reason<textarea oninput="App.updateSavedQuizEditorField('reason',this.value)" rows="3" class="mt-1 w-full px-3 py-2 rounded-xl surface-subtle border border-theme text-sm">${Utils.escapeHTML(q.reason || "")}</textarea></label>
      </div>
      <div class="space-y-2"><label class="block text-xs font-semibold">Correct answer</label><select onchange="App.updateSavedQuizEditorField('correctAnswer',this.value)" class="w-full px-3 py-2 rounded-xl surface-subtle border border-theme text-sm">${["Both A and R are true, and R explains A","Both A and R are true, but R does not explain A","A is true, but R is false","A is false, but R is true"].map((v,i)=>`<option value="${i}" ${correct===i?"selected":""}>${i+1}. ${v}</option>`).join("")}</select></div>`
      : `
      <div class="space-y-2">
        <div class="flex items-center justify-between"><label class="text-xs font-semibold">Answer options</label><span class="text-[10px] text-muted-theme">${type==="multi_select"?"Choose every correct option":"Choose the correct option"}</span></div>
        ${options.map((option,i)=>`<div class="flex items-center gap-2"><span class="w-7 h-7 shrink-0 rounded-lg surface-subtle flex items-center justify-center text-xs font-semibold">${String.fromCharCode(65+i)}</span><input type="text" value="${Utils.escapeHTML(typeof option==="string"?option:option?.label??option?.text??"")}" oninput="App.updateSavedQuizEditorOption(${i},this.value)" placeholder="Option ${i+1}" class="min-w-0 flex-1 px-3 py-2 rounded-xl surface-subtle border border-theme text-sm"/>${type==="multi_select"?`<input type="checkbox" aria-label="Option ${i+1} is correct" ${(q.correctAnswers||[]).includes(i)?"checked":""} onchange="App.updateSavedQuizEditorMultiCorrect(${i},this.checked)" class="w-4 h-4 accent-indigo-500"/>`:`<input type="radio" name="saved-quiz-correct" aria-label="Option ${i+1} is correct" ${correct===i?"checked":""} onchange="App.updateSavedQuizEditorField('correctAnswer',${i})" class="w-4 h-4 accent-indigo-500"/>`}</div>`).join("")}
      </div>`;
    const matchingEditor = type === "matching" ? `
      <div class="space-y-2"><div class="flex justify-between items-center"><label class="text-xs font-semibold">Matching pairs</label><button type="button" onclick="App.addSavedQuizEditorPair()" class="text-xs text-indigo-400">+ Add pair</button></div>
      ${(q.pairs||[]).map((pair,i)=>`<div class="rounded-lg border border-theme p-2 space-y-2"><div class="grid grid-cols-2 gap-2 items-center"><label class="text-[10px] text-muted-theme">LEFT ${i+1}<input value="${Utils.escapeHTML(pair.left||"")}" oninput="App.updateSavedQuizEditorPair(${i},'left',this.value)" class="mt-1 w-full min-w-0 px-2.5 py-2 rounded-lg surface-subtle border border-theme text-xs"/></label><label class="text-[10px] text-muted-theme">RIGHT ${String.fromCharCode(65+i)}<input value="${Utils.escapeHTML(pair.right||"")}" oninput="App.updateSavedQuizEditorPair(${i},'right',this.value)" class="mt-1 w-full min-w-0 px-2.5 py-2 rounded-lg surface-subtle border border-theme text-xs"/></label></div><label class="block text-[10px] text-muted-theme">Correct match for Left ${i+1}<select onchange="App.updateSavedQuizEditorMapping(${i},this.value)" class="mt-1 w-full px-2.5 py-2 rounded-lg surface-subtle border border-theme text-xs">${(q.pairs||[]).map((_,j)=>`<option value="${j}" ${Number(q.correctMapping?.[i]??i)===j?"selected":""}>Right ${String.fromCharCode(65+j)} · ${Utils.escapeHTML(q.pairs[j].right||"")}</option>`).join("")}</select></label></div>`).join("")}
      <p class="text-[10px] text-muted-theme">Choose the correct right-side match for every left-side item.</p></div>` : "";
    return `
      <div class="space-y-4 max-h-[68vh] overflow-y-auto pr-1">
        <div class="grid grid-cols-2 gap-2">
          <label class="text-xs font-medium text-muted-theme col-span-2">Quiz title<input value="${Utils.escapeHTML(quiz.title||"")}" oninput="App.updateSavedQuizEditorMeta('title',this.value)" class="mt-1 w-full px-3 py-2 rounded-xl surface-subtle border border-theme text-sm"/></label>
          <label class="text-xs font-medium text-muted-theme">Subject<input value="${Utils.escapeHTML(quiz.subject||"")}" oninput="App.updateSavedQuizEditorMeta('subject',this.value)" class="mt-1 w-full px-3 py-2 rounded-xl surface-subtle border border-theme text-sm"/></label>
          <label class="text-xs font-medium text-muted-theme">Difficulty<select onchange="App.updateSavedQuizEditorMeta('difficulty',this.value)" class="mt-1 w-full px-3 py-2 rounded-xl surface-subtle border border-theme text-sm">${["Easy","Medium","Hard","Mixed"].map(v=>`<option ${quiz.difficulty===v?"selected":""}>${v}</option>`).join("")}</select></label>
        </div>
        <div class="rounded-xl surface-subtle border border-theme p-3 space-y-3">
          <div class="flex items-center justify-between gap-2"><div><p class="text-xs font-semibold">Question editor</p><p class="text-[10px] text-muted-theme">Select any question number to jump directly to it.</p></div><span class="text-[11px] font-semibold text-indigo-400">${index+1} / ${quiz.questions.length}</span></div>
          <div class="flex items-center gap-2"><button type="button" onclick="App.navigateSavedQuizQuestion(${index-1})" ${index===0?"disabled":""} class="px-3 py-2 rounded-lg border border-theme text-xs disabled:opacity-40">← Previous</button><select aria-label="Choose question number" onchange="App.navigateSavedQuizQuestion(Number(this.value))" class="flex-1 min-w-0 px-3 py-2 rounded-lg surface-card border border-theme text-xs">${quiz.questions.map((item,i)=>`<option value="${i}" ${i===index?"selected":""}>Question ${i+1}${item.question?" · "+Utils.escapeHTML(item.question.slice(0,42)):""}</option>`).join("")}</select><button type="button" onclick="App.navigateSavedQuizQuestion(${index+1})" ${index===quiz.questions.length-1?"disabled":""} class="px-3 py-2 rounded-lg border border-theme text-xs disabled:opacity-40">Next →</button></div>
          <div class="space-y-3">
            <label class="block text-xs font-semibold">Question ${index+1}<textarea oninput="App.updateSavedQuizEditorField('question',this.value)" rows="3" class="mt-1 w-full px-3 py-2.5 rounded-xl surface-card border border-theme text-sm leading-relaxed">${Utils.escapeHTML(q.question||"")}</textarea></label>
            <label class="block text-xs font-medium text-muted-theme">Question type<select onchange="App.changeSavedQuizEditorType(this.value)" class="mt-1 w-full px-3 py-2 rounded-xl surface-card border border-theme text-sm">${typeOptions.map(([v,label])=>`<option value="${v}" ${type===v?"selected":""}>${label}</option>`).join("")}</select></label>
            ${matchingEditor}${optionEditor}
            <label class="block text-xs font-medium text-muted-theme">Explanation (optional)<textarea oninput="App.updateSavedQuizEditorField('explanation',this.value)" rows="3" class="mt-1 w-full px-3 py-2 rounded-xl surface-card border border-theme text-sm">${Utils.escapeHTML(q.explanation||"")}</textarea></label>
          </div>
          <div class="flex justify-between items-center border-t border-theme pt-3"><button type="button" onclick="App.addSavedQuizEditorQuestion()" class="text-xs font-semibold text-indigo-400">+ Add question</button><button type="button" onclick="App.removeSavedQuizEditorQuestion()" ${quiz.questions.length<=1?"disabled":""} class="text-xs text-rose-400 disabled:opacity-40">Remove this question</button></div>
        </div>
        <p class="text-[10px] text-muted-theme">Changes stay in this editor until you save. Your original saved quiz remains unchanged if you cancel.</p>
      </div>`;
  }

  function refreshSavedQuizEditor() {
    const body = document.getElementById("modal-body");
    if (body) body.innerHTML = renderSavedQuizEditor();
  }
  function navigateSavedQuizQuestion(index) {
    if (!savedQuizEditor) return;
    const next = Number(index);
    if (!Number.isInteger(next)) return;
    savedQuizEditor.currentIndex = Math.max(0, Math.min(savedQuizEditor.questions.length - 1, next));
    refreshSavedQuizEditor();
  }
  function updateSavedQuizEditorField(field,value) {
    const q = savedQuizEditor?.questions?.[savedQuizEditor.currentIndex];
    if (q) q[field] = field === "correctAnswer" ? Number(value) : value;
  }
  function updateSavedQuizEditorMeta(field,value) { if(savedQuizEditor) savedQuizEditor[field]=value; }
  function updateSavedQuizEditorOption(index,value) {
    const q=savedQuizEditor?.questions?.[savedQuizEditor.currentIndex]; if(!q)return;
    q.options=Array.isArray(q.options)?q.options:["","","",""];
    q.options[index]=value;
  }
  function updateSavedQuizEditorMultiCorrect(index,checked) {
    const q=savedQuizEditor?.questions?.[savedQuizEditor.currentIndex]; if(!q)return;
    const values=new Set(q.correctAnswers||[]); if(checked)values.add(index);else values.delete(index);
    q.correctAnswers=[...values].sort((a,b)=>a-b);
  }
  function updateSavedQuizEditorPair(index,field,value) {
    const pair=savedQuizEditor?.questions?.[savedQuizEditor.currentIndex]?.pairs?.[index]; if(pair)pair[field]=value;
  }
  function updateSavedQuizEditorMapping(index,value) {
    const q=savedQuizEditor?.questions?.[savedQuizEditor.currentIndex]; if(!q)return;
    q.correctMapping=q.correctMapping||q.pairs.map((_,i)=>i);
    q.correctMapping[index]=Number(value);
  }
  function addSavedQuizEditorPair() {
    const q=savedQuizEditor?.questions?.[savedQuizEditor.currentIndex]; if(!q)return;
    q.pairs=q.pairs||[]; q.pairs.push({left:"",right:""}); q.correctMapping=q.correctMapping||[];
    q.correctMapping.push(q.correctMapping.length); refreshSavedQuizEditor();
  }
  function changeSavedQuizEditorType(type) {
    const q=savedQuizEditor?.questions?.[savedQuizEditor.currentIndex]; if(!q)return;
    q.type=type;
    if(type==="matching"){q.pairs=q.pairs?.length?q.pairs:[{left:"",right:""},{left:"",right:""}];q.correctMapping=q.correctMapping?.length===q.pairs.length?q.correctMapping:q.pairs.map((_,i)=>i);delete q.options;delete q.correctAnswer;delete q.correctAnswers;}
    else {q.options=type==="yes_no"?["Yes","No"]:(Array.isArray(q.options)&&q.options.length>=2?q.options:["","","",""]);if(type==="assertion_reason"){q.assertion=q.assertion||"";q.reason=q.reason||"";q.options=["Both A and R are true, and R explains A","Both A and R are true, but R does not explain A","A is true, but R is false","A is false, but R is true"];}if(type==="multi_select"){q.correctAnswers=q.correctAnswers||[];delete q.correctAnswer;}else{q.correctAnswer=Number.isInteger(Number(q.correctAnswer))?Number(q.correctAnswer):0;delete q.correctAnswers;}delete q.pairs;delete q.correctMapping;}
    refreshSavedQuizEditor();
  }
  function addSavedQuizEditorQuestion() {
    if(!savedQuizEditor||savedQuizEditor.questions.length>=200)return;
    savedQuizEditor.questions.push({id:savedQuizEditor.questions.length+1,type:"single_select",question:"",options:["","","",""],correctAnswer:0,explanation:""});
    savedQuizEditor.currentIndex=savedQuizEditor.questions.length-1; refreshSavedQuizEditor();
  }
  function removeSavedQuizEditorQuestion() {
    if(!savedQuizEditor||savedQuizEditor.questions.length<=1)return;
    savedQuizEditor.questions.splice(savedQuizEditor.currentIndex,1);
    savedQuizEditor.currentIndex=Math.max(0,Math.min(savedQuizEditor.currentIndex,savedQuizEditor.questions.length-1));
    refreshSavedQuizEditor();
  }
  function saveSavedQuizEditor(quizId) {
    if(!savedQuizEditor)return false;
    const quiz={...savedQuizEditor}; delete quiz.currentIndex;
    if(!String(quiz.title||"").trim())throw new Error("Enter a quiz title.");
    if(!String(quiz.subject||"").trim())throw new Error("Enter a subject.");
    for(let i=0;i<quiz.questions.length;i++){
      const q=quiz.questions[i], type=q.type||"single_select";
      if(!String(q.question||"").trim())throw new Error("Question "+(i+1)+": enter the question text.");
      if(type==="matching"){
        if(!Array.isArray(q.pairs)||q.pairs.length<2||q.pairs.some(pair=>!String(pair.left||"").trim()||!String(pair.right||"").trim()))throw new Error("Question "+(i+1)+": complete at least two matching pairs.");
        if(!Array.isArray(q.correctMapping)||q.correctMapping.length!==q.pairs.length||q.correctMapping.some(v=>!Number.isInteger(Number(v))||Number(v)<0||Number(v)>=q.pairs.length))throw new Error("Question "+(i+1)+": matching answer key is invalid.");
      } else if(type==="assertion_reason"){
        if(!String(q.assertion||"").trim()||!String(q.reason||"").trim())throw new Error("Question "+(i+1)+": complete Assertion and Reason.");
        q.correctAnswer=Number(q.correctAnswer);
      } else {
        if(!Array.isArray(q.options)||q.options.length<2||q.options.some(v=>!String(typeof v==="string"?v:v?.label??v?.text??"").trim()))throw new Error("Question "+(i+1)+": complete all answer options.");
        if(type==="multi_select"&&(!Array.isArray(q.correctAnswers)||!q.correctAnswers.length))throw new Error("Question "+(i+1)+": select at least one correct answer.");
        if(type!=="multi_select")q.correctAnswer=Number(q.correctAnswer);
      }
      q.id=q.id??i+1;
    }
    const existing=StorageService.getQuizzes().find(item=>item.id===quizId);
    if(!existing)throw new Error("This saved quiz no longer exists.");
    delete quiz.currentIndex;
    StorageService.saveQuiz({...existing,...quiz,id:quizId,updatedAt:new Date().toISOString()});
    savedQuizEditor=null; renderCurrentView(); Utils.toast("Saved quiz updated successfully.","success");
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
        let source;
      try { source=JSON.parse(e.target.result); }
      catch(parseError){throw new Error(`This quiz file is corrupted or contains invalid JSON: ${parseError.message}`);}
      const parsed = validateImportedQuiz(source);
        if (StorageService.getQuizzes().some((item) => item.id === parsed.id)) parsed.id = Utils.generateId("quiz");
        StorageService.saveQuiz(parsed);
        renderCurrentView();
        Utils.toast(`Imported "${parsed.title}"!`, "success");
      } catch (err) {
        Utils.toast(err.message || "Failed to import JSON file.", "error");
      }
    };
    reader.readAsText(file);
  }

  function openPasteQuizJSON() {
    Utils.openModal({
      title: "Paste Quiz JSON",
      bodyHTML: `<p class="text-xs text-muted-theme mb-3">Paste a QuizForge quiz JSON object. It will be validated and saved only in this browser.</p>
        <textarea id="paste-quiz-json" rows="12" spellcheck="false" placeholder='{"title":"My Quiz","subject":"General","questions":[...]}' class="w-full px-3 py-2.5 rounded-xl surface-subtle border border-theme text-xs font-mono resize-y"></textarea>`,
      confirmText: "Validate & Save",
      onConfirm: () => savePastedQuizJSON(),
    });
  }

  function validateImportedQuiz(parsed) {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
        !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      throw new Error("Invalid quiz JSON: expected an object with a non-empty questions array.");
    }
    if (parsed.questions.some((q) => !q || typeof q !== "object" || typeof q.question !== "string" || !q.question.trim())) throw new Error("Corrupted quiz file: each question must contain non-empty question text.");
    parsed.questions.forEach((question,index)=>{
      if(question.options!==undefined&&(!Array.isArray(question.options)||question.options.length<2))throw new Error(`Corrupted quiz file: question ${index+1} has an invalid options array.`);
      if(Array.isArray(question.options)&&question.options.some(option=>typeof option!=="string"&&(!option||typeof option!=="object"||typeof(option.label??option.text??option.value)!=="string")))throw new Error(`Corrupted quiz file: question ${index+1} contains a malformed option.`);
    });
    const quiz = { ...parsed };
    quiz.title = getQuizGitHubTitle(quiz);
    quiz.subject = String(quiz.subject || "General").trim();
    quiz.difficulty = String(quiz.difficulty || "Mixed");
    quiz.language = String(quiz.language || "English");
    quiz.id = quiz.id ? String(quiz.id) : Utils.generateId("quiz");
    quiz.createdAt = quiz.createdAt || new Date().toISOString();
    return quiz;
  }

  function savePastedQuizJSON() {
    try {
      const raw = document.getElementById("paste-quiz-json")?.value || "";
      if (!raw.trim()) throw new Error("Paste the quiz JSON first.");
      let source;
      try { source=JSON.parse(raw); }
      catch(parseError){throw new Error(`Invalid or corrupted JSON: ${parseError.message}`);}
      const quiz = validateImportedQuiz(source);
      if (StorageService.getQuizzes().some((item) => item.id === quiz.id)) {
        quiz.id = Utils.generateId("quiz");
      }
      StorageService.saveQuiz(quiz);
      renderCurrentView();
      Utils.toast(`Saved "${quiz.title}" to this device.`, "success");
    } catch (error) {
      Utils.toast(error.message || "Could not parse quiz JSON.", "error");
    }
  }

  function safeGitHubPathPart(value, fallback) {
    return String(value || fallback).trim()
      .replace(/\\/g, "/").split("/").filter(Boolean)
      .map((part) => part.replace(/[^a-z0-9_-]/gi, "_").replace(/^_+|_+$/g, "").toLowerCase())
      .filter(Boolean).join("/");
  }

  function saveGitHubToken() {
    const token = document.getElementById("github-integration-token")?.value.trim();
    if (!token) return Utils.toast("Enter a GitHub token first.", "warning");
    try {
      localStorage.setItem("quizforge_github_token", token);
      const input = document.getElementById("github-integration-token");
      if (input) input.value = "";
      renderCurrentView();
      Utils.toast("GitHub token saved locally in this browser.", "success");
    } catch (error) {
      Utils.toast("Could not save token in browser storage.", "error");
    }
  }

  function removeGitHubToken() {
    localStorage.removeItem("quizforge_github_token");
    renderCurrentView();
    Utils.toast("Saved GitHub token removed from this browser.", "info");
  }

  function getQuizGitHubTitle(quiz) {
    const candidates = [
      quiz?.title, quiz?.quizTitle, quiz?.quiz_title, quiz?.jsonTitle,
      quiz?.quizName, quiz?.name, quiz?.label, quiz?.filename,
      quiz?.metadata?.title, quiz?.metadata?.quizTitle, quiz?.metadata?.name,
      quiz?.meta?.title, quiz?.meta?.quizTitle, quiz?.meta?.name,
      quiz?.config?.title, quiz?.quiz?.title, quiz?.quizData?.title,
      quiz?.data?.title, quiz?.details?.title, quiz?.info?.title,
      quiz?.test?.title, quiz?.testSeries?.title, quiz?.test_series?.title,
      quiz?.topicTitle, quiz?.topic, quiz?.examName, quiz?.subject,
    ];
    const title = candidates.find((value) =>
      typeof value === "string" && value.trim() &&
      !/^(quiz|untitled|untitled quiz|saved quiz|imported quiz|quiz\.json)$/i.test(value.trim())
    );
    return String(title || "Imported Quiz").trim().replace(/\.json$/i, "").trim();
  }

  function normalizeGitHubQuizFilename(value) {
    return String(value || "")
      .normalize("NFC")
      .trim()
      .replace(/\.json$/i, "")
      .replace(/[\\/]/g, "_")
      .replace(/[<>:"|?*\u0000-\u001F]/g, "_")
      .replace(/\s+/g, " ")
      .replace(/[. ]+$/g, "")
      .trim();
  }

  function githubQuizAccessHelp(statusCode, message = "") {
    const lower = String(message).toLowerCase();
    if (statusCode === 401) return "GitHub rejected this token. Replace it in Settings → GitHub Integration.";
    if (statusCode === 403 || lower.includes("resource not accessible")) {
      return "GitHub denied access. Create a fine-grained token with Resource owner: ranjan-builds, Repository access: Only select repositories → QuizForgeQuestions, and Repository permissions → Contents: Read and write (Metadata: Read is automatic). Save the new token in Settings.";
    }
    if (statusCode === 404) return "Repository or branch not found, or the token cannot see this private repository. Confirm the repository is ranjan-builds/QuizForgeQuestions and the default branch exists.";
    return message || `GitHub request failed (${statusCode || "network"}).`;
  }

  function commitSavedQuizToGitHub(quizId) {
    const quiz = StorageService.getQuizzes().find((item) => item.id === quizId);
    if (!quiz) return Utils.toast("Saved quiz not found.", "error");
    const token = localStorage.getItem("quizforge_github_token");
    if (!token) {
      Utils.toast("Save your GitHub token in Settings → GitHub Integration first.", "warning");
      navigate("settings");
      return;
    }
    const quizTitle = getQuizGitHubTitle(quiz);
    const filename = normalizeGitHubQuizFilename(quizTitle) || "untitled_quiz";
    const defaultFolder = safeGitHubPathPart(quiz.subject || "General", "General");
    Utils.openModal({
      title: "Commit Quiz to GitHub",
      bodyHTML: `<p class="text-xs text-muted-theme mb-3">Choose an existing folder in <strong>ranjan-builds/QuizForgeQuestions</strong>. The filename is based on the quiz title.</p>
        <label class="block text-xs font-medium mb-1.5">Existing repository folder</label>
        <select id="quiz-github-folder" class="w-full px-3 py-2 rounded-lg surface-subtle border border-theme text-sm mb-3"><option value="">Loading folders…</option></select>
        <label class="block text-xs font-medium mb-1.5">JSON filename</label>
        <div class="flex items-center gap-2"><input id="quiz-github-filename" value="${Utils.escapeHTML(filename)}" class="min-w-0 flex-1 px-3 py-2 rounded-lg surface-subtle border border-theme text-sm" /><span class="text-xs text-muted-theme">.json</span></div>
        <p id="quiz-github-folder-status" class="text-[11px] text-muted-theme mt-2">Fetching folders from GitHub…</p>`,
      confirmText: "Commit file",
      onConfirm: () => commitQuizGitHubRequest(quiz),
    });
    void loadGitHubQuizFolders(defaultFolder);
  }

  async function loadGitHubQuizFolders(preferredFolder) {
    const select = document.getElementById("quiz-github-folder");
    const status = document.getElementById("quiz-github-folder-status");
    if (!select) return;
    const token = localStorage.getItem("quizforge_github_token");
    if (!token) {
      if (status) status.textContent = "No saved token. Add one in Settings.";
      return;
    }
    const headers = {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    };
    const apiRoot = "https://api.github.com/repos/ranjan-builds/QuizForgeQuestions/contents";
    const folders = new Set();
    const visited = new Set();
    async function readDirectory(path) {
      if (visited.has(path)) return;
      visited.add(path);
      const endpoint = path
        ? `${apiRoot}/${path.split("/").map(encodeURIComponent).join("/")}?ref=main`
        : `${apiRoot}?ref=main`;
      const response = await fetch(endpoint, { headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.message || `Could not read repository folder (${response.status}).`);
        error.githubStatus = response.status;
        throw error;
      }
      if (!Array.isArray(data)) throw new Error("GitHub did not return a folder listing.");
      for (const entry of data) {
        if (entry.type === "dir") {
          folders.add(entry.path);
          await readDirectory(entry.path);
        }
      }
    }
    try {
      await readDirectory("");
      const orderedFolders = [...folders].sort((a,b) => a.localeCompare(b));
      if (!orderedFolders.length) {
        select.innerHTML = '<option value="">Repository root</option>';
        if (status) status.textContent = "No folders exist yet; the repository root is available.";
        return;
      }
      select.innerHTML = orderedFolders.map((folder) =>
        `<option value="${Utils.escapeHTML(folder)}">${Utils.escapeHTML(folder)}</option>`
      ).join("");
      const preferred = String(preferredFolder || "").toLowerCase();
      const match = orderedFolders.find((folder) => folder.toLowerCase() === preferred)
        || orderedFolders.find((folder) => folder.toLowerCase().endsWith("/" + preferred))
        || orderedFolders.find((folder) => folder.toLowerCase().split("/").includes(preferred))
        || orderedFolders[0];
      select.value = match;
      if (status) status.textContent = `${orderedFolders.length} existing folder(s) loaded. Selected: ${match}`;
    } catch (error) {
      select.innerHTML = '<option value="">Folder list unavailable</option>';
      const detail = error.githubStatus ? githubQuizAccessHelp(error.githubStatus, error.message) : error.message;
      if (status) status.textContent = detail;
    }
  }

  async function commitQuizGitHubRequest(quiz) {
    const folder = document.getElementById("quiz-github-folder")?.value || "";
    const filename = normalizeGitHubQuizFilename(document.getElementById("quiz-github-filename")?.value);
    const token = localStorage.getItem("quizforge_github_token");
    if (!token) { Utils.toast("Save your GitHub token in Settings first.", "warning"); return false; }
    if (!filename) { Utils.toast("Enter a valid JSON filename.", "warning"); return false; }
    const path = `${folder ? folder + "/" : ""}${filename}.json`;
    const url = `https://api.github.com/repos/ranjan-builds/QuizForgeQuestions/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
    const headers = {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    };
    try {
      const existing = await fetch(url, { headers });
      let sha;
      if (existing.ok) sha = (await existing.json()).sha;
      else if (existing.status !== 404) {
        const detail = await existing.json().catch(() => ({}));
        throw new Error(githubQuizAccessHelp(existing.status, detail.message));
      }
      const bytes = new TextEncoder().encode(JSON.stringify(quiz, null, 2));
      let binary = "";
      bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
      const response = await fetch(url, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: `Add quiz: ${quiz.title || filename}`,
          content: btoa(binary),
          ...(sha ? { sha } : {}),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(githubQuizAccessHelp(response.status, result.message));
      Utils.toast(`Committed ${path} to QuizForgeQuestions.`, "success");
      return true;
    } catch (error) {
      Utils.toast(error.message || "Could not commit quiz to GitHub.", "error");
      return false;
    }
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


  function openManualQuizBuilder() { resetManualBuilder(); navigate("builder"); }
  function updateManualQuizField(field, value) {
    if (!manualBuilder) resetManualBuilder();
    if (field === "timerMinutes") manualBuilder.timerMinutes = Math.max(0, Math.min(600, Number(value) || 0));
    else if (field === "negativeMarkValue") manualBuilder.negativeMarkValue = Math.max(0, Math.min(10, Number(value) || 0));
    else manualBuilder[field] = value;
  }
  function updateManualQuestion(index,field,value){if(manualBuilder?.questions[index])manualBuilder.questions[index][field]=field==="correctAnswer"?Number(value):value;}
  function updateManualPair(i,j,field,value){const q=manualBuilder?.questions[i];if(q?.pairs?.[j])q.pairs[j][field]=value;}
  function updateManualMapping(i,j,value){const q=manualBuilder?.questions[i];if(q?.correctMapping)q.correctMapping[j]=Number(value);}
  function updateManualCorrectMulti(i,j,checked){const q=manualBuilder?.questions[i];if(!q)return;const s=new Set(q.correctAnswers||[]);if(checked)s.add(j);else s.delete(j);q.correctAnswers=[...s].sort((x,y)=>x-y);}
  function updateManualOption(index, optionIndex, value) {
    if (manualBuilder?.questions[index] && optionIndex >= 0 && optionIndex < 4) manualBuilder.questions[index].options[optionIndex] = value;
  }
  function addManualBuilderQuestion() {
    if (!manualBuilder) resetManualBuilder();
    if (manualBuilder.questions.length >= 200) return;
    manualBuilder.questions.push(createManualBuilderQuestion());
    renderCurrentView();
    const cards = document.querySelectorAll("#app-main section.surface-card");
    cards[cards.length - 1]?.scrollIntoView({behavior:"smooth",block:"start"});
  }
  function removeManualBuilderQuestion(index) {
    if (!manualBuilder || manualBuilder.questions.length <= 1) return;
    manualBuilder.questions.splice(index,1); renderCurrentView();
  }
  function saveManualQuiz() {
    if (!manualBuilder) return;
    const b=manualBuilder, title=String(b.title||"").trim(), subject=String(b.subject||"").trim();
    if (!title) { Utils.toast("Enter a quiz name.","warning"); document.getElementById("builder-title")?.focus(); return; }
    if (!subject) { Utils.toast("Enter a subject.","warning"); return; }
    for(let i=0;i<b.questions.length;i++){const q=b.questions[i],t=q.type||"single_select";if(!String(q.question||"").trim()){Utils.toast("Enter question text for Question "+(i+1),"warning");return;}if(t==="assertion_reason"&&(!String(q.assertion||"").trim()||!String(q.reason||"").trim())){Utils.toast("Complete Assertion and Reason for Question "+(i+1),"warning");return;}if(t==="matching"&&q.pairs.some(p=>!String(p.left||"").trim()||!String(p.right||"").trim())){Utils.toast("Complete both matching columns for Question "+(i+1),"warning");return;}if(t==="multi_select"&&!(q.correctAnswers||[]).length){Utils.toast("Select at least one correct option for Question "+(i+1),"warning");return;}if(t!=="matching"&&t!=="assertion_reason"&&q.options.some(x=>!String(x||"").trim())){Utils.toast("Complete all options for Question "+(i+1),"warning");return;}}
    const quiz={
      id:Utils.generateId("manual_quiz"),title,subject,difficulty:b.difficulty,language:b.language,
      questions:b.questions.map((q,i)=>({id:i+1,type:q.type||"single_select",question:String(q.question).trim(),...(q.type==="assertion_reason"?{assertion:String(q.assertion).trim(),reason:String(q.reason).trim(),options:["Both A and R are true, and R explains A","Both A and R are true, but R does not explain A","A is true, but R is false","A is false, but R is true"],correctAnswer:Number(q.correctAnswer)}:q.type==="matching"?{pairs:q.pairs.map(p=>({left:String(p.left).trim(),right:String(p.right).trim()})),correctMapping:q.correctMapping.map(Number)}:{options:q.options.map(x=>String(x).trim()),...(q.type==="multi_select"?{correctAnswers:q.correctAnswers.map(Number)}:{correctAnswer:Number(q.correctAnswer)})}),explanation:String(q.explanation||"").trim(),topic:subject,difficulty:b.difficulty})),
      config:{timerMinutes:Math.max(0,Number(b.timerMinutes)||0),negativeMarking:Boolean(b.negativeMarking),negativeMarkValue:Math.max(0,Number(b.negativeMarkValue)||0)},
      createdAt:new Date().toISOString(), source:"manual"
    };
    StorageService.saveQuiz(quiz); manualBuilder=null; savedFilter.search=""; savedFilter.subject="ALL"; navigate("saved"); Utils.toast("Quiz saved to Saved Quizzes.","success");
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

  function practiceMistakeGroup(groupKey) {
    const allMistakes = StorageService.getMistakes();
    const selected = allMistakes.filter(item => {
      const sourceTitle = item.sourceQuizTitle || item.quizTitle || "Quiz practice";
      const key = item.sourceQuizId
        ? "quiz:" + item.sourceQuizId
        : "title:" + (item.subject || "General") + "::" + sourceTitle;
      return key === groupKey;
    });
    if (!selected.length) { Utils.toast("No missed questions remain in this test group.", "info"); return; }
    const title = selected[0].sourceQuizTitle || selected[0].quizTitle || "Test";
    startMistakeQuiz(selected, `${title} · Mistake Retry (${selected.length})`);
  }

  function practiceMistakes() {
    const mistakes = StorageService.getMistakes();
    if (!mistakes.length) { Utils.toast("Your Mistake Notebook is empty.", "info"); return; }
    startMistakeQuiz(mistakes, "Mistake Notebook · All Missed Questions");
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
      title: "Factory Reset QuizForge?",
      bodyHTML:
        "<p>This will erase all saved quizzes, attempts, bookmarked questions, and settings from browser storage.</p>",
      confirmText: "Reset Everything",
      danger: true,
      onConfirm: () => {
        StorageService.resetAll();
        SettingsManager.applyTheme("dark");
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
    saveGeneralPreferences,
    loadDeveloperActivity,
    launchSavedQuiz,
    renameSavedQuiz,
    editSavedQuizJSON,
    navigateSavedQuizQuestion,
    updateSavedQuizEditorField,
    updateSavedQuizEditorMeta,
    updateSavedQuizEditorOption,
    updateSavedQuizEditorMultiCorrect,
    updateSavedQuizEditorPair,
    updateSavedQuizEditorMapping,
    addSavedQuizEditorPair,
    changeSavedQuizEditorType,
    addSavedQuizEditorQuestion,
    removeSavedQuizEditorQuestion,
    formatSavedQuizJSON,
    confirmDeleteQuiz,
    exportSingleQuizJSON,
    importQuizJSON,
    openPasteQuizJSON,
    openManualQuizBuilder,
    updateManualQuizField,
    updateManualQuestion,
    updateManualOption,
    updateManualPair,
    updateManualMapping,
    updateManualCorrectMulti,
    addManualBuilderQuestion,
    removeManualBuilderQuestion,
    saveManualQuiz,
    commitSavedQuizToGitHub,
    saveGitHubToken,
    removeGitHubToken,
    importFullBackup,
    setSavedSearch,
    setSavedSubject,
    setResultReviewFilter,
    setBankFilter,
    setMistakeFilter,
    updateMistakeNote,
    removeMistake,
    bookmarkQuestionFromPractice,
    bookmarkFromResult,
    removeBankItem,
    practiceQuestionBank,
    practiceIncorrect,
    practiceMistakeGroup,
    practiceMistakes,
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
        Utils.toast("quizly was installed successfully.", "success");
    } catch (error) {
      console.error("quizly installation prompt failed:", error);
      Utils.toast("Could not start the quizly installation.", "error");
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

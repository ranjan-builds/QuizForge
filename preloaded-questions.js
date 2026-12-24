/* QuizForge Preloaded Question Bank — read-only GitHub sync */
const PreloadedQuestions = (() => {
  const OWNER = "ranjan-builds";
  const REPO = "QuizForgeQuestions";
  const BRANCH = "main";
  const API = `https://api.github.com/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`;
  const CDN_INDEX = `https://data.jsdelivr.com/v1/package/gh/${OWNER}/${REPO}@${BRANCH}`;
  const CDN_RAW = `https://cdn.jsdelivr.net/gh/${OWNER}/${REPO}@${BRANCH}/`;
  const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
  const CACHE_KEY = "quizforge_preloaded_bank_v6";
  let files = [];
  let selectedFolder = "ALL";
  let selectedPremiumFilter = "ALL";
  let searchTerm = "";
  let sortOrder = "newest";
  let syncing = false;
  let syncStarted = false;
  let lastSync = null;
  let syncMessage = "Not synced yet";
  let syncWarning = "";
  const quizCache = new Map();
  const prefetchedQuizCache = new Map();
  const PREFETCH_CACHE_MAX_BYTES = 12 * 1024 * 1024;
  let prefetchedQuizCacheBytes = 0;

  function rememberPrefetchedQuiz(path, quiz) {
    const serialized = JSON.stringify(quiz);
    const bytes = serialized.length * 2;
    if (bytes > PREFETCH_CACHE_MAX_BYTES) return;
    forgetPrefetchedQuiz(path);
    while (prefetchedQuizCacheBytes + bytes > PREFETCH_CACHE_MAX_BYTES && prefetchedQuizCache.size) {
      const oldestPath = prefetchedQuizCache.keys().next().value;
      const oldest = prefetchedQuizCache.get(oldestPath);
      prefetchedQuizCacheBytes -= oldest.bytes;
      prefetchedQuizCache.delete(oldestPath);
    }
    prefetchedQuizCache.set(path, { quiz, bytes });
    prefetchedQuizCacheBytes += bytes;
  }

  function forgetPrefetchedQuiz(path) {
    const entry = prefetchedQuizCache.get(path);
    if (!entry) return;
    prefetchedQuizCacheBytes = Math.max(0, prefetchedQuizCacheBytes - entry.bytes);
    prefetchedQuizCache.delete(path);
  }

  function getPrefetchedQuiz(path) {
    const entry = prefetchedQuizCache.get(path);
    if (!entry) return null;
    prefetchedQuizCache.delete(path);
    prefetchedQuizCache.set(path, entry);
    return JSON.parse(JSON.stringify(entry.quiz));
  }

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);

  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (saved && Array.isArray(saved.files)) {
        files = saved.files;
        files.forEach(file => {
          if (!file.searchIndex && file.searchText) file.searchIndex=Utils.buildSearchIndex([file.name,file.folder,file.path,file.subject,file.searchText,file.difficulty,file.corruptionReason].filter(Boolean).join(" "));
        });
        lastSync = saved.lastSync || null;
      }
    } catch (error) { console.warn("Question bank cache unavailable", error); }
  }

  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ files, lastSync })); }
    catch (error) { console.warn("Question bank cache could not be saved", error); }
  }

  function encodedPath(path) {
    return path.split("/").map(encodeURIComponent).join("/");
  }

  function rawUrl(path) {
    return CDN_RAW + encodedPath(path);
  }

  async function fetchJson(url, options = {}) {
    const { timeoutMs = 15000, ...fetchOptions } = options;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...fetchOptions, signal: controller.signal });
      if (!response.ok) {
        const error = new Error(`Request failed (${response.status})`);
        error.status = response.status;
        error.rateLimited = response.status === 403 &&
          (response.headers.get("x-ratelimit-remaining") === "0" ||
           /rate limit/i.test(response.headers.get("x-ratelimit-resource") || ""));
        throw error;
      }
      try { return await response.json(); }
      catch (parseError) { throw new Error("Corrupted quiz file: invalid JSON syntax. " + (parseError.message || "Unable to parse JSON.")); }
    } catch (error) {
      if (error.name === "AbortError") throw new Error("The request timed out. Check your connection and try again.");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  function flattenCdnFiles(entries, parent = "") {
    const paths = [];
    (Array.isArray(entries) ? entries : []).forEach(entry => {
      const path = parent ? parent + "/" + entry.name : entry.name;
      if (entry.type === "directory") paths.push(...flattenCdnFiles(entry.files, path));
      else if (entry.type === "file" && path.toLowerCase().endsWith(".json")) paths.push(path);
    });
    return paths;
  }

  async function fetchQuestionIndex() {
    // GitHub's recursive tree is the source of truth. jsDelivr directory
    // metadata can lag behind recent commits and return an incomplete list.
    let githubError = null;
    try {
      const tree = await fetchJson(API, {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store"
      });
      if (tree.truncated) throw new Error("GitHub returned an incomplete repository index.");
      const paths = (tree.tree || [])
        .filter(item => item.type === "blob" && typeof item.path === "string" &&
          item.path.toLowerCase().endsWith(".json"))
        .map(item => item.path)
        .sort((a, b) => a.localeCompare(b));
      if (!paths.length) throw new Error("No JSON question files were found in the repository.");
      return { paths, source: "GitHub repository tree" };
    } catch (error) {
      githubError = error;
      console.warn("GitHub question index unavailable; trying CDN metadata.", error);
    }

    // CDN is only a fallback for GitHub API outages/rate limits.
    try {
      const data = await fetchJson(CDN_INDEX, { cache: "no-store" });
      const paths = flattenCdnFiles(data.files)
        .filter(path => path.toLowerCase().endsWith(".json"))
        .sort((a, b) => a.localeCompare(b));
      if (!paths.length) throw new Error("The CDN returned no JSON question files.");
      return { paths, source: "CDN fallback" };
    } catch (error) {
      error.githubError = githubError;
      if (githubError?.status === 403 || githubError?.rateLimited) {
        error.message = "GitHub API rate limit reached and the CDN question index is unavailable.";
      }
      throw error;
    }
  }

  async function fetchQuestionJson(path) {
    let cdnError = null;
    try {
      return await fetchJson(rawUrl(path), { cache: "no-cache", timeoutMs: 45000 });
    } catch (error) {
      cdnError = error;
    }
    try {
      return await fetchJson(RAW + encodedPath(path), { cache: "no-cache", timeoutMs: 45000 });
    } catch (error) {
      const syntaxError = [cdnError,error].find(item => /Corrupted quiz file: invalid JSON syntax/i.test(item?.message || ""));
      if (syntaxError) throw new Error(`Corrupted quiz file "${path}": ${syntaxError.message}`);
      throw new Error(`Could not load "${path}" from the CDN or GitHub raw host. ${error.message || cdnError?.message || "Check your connection."}`);
    }
  }

  async function runWithConcurrency(items, limit, task) {
    let next = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        await task(items[index]);
      }
    });
    await Promise.allSettled(workers);
  }

  function validateQuestionSet(quiz) {
    if(!quiz||typeof quiz!=="object"||Array.isArray(quiz))return "JSON root must be an object.";
    if(!Array.isArray(quiz.questions)||!quiz.questions.length)return "Questions array is missing or empty.";
    for(let index=0;index<quiz.questions.length;index++){const item=quiz.questions[index];if(!item||typeof item!=="object"||typeof item.question!=="string"||!item.question.trim())return `Question ${index+1} has missing or invalid question text.`;if(item.options!==undefined&&(!Array.isArray(item.options)||item.options.length<2))return `Question ${index+1} has an invalid options array.`;if(Array.isArray(item.options)&&item.options.some(option=>typeof option!=="string"&&(!option||typeof option!=="object"||typeof(option.label??option.text??option.value)!=="string")))return `Question ${index+1} contains a malformed answer option.`;}
    return "";
  }

  function validDate(value) {
    if (!value) return null;
    const time = Date.parse(value);
    return Number.isFinite(time) ? new Date(time).toISOString() : null;
  }

  async function loadMetadata(file) {
    try {
      const quiz = await fetchQuestionJson(file.path);
      const corruption=validateQuestionSet(quiz);
      if(corruption)throw new Error("Corrupted quiz file: "+corruption);
      quizCache.delete(file.path);
      forgetPrefetchedQuiz(file.path);
      file.quizId = typeof quiz.id === "string" ? quiz.id : "";
      file.title = String(quiz.title || quiz.name || file.name || "").trim();
      file.aiGeneratedDisclaimer = quiz.aiGeneratedDisclaimer ?? null;
      file.aiGenerated = quiz.aiGeneratedDisclaimer === true;
      rememberPrefetchedQuiz(file.path, quiz);
      file.questionCount = quiz.questions.length;
      file.subject = String(quiz.subject || quiz.category || file.folder || "General");
      const topicValues = [
        quiz.topic, quiz.subtopic, quiz.chapter, quiz.unit,
        ...(Array.isArray(quiz.topics) ? quiz.topics : []),
        ...quiz.questions.flatMap(question => [
          question?.topic, question?.subtopic, question?.chapter,
          ...(Array.isArray(question?.topics) ? question.topics : [])
        ])
      ];
      file.topics = [...new Set(topicValues.filter(value=>typeof value==="string"&&value.trim()).map(value=>value.trim()))];
      file.searchText=[file.title,file.subject,file.folder,file.path,file.difficulty,...file.topics,...quiz.questions.flatMap(question=>[question.question,question.explanation,question.topic,question.subtopic,...(Array.isArray(question.options)?question.options.map(option=>typeof option==="string"?option:option?.label||option?.text||option?.value||""):[])])].filter(Boolean).join(" ");
      file.searchIndex=Utils.buildSearchIndex(file.searchText);
      file.difficulty = String(quiz.config?.difficulty || quiz.difficulty || "Mixed");
      const minutes = Number(quiz.config?.timerMinutes);
      file.timerMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : 0;

      const createdAt = validDate(quiz.createdAt || quiz.created_at);
      if (createdAt) {
        file.lastUpdated = createdAt;
        file.dateLabel = "Created";
        file.dateSource = "quiz-json";
      } else {
        file.lastUpdated = null;
        file.dateLabel = "Date not set";
        file.dateSource = "none";
      }
      file.metadataLoaded = true;
      file.corrupt = false;
      file.corruptionReason = "";
      file.needsMetadataRefresh = false;
      file.metadataRefreshFailed = false;
    } catch (error) {
      console.warn(`Could not read metadata for ${file.path}:`, error);
      file.metadataRefreshFailed = true;
      if(/Corrupted quiz file|Invalid question JSON|JSON root|Questions array/i.test(error.message||"")){file.corrupt=true;file.corruptionReason=error.message||"Invalid quiz structure.";file.metadataLoaded=false;}
    }
  }
  async function sync(force = false) {
    if (syncing) return false;
    syncing = true;
    const status = document.getElementById("preloaded-sync-status");
    const refresh = document.getElementById("preloaded-refresh");
    if (status) status.textContent = "Connecting to question library…";
    if (refresh) { refresh.disabled = true; refresh.classList.add("opacity-60"); }
    try {
      const index = await fetchQuestionIndex();
      const previous = new Map(files.map(file => [file.path, file]));
      files = index.paths.map(path => {
        const old = previous.get(path);
        const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "General";
        // A manual Sync now must re-read JSON metadata instead of reusing stale
        // cached counts, difficulty and timer values.
        const unchanged = !force && old && old.metadataLoaded && !old.metadataRefreshFailed && old.quizId && old.questionCount !== undefined && Array.isArray(old.topics) && typeof old.searchText === "string";
        return {
          path,
          sha: old?.sha || null,
          size: old?.size || 0,
          folder,
          name: path.split("/").pop().replace(/\.json$/i, ""),
          ...(old ? {
            quizId: old.quizId,
            title: old.title || old.name || "",
            aiGenerated: old.aiGenerated === true,
            aiGeneratedDisclaimer: old.aiGeneratedDisclaimer ?? null,
            questionCount: old.questionCount,
            subject: old.subject,
            topics: Array.isArray(old.topics) ? old.topics : [],
            searchText: old.searchText || "",
            searchIndex: old.searchIndex || "",
            difficulty: old.difficulty,
            timerMinutes: old.timerMinutes,
            lastUpdated: old.lastUpdated || null,
            dateLabel: old.dateLabel || null,
            dateSource: old.dateSource || null,
          } : {}),
          metadataLoaded: Boolean(old?.metadataLoaded),
          needsMetadataRefresh: !unchanged,
          metadataRefreshFailed: false,
        };
      }).sort((a, b) => a.path.localeCompare(b.path));

      saveCache();
      if (status) status.textContent = `Found ${files.length} tests · Loading details…`;
      await runWithConcurrency(files.filter(file => file.needsMetadataRefresh), 6, loadMetadata);
      lastSync = new Date().toISOString();
      syncWarning = files.some(file => !file.metadataLoaded || file.metadataRefreshFailed)
        ? "Some test details could not be loaded. You can still retry Sync now."
        : "";
      syncMessage = `Synced via ${index.source} · ${files.length} question sets`;
      saveCache();
      if (status) status.textContent = syncWarning ? `${syncMessage} · Some details unavailable` : syncMessage;
      return !syncWarning;
    } catch (error) {
      console.error("Preloaded question sync failed:", error);
      const detail = error.message || "Unknown network error.";
      syncWarning = files.length
        ? `Refresh failed: ${detail} Showing your saved question library.`
        : `Unable to load the question library: ${detail}`;
      syncMessage = files.length ? "Offline mode · cached library" : "Connection error";
      if (status) status.textContent = syncWarning;
      if (!files.length) {
        if (typeof Utils !== "undefined") Utils.toast(syncWarning, "error");
      } else if (typeof Utils !== "undefined") {
        Utils.toast("Could not refresh the question library. Showing cached tests.", "warning");
      }
      return false;
    } finally {
      syncing = false;
      if (refresh) { refresh.disabled = false; refresh.classList.remove("opacity-60"); }
    }
  }
  function folders() {
    return [...new Set(files.map(file => file.folder))].sort((a,b) => a.localeCompare(b));
  }

  function formatTime(minutes) {
    if (!minutes) return "No timer";
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  }

  function renderView() {
    readCache();
    const folderOptions = folders().map(folder => `<button type="button" data-series-folder="${esc(folder)}" aria-pressed="${selectedFolder === folder}" class="test-series-chip ${selectedFolder === folder ? "is-active" : ""}">${esc(folder.replace(/[-_]/g, " "))}</button>`).join("");
    const filtered = files.filter(file =>
      (selectedFolder === "ALL" || file.folder === selectedFolder) &&
      (selectedPremiumFilter === "ALL" ||
        (file.metadataLoaded && (selectedPremiumFilter === "PREMIUM" ? file.aiGenerated !== true : file.aiGenerated === true))) &&
      Utils.searchIndexMatches(searchTerm,file.searchIndex || Utils.buildSearchIndex([file.name,file.folder,file.path,file.subject,file.searchText,file.difficulty,file.corruptionReason].filter(Boolean).join(" ")))
    ).sort((a, b) => {
      const dateA = Date.parse(a.lastUpdated || "") || 0;
      const dateB = Date.parse(b.lastUpdated || "") || 0;
      const byName = () => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });
      switch (sortOrder) {
        case "oldest": return (dateA || Number.MAX_SAFE_INTEGER) - (dateB || Number.MAX_SAFE_INTEGER) || byName();
        case "az": return byName();
        case "za": return byName() * -1;
        case "most-questions": return (b.questionCount || 0) - (a.questionCount || 0) || dateB - dateA || byName();
        case "fewest-questions": return (a.questionCount || 0) - (b.questionCount || 0) || dateB - dateA || byName();
        case "newest":
        default: return (dateB || -1) - (dateA || -1) || byName();
      }
    });
    const cards = filtered.map(file => {
      const details = file.corrupt
        ? `<span class="inline-flex items-center gap-1 text-rose-500"><i data-lucide="file-warning" class="w-3.5 h-3.5"></i>Corrupted file · ${esc(file.corruptionReason||"Invalid quiz structure")}</span>`
        : file.metadataLoaded
          ? `<span class="inline-flex items-center gap-1"><i data-lucide="list-checks" class="w-3.5 h-3.5"></i>${file.questionCount} Questions</span><span class="inline-flex items-center gap-1"><i data-lucide="clock-3" class="w-3.5 h-3.5"></i>${esc(formatTime(file.timerMinutes))}</span>`
          : `<span class="text-muted-theme">${file.metadataRefreshFailed?"Could not read quiz file":"Loading quiz details…"}</span>`;
      const updated = file.lastUpdated
        ? new Date(file.lastUpdated).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
        : "Date not set";
      const dateLabel = file.dateLabel || (file.lastUpdated ? "Last updated" : "Date");
      return `
      <article class="surface-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3 border border-theme hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all duration-200">
        <div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="text-[10px] uppercase tracking-wider font-semibold text-emerald-500 mb-1">${esc(file.folder.replace(/[-_]/g, " "))}</p><h3 class="font-semibold text-base break-words">${esc(file.name)}</h3>${file.metadataLoaded ? `<span class="inline-flex mt-2 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md ${file.aiGenerated ? "border-sky-400/25 bg-sky-500/10 text-sky-600 shadow-sm shadow-sky-500/5" : "border-emerald-400/30 bg-emerald-500/10 text-emerald-600 shadow-sm shadow-emerald-500/10"}">${file.aiGenerated ? "AI Generated" : "Premium"}</span>` : ""}</div><div class="shrink-0 flex items-center gap-2"><span class="rounded-full px-2 py-1 text-[10px] bg-emerald-500/10 text-emerald-500">${esc(file.difficulty || "Mixed")}</span>${!file.corrupt && typeof TestSeriesAccess !== "undefined" ? `<button type="button" data-preloaded-host="${esc(file.path)}" aria-label="Host ${esc(file.name)} in Multiplayer" title="Host in Multiplayer" class="inline-flex shrink-0 items-center justify-center w-9 h-9 min-w-9 rounded-lg border border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-400 transition-colors touch-manipulation" style="visibility:visible;opacity:1"><i data-lucide="radio-tower" class="w-4 h-4"></i></button>` : ""}</div></div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-theme">${details}</div><p class="text-[11px] text-muted-theme">${esc(dateLabel)} · ${esc(updated)}</p>
        <div class="grid grid-cols-2 gap-2"><button type="button" data-preloaded-start="${esc(file.path)}" ${file.corrupt?"disabled":""} class="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold py-3">${file.corrupt?"Unavailable":"Test"} <i data-lucide="${file.corrupt?"ban":"arrow-up-right"}" class="inline w-4 h-4 ml-1"></i></button><button type="button" data-preloaded-revise="${esc(file.path)}" ${file.corrupt?"disabled":""} class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-600 dark:text-emerald-400 text-sm font-semibold py-3"><i data-lucide="layers" class="inline w-4 h-4 mr-1"></i>Revise</button></div>
      </article>`;
    }).join("");
    return `
      <section class="test-series-page space-y-6">
        <style>
          .test-series-page{--ts-accent:var(--accent,#10b981);color:var(--text-primary)}
          .test-series-page .ts-panel{background:var(--bg-card);border:1px solid var(--border-color);box-shadow:0 8px 28px #00000008}
          .test-series-page article{background:var(--bg-card);box-shadow:0 6px 24px #00000009;transition:transform .2s,border-color .2s,box-shadow .2s}
          .test-series-page article:hover{transform:translateY(-3px);border-color:var(--ts-accent);box-shadow:0 14px 30px #00000014}
          .test-series-page input,.test-series-page select{background:var(--bg-subtle);color:var(--text-primary);border:1px solid var(--border-color);color-scheme:light dark}
          .test-series-page .test-series-chip{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:8px 14px;border:1px solid var(--border-color);border-radius:999px;background:var(--bg-subtle);color:var(--text-primary);font-size:12px;font-weight:650;white-space:nowrap;transition:all .18s ease}
          .test-series-page .test-series-chip:hover{border-color:var(--ts-accent);color:var(--ts-accent);transform:translateY(-1px)}
          .test-series-page .test-series-chip.is-active{background:var(--ts-accent);border-color:var(--ts-accent);color:#fff;box-shadow:0 4px 12px color-mix(in srgb,var(--ts-accent) 24%,transparent)}
          .test-series-page button:focus-visible,.test-series-page input:focus-visible,.test-series-page select:focus-visible{outline:2px solid var(--ts-accent);outline-offset:2px}
          .test-series-page .ts-folder-strip{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
          @media(max-width:640px){.test-series-page .ts-folder-strip{flex-wrap:nowrap;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:thin}.test-series-page .test-series-chip{flex:0 0 auto}}
          @media(prefers-reduced-motion:reduce){.test-series-page *{transition:none!important;scroll-behavior:auto!important}}
        </style>
        <div class="surface-card ts-panel rounded-2xl p-5 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div><span class="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-emerald-500/20 bg-emerald-500/5 text-emerald-500 text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider"><i data-lucide="database" class="w-3 h-3"></i> GitHub Question Library</span>
              <h2 class="text-xl sm:text-2xl font-bold mt-2">Test Series</h2>
              <p class="text-sm text-muted-theme mt-1">Choose a subject, pick a test, or host it for friends in Multiplayer.</p></div>
            <button id="preloaded-refresh" class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-theme text-sm hover:bg-zinc-500/10"><i data-lucide="refresh-cw" class="w-4 h-4"></i> Sync now</button>
          </div>
          <div class="flex flex-wrap gap-3 mt-5 text-xs text-muted-theme"><span class="px-3 py-2 rounded-lg surface-subtle">${files.length} question sets</span><span class="px-3 py-2 rounded-lg surface-subtle">${folders().length} folders</span><span id="preloaded-sync-status" role="status" aria-live="polite" class="px-3 py-2 rounded-lg surface-subtle">${lastSync ? "Last synced " + new Date(lastSync).toLocaleString() : syncMessage}</span></div>
          ${syncWarning ? `<div class="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2.5 text-xs text-amber-600 dark:text-amber-400" role="status"><i data-lucide="alert-triangle" class="inline w-3.5 h-3.5 mr-1"></i>${esc(syncWarning)}</div>` : ""}
        </div>
        <div class="surface-card ts-panel rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <input id="preloaded-search" value="${esc(searchTerm)}" placeholder="Search Hindi, English or Hinglish across folders…" class="sm:col-span-2 min-w-0 surface-subtle rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30">
          <div class="sm:col-span-2 ts-folder-strip" aria-label="Filter by subject folder">${`<button type="button" data-series-folder="ALL" aria-pressed="${selectedFolder === "ALL"}" class="test-series-chip ${selectedFolder === "ALL" ? "is-active" : ""}">All subjects</button>`}${folderOptions}</div>
          <select id="preloaded-premium-filter" aria-label="Filter by premium status" class="surface-subtle rounded-xl px-3 py-3 text-sm"><option value="ALL" ${selectedPremiumFilter === "ALL" ? "selected" : ""}>All tests</option><option value="PREMIUM" ${selectedPremiumFilter === "PREMIUM" ? "selected" : ""}>Premium</option><option value="AI" ${selectedPremiumFilter === "AI" ? "selected" : ""}>AI Generated</option></select>
          <select id="preloaded-sort" aria-label="Sort test series" class="surface-subtle rounded-xl px-3 py-3 text-sm"><option value="newest" ${sortOrder === "newest" ? "selected" : ""}>Newest first</option><option value="oldest" ${sortOrder === "oldest" ? "selected" : ""}>Oldest first</option><option value="most-questions" ${sortOrder === "most-questions" ? "selected" : ""}>Most questions</option><option value="fewest-questions" ${sortOrder === "fewest-questions" ? "selected" : ""}>Fewest questions</option><option value="az" ${sortOrder === "az" ? "selected" : ""}>Name A–Z</option><option value="za" ${sortOrder === "za" ? "selected" : ""}>Name Z–A</option></select>
        </div>
        <div class="flex items-center justify-between gap-3"><h3 class="font-semibold">Available tests</h3><span class="text-xs text-muted-theme">${filtered.length} results</span></div>
        ${filtered.length ? `<div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">${cards}</div>` : `<div class="surface-card rounded-xl p-8 text-center"><i data-lucide="folder-search" class="w-8 h-8 mx-auto text-muted-theme"></i><p class="font-medium mt-3">${files.length ? "No matching question sets" : "No JSON question files found"}</p><p class="text-sm text-muted-theme mt-1">Check the repository or use Sync now to refresh.</p></div>`}
        <p class="text-xs text-muted-theme">Source: <a class="text-emerald-500 hover:underline" href="https://github.com/${OWNER}/${REPO}" target="_blank" rel="noopener noreferrer">ranjan-builds/QuizForgeQuestions</a> · Read-only sync</p>
      </section>`;
  }

  async function loadQuiz(path) {
    const file = files.find(item => item.path === path);
    if (!file) throw new Error("Choose a question set from the preloaded library.");
    const prefetchedQuiz = getPrefetchedQuiz(path);
    if (prefetchedQuiz) {
      const corruption=validateQuestionSet(prefetchedQuiz);
      if(corruption)throw new Error("Corrupted quiz file: "+corruption);
      return prefetchedQuiz;
    }
    if (quizCache.has(path)) {
      const cachedQuiz = quizCache.get(path);
      quizCache.delete(path);
      quizCache.set(path, cachedQuiz);
      return JSON.parse(JSON.stringify(cachedQuiz));
    }
    const quiz = await fetchQuestionJson(path);
    const corruption=validateQuestionSet(quiz);
    if(corruption)throw new Error("Corrupted quiz file: "+corruption);
    quizCache.set(path, quiz);
    rememberPrefetchedQuiz(path, quiz);
    // Keep a small LRU cache so offline reuse does not grow memory without bound.
    while (quizCache.size > 3) quizCache.delete(quizCache.keys().next().value);
    return JSON.parse(JSON.stringify(quiz));
  }

  async function loadQuizById(quizId, path = "", force = false) {
    const wantedId = String(quizId || "").trim();
    if (!wantedId) throw new Error("The host did not provide a valid Test Series quiz ID.");
    let matches = files.filter(file => file.quizId === wantedId && (!path || file.path === path));
    if (!matches.length) {
      const refreshed = await sync(true);
      if (!refreshed && syncing) {
        const deadline = Date.now() + 60000;
        while (syncing && Date.now() < deadline)
          await new Promise(resolve => setTimeout(resolve, 100));
      }
      matches = files.filter(file => file.quizId === wantedId && (!path || file.path === path));
    }
    if (!matches.length) throw new Error("This quiz is not available in your GitHub Test Series library. Sync the library and try again.");
    if (matches.length > 1) throw new Error("This quiz ID appears in multiple files. The host must select a unique quiz file.");
    const file = matches[0];
    if (force) {
      quizCache.delete(file.path);
      forgetPrefetchedQuiz(file.path);
    }
    const quiz = await loadQuiz(file.path);
    if (String(quiz.id || "") !== wantedId)
      throw new Error("The downloaded quiz ID does not match the host's selected quiz.");
    return quiz;
  }

  async function start(path) {
    const button = document.querySelector(`[data-preloaded-start="${CSS.escape(path)}"]`);
    if (button) { button.disabled = true; button.textContent = "Loading…"; }
    try {
      const quiz = await loadQuiz(path);
      if (typeof QuizEngine === "undefined" || !QuizEngine.startQuiz) throw new Error("Quiz engine is unavailable.");
      QuizEngine.startQuiz(quiz);
    } catch (error) {
      console.error(error);
      if (typeof Utils !== "undefined") Utils.toast(error.message || "Unable to load this quiz.", "error");
      if (button) { button.disabled = false; button.textContent = "Test"; }
    }
  }

  let revisionState = null;

  function revisionAnswer(question) {
    const optionText = option => typeof option === "string" ? option : option?.label || option?.text || option?.value || "";
    const answerParts = [];
    if (Array.isArray(question.correctAnswers) && Array.isArray(question.options)) {
      const answers = question.correctAnswers.map(index => {
        const option = typeof index === "number" || /^\d+$/.test(String(index))
          ? question.options[Number(index)]
          : question.options.find(item => optionText(item) === String(index));
        return optionText(option);
      }).filter(Boolean);
      if (answers.length) answerParts.push("Correct answer: " + answers.join(" · "));
    } else if (question.correctAnswer !== undefined && Array.isArray(question.options)) {
      const raw = question.correctAnswer;
      const option = typeof raw === "number" || /^\d+$/.test(String(raw))
        ? question.options[Number(raw)]
        : question.options.find(item => optionText(item) === String(raw));
      const answer = optionText(option) || (typeof raw === "string" ? raw : "");
      if (answer) answerParts.push("Correct answer: " + answer);
    } else if (Array.isArray(question.correctMapping) && Array.isArray(question.pairs)) {
      answerParts.push("Correct matching:\n" + question.pairs.map((pair, index) => {
        const right = question.shuffledRight?.[question.correctMapping[index]] || pair.right || "";
        return String(pair.left || "") + " → " + String(right);
      }).join("\n"));
    } else if (question.answer !== undefined && question.answer !== null) {
      answerParts.push("Answer: " + String(question.answer));
    }
    const explanation = String(question.explanation || question.solution || question.description || "").trim();
    if (explanation) answerParts.push("Explanation:\n" + explanation);
    return answerParts.join("\n\n") || "Explanation not provided for this question.";
  }
  function renderRevision() {
    const main = document.getElementById("app-main");
    if (!main || !revisionState) return;
    const { quiz, index, revealed } = revisionState;
    const question = quiz.questions[index];
    const front = String(question.question || question.assertion || "Question");
    const back = revisionAnswer(question);
    const progress = Math.round(((index + 1) / quiz.questions.length) * 100);
    main.innerHTML = `
      <style>
        .revision-card-stage{perspective:1400px;min-height:440px}
        .revision-card-inner{position:relative;min-height:440px;transform-style:preserve-3d;transition:transform .68s cubic-bezier(.2,.72,.18,1);will-change:transform}
        .revision-card-inner.is-flipped{transform:rotateY(180deg)}
        .revision-card-face{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(1.4rem,4vw,3.25rem);border:1px solid rgba(148,163,184,.28);border-radius:1.5rem;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:auto;text-align:left}
        .revision-card-front{background:var(--revision-surface,rgba(255,255,255,.015))}
        .revision-card-back{transform:rotateY(180deg);background:linear-gradient(145deg,rgba(34,197,94,.2),rgba(22,163,74,.12));border-color:rgba(34,197,94,.7)}
        .revision-card-trigger{display:block;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;border-radius:1.5rem;outline-offset:5px}
        .revision-card-trigger:focus-visible{outline:3px solid #84cc16}
        .revision-card-trigger:hover .revision-card-face{border-color:rgba(132,204,22,.55)}
        @media(max-width:640px){.revision-card-stage,.revision-card-inner{min-height:390px}.revision-card-face{padding:1.35rem;border-radius:1.25rem}}
        @media(prefers-reduced-motion:reduce){.revision-card-inner{transition:none}}
      </style>
      <section class="max-w-5xl mx-auto space-y-6 sm:space-y-7 pb-4">
        <div class="flex items-center justify-between gap-3">
          <button type="button" id="revision-exit" class="inline-flex items-center gap-2 rounded-2xl border border-theme px-4 py-3 text-sm font-medium hover:bg-zinc-500/10 transition-colors"><i data-lucide="arrow-left" class="w-4 h-4"></i>Back to Test Series</button>
          <span class="text-sm text-muted-theme tabular-nums">Question ${index + 1} of ${quiz.questions.length}</span>
        </div>
        <div class="flex items-end justify-between gap-4">
          <div class="min-w-0"><p class="text-xs sm:text-sm font-bold uppercase tracking-widest text-lime-300">Flash card revision</p><h2 class="text-2xl sm:text-3xl font-bold mt-2 leading-tight">${esc(quiz.title || quiz.name || "Test Series")}</h2></div>
          <span class="shrink-0 rounded-full px-4 py-2 surface-subtle text-sm font-semibold tabular-nums">${progress}%</span>
        </div>
        <div class="h-2 rounded-full bg-zinc-500/15 overflow-hidden" role="progressbar" aria-label="Revision progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><div class="h-full bg-lime-400 rounded-full transition-all duration-500" style="width:${progress}%"></div></div>
        <div class="revision-card-stage">
          <button type="button" id="revision-flip" class="revision-card-trigger" aria-label="${revealed ? "Show question" : "Reveal answer and explanation"}" aria-pressed="${revealed}">
            <div class="revision-card-inner ${revealed ? "is-flipped" : ""}">
              <div class="revision-card-face revision-card-front">
                <div class="flex items-center justify-between gap-3"><span class="text-xs font-bold uppercase tracking-widest text-lime-200">Question</span><i data-lucide="eye" class="w-5 h-5 text-muted-theme"></i></div>
                <div class="text-xl sm:text-2xl leading-relaxed whitespace-pre-wrap break-words py-8">${esc(front)}</div>
                <p class="text-sm text-muted-theme flex items-center gap-2"><i data-lucide="mouse-pointer-click" class="w-4 h-4"></i>Tap anywhere on the card to reveal answer and explanation</p>
              </div>
              <div class="revision-card-face revision-card-back" aria-hidden="${!revealed}">
                <div class="flex items-center justify-between gap-3"><span class="text-xs font-bold uppercase tracking-widest text-green-300">Answer & explanation</span><i data-lucide="check-circle-2" class="w-6 h-6 text-green-300"></i></div>
                <div class="text-lg sm:text-xl leading-relaxed whitespace-pre-wrap break-words py-7 text-green-50">${esc(back)}</div>
                <p class="text-sm text-green-200/80 flex items-center gap-2"><i data-lucide="check-circle" class="w-4 h-4"></i>Answer revealed · Tap to return to question</p>
              </div>
            </div>
          </button>
        </div>
        <div class="grid grid-cols-2 gap-3 sm:gap-4">
          <button type="button" id="revision-prev" ${index===0?"disabled":""} class="rounded-2xl border border-theme px-4 py-4 text-sm sm:text-base font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-500/10 transition-colors"><i data-lucide="chevron-left" class="inline w-4 h-4 mr-1"></i>Previous</button>
          <button type="button" id="revision-next" class="rounded-2xl bg-lime-400 hover:bg-lime-300 text-zinc-950 px-4 py-4 text-sm sm:text-base font-bold transition-colors">${index===quiz.questions.length-1?"Finish revision":"Next card"}<i data-lucide="chevron-right" class="inline w-4 h-4 ml-1"></i></button>
        </div>
      </section>`;
    main.querySelector("#revision-exit")?.addEventListener("click", () => { revisionState = null; if (typeof App !== "undefined" && App.renderCurrentView) App.renderCurrentView(); });
    main.querySelector("#revision-flip")?.addEventListener("click", event => {
      revisionState.revealed = !revisionState.revealed;
      const trigger = event.currentTarget;
      trigger.querySelector(".revision-card-inner")?.classList.toggle("is-flipped", revisionState.revealed);
      trigger.setAttribute("aria-pressed", String(revisionState.revealed));
      trigger.setAttribute("aria-label", revisionState.revealed ? "Show question" : "Reveal answer and explanation");
      trigger.querySelector(".revision-card-back")?.setAttribute("aria-hidden", String(!revisionState.revealed));
    });
    main.querySelector("#revision-prev")?.addEventListener("click", () => { revisionState.index = Math.max(0, revisionState.index-1); revisionState.revealed = false; renderRevision(); });
    main.querySelector("#revision-next")?.addEventListener("click", () => { if (revisionState.index >= revisionState.quiz.questions.length-1) { revisionState = null; if (typeof App !== "undefined" && App.renderCurrentView) App.renderCurrentView(); return; } revisionState.index += 1; revisionState.revealed = false; renderRevision(); });
    if (window.lucide) lucide.createIcons();
  }
  async function revise(path) {
    const button = document.querySelector(`[data-preloaded-revise="${CSS.escape(path)}"]`);
    if (button) { button.disabled = true; button.textContent = "Preparing…"; }
    try {
      const quiz = await loadQuiz(path);
      if (!Array.isArray(quiz.questions) || !quiz.questions.length) throw new Error("This test has no questions to revise.");
      revisionState = { quiz, index: 0, revealed: false };
      renderRevision();
    } catch (error) {
      console.error(error);
      if (typeof Utils !== "undefined") Utils.toast(error.message || "Unable to prepare revision cards.", "error");
      if (button) { button.disabled = false; button.innerHTML = '<i data-lucide="layers" class="inline w-4 h-4 mr-1"></i>Revise'; if (window.lucide) lucide.createIcons(); }
    }
  }

  function bindEvents() {
    const search = document.getElementById("preloaded-search");
    const folderChips = document.querySelectorAll("[data-series-folder]");
    const premiumFilter = document.getElementById("preloaded-premium-filter");
    const refresh = document.getElementById("preloaded-refresh");
    const sort = document.getElementById("preloaded-sort");
    let searchDebounce;
    search?.addEventListener("input", event => {
      searchTerm = event.target.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => rerender(), 140);
    });
    folderChips.forEach(button => button.addEventListener("click", () => { selectedFolder = button.dataset.seriesFolder; rerender(); }));
    premiumFilter?.addEventListener("change", event => { selectedPremiumFilter = event.target.value; rerender(); });
    sort?.addEventListener("change", event => { sortOrder = event.target.value; rerender(); });
    refresh?.addEventListener("click", async () => { await sync(true); rerender(); });
    document.querySelectorAll("[data-preloaded-start]").forEach(button => button.addEventListener("click", () => start(button.dataset.preloadedStart)));
    document.querySelectorAll("[data-preloaded-host]").forEach(button => button.addEventListener("click", () => Multiplayer.hostTestSeries(button.dataset.preloadedHost)));
    document.querySelectorAll("[data-preloaded-revise]").forEach(button => button.addEventListener("click", () => revise(button.dataset.preloadedRevise)));
    if (!syncStarted) {
      syncStarted = true;
      sync().then(rerender).catch(() => {});
    }
  }

  function rerender() {
    const main = document.getElementById("app-main");
    if (!main || !main.querySelector("#preloaded-search")) return;
    const active = document.activeElement;
    const restoreSearch = active?.id === "preloaded-search";
    const cursorStart = restoreSearch ? active.selectionStart : null;
    const cursorEnd = restoreSearch ? active.selectionEnd : null;
    main.innerHTML = renderView();
    bindEvents();
    if (restoreSearch) {
      const nextSearch = document.getElementById("preloaded-search");
      nextSearch?.focus();
      if (nextSearch && cursorStart !== null) nextSearch.setSelectionRange(cursorStart, cursorEnd);
    }
    if (window.lucide) lucide.createIcons();
  }

  return {
    renderView,
    bindEvents,
    sync,
    getQuizSets: () => files.map(file => ({ id: file.quizId || "", path: file.path, name: file.name, title: file.title || file.name, folder: file.folder || "General", subject: file.subject || file.folder || "General", topics: file.topics || [], questionCount: file.questionCount, timerMinutes: file.timerMinutes, aiGenerated: file.aiGenerated === true, metadataLoaded: file.metadataLoaded, lastUpdated: file.lastUpdated })),
    loadQuiz,
    loadQuizById,
  };
})();

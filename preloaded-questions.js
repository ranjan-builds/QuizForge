/* QuizForge Preloaded Question Bank — read-only GitHub sync */
const PreloadedQuestions = (() => {
  const OWNER = "ranjan-builds";
  const REPO = "QuizForgeQuestions";
  const BRANCH = "main";
  const API = `https://api.github.com/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`;
  const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
  const CACHE_KEY = "quizforge_preloaded_bank_v2";
  let files = [];
  let selectedFolder = "ALL";
  let selectedDifficulty = "ALL";
  let searchTerm = "";
  let sortOrder = "newest";
  let syncing = false;
  let syncStarted = false;
  let lastSync = null;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);

  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (saved && Array.isArray(saved.files)) {
        files = saved.files;
        lastSync = saved.lastSync || null;
      }
    } catch (error) { console.warn("Question bank cache unavailable", error); }
  }

  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ files, lastSync })); }
    catch (error) { console.warn("Question bank cache could not be saved", error); }
  }

  function rawUrl(path) {
    return RAW + path.split("/").map(encodeURIComponent).join("/");
  }

  async function loadLastUpdated(file) {
    try {
      const url = `https://api.github.com/repos/${OWNER}/${REPO}/commits?path=${encodeURIComponent(file.path)}&per_page=1`;
      const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" }, cache: "no-cache" });
      if (!response.ok) throw new Error(`Commit metadata request failed (${response.status})`);
      const commits = await response.json();
      file.lastUpdated = commits[0]?.commit?.committer?.date || commits[0]?.commit?.author?.date || null;
    } catch (error) { console.warn(`Could not read update date for ${file.path}:`, error); }
  }

  async function loadMetadata(file) {
    try {
      const response = await fetch(rawUrl(file.path), { cache: "force-cache" });
      if (!response.ok) throw new Error(`Metadata request failed (${response.status})`);
      const quiz = await response.json();
      if (!quiz || !Array.isArray(quiz.questions)) throw new Error("Invalid question JSON");
      file.questionCount = quiz.questions.length;
      file.subject = String(quiz.subject || quiz.category || file.folder || "General");
      file.difficulty = String(quiz.config?.difficulty || quiz.difficulty || "Mixed");
      const minutes = Number(quiz.config?.timerMinutes);
      file.timerMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
      file.metadataLoaded = true;
    } catch (error) {
      console.warn(`Could not read metadata for ${file.path}:`, error);
      file.metadataLoaded = false;
    }
  }

  async function sync(force = false) {
    if (syncing) return;
    syncing = true;
    const status = document.getElementById("preloaded-sync-status");
    if (status) status.textContent = "Syncing with GitHub…";
    try {
      const response = await fetch(API, { headers: { Accept: "application/vnd.github+json" }, cache: force ? "no-store" : "default" });
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      const tree = await response.json();
      if (tree.truncated) throw new Error("Repository tree is too large to sync safely.");
      const previous = new Map(files.map(file => [file.path, file]));
      files = (tree.tree || []).filter(item => item.type === "blob" && item.path.toLowerCase().endsWith(".json"))
        .map(item => {
          const old = previous.get(item.path);
          const unchanged = old && old.sha === item.sha && old.metadataLoaded && old.subject && old.difficulty;
          return {
            path: item.path, sha: item.sha, size: item.size || 0,
            folder: item.path.includes("/") ? item.path.slice(0, item.path.lastIndexOf("/")) : "General",
            name: item.path.split("/").pop().replace(/\.json$/i, ""),
            ...(unchanged ? { questionCount: old.questionCount, timerMinutes: old.timerMinutes, metadataLoaded: true } : { metadataLoaded: false })
          };
        })
        .sort((a,b) => a.path.localeCompare(b.path));
      saveCache();
      if (status) status.textContent = `Found ${files.length} sets · Reading quiz details…`;
      await Promise.allSettled(files.map(file => Promise.all([file.metadataLoaded ? Promise.resolve() : loadMetadata(file), loadLastUpdated(file)])));
      lastSync = new Date().toISOString();
      saveCache();
      if (status) status.textContent = `Synced just now · ${files.length} question sets`;
    } catch (error) {
      console.error("Preloaded question sync failed:", error);
      if (status) status.textContent = files.length ? "Offline mode · showing cached question sets" : "Unable to connect to GitHub";
      if (!files.length) throw error;
    } finally { syncing = false; }
  }

  function folders() {
    return [...new Set(files.map(file => file.folder))].sort((a,b) => a.localeCompare(b));
  }

  function difficulties() {
    return [...new Set(files.map(file => file.difficulty).filter(Boolean))].sort((a,b) => a.localeCompare(b));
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
    const difficultyOptions = difficulties().map(level => `<option value="${esc(level)}" ${selectedDifficulty === level ? "selected" : ""}>${esc(level)}</option>`).join("");
    const filtered = files.filter(file =>
      (selectedFolder === "ALL" || file.folder === selectedFolder) &&
      (selectedDifficulty === "ALL" || file.difficulty === selectedDifficulty) &&
      (file.name + " " + file.folder + " " + file.path + " " + (file.subject || "") + " " + (file.difficulty || "")).toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => sortOrder === "oldest" ? (Date.parse(a.lastUpdated || 0) || 0) - (Date.parse(b.lastUpdated || 0) || 0) : sortOrder === "az" ? a.name.localeCompare(b.name) : (Date.parse(b.lastUpdated || 0) || 0) - (Date.parse(a.lastUpdated || 0) || 0));
    const cards = filtered.map(file => {
      const details = file.metadataLoaded
        ? `<span class="inline-flex items-center gap-1"><i data-lucide="list-checks" class="w-3.5 h-3.5"></i>${file.questionCount} Questions</span><span class="inline-flex items-center gap-1"><i data-lucide="clock-3" class="w-3.5 h-3.5"></i>${esc(formatTime(file.timerMinutes))}</span>`
        : `<span class="text-muted-theme">Loading quiz details…</span>`;
      const updated = file.lastUpdated ? new Date(file.lastUpdated).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Date unavailable";
      return `
      <article class="surface-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3 border border-theme hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all duration-200">
        <div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="text-[10px] uppercase tracking-wider font-semibold text-emerald-500 mb-1">${esc(file.folder.replace(/[-_]/g, " "))}</p><h3 class="font-semibold text-base break-words">${esc(file.name)}</h3></div><span class="shrink-0 rounded-full px-2 py-1 text-[10px] bg-emerald-500/10 text-emerald-500">${esc(file.difficulty || "Mixed")}</span></div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-theme">${details}</div><p class="text-[11px] text-muted-theme">Updated ${esc(updated)}</p>
        <button type="button" data-preloaded-start="${esc(file.path)}" class="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-3">Test <i data-lucide="arrow-up-right" class="inline w-4 h-4 ml-1"></i></button>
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
          <div class="flex flex-wrap gap-3 mt-5 text-xs text-muted-theme"><span class="px-3 py-2 rounded-lg surface-subtle">${files.length} question sets</span><span class="px-3 py-2 rounded-lg surface-subtle">${folders().length} folders</span><span id="preloaded-sync-status" class="px-3 py-2 rounded-lg surface-subtle">${lastSync ? "Last synced " + new Date(lastSync).toLocaleString() : "Not synced yet"}</span></div>
        </div>
        <div class="surface-card ts-panel rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <input id="preloaded-search" value="${esc(searchTerm)}" placeholder="Search question sets…" class="sm:col-span-2 min-w-0 surface-subtle rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30">
          <div class="sm:col-span-2 ts-folder-strip" aria-label="Filter by subject folder">${`<button type="button" data-series-folder="ALL" aria-pressed="${selectedFolder === "ALL"}" class="test-series-chip ${selectedFolder === "ALL" ? "is-active" : ""}">All subjects</button>`}${folderOptions}</div>
          <select id="preloaded-difficulty" aria-label="Filter by difficulty" class="surface-subtle rounded-xl px-3 py-3 text-sm"><option value="ALL">All difficulties</option>${difficultyOptions}</select>
          <select id="preloaded-sort" aria-label="Sort test series" class="surface-subtle rounded-xl px-3 py-3 text-sm"><option value="newest" ${sortOrder === "newest" ? "selected" : ""}>Newly Added</option><option value="oldest" ${sortOrder === "oldest" ? "selected" : ""}>Oldest added</option><option value="az" ${sortOrder === "az" ? "selected" : ""}>Name A–Z</option></select>
        </div>
        <div class="flex items-center justify-between gap-3"><h3 class="font-semibold">Available tests</h3><span class="text-xs text-muted-theme">${filtered.length} results</span></div>
        ${filtered.length ? `<div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">${cards}</div>` : `<div class="surface-card rounded-xl p-8 text-center"><i data-lucide="folder-search" class="w-8 h-8 mx-auto text-muted-theme"></i><p class="font-medium mt-3">${files.length ? "No matching question sets" : "No JSON question files found"}</p><p class="text-sm text-muted-theme mt-1">Check the repository or use Sync now to refresh.</p></div>`}
        <p class="text-xs text-muted-theme">Source: <a class="text-emerald-500 hover:underline" href="https://github.com/${OWNER}/${REPO}" target="_blank" rel="noopener noreferrer">ranjan-builds/QuizForgeQuestions</a> · Read-only sync</p>
      </section>`;
  }

  async function loadQuiz(path) {
    const file = files.find(item => item.path === path);
    if (!file) throw new Error("Choose a question set from the preloaded library.");
    const response = await fetch(rawUrl(path), { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load question set (${response.status})`);
    const quiz = await response.json();
    if (!quiz || !Array.isArray(quiz.questions) || !quiz.questions.length)
      throw new Error("Invalid question JSON: questions array is missing or empty.");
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

  function bindEvents() {
    const search = document.getElementById("preloaded-search");
    const folderChips = document.querySelectorAll("[data-series-folder]");
    const difficulty = document.getElementById("preloaded-difficulty");
    const refresh = document.getElementById("preloaded-refresh");
    const sort = document.getElementById("preloaded-sort");
    search?.addEventListener("input", event => { searchTerm = event.target.value; rerender(); });
    folderChips.forEach(button => button.addEventListener("click", () => { selectedFolder = button.dataset.seriesFolder; rerender(); }));
    difficulty?.addEventListener("change", event => { selectedDifficulty = event.target.value; rerender(); });
    sort?.addEventListener("change", event => { sortOrder = event.target.value; rerender(); });
    refresh?.addEventListener("click", async () => { await sync(true); rerender(); });
    document.querySelectorAll("[data-preloaded-start]").forEach(button => button.addEventListener("click", () => start(button.dataset.preloadedStart)));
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
    getQuizSets: () => files.map(file => ({ path: file.path, name: file.name, folder: file.folder || "General", subject: file.subject || file.folder || "General", questionCount: file.questionCount, timerMinutes: file.timerMinutes, metadataLoaded: file.metadataLoaded, lastUpdated: file.lastUpdated })),
    loadQuiz,
  };
})();

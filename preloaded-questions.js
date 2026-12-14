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
  let searchTerm = "";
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

  async function loadMetadata(file) {
    try {
      const response = await fetch(rawUrl(file.path), { cache: "force-cache" });
      if (!response.ok) throw new Error(`Metadata request failed (${response.status})`);
      const quiz = await response.json();
      if (!quiz || !Array.isArray(quiz.questions)) throw new Error("Invalid question JSON");
      file.questionCount = quiz.questions.length;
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
          const unchanged = old && old.sha === item.sha && old.metadataLoaded;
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
      await Promise.allSettled(files.filter(file => !file.metadataLoaded).map(loadMetadata));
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

  function formatTime(minutes) {
    if (!minutes) return "No timer";
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  }

  function renderView() {
    readCache();
    const folderOptions = folders().map(folder => `<option value="${esc(folder)}" ${selectedFolder === folder ? "selected" : ""}>${esc(folder)}</option>`).join("");
    const filtered = files.filter(file =>
      (selectedFolder === "ALL" || file.folder === selectedFolder) &&
      (file.name + " " + file.folder + " " + file.path).toLowerCase().includes(searchTerm.toLowerCase())
    );
    const cards = filtered.map(file => {
      const details = file.metadataLoaded
        ? `<span class="inline-flex items-center gap-1"><i data-lucide="list-checks" class="w-3.5 h-3.5"></i>${file.questionCount} Questions</span><span class="inline-flex items-center gap-1"><i data-lucide="clock-3" class="w-3.5 h-3.5"></i>${esc(formatTime(file.timerMinutes))}</span>`
        : `<span class="text-muted-theme">Loading quiz details…</span>`;
      return `
      <article class="surface-card rounded-xl p-4 flex flex-col gap-3">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[11px] uppercase tracking-wider text-emerald-500 font-semibold">${esc(file.folder)}</p>
            <h3 class="font-semibold mt-1 break-words">${esc(file.name)}</h3>
            <p class="text-xs text-muted-theme mt-1">${(file.size/1024).toFixed(1)} KB · JSON question set</p>
          </div>
          <i data-lucide="file-question" class="w-5 h-5 text-emerald-500 shrink-0"></i>
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-theme border-t border-theme pt-3">${details}</div>
        <button type="button" data-preloaded-start="${esc(file.path)}" class="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5">Start Quiz</button>
      </article>`;
    }).join("");
    return `
      <section class="space-y-6">
        <div class="surface-card rounded-2xl p-5 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div><div class="flex items-center gap-2 text-emerald-500 text-xs font-semibold uppercase tracking-wider"><i data-lucide="database" class="w-4 h-4"></i> GitHub Question Library</div>
              <h2 class="text-xl sm:text-2xl font-bold mt-2">Preloaded Questions</h2>
              <p class="text-sm text-muted-theme mt-1">Practice from your synced question repository.</p></div>
            <button id="preloaded-refresh" class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-theme text-sm hover:bg-zinc-500/10"><i data-lucide="refresh-cw" class="w-4 h-4"></i> Sync now</button>
          </div>
          <div class="flex flex-wrap gap-3 mt-5 text-xs text-muted-theme"><span class="px-3 py-2 rounded-lg surface-subtle">${files.length} question sets</span><span class="px-3 py-2 rounded-lg surface-subtle">${folders().length} folders</span><span id="preloaded-sync-status" class="px-3 py-2 rounded-lg surface-subtle">${lastSync ? "Last synced " + new Date(lastSync).toLocaleString() : "Not synced yet"}</span></div>
        </div>
        <div class="flex flex-col sm:flex-row gap-3">
          <input id="preloaded-search" value="${esc(searchTerm)}" placeholder="Search subjects or question sets…" class="flex-1 min-w-0 surface-card rounded-lg px-4 py-3 text-sm outline-none focus:border-emerald-500">
          <select id="preloaded-folder" class="surface-card rounded-lg px-4 py-3 text-sm"><option value="ALL">All folders</option>${folderOptions}</select>
        </div>
        <div class="flex items-center justify-between gap-3"><h3 class="font-semibold">Available question sets</h3><span class="text-xs text-muted-theme">${filtered.length} results</span></div>
        ${filtered.length ? `<div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">${cards}</div>` : `<div class="surface-card rounded-xl p-8 text-center"><i data-lucide="folder-search" class="w-8 h-8 mx-auto text-muted-theme"></i><p class="font-medium mt-3">${files.length ? "No matching question sets" : "No JSON question files found"}</p><p class="text-sm text-muted-theme mt-1">Check the repository or use Sync now to refresh.</p></div>`}
        <p class="text-xs text-muted-theme">Source: <a class="text-emerald-500 hover:underline" href="https://github.com/${OWNER}/${REPO}" target="_blank" rel="noopener noreferrer">ranjan-builds/QuizForgeQuestions</a> · Read-only sync</p>
      </section>`;
  }

  async function start(path) {
    const button = document.querySelector(`[data-preloaded-start="${CSS.escape(path)}"]`);
    if (button) { button.disabled = true; button.textContent = "Loading…"; }
    try {
      const response = await fetch(rawUrl(path), { cache: "no-cache" });
      if (!response.ok) throw new Error(`Could not load question set (${response.status})`);
      const quiz = await response.json();
      if (!quiz || !Array.isArray(quiz.questions) || !quiz.questions.length) throw new Error("Invalid question JSON: questions array is missing or empty.");
      if (typeof QuizEngine === "undefined" || !QuizEngine.startQuiz) throw new Error("Quiz engine is unavailable.");
      QuizEngine.startQuiz(quiz);
    } catch (error) {
      console.error(error);
      if (typeof Utils !== "undefined") Utils.toast(error.message || "Unable to load this quiz.", "error");
      if (button) { button.disabled = false; button.textContent = "Start Quiz"; }
    }
  }

  function bindEvents() {
    const search = document.getElementById("preloaded-search");
    const folder = document.getElementById("preloaded-folder");
    const refresh = document.getElementById("preloaded-refresh");
    search?.addEventListener("input", event => { searchTerm = event.target.value; rerender(); });
    folder?.addEventListener("change", event => { selectedFolder = event.target.value; rerender(); });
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

  return { renderView, bindEvents };
})();

/* Personal-use owner gate; not server-side security. The question repository remains public. */
(() => {
  "use strict";
  const ACCESS_KEY = "quizforge_test_series_owner";
  const OWNER_TOKEN_SHA256 = "0c21796072cf303a11d683473c70a80462af170a01250ee38c268c37013a8a4a";
  const isOwner = () => { try { return localStorage.getItem(ACCESS_KEY) === "1"; } catch { return false; } };
  const updateUI = () => {
    const owner = isOwner();
    document.body.classList.toggle("test-series-owner", owner);
    const nav = document.querySelector('[data-nav="preloaded"]');
    if (nav) nav.classList.toggle("hidden", !owner);
  };
  async function verifyPrivateLink() {
    const match = location.hash.match(/(?:^#|&)owner=([^&]+)/);
    if (!match) return;
    try {
      const token = decodeURIComponent(match[1]);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      if (hash === OWNER_TOKEN_SHA256) { localStorage.setItem(ACCESS_KEY, "1"); history.replaceState(null, "", location.pathname + location.search); }
    } catch (error) { console.warn("Could not verify private Test Series link.", error); }
  }
  const style = document.createElement("style");
  style.textContent = "body:not(.test-series-owner) button[onclick*=\\"setHostQuizMode(\\\'preloaded\\\')\\"]{display:none!important}";
  document.head.appendChild(style);
  window.TestSeriesAccess = Object.freeze({ isOwner, lock() { try { localStorage.removeItem(ACCESS_KEY); } catch {} updateUI(); } });
  verifyPrivateLink().finally(updateUI);
  document.addEventListener("DOMContentLoaded", updateUI);
  window.addEventListener("pageshow", updateUI);
})();
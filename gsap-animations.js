/**
 * QuizForge motion layer
 * Progressive enhancement: if GSAP is unavailable or reduced motion is preferred,
 * the app remains fully usable with its normal CSS transitions.
 */
(() => {
  "use strict";

  const SELECTORS = {
    cards: [
      "#app-main section.surface-card",
      "#app-main .quiz-card",
      "#app-main [data-quiz-card]",
      "#app-main .test-series-card",
      "#app-main .stat-card",
      "#app-main .analytics-card",
    ].join(","),
    question: [
      "#app-main .question-card",
      "#app-main [data-question-card]",
      "#app-main #question-container",
      "#app-main .quiz-question",
      "#app-main [data-current-question]",
    ].join(","),
    options: [
      "[data-option-index]",
      "[data-answer-option]",
      "[data-host-quiz-option]",
      ".quiz-option",
      ".answer-option",
    ].join(","),
  };

  let mainObserver;
  let modalObserver;
  let reducedMotion = false;

  const canAnimate = () =>
    Boolean(window.gsap) &&
    !reducedMotion &&
    !document.documentElement.classList.contains("printing-certificate");

  function animatePage() {
    const main = document.getElementById("app-main");
    if (!main || !canAnimate()) return;

    const topLevel = Array.from(main.children).filter(
      (node) => !node.matches("[data-motion-ignore]"),
    );

    if (topLevel.length) {
      gsap.killTweensOf(topLevel);
      gsap.fromTo(
        topLevel,
        { autoAlpha: 0, y: 14 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.42,
          stagger: 0.055,
          ease: "power2.out",
          clearProps: "transform",
        },
      );
    }

    const cards = Array.from(main.querySelectorAll(SELECTORS.cards)).filter(
      (card) => !card.closest("[data-motion-animated]"),
    );
    if (cards.length) {
      cards.forEach((card) => card.setAttribute("data-motion-animated", "true"));
      gsap.fromTo(
        cards,
        { autoAlpha: 0, y: 12, scale: 0.985 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.38,
          stagger: 0.045,
          ease: "power2.out",
          clearProps: "transform",
        },
      );
    }

    const title = document.getElementById("page-title");
    if (title) {
      gsap.fromTo(
        title,
        { autoAlpha: 0, x: -8 },
        { autoAlpha: 1, x: 0, duration: 0.3, ease: "power2.out" },
      );
    }
  }

  function animateQuestion(target) {
    if (!canAnimate() || !(target instanceof Element)) return;
    const question = target.matches(SELECTORS.question)
      ? target
      : target.querySelector(SELECTORS.question);
    if (!question || question.hasAttribute("data-motion-question")) return;

    question.setAttribute("data-motion-question", "true");
    gsap.fromTo(
      question,
      { autoAlpha: 0, y: 10 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.3,
        ease: "power2.out",
        clearProps: "transform",
        onComplete: () => question.removeAttribute("data-motion-question"),
      },
    );
  }

  function animateAddedContent(mutations) {
    if (!canAnimate()) return;
    const added = [];
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof Element) added.push(node);
      }
    }
    if (!added.length) return;

    const questionRoots = added.filter(
      (node) => node.matches(SELECTORS.question) || node.querySelector(SELECTORS.question),
    );
    questionRoots.forEach(animateQuestion);

    const cards = added.flatMap((node) => {
      const found = [];
      if (node.matches(SELECTORS.cards)) found.push(node);
      found.push(...node.querySelectorAll(SELECTORS.cards));
      return found;
    });
    const uniqueCards = [...new Set(cards)].filter(
      (card) => !card.hasAttribute("data-motion-animated"),
    );
    if (uniqueCards.length) {
      uniqueCards.forEach((card) => card.setAttribute("data-motion-animated", "true"));
      gsap.fromTo(
        uniqueCards,
        { autoAlpha: 0, y: 10 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.32,
          stagger: 0.035,
          ease: "power2.out",
          clearProps: "transform",
        },
      );
    }
  }

  function animateModal(modal) {
    if (!modal || !canAnimate()) return;
    const panel =
      modal.querySelector(":scope > div") ||
      modal.querySelector("[role='dialog']") ||
      modal.firstElementChild;
    if (!panel) return;

    const isOpen =
      !modal.classList.contains("hidden") &&
      getComputedStyle(modal).display !== "none";
    if (isOpen) {
      gsap.fromTo(
        panel,
        { autoAlpha: 0, y: 14, scale: 0.985 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.24,
          ease: "power2.out",
          clearProps: "transform",
        },
      );
    }
  }

  function onDocumentClick(event) {
    if (!canAnimate()) return;
    const option = event.target.closest(SELECTORS.options);
    if (option && !option.disabled && !option.matches("[aria-disabled='true']")) {
      gsap.fromTo(
        option,
        { scale: 0.985 },
        { scale: 1, duration: 0.2, ease: "back.out(2)", overwrite: "auto" },
      );
      return;
    }

    const button = event.target.closest(
      "button:not(:disabled), [role='button']:not([aria-disabled='true'])",
    );
    if (button && !button.closest("#app-main [data-no-motion]")) {
      gsap.fromTo(
        button,
        { scale: 0.975 },
        { scale: 1, duration: 0.18, ease: "power2.out", overwrite: "auto" },
      );
    }
  }

  function observeApp() {
    const main = document.getElementById("app-main");
    if (!main || mainObserver) return;

    mainObserver = new MutationObserver((mutations) => {
      // A direct child change means App.renderCurrentView replaced the route.
      // Deeper changes are usually quiz interactions and should animate only
      // the newly inserted content, not replay the entire page transition.
      const viewWasReplaced = mutations.some(
        (mutation) => mutation.target === main && mutation.type === "childList",
      );

      if (viewWasReplaced) {
        main.querySelectorAll("[data-motion-animated]").forEach((node) =>
          node.removeAttribute("data-motion-animated"),
        );
        animatePage();
      } else {
        animateAddedContent(mutations);
      }
    });

    mainObserver.observe(main, { childList: true, subtree: true });
    animatePage();
  }

  function observeModals() {
    const modals = [
      document.getElementById("custom-modal"),
      document.getElementById("certificate-modal"),
    ].filter(Boolean);

    if (!modals.length || modalObserver) return;
    modalObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") animateModal(mutation.target);
      }
    });
    modals.forEach((modal) =>
      modalObserver.observe(modal, {
        attributes: true,
        attributeFilter: ["class", "style", "aria-hidden"],
      }),
    );
  }

  function init() {
    reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!window.gsap || reducedMotion) return;

    gsap.defaults({ overwrite: "auto" });
    observeApp();
    observeModals();
    document.addEventListener("click", onDocumentClick, true);

    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.(
      "change",
      (event) => {
        reducedMotion = event.matches;
        if (reducedMotion) {
          gsap.globalTimeline.clear();
          gsap.set(
            "#app-main, #app-main *",
            { clearProps: "opacity,visibility,transform" },
          );
        } else {
          animatePage();
        }
      },
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  window.QuizForgeMotion = Object.freeze({
    refresh: () => {
      animatePage();
    },
  });
})();

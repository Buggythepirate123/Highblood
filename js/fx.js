/* ============================================================================
   HIGHBLOOD — fx layer. Pure decoration: reads the DOM, never touches data.
   If this file fails to load, the site is exactly what it was before.
   ========================================================================== */

(function () {
  "use strict";

  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const t0 = performance.now();

  /* ---------------------------------------------------------- hex halo wrap */

  function wrap(el, cls) {
    if (!el || !el.parentNode || el.parentNode.classList.contains("halo")) return;
    const box = document.createElement("div");
    box.className = "halo " + cls;
    el.parentNode.insertBefore(box, el);
    box.appendChild(el);
  }

  wrap(document.getElementById("avatarFrame"), "avatar-wrap");
  wrap(document.querySelector(".crest"), "crest-wrap");

  /* ----------------------------------------------------------------- ticker */

  const header = document.querySelector(".site-header");
  if (header && document.querySelector(".roster-hero") && typeof SITE !== "undefined") {
    const words = [SITE.name, SITE.tagline, SITE.description].filter(Boolean);
    const strip = document.createElement("div");
    strip.className = "ticker";
    strip.setAttribute("aria-hidden", "true");

    const track = document.createElement("div");
    track.className = "ticker-track";
    for (let copy = 0; copy < 2; copy++) {
      for (let round = 0; round < 4; round++) {
        words.forEach(function (word) {
          const item = document.createElement("span");
          item.textContent = word;
          track.appendChild(item);
        });
      }
    }
    strip.appendChild(track);
    header.insertAdjacentElement("afterend", strip);
  }

  /* -------------------------------------------------------- scroll progress */

  const bar = document.createElement("div");
  bar.className = "fx-progress";
  document.body.appendChild(bar);

  let progressQueued = false;
  function paintProgress() {
    progressQueued = false;
    const span = root.scrollHeight - window.innerHeight;
    const p = span > 0 ? Math.min(1, Math.max(0, window.scrollY / span)) : 0;
    bar.style.setProperty("--p", p.toFixed(4));
  }
  window.addEventListener("scroll", function () {
    if (progressQueued) return;
    progressQueued = true;
    window.requestAnimationFrame(paintProgress);
  }, { passive: true });
  paintProgress();

  if (reduce) return;

  /* ------------------------------------------------------------ cursor glow */

  if (fine) {
    const glow = document.createElement("div");
    glow.className = "fx-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);

    let gx = 0;
    let gy = 0;
    let glowQueued = false;
    document.addEventListener("pointermove", function (event) {
      gx = event.clientX;
      gy = event.clientY;
      if (glowQueued) return;
      glowQueued = true;
      window.requestAnimationFrame(function () {
        glowQueued = false;
        glow.style.setProperty("--mx", gx + "px");
        glow.style.setProperty("--my", gy + "px");
      });
    }, { passive: true });

    /* ------------------------------------------------------------ tile tilt */

    document.addEventListener("pointermove", function (event) {
      const tile = event.target.closest && event.target.closest(".tile");
      if (!tile) return;
      const rect = tile.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      tile.style.setProperty("--ry", ((px - 0.5) * 10).toFixed(2) + "deg");
      tile.style.setProperty("--rx", ((0.5 - py) * 10).toFixed(2) + "deg");
      tile.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
      tile.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
    }, { passive: true });

    document.addEventListener("pointerout", function (event) {
      const tile = event.target.closest && event.target.closest(".tile");
      if (!tile || tile.contains(event.relatedTarget)) return;
      tile.style.removeProperty("--rx");
      tile.style.removeProperty("--ry");
    }, { passive: true });
  }

  /* ---------------------------------------------------------------- count-up */

  const counted = new WeakSet();
  const COUNT_SELECTOR = "[data-count-total], [data-count-leaders], [data-count-members], .stat-card .value";

  function countUp(el) {
    if (counted.has(el)) return;
    const text = (el.textContent || "").trim();
    if (!/^\d{1,7}$/.test(text)) return;
    const target = parseInt(text, 10);
    if (target < 2) return;
    counted.add(el);

    const start = performance.now();
    const length = 900;
    function frame(now) {
      const t = Math.min(1, (now - start) / length);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) window.requestAnimationFrame(frame);
      else el.textContent = String(target);
    }
    el.textContent = "0";
    window.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ scroll reveal */

  if (!("IntersectionObserver" in window)) return;

  const REVEAL_SELECTOR =
    ".tile, .stat-card, .info-card, .build-card, .social-btn, .section-head, .profile-hero, .banner-frame, .roster-tools";
  const seen = new WeakSet();
  let batch = 0;

  const io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      io.unobserve(el);
      const delay = (batch++ % 12) * 55;
      el.style.setProperty("--d", delay + "ms");
      el.classList.add("in");
      el.querySelectorAll(COUNT_SELECTOR).forEach(countUp);
      if (el.matches(COUNT_SELECTOR)) countUp(el);
      /* hand the element back to its own hover transitions once the reveal is done */
      window.setTimeout(function () {
        el.classList.remove("rv", "in");
        el.style.removeProperty("--d");
      }, 900 + delay);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });

  function arm(el) {
    if (seen.has(el)) return;
    /* search and filter re-render tiles on every keystroke: only reveal the first paint and hydrate */
    if (el.matches(".tile") && performance.now() - t0 > 2500) return;
    seen.add(el);
    el.classList.add("rv");
    io.observe(el);
  }

  function armTree(node) {
    if (node.nodeType !== 1) return;
    if (node.matches(REVEAL_SELECTOR)) arm(node);
    node.querySelectorAll(REVEAL_SELECTOR).forEach(arm);
  }

  armTree(document.body);
  document.querySelectorAll("[data-count-total], [data-count-leaders], [data-count-members]").forEach(countUp);

  new MutationObserver(function (records) {
    records.forEach(function (record) {
      record.addedNodes.forEach(armTree);
    });
  }).observe(document.body, { childList: true, subtree: true });

  root.classList.add("fx-ready");
})();

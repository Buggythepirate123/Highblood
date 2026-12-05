/* ============================================================================
   FAMILY SITE — shared helpers (theme, initials, icons)
   Loaded before app.js / profile.js on every page.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- theme */

  function initTheme() {
    document.documentElement.dataset.theme = "dark";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", "#070506");

    try {
      localStorage.removeItem("family-theme");
    } catch (err) {
      /* storage blocked — dark theme still applies */
    }
  }

  /* -------------------------------------------------------------- strings */

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function initials(name) {
    const words = String(name || "?").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "?";
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }

  function normalizeBannerCrop(crop) {
    if (!crop || typeof crop !== "object") return null;
    const values = [crop.left, crop.top, crop.right, crop.bottom].map(Number);
    if (!values.every(Number.isFinite)) return null;

    const normalized = {
      left: Math.max(0, Math.min(1, values[0])),
      top: Math.max(0, Math.min(1, values[1])),
      right: Math.max(0, Math.min(1, values[2])),
      bottom: Math.max(0, Math.min(1, values[3]))
    };
    if (normalized.right <= normalized.left || normalized.bottom <= normalized.top) return null;
    return normalized;
  }

  function bannerCropImage(src, crop, alt) {
    const image = document.createElement("img");
    image.alt = alt || "";
    const normalized = normalizeBannerCrop(crop);
    if (!normalized) {
      image.src = src;
      return image;
    }

    const viewport = document.createElement("div");
    viewport.className = "banner-crop-view";
    const widthRatio = normalized.right - normalized.left;
    const heightRatio = normalized.bottom - normalized.top;
    const applyLayout = function () {
      if (!image.naturalWidth || !image.naturalHeight) return;
      viewport.style.aspectRatio =
        (widthRatio * image.naturalWidth) + " / " + (heightRatio * image.naturalHeight);
      image.style.width = (100 / widthRatio) + "%";
      image.style.height = "auto";
      image.style.left = (-normalized.left / widthRatio * 100) + "%";
      image.style.top = (-normalized.top / heightRatio * 100) + "%";
      image.style.maxWidth = "none";
      image.style.maxHeight = "none";
      image.style.objectFit = "fill";
    };

    image.addEventListener("load", applyLayout);
    viewport.appendChild(image);
    image.src = src;
    if (image.complete) applyLayout();
    return viewport;
  }

  function hashHue(text) {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) % 360;
    }
    return hash;
  }

  /* ----------------------------------------------------------------- icons */

  const TAG_ICONS = {
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>',
    game:
      '<svg class="fill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h10a4 4 0 0 1 3.8 2.8l1.5 4.7a2.5 2.5 0 0 1-4.1 2.6l-2.1-1.8H7.9l-2.1 1.8a2.5 2.5 0 0 1-4.1-2.6l1.5-4.7A4 4 0 0 1 7 6Zm1 3H6v2H4v2h2v2h2v-2h2v-2H8V9Zm7 1a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm3 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>',
    pin:
      '<svg class="fill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-7.3 8-14a8 8 0 1 0-16 0c0 6.7 8 14 8 14Zm0-10.5A3.5 3.5 0 1 1 12 4.5a3.5 3.5 0 0 1 0 7Z"/></svg>',
    star:
      '<svg class="fill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9Z"/></svg>',
    heart:
      '<svg class="fill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-4.9-8-10.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 3.6C20 16.1 12 21 12 21Z"/></svg>',
    shield:
      '<svg class="fill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6.5c0 5 3.4 8.8 8 10.5 4.6-1.7 8-5.5 8-10.5V5Z"/></svg>',
    spark:
      '<svg class="fill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 13.8 9 21 11l-7.2 2L12 20l-1.8-7L3 11l7.2-2Z"/></svg>'
  };

  function tagIcon(type) {
    return TAG_ICONS[type] || TAG_ICONS.check;
  }

  const SOCIAL_ICONS = {
    link: {
      stroke: true,
      path:
        "M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.71-1.71"
    },
    discord: {
      stroke: false,
      path:
        "M19.7 5.1A18.4 18.4 0 0 0 15.2 3.7l-.6 1.2a17 17 0 0 0-5.2 0l-.6-1.2a18.4 18.4 0 0 0-4.5 1.4C1.5 9.3.7 13.4 1.1 17.4a18.6 18.6 0 0 0 5.5 2.8l1.2-2a12 12 0 0 1-1.9-.9l.5-.4a13.2 13.2 0 0 0 11.2 0l.5.4a12 12 0 0 1-1.9.9l1.2 2a18.6 18.6 0 0 0 5.5-2.8c.5-4.6-.8-8.6-3.2-12.3ZM8.7 14.8c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2Zm6.6 0c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2Z"
    },
    facebook: {
      stroke: false,
      path:
        "M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.7-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z"
    },
    instagram: {
      stroke: true,
      path:
        "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm5-1.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
    },
    tiktok: {
      stroke: false,
      path:
        "M19.6 7.2a6.3 6.3 0 0 1-4-1.5v8.1a6 6 0 1 1-6-6c.4 0 .8 0 1.2.1v3.3a2.8 2.8 0 1 0 1.9 2.6V2h3.2c.2 2 1.7 3.7 3.7 4.1v3.2Z"
    },
    youtube: {
      stroke: false,
      path:
        "M23 12s0-3.2-.4-4.7a2.6 2.6 0 0 0-1.8-1.8C19.3 5 12 5 12 5s-7.3 0-8.8.5a2.6 2.6 0 0 0-1.8 1.8C1 8.8 1 12 1 12s0 3.2.4 4.7a2.6 2.6 0 0 0 1.8 1.8C4.7 19 12 19 12 19s7.3 0 8.8-.5a2.6 2.6 0 0 0 1.8-1.8C23 15.2 23 12 23 12ZM9.8 15.3V8.7l5.7 3.3Z"
    },
    github: {
      stroke: false,
      path:
        "M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.2.8-.5v-1.9c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.2-1.6-1.2-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.2 1.2-3-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3 1.1a10.6 10.6 0 0 1 5.6 0c2.1-1.4 3-1.1 3-1.1.6 1.5.2 2.6.1 2.9.8.8 1.2 1.8 1.2 3 0 4.3-2.6 5.2-5.1 5.5.4.4.8 1 .8 2.1v3.1c0 .3.2.6.8.5A11.1 11.1 0 0 0 12 .9Z"
    },
    x: {
      stroke: false,
      path:
        "M17.5 3h3.2l-7 8 8.2 10h-6.4l-5-6.1-5.7 6.1H1.6l7.5-8.6L1.2 3h6.6l4.5 5.6ZM16.4 19.2h1.8L7.7 4.7H5.8Z"
    },
    email: {
      stroke: true,
      path: "M3 6h18v12H3Zm0 0 9 7 9-7"
    }
  };

  function socialIcon(type) {
    const icon = SOCIAL_ICONS[String(type || "").toLowerCase()] || SOCIAL_ICONS.link;
    return (
      '<svg class="social-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
      icon.path +
      '"/></svg>'
    );
  }

  function socialStroke(type) {
    const icon = SOCIAL_ICONS[String(type || "").toLowerCase()] || SOCIAL_ICONS.link;
    return icon.stroke;
  }

  window.FamilySite = {
    initTheme: initTheme,
    escapeHtml: escapeHtml,
    initials: initials,
    normalizeBannerCrop: normalizeBannerCrop,
    bannerCropImage: bannerCropImage,
    hashHue: hashHue,
    tagIcon: tagIcon,
    socialIcon: socialIcon,
    socialStroke: socialStroke
  };
})();

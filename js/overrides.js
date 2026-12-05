/* ============================================================================
   HIGHBLOOD — local profile overrides
   The editor saves here. Every page reads here. Nothing leaves the device.
   ========================================================================== */

window.Overrides = (function () {
  "use strict";

  const PREFIX = "hb:profile:";

  function get(id) {
    try {
      const raw = localStorage.getItem(PREFIX + id);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function set(id, data) {
    try {
      localStorage.setItem(PREFIX + id, JSON.stringify(data));
      return true;
    } catch (err) {
      /* quota: usually a data URL that was too large */
      return false;
    }
  }

  function clear(id) {
    try {
      localStorage.removeItem(PREFIX + id);
    } catch (err) {
      /* storage blocked, nothing to clear */
    }
  }

  function all() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.indexOf(PREFIX) === 0) {
          const id = key.slice(PREFIX.length);
          const parsed = JSON.parse(localStorage.getItem(key) || "null");
          if (parsed) out[id] = parsed;
        }
      }
    } catch (err) {
      /* private mode: no overrides, ship the defaults */
    }
    return out;
  }

  /* shallow merge, but keep the nested blocks whole when the editor sends them */
  function merge(base, override) {
    if (!override) return base;
    const merged = Object.assign({}, base, override);
    merged.details = override.details || base.details;
    merged.cards = override.cards || base.cards;
    merged.tags = override.tags || base.tags;
    merged.stats = override.stats || base.stats;
    merged.socials = override.socials || base.socials;
    merged.tracks = override.tracks || base.tracks;
    return merged;
  }

  return { get: get, set: set, clear: clear, all: all, merge: merge };
})();

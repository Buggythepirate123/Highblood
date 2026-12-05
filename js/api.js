/* ============================================================================
   HIGHBLOOD — talks to the Vercel API.
   Login happens once and returns an HttpOnly cookie; every later call just
   rides that cookie. On a static host every call fails quietly and the site
   falls back to js/data.js plus the local editor copy.
   ========================================================================== */

window.SiteApi = (function () {
  "use strict";

  const DIRECT_UPLOAD_LIMIT = 25 * 1024 * 1024;
  const FALLBACK_LIMIT = 3 * 1024 * 1024;
  let probed = null;
  let sdkPromise = null;

  async function request(url, options) {
    const res = await fetch(url, Object.assign({ cache: "no-store", credentials: "same-origin" }, options));
    const text = await res.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch (err) {
      /* static host returned HTML — treat as no API */
      throw new Error("not json");
    }
    if (!res.ok) {
      const message = (body && body.error) || "HTTP " + res.status;
      const error = new Error(message);
      error.status = res.status;
      throw error;
    }
    return body;
  }

  async function available() {
    if (probed !== null) return probed;
    try {
      await request("/api/auth");
      probed = true;
    } catch (err) {
      // only a real 200 proves the API route exists; static hosts answer 404 HTML
      probed = false;
    }
    return probed;
  }

  /* ------------------------------------------------------------------ auth */

  async function logout() {
    try {
      return await request("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" })
      });
    } catch (err) {
      return null;
    }
  }

  async function session() {
    try {
      const body = await request("/api/auth");
      return (body && body.id) || null;
    } catch (err) {
      return null;
    }
  }

  async function whoami() {
    try {
      return await request("/api/auth");
    } catch (err) {
      return null;
    }
  }

  /* ---------------------------------------------------------------- profile */

  async function get(id) {
    try {
      const body = await request("/api/profile?id=" + encodeURIComponent(id));
      return (body && body.profile) || null;
    } catch (err) {
      return null;
    }
  }

  async function all() {
    try {
      const body = await request("/api/profile");
      return (body && body.profiles) || {};
    } catch (err) {
      return {};
    }
  }

  async function save(id, profile) {
    return request("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: id, profile: profile })
    });
  }

  async function reset(id) {
    return request("/api/profile?id=" + encodeURIComponent(id), { method: "DELETE" });
  }

  /* --------------------------------------------------------------- uploads */

  const EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav"
  };

  function extOf(type, name) {
    if (EXT[type]) return EXT[type];
    const tail = String(name || "").split(".").pop().toLowerCase();
    return /^[a-z0-9]{2,5}$/.test(tail) ? tail : "bin";
  }

  function safeName(name) {
    return String(name || "file")
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "file";
  }

  // The Blob SDK is a browser module; load it once, on demand.
  function sdk() {
    if (!sdkPromise) {
      sdkPromise = import("https://cdn.jsdelivr.net/npm/@vercel/blob@2/client/+esm")
        .catch(function () {
          return import("https://esm.sh/@vercel/blob@2/client");
        });
    }
    return sdkPromise;
  }

  // Straight from the browser to Blob storage — no 4.5 MB function limit.
  async function uploadDirect(id, file) {
    const blob = await sdk();
    const path =
      "media/" + id + "/" + Date.now().toString(36) + "-" +
      safeName(file.name) + "." + extOf(file.type, file.name);

    const result = await blob.upload(path, file, {
      access: "public",
      handleUploadUrl: "/api/blob-token",
      clientPayload: JSON.stringify({ id: id, contentType: file.type || "" }),
      multipart: file.size > 4 * 1024 * 1024
    });

    return result.url;
  }

  function readBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const result = String(reader.result || "");
        const comma = result.indexOf(",");
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = function () { reject(new Error("hindi mabasa ang file")); };
      reader.readAsDataURL(file);
    });
  }

  async function uploadBase64(id, file) {
    const data = await readBase64(file);
    const body = await request("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: id,
        filename: file.name,
        contentType: file.type || "application/octet-stream",
        data: data
      })
    });
    return body.url;
  }

  async function upload(id, file) {
    if (file.size > DIRECT_UPLOAD_LIMIT) {
      throw new Error(
        Math.round(file.size / 1048576 * 10) / 10 + " MB — " +
        "25 MB ang max ng direct upload"
      );
    }

    try {
      return await uploadDirect(id, file);
    } catch (err) {
      if (file.size > FALLBACK_LIMIT) {
        const detail = String((err && err.message) || "unknown error")
          .replace(/vercel_blob_[a-z0-9_-]+/gi, "[redacted]")
          .slice(0, 180);
        throw new Error(
          Math.round(file.size / 1048576 * 10) / 10 + " MB — " +
          "direct upload failed: " + detail + ". " +
          "3 MB lang ang fallback; direct upload supports up to 25 MB."
        );
      }
      return uploadBase64(id, file);
    }
  }

  return {
    available: available,
    logout: logout,
    session: session,
    whoami: whoami,
    get: get,
    all: all,
    save: save,
    reset: reset,
    upload: upload
  };
})();

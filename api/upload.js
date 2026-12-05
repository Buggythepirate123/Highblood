// HIGHBLOOD — fallback upload for hosts that cannot run the direct-to-Blob
// client handshake, or when the browser blocks the SDK. Base64 in JSON, so
// the hard ceiling is 3 MB binary (Vercel caps the request body at 4.5 MB).
// Authorisation is the session cookie.

const { put } = require("@vercel/blob");
const auth = require("../lib/auth");

const ID_RE = /^[a-z0-9-]{1,32}$/;
const MAX_BYTES = 3 * 1024 * 1024;

const ALLOWED = {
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

function safeName(name) {
  return String(name || "file")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "file";
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method not allowed" });
  }

  try {
    const body = req.body || {};
    const id = String(body.id || "").toLowerCase();
    const contentType = String(body.contentType || "").toLowerCase();
    const data = String(body.data || "");

    if (!ID_RE.test(id)) return res.status(400).json({ error: "bad id" });
    if (!auth.requireSession(req, id)) return res.status(401).json({ error: "not signed in" });
    if (!data) return res.status(400).json({ error: "no data" });

    const ext = ALLOWED[contentType];
    if (!ext) {
      return res.status(415).json({
        error: "unsupported type: " + contentType,
        allowed: Object.keys(ALLOWED)
      });
    }

    const buffer = Buffer.from(data, "base64");
    if (!buffer.length) return res.status(400).json({ error: "empty file" });
    if (buffer.length > MAX_BYTES) {
      return res.status(413).json({
        error:
          "file is " + (buffer.length / 1048576).toFixed(1) + " MB, the fallback cap is 3 MB"
      });
    }

    const stamp = Date.now().toString(36);
    const path = `media/${id}/${stamp}-${safeName(body.filename)}.${ext}`;

    const blob = await put(path, buffer, {
      access: "public",
      contentType: contentType,
      addRandomSuffix: false
    });

    return res.status(200).json({ url: blob.url, size: buffer.length });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
};

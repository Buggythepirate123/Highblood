// HIGHBLOOD — issues a short-lived token so the browser uploads straight to
// Vercel Blob. The file never passes through this function, so the 4.5 MB
// serverless body limit does not apply. Ceiling is 25 MB here.
//
// Authorisation is the session cookie, not a code in the payload.

const { handleUpload } = require("@vercel/blob/client");
const auth = require("../lib/auth");

const ID_RE = /^[a-z0-9-]{1,32}$/;
const MAX_BYTES = 25 * 1024 * 1024;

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

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method not allowed" });
  }

  try {
    const json = await handleUpload({
      body: req.body,
      request: req,

      onBeforeGenerateToken: async function (pathname, clientPayload) {
        let info = {};
        try {
          info = JSON.parse(clientPayload || "{}");
        } catch (err) {
          throw new Error("bad client payload");
        }

        const id = String(info.id || "").toLowerCase();
        if (!ID_RE.test(id)) throw new Error("bad id");
        if (!auth.requireSession(req, id)) throw new Error("not signed in");

        const contentType = String(info.contentType || "").toLowerCase();
        if (!ALLOWED[contentType]) {
          throw new Error("unsupported type: " + contentType);
        }

        // the path must stay inside this member's own folder
        if (String(pathname).indexOf("media/" + id + "/") !== 0) {
          throw new Error("path outside your folder");
        }

        return {
          allowedContentTypes: [contentType],
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ id: id })
        };
      },

      // the browser writes the blob URL into the profile itself
      onUploadCompleted: async function () {}
    });

    return res.status(200).json(json);
  } catch (err) {
    return res.status(400).json({ error: String((err && err.message) || err) });
  }
};

// HIGHBLOOD — read and write member profiles.
// Storage: Vercel Blob, one JSON file per member at profiles/<id>.json
// GET is public. POST requires a signed session cookie for that same id.

const { del, put, list } = require("@vercel/blob");
const auth = require("../lib/auth");

const ID_RE = /^[a-z0-9-]{1,32}$/;
const MAX_PROFILE = 60000;

async function readOne(id) {
  const found = await list({ prefix: `profiles/${id}.json`, limit: 1 });
  if (!found.blobs.length) return null;
  const res = await fetch(found.blobs[0].url, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

async function readAll() {
  const found = await list({ prefix: "profiles/", limit: 200 });
  const out = {};
  await Promise.all(
    found.blobs.map(async (blob) => {
      const id = blob.pathname.replace(/^profiles\//, "").replace(/\.json$/, "");
      if (!ID_RE.test(id)) return;
      try {
        const res = await fetch(blob.url, { cache: "no-store" });
        if (res.ok) out[id] = await res.json();
      } catch (err) {
        // one broken profile must not blank the roster
      }
    })
  );
  return out;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const id = String((req.query && req.query.id) || "").toLowerCase();

      if (id) {
        if (!ID_RE.test(id)) return res.status(400).json({ error: "bad id" });
        return res.status(200).json({ profile: await readOne(id) });
      }

      return res.status(200).json({ profiles: await readAll() });
    }

    if (req.method === "POST") {
      const body = req.body || {};
      const id = String(body.id || "").toLowerCase();
      const profile = body.profile;

      if (!ID_RE.test(id)) return res.status(400).json({ error: "bad id" });

      // the session cookie is the only thing that authorises a write
      if (!auth.requireSession(req, id)) {
        return res.status(401).json({ error: "not signed in" });
      }

      if (!profile || typeof profile !== "object") {
        return res.status(400).json({ error: "missing profile" });
      }
      if (JSON.stringify(profile).length > MAX_PROFILE) {
        return res.status(413).json({ error: "profile too large" });
      }

      await put(`profiles/${id}.json`, JSON.stringify(profile), {
        access: "public",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true
      });

      return res.status(200).json({ ok: true, savedAt: new Date().toISOString() });
    }

    if (req.method === "DELETE") {
      const id = String((req.query && req.query.id) || "").toLowerCase();

      if (!ID_RE.test(id)) return res.status(400).json({ error: "bad id" });
      if (!auth.requireSession(req, id)) {
        return res.status(401).json({ error: "not signed in" });
      }

      const pathname = `profiles/${id}.json`;
      const found = await list({ prefix: pathname, limit: 1 });
      const profileBlob = found.blobs.find((blob) => blob.pathname === pathname);
      if (profileBlob) await del(profileBlob.url);

      return res.status(200).json({ ok: true, reset: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
};

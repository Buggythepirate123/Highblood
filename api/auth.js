// HIGHBLOOD — login, logout, who-am-I.
// The code is checked here, once. After that the browser carries an
// HttpOnly signed cookie and never sends the code again.

const auth = require("../lib/auth");

const ID_RE = /^[a-z0-9-]{1,32}$/;

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const current = auth.session(req);
      return res.status(200).json({
        id: current ? current.id : null,
        admin: current ? auth.isAdmin(current.id) : false
      });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "method not allowed" });
    }

    const body = req.body || {};
    const action = String(body.action || "login");

    if (action === "logout") {
      auth.endSession(res);
      return res.status(200).json({ ok: true });
    }

    const id = String(body.id || "").toLowerCase();
    const code = String(body.code || "");

    if (!ID_RE.test(id)) return res.status(400).json({ error: "bad id" });
    if (!auth.hasMember(id)) return res.status(401).json({ error: "wrong code" });

    const limit = auth.rateLimit(auth.clientIp(req) + "|" + id);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return res.status(429).json({
        error: "Sobra ang subok. Subukan ulit sa " + Math.ceil(limit.retryAfter / 60) + " minuto."
      });
    }

    if (!auth.verifyCode(id, code)) {
      return res.status(401).json({ error: "wrong code", left: limit.left });
    }

    auth.startSession(res, id);
    return res.status(200).json({ ok: true, id: id });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
};

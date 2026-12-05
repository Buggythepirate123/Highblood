// HIGHBLOOD — logout and who-am-I. Sign-in is handled by Discord OAuth.

const auth = require("../lib/auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const current = auth.session(req);
      return res.status(200).json({
        id: current ? current.id : null,
        admin: current ? auth.isSessionAdmin(current) : false
      });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "method not allowed" });
    }

    const body = req.body || {};
    if (body.action !== "logout") {
      return res.status(400).json({ error: "Discord OAuth is required to sign in" });
    }

    auth.endSession(res);
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
};

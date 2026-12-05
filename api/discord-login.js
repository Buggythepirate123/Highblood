// HIGHBLOOD — step 1 of Discord login: mint a signed short-lived state, then
// send the browser to Discord. Nothing about the member is decided here.

const crypto = require("crypto");
const auth = require("../lib/auth");
const discord = require("../lib/discord");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method not allowed" });
  }

  try {
    const cfg = discord.config();
    if (!cfg.ready) return discord.redirect(res, "/editor.html?login=off");

    const nonce = crypto.randomBytes(18).toString("base64url");
    const state = auth.sign({ id: nonce, purpose: "discord-oauth", exp: Date.now() + 10 * 60 * 1000 });
    res.setHeader("Set-Cookie", discord.stateCookie(state, 600));

    const url = new URL(discord.AUTHORIZE);
    url.searchParams.set("client_id", cfg.clientId);
    url.searchParams.set("redirect_uri", cfg.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", cfg.guildId ? "identify guilds.members.read" : "identify");
    url.searchParams.set("state", state);

    return discord.redirect(res, url.toString());
  } catch (err) {
    return discord.redirect(res, "/editor.html?login=error");
  }
};

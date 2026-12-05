// HIGHBLOOD — step 2 of Discord login. Verify the state, trade the code for a
// token, read who the user is, map that Discord id to a member, and start a
// signed session. Every write route stays unchanged.

const auth = require("../lib/auth");
const discord = require("../lib/discord");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const back = function (reason) {
    res.setHeader("Set-Cookie", discord.stateCookie("", 0));
    return discord.redirect(res, "/editor.html?login=" + reason);
  };

  try {
    const cfg = discord.config();
    if (!cfg.ready) return back("off");

    const q = req.query || {};
    if (q.error) return back("denied");

    const code = String(q.code || "");
    const state = String(q.state || "");
    const cookieState = discord.readStateCookie(req);
    if (!code || !state || !cookieState) return back("state");
    const statePayload = auth.verify(state);
    if (!discord.same(state, cookieState) || !statePayload || statePayload.purpose !== "discord-oauth") {
      return back("state");
    }

    const tokenRes = await fetch(discord.TOKEN, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        "User-Agent": "DiscordBot (highblood, 1.0)"
      },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        grant_type: "authorization_code",
        code: code,
        redirect_uri: cfg.redirectUri
      })
    });
    if (!tokenRes.ok) return back("token");

    const tokenBody = await tokenRes.json();
    const access = tokenBody && tokenBody.access_token;
    if (typeof access !== "string" || !access) return back("token");

    const me = await discord.api(access, "/users/@me");
    if (!me || !me.id) return back("user");

    const memberId = discord.memberFor(cfg, me.id);
    if (!memberId) return back("nomember");

    let roleAdmin = false;
    if (cfg.guildId) {
      const guildMember = await discord.api(access, "/users/@me/guilds/" + cfg.guildId + "/member");
      if (!guildMember) return back("guild");
      const accessForRole = discord.roleAccess(cfg, guildMember);
      if (!accessForRole.allowed) return back("role");
      roleAdmin = accessForRole.admin;
    }

    auth.startSession(res, memberId, roleAdmin);
    const issued = res.getHeader("Set-Cookie");
    res.setHeader("Set-Cookie", [].concat(issued || [], discord.stateCookie("", 0)));
    return discord.redirect(res, "/editor.html");
  } catch (err) {
    return back("error");
  }
};

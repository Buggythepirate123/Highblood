// HIGHBLOOD — Discord OAuth2 helpers. Server only.
// The Discord access token is used for two reads and then dropped. It is
// never stored, never logged and never sent to the browser.

const crypto = require("crypto");

const AUTHORIZE = "https://discord.com/oauth2/authorize";
const TOKEN = "https://discord.com/api/oauth2/token";
const API = "https://discord.com/api";
const STATE_COOKIE = "hb_oauth";
const SNOWFLAKE = /^\d{15,25}$/;
const MEMBER_ID = /^[a-z0-9-]{1,32}$/;

// Env:
//   DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URI  (all three or Discord login stays off)
//   DISCORD_GUILD_ID          optional, when set the user must be in that server
//   DISCORD_EDITOR_ROLE_ID    optional role required to edit your mapped profile
//   DISCORD_ADMIN_ROLE_ID     optional role granting access to every profile
//   HIGHBLOOD_DISCORD_IDS     {"<discord user id>":"<member id from data.js>", ...}
function config() {
  const clientId = String(process.env.DISCORD_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || "").trim();
  const redirectUri = String(process.env.DISCORD_REDIRECT_URI || "").trim();
  const guildRaw = String(process.env.DISCORD_GUILD_ID || "").trim();
  const editorRoleId = String(process.env.DISCORD_EDITOR_ROLE_ID || "").trim();
  const adminRoleId = String(process.env.DISCORD_ADMIN_ROLE_ID || "").trim();
  const guildBad = guildRaw !== "" && !SNOWFLAKE.test(guildRaw);
  const roleBad =
    (editorRoleId !== "" && !SNOWFLAKE.test(editorRoleId)) ||
    (adminRoleId !== "" && !SNOWFLAKE.test(adminRoleId)) ||
    ((editorRoleId !== "" || adminRoleId !== "") && !guildRaw) ||
    (editorRoleId !== "" && editorRoleId === adminRoleId);

  let map = {};
  try {
    const parsed = JSON.parse(process.env.HIGHBLOOD_DISCORD_IDS || "{}");
    if (parsed && typeof parsed === "object") map = parsed;
  } catch (err) {
    map = {};
  }

  return {
    clientId: clientId,
    clientSecret: clientSecret,
    redirectUri: redirectUri,
    // a malformed guild id must switch login off, never silently drop the server check
    guildId: guildBad ? "" : guildRaw,
    editorRoleId: editorRoleId,
    adminRoleId: adminRoleId,
    map: map,
    ready: Boolean(clientId && clientSecret && redirectUri && !guildBad && !roleBad)
  };
}

function memberFor(cfg, discordId) {
  if (!SNOWFLAKE.test(String(discordId))) return null;
  const id = cfg.map[String(discordId)];
  return typeof id === "string" && MEMBER_ID.test(id) ? id : null;
}

function roleAccess(cfg, guildMember) {
  const roles = guildMember && Array.isArray(guildMember.roles) ? guildMember.roles : [];
  const admin = Boolean(cfg.adminRoleId && roles.indexOf(cfg.adminRoleId) !== -1);
  const hasConfiguredRoles = Boolean(cfg.editorRoleId || cfg.adminRoleId);
  const editor = Boolean(cfg.editorRoleId && roles.indexOf(cfg.editorRoleId) !== -1);
  return {
    allowed: !hasConfiguredRoles || editor || admin,
    admin: admin
  };
}

function same(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Lax, not Strict: the callback is a top-level navigation arriving from discord.com,
// and a Strict cookie would not be sent on it. Scoped to /api and ten minutes.
function stateCookie(value, maxAge) {
  const bits = [
    STATE_COOKIE + "=" + encodeURIComponent(value),
    "Path=/api",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=" + maxAge
  ];
  if (process.env.VERCEL) bits.push("Secure");
  return bits.join("; ");
}

function readStateCookie(req) {
  const raw = String((req.headers && req.headers.cookie) || "");
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === STATE_COOKIE) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch (err) {
        return null;
      }
    }
  }
  return null;
}

async function api(accessToken, path) {
  const res = await fetch(API + path, {
    headers: {
      Authorization: "Bearer " + accessToken,
      Accept: "application/json",
      "User-Agent": "DiscordBot (highblood, 1.0)"
    }
  });
  if (!res.ok) return null;
  try {
    return await res.json();
  } catch (err) {
    return null;
  }
}

function redirect(res, location) {
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.end();
}

module.exports = {
  AUTHORIZE: AUTHORIZE,
  TOKEN: TOKEN,
  config: config,
  memberFor: memberFor,
  roleAccess: roleAccess,
  same: same,
  stateCookie: stateCookie,
  readStateCookie: readStateCookie,
  api: api,
  redirect: redirect
};

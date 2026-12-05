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
//   DISCORD_GUILD_ID          server where editor roles are assigned
//   DISCORD_PROFILE_ROLE_IDS  {"<role id>":"<member id from data.js>", ...}
//   DISCORD_ADMIN_ROLE_IDS    comma-separated roles granting access to every profile
function config() {
  const clientId = String(process.env.DISCORD_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || "").trim();
  const redirectUri = String(process.env.DISCORD_REDIRECT_URI || "").trim();
  const guildRaw = String(process.env.DISCORD_GUILD_ID || "").trim();
  const adminRoleIdsRaw = String(process.env.DISCORD_ADMIN_ROLE_IDS || "").trim();
  const legacyAdminRoleId = String(process.env.DISCORD_ADMIN_ROLE_ID || "").trim();
  const adminRoleIds = adminRoleIdsRaw
    ? adminRoleIdsRaw.split(",").map(function (roleId) { return roleId.trim(); })
    : legacyAdminRoleId ? [legacyAdminRoleId] : [];
  const uniqueAdminRoleIds = Array.from(new Set(adminRoleIds));
  const guildBad = guildRaw !== "" && !SNOWFLAKE.test(guildRaw);
  let profileRoleIds = {};
  let roleMapBad = false;
  try {
    const parsed = JSON.parse(process.env.DISCORD_PROFILE_ROLE_IDS || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      roleMapBad = true;
    } else {
      Object.keys(parsed).forEach(function (roleId) {
        const memberId = parsed[roleId];
        if (!SNOWFLAKE.test(roleId) || typeof memberId !== "string" || !MEMBER_ID.test(memberId)) {
          roleMapBad = true;
          return;
        }
        profileRoleIds[roleId] = memberId;
      });
    }
  } catch (err) {
    roleMapBad = true;
  }
  const roleBad = roleMapBad ||
    !guildRaw ||
    !uniqueAdminRoleIds.length ||
    !uniqueAdminRoleIds.every(function (roleId) { return SNOWFLAKE.test(roleId); }) ||
    Object.keys(profileRoleIds).length === 0 ||
    uniqueAdminRoleIds.some(function (roleId) {
      return Object.prototype.hasOwnProperty.call(profileRoleIds, roleId);
    });

  return {
    clientId: clientId,
    clientSecret: clientSecret,
    redirectUri: redirectUri,
    guildId: guildBad ? "" : guildRaw,
    adminRoleIds: uniqueAdminRoleIds,
    profileRoleIds: profileRoleIds,
    ready: Boolean(clientId && clientSecret && redirectUri && !guildBad && !roleBad)
  };
}

function roleAccess(cfg, guildMember) {
  const roles = guildMember && Array.isArray(guildMember.roles) ? guildMember.roles : [];
  const adminRoleIds = Array.isArray(cfg.adminRoleIds)
    ? cfg.adminRoleIds
    : cfg.adminRoleId ? [cfg.adminRoleId] : [];
  const admin = adminRoleIds.some(function (roleId) { return roles.indexOf(roleId) !== -1; });
  const profileIds = Object.keys(cfg.profileRoleIds || {})
    .filter(function (roleId) { return roles.indexOf(roleId) !== -1; })
    .map(function (roleId) { return cfg.profileRoleIds[roleId]; });
  const uniqueProfileIds = Array.from(new Set(profileIds));
  return {
    allowed: admin || uniqueProfileIds.length === 1,
    admin: admin,
    profileId: uniqueProfileIds.length === 1 ? uniqueProfileIds[0] : null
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
  roleAccess: roleAccess,
  same: same,
  stateCookie: stateCookie,
  readStateCookie: readStateCookie,
  api: api,
  redirect: redirect
};

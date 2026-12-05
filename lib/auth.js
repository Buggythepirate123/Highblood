// HIGHBLOOD — auth core.
// The signing secret and session validation stay server-side only.

const crypto = require("crypto");

const COOKIE = "hb_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const ADMIN_MAX_AGE = 60 * 60; // role-based admin access is rechecked at least hourly

/* ------------------------------------------------------------------ secret */

function secret() {
  const value = process.env.HIGHBLOOD_SECRET || "";
  if (value.length < 32) {
    throw new Error("HIGHBLOOD_SECRET is missing or shorter than 32 characters");
  }
  return value;
}

/* ----------------------------------------------------------------- session */

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return body + "." + mac;
}

function verify(token) {
  if (typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot < 1) return null;

  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");

  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch (err) {
    return null;
  }

  if (!payload || typeof payload.id !== "string") return null;
  if (typeof payload.exp !== "number" || payload.exp <= Date.now()) return null;
  return payload;
}

function readCookie(req) {
  const raw = String((req.headers && req.headers.cookie) || "");
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === COOKIE) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch (err) {
        return null;
      }
    }
  }
  return null;
}

function setCookie(res, token, maxAge) {
  const bits = [
    COOKIE + "=" + encodeURIComponent(token),
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=" + maxAge
  ];
  // Secure only on the real deployment — localhost over http would drop it
  if (process.env.VERCEL) bits.push("Secure");
  res.setHeader("Set-Cookie", bits.join("; "));
}

function startSession(res, id, admin) {
  const maxAge = admin === true ? ADMIN_MAX_AGE : MAX_AGE;
  setCookie(res, sign({
    id: id,
    purpose: "session",
    admin: admin === true,
    exp: Date.now() + maxAge * 1000
  }), maxAge);
}

function endSession(res) {
  setCookie(res, "", 0);
}

function session(req) {
  const current = verify(readCookie(req));
  return current && current.purpose === "session" ? current : null;
}

// HIGHBLOOD_ADMINS=teban  (comma separated member ids). Read from env on every
// check, so removing someone there revokes the power without waiting for the cookie.
function isAdmin(id) {
  const list = String(process.env.HIGHBLOOD_ADMINS || "")
    .split(",")
    .map(function (part) { return part.trim().toLowerCase(); })
    .filter(Boolean);
  return typeof id === "string" && list.indexOf(id) !== -1;
}

function isSessionAdmin(current) {
  return Boolean(current && (current.admin === true || isAdmin(current.id)));
}

function requireSession(req, id) {
  const current = session(req);
  if (!current) return null;
  if (id && current.id !== id && !isSessionAdmin(current)) return null;
  return current;
}

module.exports = {
  sign: sign,
  verify: verify,
  startSession: startSession,
  endSession: endSession,
  session: session,
  requireSession: requireSession,
  isAdmin: isAdmin,
  isSessionAdmin: isSessionAdmin
};

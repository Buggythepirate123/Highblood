// HIGHBLOOD — auth core.
// Nothing here ever reaches the browser: code hashes, the signing secret and
// the rate limiter all live server-side only.

const crypto = require("crypto");

const COOKIE = "hb_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

/* ------------------------------------------------------------------ secret */

function secret() {
  const value = process.env.HIGHBLOOD_SECRET || "";
  if (value.length < 24) {
    throw new Error("HIGHBLOOD_SECRET is missing or shorter than 24 characters");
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
  if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
  return payload;
}

function readCookie(req) {
  const raw = String((req.headers && req.headers.cookie) || "");
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === COOKIE) {
      return decodeURIComponent(part.slice(eq + 1).trim());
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

function startSession(res, id) {
  setCookie(res, sign({ id: id, exp: Date.now() + MAX_AGE * 1000 }), MAX_AGE);
}

function endSession(res) {
  setCookie(res, "", 0);
}

function session(req) {
  return verify(readCookie(req));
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

function requireSession(req, id) {
  const current = session(req);
  if (!current) return null;
  if (id && current.id !== id && !isAdmin(current.id)) return null;
  return current;
}

/* ------------------------------------------------------------- code check */

function codes() {
  try {
    return JSON.parse(process.env.HIGHBLOOD_CODES || "{}");
  } catch (err) {
    return {};
  }
}

function equal(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  if (x.length !== y.length) {
    // burn a compare anyway so length is not a timing signal
    crypto.timingSafeEqual(x, x);
    return false;
  }
  return crypto.timingSafeEqual(x, y);
}

// Stored format: scrypt$N$r$p$saltB64$hashB64
//                pbkdf2$sha256$iterations$saltB64$hashB64
// A plain string is still accepted so an existing env var keeps working.
function verifyCode(id, code) {
  const stored = codes()[id];
  if (typeof stored !== "string" || !stored) return false;

  if (stored.indexOf("pbkdf2$") === 0) {
    const parts = stored.split("$");
    if (parts.length !== 5 || parts[1] !== "sha256") return false;
    const iterations = Number(parts[2]);
    const salt = Buffer.from(parts[3], "base64");
    const want = Buffer.from(parts[4], "base64");
    if (!iterations || !salt.length || !want.length) return false;
    try {
      const got = crypto.pbkdf2Sync(String(code), salt, iterations, want.length, "sha256");
      return crypto.timingSafeEqual(got, want);
    } catch (err) {
      return false;
    }
  }

  if (stored.indexOf("scrypt$") === 0) {
    const parts = stored.split("$");
    if (parts.length !== 6) return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = Buffer.from(parts[4], "base64");
    const want = Buffer.from(parts[5], "base64");
    if (!N || !r || !p || !salt.length || !want.length) return false;
    try {
      const got = crypto.scryptSync(String(code), salt, want.length, {
        N: N, r: r, p: p, maxmem: 256 * 1024 * 1024
      });
      return crypto.timingSafeEqual(got, want);
    } catch (err) {
      return false;
    }
  }

  return equal(stored, code);
}

function hasMember(id) {
  const table = codes();
  return typeof table[id] === "string" && table[id].length > 0;
}

/* ------------------------------------------------------------- rate limit */

const WINDOW = 15 * 60 * 1000;
const LIMIT = 8;
const hits = new Map();

function clientIp(req) {
  const forwarded = String((req.headers && req.headers["x-forwarded-for"]) || "");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

// Per instance only. Across cold starts it resets, which still kills the
// practical brute force: 8 tries per quarter hour per IP+id.
function rateLimit(key) {
  const now = Date.now();

  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (now - v.start > WINDOW) hits.delete(k);
    }
  }

  const entry = hits.get(key);
  if (!entry || now - entry.start > WINDOW) {
    hits.set(key, { start: now, count: 1 });
    return { ok: true, left: LIMIT - 1 };
  }

  entry.count++;
  if (entry.count > LIMIT) {
    return { ok: false, retryAfter: Math.ceil((entry.start + WINDOW - now) / 1000) };
  }
  return { ok: true, left: LIMIT - entry.count };
}

module.exports = {
  sign: sign,
  verify: verify,
  startSession: startSession,
  endSession: endSession,
  session: session,
  requireSession: requireSession,
  isAdmin: isAdmin,
  verifyCode: verifyCode,
  hasMember: hasMember,
  rateLimit: rateLimit,
  clientIp: clientIp
};

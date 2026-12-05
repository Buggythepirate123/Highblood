// HIGHBLOOD — anonymous total page-view counters.
// Counts are stored in Neon Postgres; no visitor identifiers or IP addresses are saved.

const { neon } = require("@neondatabase/serverless");

let schemaPromise;

function getSql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  return neon(connectionString);
}

function parsePageKey(value) {
  if (value === "roster") return value;
  if (typeof value !== "string") return null;

  const match = value.match(/^profile:([a-z0-9-]{1,32})$/);
  return match ? value : null;
}

function sameOrigin(req) {
  const origin = String((req.headers && req.headers.origin) || "");
  const host = String((req.headers && req.headers.host) || "").toLowerCase();
  if (!origin || !host) return false;
  try {
    const requestProtocol = String(
      (req.headers && req.headers["x-forwarded-proto"]) ||
      (process.env.VERCEL ? "https" : "http")
    ).split(",")[0].trim().toLowerCase();
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host &&
      parsedOrigin.protocol === requestProtocol + ":";
  } catch (err) {
    return false;
  }
}

async function ensureSchema(sql) {
  if (!schemaPromise) {
    schemaPromise = (async function () {
      await sql`
        CREATE TABLE IF NOT EXISTS highblood_page_totals (
          page_key TEXT PRIMARY KEY,
          total_visits BIGINT NOT NULL DEFAULT 0
        )
      `;
    })().catch(function (err) {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
}

async function stats(sql, pageKey) {
  const rows = await sql`
    SELECT
      COALESCE(
        (SELECT total_visits FROM highblood_page_totals WHERE page_key = ${pageKey}),
        0
      )::text AS visits
  `;
  return {
    page: pageKey,
    visits: rows[0].visits
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method not allowed" });
  }

  const pageKey = parsePageKey(
    req.method === "GET"
      ? String((req.query && req.query.page) || "")
      : req.body && req.body.page
  );
  if (!pageKey) return res.status(400).json({ error: "bad page" });
  if (req.method === "POST" && !sameOrigin(req)) {
    return res.status(403).json({ error: "same-origin request required" });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: "visit database is not configured" });
  }

  try {
    const sql = getSql();
    await ensureSchema(sql);

    if (req.method === "POST") {
      await sql`
        INSERT INTO highblood_page_totals (page_key, total_visits)
        VALUES (${pageKey}, 1)
        ON CONFLICT (page_key)
        DO UPDATE SET total_visits = highblood_page_totals.total_visits + 1
      `;
    }

    return res.status(200).json(await stats(sql, pageKey));
  } catch (err) {
    console.error("Visitor stats request failed.", err && err.code ? err.code : "database error");
    return res.status(500).json({ error: "visit stats are unavailable" });
  }
};

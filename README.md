# HIGHBLOOD

Family roster + per-member profile pages. Static front end, a few serverless
routes, Vercel Blob for storage. No build step, no framework.

```
index.html        roster — leaders row, search, filter
profile.html      profile page, reads ?id=
editor.html       self-serve editor, gated by a real login
api/auth.js       login / logout / who-am-i
api/profile.js    GET all, GET one, POST save (session required)
api/blob-token.js direct-to-Blob upload token (session required)
api/upload.js     base64 fallback upload (session required)
lib/auth.js       sessions, code hashing, rate limit — server only
js/data.js        base roster — the file you edit by hand
scripts/make-codes.js  generates hashed member codes
```

## Deploy

1. Push this folder to a Git repo.
2. On Vercel: **New Project → import the repo**. Framework preset: **Other**.
   No build command, no output directory.
3. Create a **Blob store**: Vercel dashboard → Storage → Blob → Create.
   Connect it to the project. `BLOB_READ_WRITE_TOKEN` is added automatically.
4. Locally run `npm install` then `npm run codes`. Type a passphrase per
   member. It prints two environment variables.
5. Vercel → Settings → Environment Variables → add both:

   ```
   HIGHBLOOD_CODES  {"teban":"scrypt$16384$8$1$...","lazy":"scrypt$..."}
   HIGHBLOOD_SECRET <32 random bytes, base64url>
   ```

6. Redeploy. Open `/editor.html`, pick your name, type your passphrase.

No member codes configured means nobody can log in. That is deliberate.

## How the login works

- The passphrase is hashed with **scrypt** (N=16384, r=8, p=1) and stored only
  in the env var. The plaintext is never in the repo or the bundle.
- `POST /api/auth` compares with `crypto.timingSafeEqual`.
- On success the server sets `hb_session` — **HttpOnly, SameSite=Strict,
  Secure on Vercel**, signed with HMAC-SHA256, 7 day expiry.
- Every write (`POST /api/profile`, `/api/blob-token`, `/api/upload`) checks
  that cookie and that it belongs to the same member id. A stolen code alone
  cannot write anything.
- **8 attempts per 15 minutes** per IP + member, then `429` with `Retry-After`.
- The browser never stores the passphrase. Logout clears the cookie.

What this is not: a full identity provider. For that, put the site behind
Vercel Password Protection, or swap `api/auth.js` for Clerk / Auth0 /
Supabase Auth. For four family members, signed cookies + scrypt + rate
limiting is the right size.

## Uploads

Files go **straight from the browser to Blob storage** — the serverless
function only signs a token, so the 4.5 MB request body limit does not apply.

| Path | Ceiling | Used when |
|---|---|---|
| `/api/blob-token` → Blob | **25 MB** | always, when the SDK loads |
| `/api/upload` (base64) | 3 MB | SDK blocked or offline fallback |

Raise `MAX_BYTES` in `api/blob-token.js` to change the cap. Vercel Blob itself
allows far more; 25 MB is a deliberate family-site limit.

## Editing by hand

Everything lives in `js/data.js`. A member block:

```js
{
  id: "teban",              // URL: profile.html?id=teban
  name: "Teban",
  role: "Leader",
  rank: "leader",           // "leader" = top row, "member" = grid
  avatar: "images/teban.jpg",
  banner: "images/teban.gif",
  bannerCaption: "WALA TULOG",
  accent: "#e01e2f",
  quote: "…",
  bio: "…",
  tags: [{ icon: "shield", text: "Leader" }],
  stats: [{ label: "Hours", value: "1.2k", tone: "neon" }],
  details: { title: "The Setup", items: [{ icon: "▦", label: "Role", value: "Leader" }] },
  cards: { title: "Favorites", items: [{ title: "Sinigang", sub: "Laging tama" }] },
  socials: [{ type: "facebook", label: "Facebook", href: "https://…" }],
  tracks: [
    { src: "media/kanta.mp3", title: "Stupid Love", artist: "Salbakuta" },
    { url: "https://youtu.be/…", title: "…", artist: "…" }
  ]
}
```

No `code` field — credentials are not in the repo. Missing pieces disappear:
no banner, no banner section. No tracks, no player.

## Music

A track is either a **file** or a **link**, and both can sit in the same
playlist. Nothing to upload for a link — paste it in the editor.

| Field | What it does |
|---|---|
| `src` | mp3 / m4a / ogg in `media/`, played by the built-in player |
| `url` | YouTube, Spotify or SoundCloud — their own embed appears in the widget |

The widget swaps automatically: progress bar and volume for files, the
platform's embed for links. Play builds the embed, Stop tears it down.
Prev/next walks both kinds.

## Local development

```bash
npm install
npx vercel dev
```

`vercel dev` serves the static files **and** the API on `http://localhost:3000`,
so the editor runs in live mode against your Blob store.

Opening `index.html` straight from disk still works. The API calls fail
quietly, the editor switches to **preview mode** — no password, saves to
`localStorage`, this browser only. Preview mode is for the developer; it is
not a security boundary.

## Limits

- Profile JSON caps at 60 KB.
- Uploads: 25 MB via Blob, 3 MB via the base64 fallback.
- The session is a signed cookie, not an encrypted one. It carries only the
  member id and an expiry.

## Discord login

Members can sign in with their Discord account instead of a passphrase. The
passphrase login stays as a fallback.

1. Discord Developer Portal → your application → **OAuth2** → add the redirect
   `https://<your-domain>/api/discord-callback` (must match the env var exactly).
2. Add to Vercel environment variables:

   ```
   DISCORD_CLIENT_ID      application id
   DISCORD_CLIENT_SECRET  OAuth2 client secret
   DISCORD_REDIRECT_URI   https://<your-domain>/api/discord-callback
   DISCORD_GUILD_ID       optional - only people still in this server can sign in
   HIGHBLOOD_DISCORD_IDS  {"<discord user id>":"teban","<discord user id>":"lazy"}
   ```

3. Redeploy. Missing client id, secret or redirect keeps Discord login off and the
   button reports it. A discord id missing from `HIGHBLOOD_DISCORD_IDS` cannot sign in.

Scopes requested: `identify`, plus `guilds.members.read` only when
`DISCORD_GUILD_ID` is set. The Discord token is never stored.

## Admin

`HIGHBLOOD_ADMINS` is a comma separated list of member ids (for example `teban`)
that may edit **any** profile. It lives in the environment only: nothing in a
profile, a cookie or the browser can grant it, and removing an id there takes
effect on the next request. Admins get a profile switcher in the editor bar.
Every write route (`/api/profile`, `/api/blob-token`, `/api/upload`) goes through
the same check, so the rule is enforced in one place, `requireSession` in `lib/auth.js`.

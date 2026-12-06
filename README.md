# HIGHBLOOD

Family roster + per-member profile pages. Static front end, a few serverless
routes, Vercel Blob for profiles and Neon Postgres for visit counts. No build
step, no framework.

```
index.html        roster — members grid and search (served at /)
profile.html      profile page, served at /MemberName clean URLs
editor.html       self-serve editor, gated by Discord OAuth
api/auth.js       logout / who-am-i
api/discord-login.js  starts Discord OAuth
api/discord-callback.js  validates Discord login and starts a session
api/profile.js    GET all, GET one, POST save, DELETE reset (session required)
api/visits.js     anonymous roster/profile view counters (Neon Postgres)
api/blob-token.js direct-to-Blob upload token (session required)
api/upload.js     base64 fallback upload (session required)
lib/auth.js       signed sessions — server only
js/data.js        base roster — the file you edit by hand
```

## Deploy

1. Push this folder to a Git repo.
2. On Vercel: **New Project → import the repo**. Framework preset: **Other**.
   No build command, no output directory.
3. Create a **Blob store**: Vercel dashboard → Storage → Blob → Create.
   Connect it to the project. `BLOB_READ_WRITE_TOKEN` is added automatically.
4. Create a Neon Postgres database and add its connection string as
   `DATABASE_URL` in the Vercel project settings. The visit-counter tables are
   created automatically on the first request.
5. Create an application in the Discord Developer Portal. Under **OAuth2**,
   add `https://<your-domain>/api/discord-callback` as a redirect URI.
6. In Vercel → Settings → Environment Variables, add:

   ```
   DISCORD_CLIENT_ID       <application id>
   DISCORD_CLIENT_SECRET   <OAuth2 client secret>
   DISCORD_REDIRECT_URI    https://<your-domain>/api/discord-callback
   DISCORD_GUILD_ID        <Discord server ID>
   DISCORD_PROFILE_ROLE_IDS {"<Teban role ID>":"teban","<Lazy role ID>":"lazy"}
   DISCORD_ADMIN_ROLE_IDS  <comma-separated role IDs allowed to edit every profile>
   HIGHBLOOD_SECRET        <random 32-byte base64url secret>
   DATABASE_URL           <Neon Postgres connection string>
   ```

   Generate the session secret with Node:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

   Enable Developer Mode in Discord and copy the server and role IDs.
   `DISCORD_PROFILE_ROLE_IDS` maps each profile-specific role ID to a profile
   ID from `js/data.js`. Give each member only the role for their own profile;
   the site determines their profile from that role, so no Discord user-ID map
   is needed. A user with multiple profile roles is denied unless they also
   have the admin role. `DISCORD_ADMIN_ROLE_IDS` is a comma-separated list of
   separate roles that grant access to every profile; it does not need a profile
   role. The old singular `DISCORD_ADMIN_ROLE_ID` remains supported when the
   plural variable is unset. `HIGHBLOOD_ADMINS` remains an optional
   comma-separated list of profile IDs with admin access.

7. Redeploy. Visit `/editor.html` and choose **Mag-login gamit Discord**.

Member clean URLs are routed in `vercel.json`. When adding a member to
`js/data.js`, add a matching `/MemberName` rewrite there as well.

Discord OAuth verifies the account; the site never sees the Discord password.
The authorization-code flow checks a signed, short-lived state cookie. The
server then creates a 7-day HMAC-signed `HttpOnly`, `SameSite=Strict` session
cookie (`Secure` on Vercel). Every write endpoint checks that session against
the requested profile. The Discord access token is discarded after identity
and server/role checks. Role-based admin sessions expire after one hour so removed admin roles are
rechecked quickly. Regular profile-role sessions last up to seven days, so a
removed profile role takes effect after that session expires. There is no
password-code fallback.

No Discord bot is required for login or role checks. A bot would only be needed
for additional bot-driven features such as role syncing or server actions.

## Visit counts

The public header shows the total visits for the roster or the current profile.
Each JavaScript-enabled page load increments that page's counter. Only aggregate
counts are stored; the site does not store visitor identifiers or IP addresses.
Automated traffic may affect totals. `DATABASE_URL` must be configured for the
counters to work.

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
  id: "teban",              // URL: /Teban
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

The social `type` accepts any platform name. Known platforms use their icon;
custom names use a generic link icon.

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
To enable visit counts locally, pull or set `DATABASE_URL` in your local
environment before starting the server.

Opening `index.html` straight from disk still works. The API calls fail
quietly, the editor switches to **preview mode** — saves to
`localStorage`, this browser only. Preview mode is for the developer; it is
not a security boundary.

## Limits

- Profile JSON caps at 60 KB.
- Uploads: 25 MB via Blob, 3 MB via the base64 fallback.
- The session is a signed cookie, not an encrypted one. It carries the
  profile id, admin flag and expiry.

## Discord login

The OAuth flow requests `identify` and `guilds.members.read` to check the
member's roles in `DISCORD_GUILD_ID`. Keep the client secret and
`HIGHBLOOD_SECRET` only in Vercel's environment variables. Rotate
`HIGHBLOOD_SECRET` to invalidate all active sessions.

## Admin

`HIGHBLOOD_ADMINS` is a comma separated list of member ids (for example `teban`)
that may edit **any** profile. It lives in the environment only: nothing in a
profile, a cookie or the browser can grant it, and removing an id there takes
effect on the next request. Admins get a profile switcher in the editor bar.
Every write route (`/api/profile`, `/api/blob-token`, `/api/upload`) goes through
the same check, so the rule is enforced in one place, `requireSession` in `lib/auth.js`.

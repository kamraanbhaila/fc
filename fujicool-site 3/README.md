# Fujicool Smart Space — deployable version

This is the same app you saw as a Claude artifact, rebuilt to run on a real
website. A few things had to change, because they only worked inside
Claude.ai:

- **Storage**: `window.storage` → `src/lib/storage.js`, which calls
  `netlify/functions/kv.js` (uses Netlify Blobs — zero-config key/value
  storage, no separate database to set up).
- **The room-photo AI call**: was a direct browser call to Anthropic — now
  goes through `netlify/functions/analyze-room.js`, which holds your API
  key server-side. A browser can never safely hold that key itself.
- **The backend (leads + products) now has a real password**, checked
  server-side — see below.

Everything else (the UI, matching logic, admin panel) is unchanged.

## 1. Get an Anthropic API key (optional — skip for now if you'd rather not set up billing yet)

Create one at [console.anthropic.com](https://console.anthropic.com) when
you're ready. This is billed separately from your Claude.ai subscription —
each room-photo analysis costs a small fraction of a cent, but it's real
usage on a real key.

**You don't need this to deploy or use the site.** Without it, the photo
upload still works and everyone can still get a price — they just see "Photo
size estimate isn't available right now — just enter your room size below"
instead of an AI guess, and type the number in manually (which was always
the fallback anyway). Add `ANTHROPIC_API_KEY` in Netlify whenever you're
ready and it starts working immediately, no redeploy of the code needed —
just add the variable and trigger a redeploy (step 6 below).

## 2. Choose an admin password

Pick a password for the "Fujicool team" backend (leads + product catalog).
This isn't stored anywhere in the code — it only ever lives as an
environment variable, checked server-side. Whoever needs backend access
uses this one shared password; there's no per-person login.

## 3. Local testing (recommended before deploying)

```
npm install
npm install -g netlify-cli   # one-time
netlify dev
```

`netlify dev` runs the frontend and all three functions together on one
local address (usually `http://localhost:8888`) and picks up a `.env`
file — copy `.env.example` to `.env` and fill in both values first.

## 4. Deploy

Easiest path — push this folder to a GitHub repo, then in Netlify:
**Add new site → Import an existing project → pick the repo.** Netlify
reads `netlify.toml` automatically (build command, publish folder, and
functions are all already configured in this project).

Then, in the new site's **Site configuration → Environment variables**, add:

```
ANTHROPIC_API_KEY = sk-ant-...   (optional for now — see step 1)
ADMIN_PASSWORD    = whatever you chose above
```

Redeploy once after adding them (env vars only apply to builds that happen
after they're set).

## 5. Point your domain at it

**Site configuration → Domain management → Add a domain** — something like
`smartspace.fujicool.lk` works well. Netlify will give you a DNS record to
add wherever fujicool.lk's DNS is managed.

## How the password protection works

- The settings icon still opens the backend for anyone — but it now shows
  a login screen first. Nothing sensitive loads until that password is
  checked against `ADMIN_PASSWORD` on the server.
- A correct login issues a signed session token (valid 12 hours, stored in
  the browser tab only — closing the tab or logging out clears it).
- The real enforcement is server-side, not just a hidden screen: the two
  sensitive operations — **listing every lead**, and **writing or deleting
  a product** — are rejected by the backend itself without a valid token,
  even if someone calls the API directly. Browsing the product catalog and
  submitting the quiz (both needed by ordinary customers) stay open, since
  those don't expose anything private.
- One behavior change from the Claude-artifact version: the app no longer
  auto-populates the placeholder starter catalog into live storage on
  first visit (that write is now admin-gated, and silently seeding
  placeholder prices into a production store isn't something it should do
  unprompted anyway). Until you import your real catalog, customers will
  just see the same placeholder products for browsing — nothing is saved
  until you add real ones via the Products tab.

## Before sending this to real customers

A few smaller things worth knowing:
- Netlify Blobs caps each value at 5MB — plenty for this app's leads and
  products (photos are compressed before storing), but worth knowing if the
  catalog grows very large.
- The AI room-size guess costs a small amount per photo uploaded — normal
  and expected, just worth keeping an eye on usage if traffic is high.
- The admin password is a single shared secret, not individual logins —
  fine for a small team, but if you ever need to know *who* changed a
  price, this won't tell you that.

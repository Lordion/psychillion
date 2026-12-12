# Runbook

## First deploy

1. Push the repo to GitHub.
2. Import it into Vercel. Framework: Next.js; build `npm run build`; Node 22 or 24.
3. Set `NEXT_PUBLIC_SITE_URL` to the canonical origin (e.g. `https://psychillion.app`). Without it, Open Graph and sitemap URLs fall back to the Vercel preview URL.
4. Add the custom domain and redeploy so `metadataBase` picks up the final URL.
5. Verify after deploy:

```bash
curl -I https://<domain>/data/psychologists-pool.v6.json   # cache-control: immutable
curl -s https://<domain>/manifest.webmanifest | head
curl -sI https://<domain>/sw.js | head -3
curl -sI https://<domain>/og.png | head -3
curl -s https://<domain>/robots.txt
```

6. On a phone: install from the browser menu (Add to Home Screen), open offline once after the first load, and confirm the pool is cached.

`WIKIMEDIA_UA_CONTACT` is **only** for local seeding. Never add it to Vercel.

## Monthly re-seed

Run at 00:00 UTC (08:00 Manila) so a new pool version does not split a day's
daily between players who already played and players who have not.

```bash
# .env.local must contain WIKIMEDIA_UA_CONTACT
npm run seed            # full roster, ~20-40 min cold, ~3 min with cache
npm run verify
git add public/data src/data/pool-version.ts
git commit -m "data: pool vN"
git push                # Vercel deploys
```

Check before committing:

- QA gates pass (answers, prompts, tiers, duplicate titles).
- `proponent prompts` count and a sample of concept/Filipino prompts look right.
- `sourceCounts.droppedBlocked` matches the blocklist.
- The previous pool file stays in `public/data/` for one deploy, so a bad seed
  is rolled back by reverting one commit.

Do not delete old pool assets if you want past dailies to stay reproducible;
otherwise keep only the current and previous versions.

## Content edits

These are reviewed like copy, not regenerated:

- `scripts/data/concepts.json` — concepts, schools, notes, proponents.
- `scripts/data/local.json` — Filipino proponents and concepts, curated points.
- `scripts/data/blocklist.json` — people who satisfy the category filter but
  should not be in a psychology classroom game.
- `scripts/data/demonyms.json` — nationality adjectives.

After an edit: `npm run seed -- --version=<next>` (fast with the cache), then
`npm run verify` and commit.

## Icons and images

`npm run assets` regenerates `src/app/icon.svg`, the apple/PWA icons and
`public/og.png` from `scripts/build-assets.mjs`. Bump the `CACHE` name in
`public/sw.js` only when the shell strategy changes, not for routine deploys.

## PWA notes

- The service worker is registered in production only; `npm run dev` is
  unaffected.
- Navigations are network-first; `/_next/static`, `/data` and `/icons` are
  cache-first. A new pool version has a new filename, so stale data cannot be
  served.
- To verify offline: load the site once, install it, then go offline and open
  `/daily`.

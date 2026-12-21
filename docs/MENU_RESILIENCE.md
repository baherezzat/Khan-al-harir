# Menu loading and resilience

Everything runs in one Cloudflare Worker, `khan-al-harir` (`wrangler.jsonc`).

## How the menu reaches customers

1. **Instant first paint.** The page shows a saved menu right away: the browser's own copy from a
   previous visit, or `data/menu-quick-view.json` on a first visit.
2. **`/api/menu`** (`worker/menu.js`) answers from the last complete menu saved in KV
   (`MENU_KV`, key `menu:33:last-complete:v1`). If KV is empty it uses `data/menu-backup.json`.
   It never makes the customer wait for the source API.
3. **Background refresh.** A cron trigger every 10 minutes, and any request that finds the saved copy
   older than 5 minutes, fetches the official QR menu (`dashboard.iconapp.site`) three categories at a
   time. Only a complete menu replaces the saved copy.

The source API allows about 60 requests per minute per IP, and a full menu takes ~34 requests.
Browsers must therefore never call it directly: with a saved menu on screen, `script.js` keeps
showing it when `/api/menu` fails instead of fanning out to the source.

## Images

`/api/menu-image` resizes the QR-menu photos with Cloudflare Image Transformations (enabled on the
zone) and caches them for a year. If a resized image fails, the page falls back to the original,
then to `assets/image-fallback.svg`.

## Checks

- `https://khanalharir.online/api/menu`: the `X-Menu-Source` header is `current` for a fresh menu
  and `saved` when serving an older copy.
- `npx wrangler tail` shows live Worker logs.

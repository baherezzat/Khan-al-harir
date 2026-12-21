// Menu bundle for the website and the WhatsApp bot, served from Cloudflare.
//
// The official QR menu API needs ~35 requests for a full menu and rate-limits
// bursts (HTTP 429), so browsers must never call it directly. The Worker
// fetches it a few categories at a time, keeps the last complete copy in KV,
// and answers /api/menu instantly from that copy (stale-while-revalidate).

export const SOURCE_API = "https://dashboard.iconapp.site/api";
export const BRANCH_ID = 33;

const KV_KEY = "menu:33:last-complete:v1";
const FRESH_MS = 5 * 60 * 1000;
const LOCK_KEY = "menu:33:refresh-lock";
const CONCURRENCY = 3;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchSourceJSON(url, deadline) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(Math.min(8000, remaining))
      });
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        throw Object.assign(new Error(`Source ${response.status}`), {
          retryMs: Number.isFinite(retryAfter) ? Math.min(retryAfter * 1000, 4000) : null
        });
      }
      if (!response.ok) throw new Error(`Source ${response.status}`);
      const payload = await response.json();
      if (!payload?.status) throw new Error(payload?.msg || "Source response unsuccessful");
      return payload.data;
    } catch (error) {
      lastError = error;
      await wait(error.retryMs ?? 500 * 2 ** attempt);
    }
  }
  throw lastError || new Error("Source request timed out");
}

export function completeMenu(data) {
  return Boolean(
    data && data.failedCategoryCount === 0 && Number.isFinite(Date.parse(data.fetchedAt)) &&
    Array.isArray(data.categories) && data.categories.length &&
    data.categories.every(c => c && c.id != null && Array.isArray(c.products)) &&
    data.categories.some(c => c.products.length)
  );
}

export async function fetchMenuFromSource() {
  const deadline = Date.now() + 25000;
  const [categories, branch] = await Promise.all([
    fetchSourceJSON(`${SOURCE_API}/branches/${BRANCH_ID}/categories`, deadline),
    fetchSourceJSON(`${SOURCE_API}/branches/khan-al-harir`, deadline).catch(() => null)
  ]);
  if (!Array.isArray(categories) || !categories.length) throw new Error("No categories");

  const filled = new Array(categories.length);
  let next = 0;
  let failedCategoryCount = 0;
  async function worker() {
    while (next < categories.length) {
      const index = next++;
      const category = categories[index];
      try {
        const data = await fetchSourceJSON(`${SOURCE_API}/branches/${BRANCH_ID}/categories/${category.id}/products`, deadline);
        if (!Array.isArray(data?.products)) throw new Error("Invalid products");
        filled[index] = { ...category, products: data.products };
      } catch {
        failedCategoryCount += 1;
        filled[index] = { ...category, products: [], productsUnavailable: true };
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { categories: filled, failedCategoryCount, branch, fetchedAt: new Date().toISOString() };
}

async function readSeed(env, origin) {
  const response = await env.ASSETS.fetch(new Request(`${origin}/data/menu-backup.json`));
  if (!response.ok) throw new Error("Seed menu missing");
  return response.json();
}

async function readStored(env) {
  if (!env.MENU_KV) return null;
  try {
    return await env.MENU_KV.get(KV_KEY, { type: "json", cacheTtl: 60 });
  } catch {
    return null;
  }
}

// Refreshes the stored menu. Safe to call often: a short KV lock keeps
// concurrent requests from hammering the source API together.
export async function refreshMenu(env) {
  if (env.MENU_KV) {
    const lock = await env.MENU_KV.get(LOCK_KEY);
    if (lock && Date.now() - Number(lock) < 60000) return null;
    await env.MENU_KV.put(LOCK_KEY, String(Date.now()), { expirationTtl: 120 });
  }
  try {
    const data = await fetchMenuFromSource();
    if (!completeMenu(data)) return null;
    if (env.MENU_KV) await env.MENU_KV.put(KV_KEY, JSON.stringify(data));
    return data;
  } finally {
    if (env.MENU_KV) await env.MENU_KV.delete(LOCK_KEY).catch(() => {});
  }
}

// Returns the newest complete menu available right now, never waiting on the
// source API when a saved copy exists.
export async function getMenu(env, ctx, origin) {
  const stored = await readStored(env);
  const seed = stored ? null : await readSeed(env, origin).catch(() => null);
  const best = [stored, seed].filter(completeMenu)
    .sort((a, b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt))[0] || null;

  const age = best ? Date.now() - Date.parse(best.fetchedAt) : Infinity;
  if (best && age < FRESH_MS) return { ...best, stale: false };

  if (best) {
    ctx.waitUntil(refreshMenu(env).catch(() => {}));
    return { ...best, stale: true };
  }
  const fresh = await refreshMenu(env);
  if (fresh) return { ...fresh, stale: false };
  throw new Error("Menu unavailable");
}

export async function handleMenu(request, env, ctx) {
  const origin = new URL(request.url).origin;
  try {
    const data = await getMenu(env, ctx, origin);
    return Response.json({ status: true, data }, {
      headers: {
        "Cache-Control": "public, max-age=30, stale-while-revalidate=300",
        "X-Menu-Source": data.stale ? "saved" : "current"
      }
    });
  } catch {
    return Response.json({ status: false, message: "Official menu is temporarily unavailable" }, {
      status: 502,
      headers: { "Cache-Control": "no-store" }
    });
  }
}

import {archiveMenuImages} from "../lib/blob-images.js";
import seed from "../data/menu-backup.json" with { type: "json" };
import {createMenuService} from "../lib/menu-service.js";
import {redisMenuStore} from "../lib/menu-store.js";

const API_BASE = "https://dashboard.iconapp.site/api";
const CLOUDFLARE_ORIGINS = new Set([
  "https://khanalharir.online",
  "https://khan-al-harir.egyptfree13.workers.dev"
]);
const BRANCH_ID = 33;
const REQUEST_RETRIES = 2;

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function fetchJSON(url, deadline) {
  let lastError;
  for (let attempt = 0; attempt <= REQUEST_RETRIES; attempt += 1) {
    try {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error("Menu synchronization timed out");
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(Math.min(8000, remaining)), headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Official menu request failed (${response.status})`);
      const payload = await response.json();
      if (!payload?.status) throw new Error(payload?.msg || "Official menu response was unsuccessful");
      return payload.data;
    } catch (error) {
      lastError = error;
      if (Date.now() >= deadline) break;
      if (attempt < REQUEST_RETRIES) await wait(600 * (2 ** attempt));
    }
  }
  throw lastError || new Error("Official menu request failed");
}

export async function fetchMenuBundle() {
  const deadline = Date.now() + 12000;
  const [categories, branch] = await Promise.all([
    fetchJSON(`${API_BASE}/branches/${BRANCH_ID}/categories`, deadline),
    fetchJSON(`${API_BASE}/branches/khan-al-harir`, deadline).catch(() => null)
  ]);
  if (!Array.isArray(categories)) throw new Error("Invalid categories response");
  const completeCategories = [];
  let failedCategoryCount = 0;

  for (let offset = 0; offset < categories.length; offset += 6) {
    const batch = categories.slice(offset, offset + 6);
    const results = await Promise.allSettled(batch.map(async category => {
      const data = await fetchJSON(`${API_BASE}/branches/${BRANCH_ID}/categories/${category.id}/products`, deadline);
      if (!Array.isArray(data?.products)) throw new Error("Invalid products response");
      return { ...category, products: data.products };
    }));
    results.forEach((result, index) => {
      if (result.status === "fulfilled") completeCategories.push(result.value);
      else {
        failedCategoryCount += 1;
        completeCategories.push({ ...batch[index], products: [], productsUnavailable: true });
      }
    });
  }

  return { categories: completeCategories, failedCategoryCount, branch, fetchedAt: new Date().toISOString() };
}

const service = createMenuService({fetchSource:fetchMenuBundle, seed, store:redisMenuStore()});

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ status: false, message: "Method not allowed" });
  }

  const origin = request.headers?.origin;
  response.setHeader("Vary", "Origin");
  if (CLOUDFLARE_ORIGINS.has(origin)) response.setHeader("Access-Control-Allow-Origin", origin);
  try {
    const {waitUntil} = await import("@vercel/functions");
    // Serve a complete snapshot while the shared service checks the official menu.
    const snapshot = service.getSaved();
    waitUntil(service.get().then(async current => {
      if (process.env.BLOB_READ_WRITE_TOKEN) await archiveMenuImages(current);
    }).catch(error => console.warn("Background menu refresh failed", error)));
    const data = await snapshot;

    response.setHeader("Cache-Control", data.stale
      ? "public, max-age=0, s-maxage=15, stale-while-revalidate=30"
      : "public, max-age=10, s-maxage=60, stale-while-revalidate=30");
    response.setHeader("X-Menu-Source", data.stale ? "saved" : "current");
    return response.status(200).json({ status: true, data });
  } catch (error) {
    console.error("Official menu proxy failed", error);
    response.setHeader("Cache-Control", "no-store");
    return response.status(502).json({ status: false, message: "Official menu is temporarily unavailable" });
  }
}


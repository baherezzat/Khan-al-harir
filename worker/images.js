// Menu photos from the QR menu are 200–500 KB originals. These routes resize
// them at the Cloudflare edge (Image Transformations) and cache the result, so
// a menu card downloads ~15–40 KB instead.
//
// Image Transformations must be enabled on the zone (Dashboard → Images →
// Transformations → Enable for khanalharir.online). Until it is, cf.image is
// ignored and the original image is served, so nothing breaks.

const ALLOWED_HOSTS = new Set(["dashboard.iconapp.site"]);
const ALLOWED_WIDTHS = [240, 480, 720, 1000];
const YEAR = 365 * 24 * 60 * 60;

function sourceFrom(url) {
  try {
    const source = new URL(url.searchParams.get("src") || "");
    if (source.protocol === "https:" && ALLOWED_HOSTS.has(source.hostname)) return source;
  } catch {}
  return null;
}

function nearestWidth(value) {
  const width = Number(value) || 1000;
  return ALLOWED_WIDTHS.find(allowed => allowed >= width) || ALLOWED_WIDTHS.at(-1);
}

async function transformed(request, source, image, cacheSeconds) {
  // format: "auto" picks AVIF/WebP from the visitor's Accept header.
  const response = await fetch(source.href, {
    headers: { Accept: request.headers.get("Accept") || "image/*" },
    cf: { image, cacheEverything: true, cacheTtl: cacheSeconds }
  });
  if (!response.ok) return new Response("Image unavailable", { status: 502 });
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", `public, max-age=${cacheSeconds}, stale-while-revalidate=604800`);
  headers.delete("Set-Cookie");
  return new Response(response.body, { status: 200, headers });
}

export async function handleMenuImage(request) {
  const url = new URL(request.url);
  const source = sourceFrom(url);
  if (!source) return new Response("Unsupported image source", { status: 400 });

  const mode = url.searchParams.get("mode");
  if (mode === "original") {
    return transformed(request, source, { format: "auto", quality: 85, metadata: "none" }, YEAR);
  }
  const width = nearestWidth(url.searchParams.get("width"));
  return transformed(request, source, {
    width,
    height: Math.round(width * 0.75),
    fit: mode === "cover" ? "cover" : "pad",
    gravity: "auto",
    background: "#fbfaf5",
    format: "auto",
    quality: 80,
    sharpen: 0.5,
    metadata: "none"
  }, YEAR);
}

// WhatsApp needs a JPEG/PNG link it can download for offer images.
export async function handleOfferImage(request) {
  const source = sourceFrom(new URL(request.url));
  if (!source) return new Response("Unsupported image source", { status: 400 });
  return transformed(request, source, {
    width: 1200,
    height: 1200,
    fit: "scale-down",
    background: "#f5f3ed",
    format: "jpeg",
    quality: 86,
    metadata: "none"
  }, 7 * 24 * 60 * 60);
}

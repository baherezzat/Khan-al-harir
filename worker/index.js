// Khan Al Harir — one Cloudflare Worker for the whole site.
// Static files come from the assets binding; only /api/* runs this code.
import { handleMenu, refreshMenu } from "./menu.js";
import { handleMenuImage, handleOfferImage } from "./images.js";
import { handleWhatsApp } from "./whatsapp.js";

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (pathname === "/api/whatsapp") return handleWhatsApp(request, env, ctx);
    if (pathname.startsWith("/api/") && !isRead) {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname === "/api/menu") return handleMenu(request, env, ctx);
    if (pathname === "/api/menu-image") return handleMenuImage(request);
    if (pathname === "/api/offer-image") return handleOfferImage(request);
    if (pathname.startsWith("/api/")) return Response.json({ error: "Not found" }, { status: 404 });

    return env.ASSETS.fetch(request);
  },

  // Cron keeps the saved menu fresh even when nobody is browsing.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(refreshMenu(env));
  }
};

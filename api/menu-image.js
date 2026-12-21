import sharp from "sharp";
import {imageArchive} from "../lib/blob-images.js";

const ALLOWED_IMAGE_HOSTS = new Set(["dashboard.iconapp.site"]);
const OUTPUT_WIDTH = 1000;
const OUTPUT_HEIGHT = 750;
const THUMBNAIL_WIDTHS = new Set([240, 480, 720]);

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const source = new URL(String(request.query?.src || ""));
    const fitMode = request.query?.mode === "cover" ? "cover" : "contain";
    if (source.protocol !== "https:" || !ALLOWED_IMAGE_HOSTS.has(source.hostname)) {
      response.status(400).json({ error: "Unsupported image source" });
      return;
    }

    const original = await imageArchive.load(source.href);
    const sourceBuffer = original.bytes;
    response.setHeader("X-Image-Source", original.origin);
    if (request.query?.mode === "original") {
      response.setHeader("Content-Type", original.contentType);
      response.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
      return response.status(200).send(sourceBuffer);
    }

    const requestedWidth = Number(request.query?.width);
    const thumbnail = fitMode === "cover" && THUMBNAIL_WIDTHS.has(requestedWidth);
    const width = thumbnail ? requestedWidth : OUTPUT_WIDTH;
    const height = thumbnail ? width * 3 / 4 : OUTPUT_HEIGHT;
    const image = await sharp(sourceBuffer)
      .rotate()
      .resize({
        width,
        height,
        fit: fitMode,
        position: fitMode === "cover" ? sharp.strategy.attention : "centre",
        background: "#fbfaf5",
        kernel: sharp.kernel.lanczos3,
        withoutEnlargement: false
      })
      .sharpen({ sigma: 0.7, m1: 0.6, m2: 0.25 })
      .webp({ quality: thumbnail ? 72 : 91, effort: thumbnail ? 3 : 4, smartSubsample: true })
      .toBuffer();

    response.setHeader("Content-Type", "image/webp");
    response.setHeader("Cache-Control", "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800");
    response.status(200).send(image);
  } catch (error) {
    console.error("Menu image enhancement failed", error);
    response.status(502).json({ error: "Could not prepare menu image" });
  }
}


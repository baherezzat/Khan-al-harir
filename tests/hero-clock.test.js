import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const script = readFileSync(new URL("../script.js", import.meta.url), "utf8");

test("hero includes a compact live Cairo clock with responsive styling", () => {
  assert.match(html, /id="heroLiveClock"[^>]*role="timer"/);
  assert.match(html, /id="heroLiveDate"/);
  assert.match(html, /id="heroLiveTime"/);
  assert.match(css, /\.hero-live-clock\s*\{/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
});

test("clock uses Cairo timezone and follows the active Arabic or English language", () => {
  assert.match(script, /function updateHeroClock\(now = new Date\(\)\)/);
  assert.match(script, /timeZone:\s*"Africa\/Cairo"/);
  assert.match(script, /currentLanguage === "ar"/);
  assert.match(script, /setInterval\(updateHeroClock, 1000\)/);
  assert.match(script, /translateStaticContent\(currentLanguage\);\s*updateHeroClock\(\);/);
});

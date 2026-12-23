import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = readFileSync(new URL("../script.js", import.meta.url), "utf8");

function table(name) {
  const start = script.indexOf(`const ${name} = new Map(Object.entries(`);
  const open = script.indexOf("{", start);
  const close = script.indexOf("}));", open);
  return Object.entries(Function(`return ${script.slice(open, close + 1)}`)());
}

const escapeHtml = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

test("the page is Arabic before any script runs", () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /<title>خان الحرير \| مطعم سوري في القاهرة الجديدة<\/title>/);
  assert.match(html, /<h1[^>]*>\s*نكهات أصيلة/);
});

test("photos that wait for the cover photo are all released by the script", () => {
  const waiting = html.match(/data-after-hero-src="assets\/[^"]+"/g) || [];
  assert.equal(waiting.length, 4);
  assert.match(script, /querySelectorAll\("img\[data-after-hero-src\]"\)/);
});

test("no translatable static text is left in English in index.html", () => {
  const body = html.slice(html.indexOf("<body"));
  const english = table("staticTextAr")
    .map(([en]) => en)
    .filter(en => new RegExp(`>\\s*${escapeHtml(en).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*<`).test(body));
  assert.deepEqual(english, []);
});

test("Arabic labels keep their English for the language switch", () => {
  for (const [en, ar] of table("attributeTextAr")) {
    if (!html.includes(`aria-label="${ar}"`)) continue;
    assert.ok(html.includes(`data-i18n-aria-label="${en}"`), en);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHmac} from "node:crypto";
import vm from "node:vm";
import worker from "../worker/index.js";
import {websiteOrderNumber, orderReceivedReply} from "../worker/whatsapp.js";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const buildCode = source.slice(source.indexOf("function buildWhatsAppMessage("), source.indexOf("function confirmOrder("));

function websiteOrderMessage(orderNumber, fulfilment = "pickup") {
  const data = {name: "أحمد", phone: "01012345678", fulfilment, branch: "Banafseg, First Settlement",
    pickupTime: "As soon as possible", payment: "Cash", area: "القاهرة", street: "شارع النصر", orderNote: ""};
  const ctx = {customerData: () => data, cart: [{arabic: "شاورما", name: "Shawarma", quantity: 2, unitPrice: 100, note: "", selections: []}], cartSubtotal: () => 200};
  return vm.runInNewContext(`${buildCode};buildWhatsAppMessage(${JSON.stringify(orderNumber)})`, ctx);
}

test("orders sent from the website are recognised with their order number", () => {
  for (const fulfilment of ["pickup", "delivery"]) {
    assert.equal(websiteOrderNumber(websiteOrderMessage("K7PX2M9QAD", fulfilment)), "K7PX2M9QAD");
  }
});

test("ordinary customer questions are not mistaken for orders", () => {
  for (const text of ["عاوز اعمل طلب جديد", "بكام عرض البرجر؟", "Hi", "طلب جديد", "ممكن اعرف طلب جديد #", ""]) {
    assert.equal(websiteOrderNumber(text), null, text);
  }
});

test("the order receipt names the order and never claims it is confirmed", () => {
  const reply = orderReceivedReply("K7PX2M9QAD");
  assert.ok(reply.includes("#K7PX2M9QAD"));
  assert.ok(reply.includes("19443"));
  assert.doesNotMatch(reply, /تم تأكيد|confirmed/);
});

test("a website order gets only the receipt: no menu lookup, AI answer or offer images", async () => {
  const appSecret = "test-app-secret";
  const env = {
    WHATSAPP_APP_SECRET: appSecret, WHATSAPP_ACCESS_TOKEN: "test-token", WHATSAPP_PHONE_NUMBER_ID: "123",
    WHATSAPP_GRAPH_API_VERSION: "v23.0", WHATSAPP_VERIFY_TOKEN: "verify", OPENAI_API_KEY: "test-openai",
    MENU_KV: {get: async () => { throw new Error("menu must not be loaded for an order"); }},
    ASSETS: {fetch: async () => { throw new Error("menu must not be loaded for an order"); }}
  };
  const body = JSON.stringify({entry: [{changes: [{value: {messages: [{
    from: "201012345678", type: "text", text: {body: websiteOrderMessage("K7PX2M9QAD")}
  }]}}]}]});
  const signature = `sha256=${createHmac("sha256", appSecret).update(body).digest("hex")}`;
  const sent = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.match(String(url), /graph\.facebook\.com\/v23\.0\/123\/messages$/, "only WhatsApp is called");
    sent.push(JSON.parse(options.body));
    return new Response("{}", {status: 200});
  };
  try {
    const response = await worker.fetch(new Request("https://khanalharir.online/api/whatsapp", {
      method: "POST", body, headers: {"x-hub-signature-256": signature, "Content-Type": "application/json"}
    }), env, {waitUntil() {}});
    assert.equal(response.status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, "201012345678");
    assert.equal(sent[0].type, "text");
    assert.equal(sent[0].text.body, orderReceivedReply("K7PX2M9QAD"));
  } finally {
    global.fetch = originalFetch;
  }
});

test("webhook rejects messages without a valid Meta signature", async () => {
  const response = await worker.fetch(new Request("https://khanalharir.online/api/whatsapp", {
    method: "POST", body: "{}", headers: {"x-hub-signature-256": "sha256=forged"}
  }), {WHATSAPP_APP_SECRET: "test-app-secret"}, {waitUntil() {}});
  assert.equal(response.status, 401);
});

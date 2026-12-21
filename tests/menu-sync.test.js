import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import worker from "../worker/index.js";
import {fetchMenuFromSource as fetchMenuBundle} from "../worker/menu.js";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const signatureCode = source.slice(source.indexOf("function officialMenuSignature("), source.indexOf("function updateMenuSourceMessage("));
const signature = (items, categories) => vm.runInNewContext(signatureCode + "; officialMenuSignature(items, categories)", {items, categories});
const item = {id:"1",name:"Chicken",arabic:"دجاج",price:100,priceOptions:[],customizationGroups:[]};
const categories = [{id:"grills",label:"Grills",ar:"مشاوي"}];
test("refresh detects changed prices, names, additions, removals and new categories", () => {
  const baseline = signature([item], categories);
  for (const changed of [{...item,price:120},{...item,name:"New name"},{...item,descriptionAr:"وصف جديد"}]) {
    assert.notEqual(signature([changed], categories), baseline);
  }
  assert.notEqual(signature([item,{...item,id:"2"}], categories), baseline);
  assert.notEqual(signature([], categories), baseline);
  assert.notEqual(signature([item],[...categories,{id:"new",label:"New"}]),baseline);
  assert.notEqual(signature([item],[{...categories[0],ar:"قسم جديد"}]),baseline);
});

// loadOfficialMenu plus the helper defined just before it.
const loaderCode = source.slice(source.indexOf("function showMenuSnapshot("), source.indexOf("function refreshOfficialMenuIfStale("));
test("proxy discovers new source categories and returns their current products automatically", async () => {
  const original = global.fetch;
  let generation = 0;
  const fetched = [];
  global.fetch = async (url, options) => {
    fetched.push(url);
    assert.ok(options.signal);
    const data = url.endsWith("/categories")
      ? [{id:1}, ...(generation ? [{id:2}] : [])]
      : url.endsWith("khan-al-harir") ? {id:33}
      : {products:[{id:url.includes("/2/") ? 20 : 10,price:generation ? 150 : 100}]};
    return {ok:true,json:async()=>({status:true,data})};
  };
  try {
    const first={body:{data:await fetchMenuBundle()}};
    generation=1;
    const second={body:{data:await fetchMenuBundle()}};
    assert.equal(first.body.data.categories[0].products[0].price,100);
    assert.equal(second.body.data.categories.length,2);
    assert.equal(second.body.data.categories[0].products[0].price,150);
    assert.ok(fetched.some(url=>url.includes("/categories/2/products")));

  } finally {global.fetch=original;}
});
test("malformed product data is marked unavailable and never cached as an empty menu", async () => {
  const original=global.fetch;
  global.fetch=async url=>({ok:true,json:async()=>({status:true,data:
    url.endsWith("/categories") ? [{id:1}] : {id:33}})});
  try {
    const result={body:{data:await fetchMenuBundle()}};
    assert.equal(result.body.data.failedCategoryCount,1);
    assert.equal(result.body.data.categories[0].productsUnavailable,true);
  } finally {global.fetch=original;}
});
test("partial updates preserve the displayed menu and enable the retry notice", async () => {
  let applied=false;
  const globals={
    menuRefreshInFlight:false,menuSource:{apiBase:"test",branchId:33},
    lastMenuRefreshAt:0,menuItems:[item],menuSyncUnavailable:false,
    readOfficialMenuCache:()=>null,fetchOfficialMenuBundle:async()=>({
      categories:[{id:1,title:{en:"Grills"},productsUnavailable:true}]}),
    applyOfficialBranchInfo(){}, categorySlug:()=> "grills",
    failedCategoryCount:0, applyOfficialMenu(){applied=true;},
    updateMenuSourceMessage(){},console:{warn(){},error(){}}
  };
  await vm.runInNewContext(loaderCode + "; loadOfficialMenu()",globals);
  assert.equal(applied,false);
  assert.equal(globals.menuItems[0],item);
  assert.equal(globals.menuSyncUnavailable,true);
  assert.equal(globals.menuRefreshInFlight,false);
});
test("menu API rejects non-GET requests", async () => {
  const result = await worker.fetch(new Request("https://khanalharir.online/api/menu", {method:"POST"}), {}, {});
  assert.equal(result.status,405);
});

test("a first visit renders the latest complete server copy during a source outage", async () => {
  const seed = {
    fetchedAt: "2026-11-25T10:00:00Z", failedCategoryCount: 0,
    categories: [{id: 1, title: {en: "Grills"}, products: [{id: 1, title: {en: "Chicken"}, price: 100}]}]
  };
  const saved = structuredClone(seed);
  saved.fetchedAt = "2026-11-30T10:00:00Z";
  saved.categories[0].products[0].price = 150;
  const env = {
    MENU_KV: {get: async key => key.includes("lock") ? null : saved, put: async () => {}, delete: async () => {}},
    ASSETS: {fetch: async () => Response.json(seed)}
  };
  const background = [];
  const ctx = {waitUntil: promise => background.push(promise)};
  const originalFetch = global.fetch;
  global.fetch = async () => { throw new Error("IconApp unavailable"); };
  try {
    const calls = [];
    let rendered = false;
    const globals = {
      menuSource: {apiBase: "https://dashboard.iconapp.site/api", branchId: 33},
      menuRefreshInFlight: false, lastMenuRefreshAt: 0, menuItems: [], menuSyncUnavailable: false,
      failedCategoryCount: 0, lastMenuSignature: "", officialBranchInfo: null, readOfficialMenuCache: () => null,
      fetchJSON: async url => {
        calls.push(url);
        const response = await worker.fetch(new Request(`https://khanalharir.online${url}`), env, ctx);
        return (await response.json()).data;
      },
      applyOfficialBranchInfo() {}, categorySlug: () => "grills",
      productToMenuItem: product => product, officialMenuSignature: JSON.stringify,
      applyOfficialMenu(_categories, items) { globals.menuItems = items; },
      writeOfficialMenuCache() {}, updateMenuSourceMessage() {},
      renderMenu() { rendered = true; }
    };
    const config = source.slice(source.indexOf("const menuServiceOrigin"), source.indexOf("let menuCategories"));
    const request = source.slice(source.indexOf("async function fetchOfficialMenuBundle("), source.indexOf("const dayLabels"));
    await vm.runInNewContext(config + request + loaderCode + "; loadOfficialMenu()", globals);
    await Promise.allSettled(background);
    assert.deepEqual(calls, ["/api/menu"], "the browser only asks the same-origin Worker");
    assert.equal(globals.menuItems[0].price, 150, "the newer saved copy beats the bundled backup");
    assert.equal(globals.menuSyncUnavailable, true);
    assert.equal(rendered, true);
  } finally {
    global.fetch = originalFetch;
  }
});

test("a refresh already running still shows the saved menu immediately", async () => {
  let shown=null;
  const snapshot={categories:[{id:"grills"}],items:[item],branch:null,isQuickSnapshot:true};
  const globals={menuRefreshInFlight:true,menuItems:[],menuSyncUnavailable:false,
    applyOfficialMenu(categories,items){shown=items;globals.menuItems=items;},
    applyOfficialBranchInfo(){},updateMenuSourceMessage(){},renderMenu(){}};
  await vm.runInNewContext(loaderCode + "; loadOfficialMenu({initialSnapshot:snapshot})",{...globals,snapshot});
  assert.deepEqual(shown,[item]);
});

test('old server backup cannot replace a newer browser menu',async()=>{
 const code=loaderCode;
 let applied=false;
 const context={menuRefreshInFlight:false,menuSource:{apiBase:'source',branchId:33},lastMenuRefreshAt:0,menuItems:[{id:1}],readOfficialMenuCache:()=>({savedAt:200000,sourceFetchedAt:'2026-11-25T10:00:00.000Z'}),fetchOfficialMenuBundle:async()=>({stale:true,fetchedAt:'2026-11-24T10:00:00.000Z'}),applyOfficialMenu(){applied=true;},menuSyncUnavailable:false,updateMenuSourceMessage(){},console:{warn(){},error(){}}};
 await vm.runInNewContext(code+';loadOfficialMenu()',context);
 assert.equal(applied,false);assert.equal(context.menuSyncUnavailable,true);assert.equal(context.menuRefreshInFlight,false);
});

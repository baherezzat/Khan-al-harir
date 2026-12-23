import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source = readFileSync(new URL('../script.js', import.meta.url), 'utf8');
test('search finds Arabic and English dishes outside the selected category; clearing restores the complete menu', () => {
 const ctx={state:{category:'offers',query:''},menuItems:[{name:'Offer',arabic:'عرض',category:'offers'},{name:'Lentil Soup',arabic:'شوربة عدس',category:'soup'}],arabicMenuDescriptions:{},categoryLabels:{},categoryLabelsAr:{}};
 vm.createContext(ctx);
 vm.runInContext(source.slice(source.indexOf('function normalizeText('),source.indexOf('function priceDetails(')),ctx);
 assert.equal(vm.runInContext('filteredItems().length',ctx),2);
 for(const query of ['عدس','LENTIL']) {ctx.state.query=query;assert.equal(vm.runInContext('filteredItems()[0].category',ctx),'soup');}
 ctx.state.query='';assert.equal(vm.runInContext('filteredItems().length',ctx),2);
});

test('clicking a category scrolls to its section below the fixed bars without removing dishes', () => {
 const calls=[];
 const sections=['offers','soup'].map((id,i)=>({dataset:{menuCategory:id},getBoundingClientRect:()=>({top:500+i*1000})}));
 const ctx={state:{query:''},menuSearch:{value:''},menuGrid:{querySelectorAll:()=>sections},setActiveMenuCategory:id=>calls.push(id),renderMenu:()=>{throw Error('must not rerender dishes')},drawMenuThrough:id=>calls.push('draw '+id),siteHeader:{getBoundingClientRect:()=>({height:100})},document:{querySelector:()=>({getBoundingClientRect:()=>({height:70})})},window:{scrollY:200,scrollTo:arg=>calls.push(arg)},prefersReducedMotion:{matches:false}};
 vm.runInNewContext(source.slice(source.indexOf('function chooseCategory('),source.indexOf('categoryFilters.addEventListener("click"'))+';chooseCategory("soup",true);',ctx);
 assert.equal(calls[0],'draw soup');assert.equal(calls[1],'soup');assert.equal(calls[2].top,1518);assert.equal(calls[2].behavior,'smooth');
});
test('ordinary scrolling only updates the active category and never moves the page', () => {
 const calls=[];
 const ctx={state:{query:''},menuGrid:{hidden:false,querySelectorAll:()=>[{dataset:{menuCategory:'offers'},getBoundingClientRect:()=>({top:-1000})},{dataset:{menuCategory:'soup'},getBoundingClientRect:()=>({top:185})}]},siteHeader:{getBoundingClientRect:()=>({height:100})},document:{querySelector:()=>({getBoundingClientRect:()=>({height:70})})},setActiveMenuCategory:id=>calls.push(id)};
 vm.runInNewContext(source.slice(source.indexOf('function updateActiveMenuCategory('),source.indexOf('function setActiveMenuCategory('))+';updateActiveMenuCategory();',ctx);
 assert.deepEqual(calls,['soup']);
});
function renderWith(items,drawn=[]) {
 const ctx={EAGER_DISHES:8,pendingMenuSections:new Map(),drawnMenuCategories:new Set(drawn),watchPendingMenuSections(){},state:{query:''},menuCategories:[{id:'offers'},{id:'soup'},{id:'empty'}],filteredItems:()=>items,menuGrid:{},emptyState:{},menuLoadState:'loaded',clearSearch:{},menuCount:{},showMore:{},currentLanguage:'en',document:{getElementById:()=>({})},renderCategories(){},requestAnimationFrame(){},updateActiveMenuCategory(){},escapeHTML:x=>x,currentCategoryLabel:x=>x,menuCard:item=>'<article>'+item.id+'</article>'};
 vm.runInNewContext(source.slice(source.indexOf('function renderMenu('),source.indexOf('// Category buttons navigate'))+';renderMenu();',ctx);
 return ctx;
}
const offers=Array.from({length:8},(_,i)=>({id:'offer'+i,category:'offers'}));
const soups=[{id:'two',category:'soup'},{id:'three',category:'soup'}];
test('sections past the first dishes wait to be drawn but keep their heading and place', () => {
 const ctx=renderWith([...offers,...soups]);
 assert.equal((ctx.menuGrid.innerHTML.match(/<article>/g)||[]).length,8);
 assert.equal((ctx.menuGrid.innerHTML.match(/data-menu-category=/g)||[]).length,2);
 assert.match(ctx.menuGrid.innerHTML,/menu-grid is-pending" style="--dishes: 2"/);
 assert.equal(ctx.pendingMenuSections.get('soup').length,2);
});
test('a section already drawn stays drawn when the menu re-renders', () => {
 const ctx=renderWith([...offers,...soups],['soup']);
 assert.equal((ctx.menuGrid.innerHTML.match(/<article>/g)||[]).length,10);
 assert.equal(ctx.pendingMenuSections.size,0);
});
test('all dishes render once under their own category headings', () => {
 const ctx=renderWith([{id:'one',category:'offers'},...soups]);
 assert.equal((ctx.menuGrid.innerHTML.match(/<article>/g)||[]).length,3);
 assert.equal((ctx.menuGrid.innerHTML.match(/data-menu-category=/g)||[]).length,2);
 assert.equal(ctx.showMore.hidden,true);
});

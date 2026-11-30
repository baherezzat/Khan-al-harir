import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../script.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function buildWhatsAppMessage('),source.indexOf('function confirmOrder('));
test('WhatsApp uses Arabic even with English UI, including payment, branch, extras and pickup options',()=>{
 for(const language of ['ar','en']) for(const payment of ['Cash','Card on collection']) for(const pickupTime of ['As soon as possible','In 30 minutes','In 45 minutes','In 60 minutes','2026-12-01 15:00 (Cairo time — subject to restaurant confirmation)']) {
 const data={name:'أحمد',phone:'01012345678',fulfilment:'pickup',branch:'Banafseg, First Settlement',pickupTime,payment,orderNote:'بدون ملح'};
 const ctx={currentLanguage:language,customerData:()=>data,cart:[{arabic:'شاورما',name:'Shawarma',quantity:2,unitPrice:100,note:'بدون بصل',selections:[{labelAr:'جبنة',label:'Cheese'}]}],cartSubtotal:()=>200};
 const message=vm.runInNewContext(code+';buildWhatsAppMessage("1234567890")',ctx);
 assert.doesNotMatch(message,/[A-Za-z]/);
 assert.ok(message.includes(payment==='Cash'?'وسيلة الدفع: نقدًا':'وسيلة الدفع: فيزا'));
 assert.ok(message.includes('شاورما (جبنة)'));assert.ok(message.includes('البنفسج، التجمع الأول'));
 if(pickupTime.startsWith('In '))assert.ok(message.includes('بعد '+pickupTime.split(' ')[1]+' دقيقة'));
 assert.equal(ctx.currentLanguage,language);
 }
});
test('delivery message retains customer-entered text and links exactly',()=>{
 const ctx={customerData:()=>({name:'Ahmed',phone:'01012345678',fulfilment:'delivery',payment:'Cash',pickupTime:'As soon as possible',area:'القاهرة',street:'شارع النصر',floor:'2',apartment:'3',map:'https://maps.google.com/test',orderNote:'No onions'}),cart:[],cartSubtotal:()=>0};
 const message=vm.runInNewContext(code+';buildWhatsAppMessage("ABC1234567")',ctx);
 for(const text of ['Ahmed','No onions','https://maps.google.com/test','الدور 2','شقة 3','وسيلة الدفع: نقدًا'])assert.ok(message.includes(text));
});

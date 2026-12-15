import assert from "node:assert/strict";
import {payment,price,trade,registerShop} from "../scripts/shops.mjs";
const gm={isGM:true,id:"gm"};
globalThis.game={user:gm,users:{activeGM:gm},time:{worldTime:0}};
globalThis.foundry={utils:{escapeHTML:String}};
let serial=0;
function actor(id){
 const items=[],flags={};
 items.get=id=>items.find(i=>i.id===id);
 return {id,name:id,items,flags,type:"character",getFlag:(_,k)=>flags[k],
 system:{resources:{coins:{pp:0,gp:0,ep:0,sp:0,cp:0},clothed:false,hitPoints:{value:5,max:20}},training:{}},
 async update(p){for(const [k,v] of Object.entries(p))if(k.startsWith("flags."))flags[k.split(".").at(-1)]=v;else this.system.resources.hitPoints.value=v},
 async createEmbeddedDocuments(_,data){return data.map(d=>{
  const i={...structuredClone(d),id:String(++serial),toObject(){return structuredClone({name:this.name,type:this.type,system:this.system,flags:this.flags})},
   async update(p){this.system.quantity=p["system.quantity"]},async delete(){items.splice(items.indexOf(i),1)}};
  items.push(i);return i;
 })},
 async deleteEmbeddedDocuments(_,ids){const old=ids.map(items.get);for(const i of old)await i.delete();return old},
 async updateEmbeddedDocuments(_,patches){for(const p of patches)await items.get(p._id).update(p)}
 };
}
const v=actor("vault"),a=actor("a"),b=actor("b"),all=[v,a,b],balance=x=>x.system.resources.coins;
v.type="npc";
const update=async patches=>patches.map(p=>{
 const x=all.find(i=>i.id===p._id);
 for(const [k,n] of Object.entries(p))if(k!=="_id")balance(x)[k.split(".").at(-1)]=n;
 return x;
});
globalThis.CONFIG={Actor:{documentClass:{updateDocuments:update}}};
const pc={id:"player",active:true,name:"Player"};
gm.active=true;game.user=gm;game.actors={get:id=>all.find(x=>x.id===id)};
a.testUserPermission=u=>u===pc;
a.system.abilities={charisma:{value:12,temporary:0}};
let approval=false,accept=true,asks=0,die=12,shops=[];
game.settings={get:(ns,k)=>k==="shops"?shops:approval,set:(ns,k,s)=>{shops=s}};
foundry.applications={api:{DialogV2:{confirm:async()=>{asks++;return accept}}}};
globalThis.Roll=class{async evaluate(){return {total:die}}};
const total=p=>p.pp*500+p.gp*100+p.ep*50+p.sp*10+p.cp;
balance(a).gp=10;balance(v).gp=5;
for(let n=1;n<=1234;n++){
 const [l,r]=payment({pp:2,gp:1,ep:2,sp:3,cp:4},balance(v),n);
 assert.equal(total(l),1234-n);assert.equal(total(r),500+n);
}
assert.throws(()=>payment(balance(a),balance(v),1001),/Insufficient/);
assert.equal(price(100,100,2,"buy",true),180);
assert.equal(price(100,50,2,"sell",true),110);
assert.throws(()=>price(100,100,-1,"buy"));
const [i]=await v.createEmbeddedDocuments("Item",[{type:"equipment",name:"Rope",system:{quantity:3,price:100}}]);
const s={id:v.id,name:"Bazaar",version:"1",ask:100,bid:50,haggle:true,stock:[{id:i.id,name:i.name,type:i.type,quantity:3,cp:100}]};
shops=[s];
const req={shop:v.id,pc:a.id,item:i.id,n:2,total:200,name:i.name,side:"buy",version:"1",haggle:true};
const buy=(p={})=>trade({...req,...p},pc);
await assert.rejects(trade(req,{id:"other",active:true}),/unavailable/);
await assert.rejects(buy({total:1}),/changed/);
await assert.rejects(buy({version:"0"}),/Terms/);
await assert.rejects(buy({n:4}),/stock/);
await assert.rejects(buy({item:"missing"}),/stock/);
approval=true;accept=false;assert.match(await buy(),/Declined/);
assert.equal(total(balance(a)),1000);assert.equal(i.system.quantity,3);
approval=false;accept=true;
const results=await Promise.allSettled([buy(),buy()]);
assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
const receipt=results.find(r=>r.status==="fulfilled").value;
assert.match(receipt,/Bought 2 x Rope/);
assert.match(receipt,/Paid 2 gp \/ Change 2 sp/);
assert.match(receipt,/Total deducted 1.80 gp/);
assert.match(receipt,/Wallet 10.00 gp -> 8.20 gp/);
assert.equal(shops[0].stock[0].quantity,1);
assert.equal(total(balance(a)),820);assert.equal(total(balance(v)),680);
assert.equal(a.items[0].system.quantity,2);
die=20;
await buy({side:"sell",n:1,total:50,item:a.items[0].id});
assert.equal(asks,2);
assert.equal(total(balance(a)),870);assert.equal(total(balance(v)),630);
assert.equal(a.items[0].system.quantity,1);
const create=a.createEmbeddedDocuments;
a.createEmbeddedDocuments=async()=>[];
await assert.rejects(buy({n:1,total:100}),/cancelled/);
assert.equal(total(balance(a)),870);assert.equal(total(balance(v)),630);
assert.equal(v.items.get(i.id).system.quantity,1);
a.createEmbeddedDocuments=create;
let handle;
const messages=[];
globalThis.Hooks={on:(name,fn)=>{if(name==="createChatMessage")handle=fn}};
globalThis.ChatMessage={create:m=>messages.push(m)};
game.settings.register=()=>{};
registerShop();
const request={author:pc,getFlag:()=>({...req,n:1,total:100})};
await handle(request,null,pc.id);
assert.deepEqual(messages[0].whisper,[gm.id,pc.id]);
assert.match(messages[0].content,/Bought 1 x Rope<br>Paid 1 gp<br>Total deducted 1.00 gp/);
assert.match(messages[0].content,/Wallet 8.70 gp -> 7.70 gp/);
assert.equal(shops[0].stock.length,0);
await handle(request,null,pc.id);
assert.doesNotMatch(messages[1].content,/Purchase completed|Total deducted/);
assert.equal(total(balance(a)),770);
assert.equal(v.items.get(i.id),undefined);
assert.equal(total(balance(a))+total(balance(v)),1500);
console.log("Shop permissions, prices, change, concurrent purchase, approval, bargaining and rollback OK");

import assert from "node:assert/strict";
import {coinPlan,coins,transferable,moveItem,water,countWater,lootHTML} from "../scripts/loot.mjs";
import {applyParty,supplies} from "../scripts/party.mjs";
import {settle} from "../scripts/calendar.mjs";
import {inventory} from "../scripts/load.mjs";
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
assert.match(lootHTML([{actor:a}]),/Distribute coins/);
const award={pp:1,gp:101,ep:5,sp:2,cp:11};
await coins(null,[v],award);
await coins(v,[a,b],award);
assert.deepEqual(balance(v),{pp:1,gp:1,ep:1,sp:0,cp:1});
assert.deepEqual(balance(a),balance(b));
for(const k of Object.keys(award))assert.equal(all.reduce((n,x)=>n+balance(x)[k],0),award[k]);
await coins(a,[v],{gp:10});
await coins(v,[],{gp:1});
assert.equal(balance(v).gp,10);
for(const n of [-1,0,1.5,NaN,11])assert.throws(()=>coinPlan(v,[a],{gp:n}));
assert.throws(()=>coinPlan(v,[a,a],{gp:2}));
let fail=true;
CONFIG.Actor.documentClass.updateDocuments=async p=>{if(fail){fail=false;return update(p.slice(0,1))}return update(p)};
await assert.rejects(coins(v,[a,b],{gp:8}));
assert.equal(balance(v).gp,10);
const [i]=await v.createEmbeddedDocuments("Item",[{...water,system:{...water.system,quantity:7},flags:{custom:1}}]);
const broken=actor("broken");broken.createEmbeddedDocuments=async()=>{throw Error("refused")};
await assert.rejects(moveItem(v,[a,broken],i.id,4),/refused/);
assert.equal(a.items.length,0);assert.equal(countWater(v),7);
await moveItem(v,[a,b],i.id,7);
assert.equal(countWater(a),3);assert.equal(countWater(v),1);
assert.equal(a.items[0].flags.custom,1);
assert.equal(inventory(a).carried,12);
await moveItem(v,[b],i.id,1);
assert.equal(v.items.length,0);assert.equal(countWater(b),4);
const [bag,inside]=await b.createEmbeddedDocuments("Item",[{type:"equipment",system:{quantity:1,capacity:10,ground:true}},{...water}]);
inside.system.bag=bag.id;
assert.equal(countWater(b),4);
bag.system.ground=false;assert.equal(transferable(b,bag),false);
assert.equal(countWater(b),5);inside.system.equipped=true;assert.equal(transferable(b,inside),false);
assert.equal(supplies(a),0);
a.flags.waterSince=0;game.time.worldTime=10;
await applyParty(a,"drink");
assert.equal(a.flags.waterSince,10);
assert.equal(countWater(a),2);
a.flags.recovery={since:10,mode:"rest",healer:"",streak:0,hungry:false};
await settle(a,10+86400*3,()=>[],all);
assert.equal(countWater(a),0);assert.equal(a.system.resources.hitPoints.value,7);
await settle(a,10+86400*3,()=>[],all);
assert.equal(a.system.resources.hitPoints.value,7);
game.user={isGM:false};
await assert.rejects(coins(v,[b],{gp:1}),/GM/);
await assert.rejects(moveItem(b,[a],b.items[0].id,1),/GM/);
console.log("Loot: coin conservation, split, remainder, deposits, spending, rollback, stack transfer, water, weight, recovery, permissions OK");

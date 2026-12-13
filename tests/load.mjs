import assert from "node:assert/strict";
import {strength} from "../scripts/abilities.mjs";
import {inventory,rating,loadView,relocate,prepareLoad,registerLoad,validateStack,containers} from "../scripts/load.mjs";
const hooks={},hudBadge={dataset:{},isConnected:true};
globalThis.Hooks={on:(k,f)=>hooks[k]=f};
globalThis.document={createElement:()=>hudBadge};
globalThis.game={settings:{register:()=>{},get:(_,key)=>key==="coinWeight"?50:"specific"}};
globalThis.foundry={applications:{api:{HandlebarsApplicationMixin:()=>class{}},sheets:{}}};
const {equipmentAC,worn}=await import("../scripts/items.mjs");
const rate=(n,wt,b=12,mode)=>rating(strength(n),b,wt,wt,mode);
assert.equal(containers.length,11);
assert.equal(rate(17,140).mv,7);
assert.equal(rate(17,145).mv,7);
assert.equal(rate(17,145.01).mv,6);
assert.equal(rate(17,145,6).mv,3);
assert.equal(rate(10,110).mv,1);
assert.equal(rate(10,110.01).mv,0);
assert.equal(rate(10,40).tier,0);
assert.equal(rate(10,40.02).tier,1);
for(const [wt,mv,hit,ac] of [[40,12,0,0],[58,8,0,0],[76,6,-1,0],[96,4,-2,1],[110,1,-4,3]]){
 const v=rate(10,wt,12,"basic");
 assert.deepEqual([v.mv,v.hit,v.ac],[mv,hit,ac]);
}
for(let n=1;n<=25;n++)for(const b of [6,12]){
 let prior=b;
 for(let w=0;w<=strength(n).press+1;w++){
  const r=rate(n,w,b);
  assert.ok(r.mv<=prior&&r.mv>=0&&Number.isInteger(r.mv));
  prior=r.mv;
 }
}
const items=[];
items.get=id=>items.find(i=>i.id===id);
const a={items,isOwner:true,type:"character",effects:[],system:{_source:{resources:{movement:12}},resources:{movement:12,coins:{gp:25,sp:25}},identity:{className:"Fighter",race:"Human"},training:{},combat:{armorClass:10},abilities:{strength:{value:10,temporary:0}}}};
a.toObject=()=>({system:a.system});
function add(id,weight,more={},type="equipment"){
 const item={id,parent:a,name:id,type,system:{quantity:1,weight,...more},async update(change){
  for(const [k,v] of Object.entries(change))this.system[k.slice(7)]=v;
 }};
 items.push(item);return item;
}
const bag=add("pack",2,{capacity:50}),stack=add("food",10,{quantity:5,equipped:true}),armor=add("coat",40,{magicArmor:true,equipped:true,armorValue:5},"armor");
assert.equal(inventory(a).coinWeight,1);
assert.equal(inventory(a).gp,27.5);
assert.equal(inventory(a).total,98);
assert.equal(inventory(a).effective,58);
await relocate(a,"food","pack");
assert.equal(stack.system.equipped,false);
assert.throws(()=>validateStack(stack,"quantity",6));
assert.throws(()=>validateStack(bag,"capacity",49));
await assert.rejects(relocate(a,"coat","pack"));
assert.equal(worn(a,"armor"),armor);
await relocate(a,"pack","ground");
assert.equal(inventory(a).total,46);
assert.equal(inventory(a).effective,6);
await relocate(a,"pack","");
assert.equal(inventory(a).total,98);
armor.system.magicArmor=false;
prepareLoad(a);
assert.equal(a.system.resources.movement,2);
assert.equal(a.system.combat.loadHit,-2);
assert.equal(equipmentAC(a,false),6);
a.system.resources.movement=24;
prepareLoad(a);
assert.equal(a.system.resources.movement,4);
a.system.identity.race="Dwarf";
a.system.resources.movement=12;
prepareLoad(a);
assert.equal(a.system.resources.movement,1);
assert.equal(equipmentAC(a,false),8);
registerLoad();
hooks.renderTokenHUD({actor:a},{querySelector:()=>({querySelector:()=>null,append:()=>{}})});
assert.equal(hudBadge.textContent,"MV 1");
a.system.abilities.strength.value=18;
a.system.training.exceptional=100;
assert.equal(loadView(a).max,480);
a.system.identity.race="Halfling";
assert.equal(loadView(a).max,255);
console.log("Load bands, PHB examples, coin weight, storage, magic armor, penalties and HUD OK");

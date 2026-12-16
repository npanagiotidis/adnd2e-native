import assert from "node:assert/strict";
import {stats} from "../scripts/core.mjs";
import {catalog} from "../scripts/catalog.mjs";
const gm={id:"g",active:true,isGM:true},p={id:"p",active:true},flags={},msgs=[],rolls=[],ns="adnd2e-native";
let serial=0,die=55,approve=true,clockError=false,enabled=true,pick=0,chance=55;
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={utils:{escapeHTML:String,randomID:()=>String(++serial)},applications:{sheets:{},api:{HandlebarsApplicationMixin:()=>class{},DialogV2:{
 prompt:async d=>approve?d.ok.callback(null,{form:{querySelector:()=>({value:String(pick)}),elements:{chance:{valueAsNumber:chance}}}}):null}}}};
globalThis.ChatMessage={create:m=>msgs.push(m)};
globalThis.Roll=class{constructor(f){assert.equal(f,"1d100")}async evaluate(){this.total=die;return this}async toMessage(m,opts){assert.equal(opts.rollMode,"selfroll");assert.deepEqual(m.whisper,["g"]);rolls.push(m)}};
const items=[];items.get=id=>items.find(i=>i.id===id);
const a={id:"A",type:"character",name:"Crafter",isOwner:true,items,testUserPermission:u=>u===p,
 system:{identity:{className:"Mage",level:18},abilities:Object.fromEntries(stats.map(k=>[k,{value:18,temporary:0}])),training:{},
 resources:{hitPoints:{value:10},coins:{gp:5000,pp:0,cp:0,sp:0,ep:0}},magic:{rested:true,open:false,schools:[],known:[],prepared:[]}},
 async update(p){for(const [k,v] of Object.entries(p))if(k==="system.magic.prepared")this.system.magic.prepared=v;else this.system.resources.coins[k.split(".").at(-1)]=v},
 async createEmbeddedDocuments(_,rows){return rows.map(raw=>{
  const item={...structuredClone(raw),id:String(++serial),async update(p){for(const [k,v] of Object.entries(p))if(k==="name")this.name=v;else this.system[k.slice(7)]=v}};
  items.push(item);return item;
 })},
 async updateEmbeddedDocuments(_,rows){for(const r of rows)items.get(r._id).system.quantity=r["system.quantity"]},
 async deleteEmbeddedDocuments(_,ids){for(const k of ids)items.splice(items.indexOf(items.get(k)),1)}
};
globalThis.game={user:p,users:{activeGM:gm},actors:{get:id=>id===a.id?a:null},settings:{get:(_,k)=>k==="magicItemCreation"&&enabled},
 journal:[{ownership:{default:0},getFlag:(_,k)=>k==="magicVault"?true:flags[k],setFlag:async(_,k,v)=>flags[k]=v,unsetFlag:async(_,k)=>delete flags[k]}],
 time:{worldTime:0,async advance(s){if(clockError)throw Error("clock stopped");this.worldTime+=s}}};
const {recipes,requestCreation,createMagic,supplies,formulas}=await import("../scripts/creation.mjs");
const {magicView,identifyItem,curseOnEquip}=await import("../scripts/magic-items.mjs");
const {equipmentEffects}=await import("../scripts/enchanted-gear.mjs");
const {canActivate}=await import("../scripts/devices.mjs");
await a.createEmbeddedDocuments("Item",supplies);
for(const i of items)i.system.quantity=3;
const m=a.system.magic;
function setup(r){
 a.system.identity.className=r.kind==="wizard"?"Mage":"Cleric";
 m.known=r.required.map(name=>{
  const level=catalog[r.kind].findIndex(rows=>rows.includes(name))+1;
  assert.ok(level,name);
  return r.kind+"."+level+"."+name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
 });
 m.prepared=[...m.known];
 pick=formulas(a).findIndex(v=>v.r===r);
 assert.deepEqual(formulas(a)[pick].missing,[],r.name);
}
assert.equal(recipes.length,11);
for(const r of recipes)setup(r);
const request=async()=>{
 game.user=p;await requestCreation(a);game.user=gm;
 return msgs.pop().flags[ns].creation;
};
setup(recipes[0]);
m.prepared.push("wizard.1.magic-missile");
const req=await request();
const run=()=>createMagic(req,p);
const state=()=>[items.length,items[4].system.quantity,items[7].system.quantity,a.system.resources.coins.gp,[...m.prepared],game.time.worldTime];
const initial=state();
await assert.rejects(createMagic(req,{active:true}),/ownership/);
enabled=false;await assert.rejects(run(),/Enable/);enabled=true;
a.system.identity.level=10;await assert.rejects(run(),/11/);a.system.identity.level=18;
await assert.rejects(createMagic({...req,fee:0},p),/Terms/);
m.open=true;await assert.rejects(run(),/Missing/);m.open=false;
items[4].system.ground=true;await assert.rejects(run(),/Missing/);items[4].system.ground=false;
a.system.resources.coins.gp=0;await assert.rejects(run(),/Insufficient/);a.system.resources.coins.gp=5000;
approve=false;assert.match(await run(),/declined/);approve=true;
clockError=true;await assert.rejects(run(),/clock stopped/);clockError=false;
assert.deepEqual(state(),initial);assert.equal(Object.keys(flags).length,0);
const both=await Promise.allSettled([run(),run()]);
assert.equal(both.filter(v=>v.status==="fulfilled").length,1);
assert.deepEqual(state(),[13,2,2,4500,["wizard.1.magic-missile"],14*86400]);
const wand=items.at(-1);
assert.equal(wand.name,"Unidentified wand");
game.user=p;
assert.equal(magicView(wand).trueName,undefined);
assert.doesNotMatch(JSON.stringify(wand),/Missile|cursed|charges/i);
game.user=gm;await identifyItem(wand);
assert.equal(wand.name,"Wand of Magic Missiles");
assert.equal(wand.system.charges,10);assert.ok(canActivate(wand));
setup(recipes[9]);chance=0;
const receipt=await createMagic(await request(),p);
assert.doesNotMatch(receipt,/failure|cursed|chance/i);
const cloak=items.at(-1);
assert.equal(cloak.name,"Unidentified cloak");
assert.ok(curseOnEquip(cloak));await identifyItem(cloak);
assert.equal(cloak.system.cursed,true);
cloak.system.equipped=true;assert.equal(equipmentEffects(a).length,0);
setup(recipes[9]);chance=100;
await createMagic(await request(),p);
const good=items.at(-1);
await identifyItem(good);good.system.equipped=true;
assert.equal(equipmentEffects(a).length,1);
assert.equal(rolls.length,3);
console.log("All 11 formulas, secret results, resources, rollback, access, duplicates, devices, curse and passive effects passed");

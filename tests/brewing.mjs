import assert from "node:assert/strict";
import {registerBrewing,ingredients,recipes,resultItem,requestBrew,brew} from "../scripts/brewing.mjs";
import {planPotion} from "../scripts/potions.mjs";
import {spend,registerMagicItems} from "../scripts/magic-items.mjs";
const ns="adnd2e-native",gm={id:"g",isGM:true,active:true},p={id:"p",active:true},messages=[],hooks={};
let enabled=true,approved=true,stopClock=false,cancelCreation=false,partial=false,setting,die=13,id=0,choice="0";
const items=[];items.get=k=>items.find(i=>i.id===k);
const a={id:"A",type:"character",name:"Mage",items,isOwner:true,testUserPermission:u=>u===p,
 system:{identity:{className:"Fighter",level:8},abilities:{intelligence:{value:15,temporary:0}},training:{},resources:{hitPoints:{value:1,max:50}},
 proficiencies:{weapons:[],nonweapon:[{name:"Herbalism",rank:0}]}},
 async updateEmbeddedDocuments(type,rows){
  for(const row of rows){items.get(row._id).system.quantity=row["system.quantity"];if(partial)break}
 },
 async createEmbeddedDocuments(type,rows){
  if(cancelCreation)return [];
  return rows.map(raw=>{
   const i={...structuredClone(raw),actor:a,id:String(++id),async update(p){this.system.charges=p["system.charges"]}};
   items.push(i);return i;
  })
 },
 async deleteEmbeddedDocuments(type,ids){for(const k of ids)items.splice(items.indexOf(items.get(k)),1)}
};
globalThis.game={user:p,users:{activeGM:gm},actors:{get:k=>k===a.id?a:null},settings:{get:()=>enabled,register:(n,k,s)=>setting=s},
 time:{worldTime:0,async advance(s){if(stopClock)throw Error("clock stopped");this.worldTime+=s}}};
globalThis.Hooks={on:(n,f)=>hooks[n]=f};
globalThis.ChatMessage={create:async m=>messages.push(m),getSpeaker:()=>({})};
globalThis.foundry={utils:{escapeHTML:String},applications:{api:{DialogV2:{
 prompt:async d=>{assert.match(d.content,/Moonleaf/);return d.ok.callback(null,{form:{querySelector:()=>({value:choice})}})},
 confirm:async()=>approved}}}};
globalThis.Roll=class{async evaluate(){this.total=die;return this}async toMessage(m){messages.push(m)}};
const api={blocked:()=>false,isDead:()=>false,adjust:async(x,b,n)=>b.system.resources.hitPoints.value+=n};
registerMagicItems(api);
registerBrewing(api.blocked);
assert.equal(setting.default,false);assert.equal(setting.scope,"world");assert.equal(setting.restricted,true);
assert.equal(new Set(recipes.map(r=>r.name)).size,13);
assert.equal(ingredients.length,6);
for(const r of recipes){
 const i={...resultItem(r),actor:a};
 for(const key in r.parts)assert.ok(ingredients.some(s=>s.system.kind==="alchemy-"+key));
 if(!/Healing|Extra-healing/.test(i.name))assert.ok(await planPotion(i,api),i.name);
}
const [vial,leaf,leaf2]=await a.createEmbeddedDocuments("Item",[ingredients[0],ingredients[1],ingredients[1]]);
vial.system.quantity=3;leaf2.system.quantity=5;
const state=()=>[vial.system.quantity,leaf.system.quantity,leaf2.system.quantity,items.length,game.time.worldTime];
const initial=state();
await requestBrew(a);const req=messages.pop().flags[ns].brew;
assert.equal(req.limit,13);
game.user=gm;
const run=()=>brew(req,p);
await assert.rejects(brew(req,{active:true}),/ownership/);
enabled=false;await assert.rejects(run(),/Enable/);enabled=true;
game.combat={started:true};await assert.rejects(run(),/outside combat/);game.combat=null;
await assert.rejects(brew({...req,limit:19},p),/changed/);
await assert.rejects(brew({...req,name:"Potion of Flying"},p),/changed/);
leaf2.system.bag="b";await assert.rejects(run(),/changed/);leaf2.system.bag="";
approved=false;assert.match(await run(),/declined/);approved=true;
assert.deepEqual(state(),initial);
partial=true;await assert.rejects(run(),/cancelled/);partial=false;
assert.deepEqual(state(),initial);
cancelCreation=true;await assert.rejects(run(),/cancelled/);cancelCreation=false;
assert.deepEqual(state(),initial);
stopClock=true;await assert.rejects(run(),/clock stopped/);stopClock=false;
assert.deepEqual(state(),initial);
const results=await Promise.allSettled([run(),run()]);
assert.equal(results.filter(v=>v.status==="fulfilled").length,1);
assert.deepEqual(state(),[2,0,4,4,7200]);
assert.deepEqual(messages.at(-1).whisper,["g","p"]);
const potion=items.at(-1);assert.equal(potion.name,"Potion of Healing");
die=6;await spend(potion,p,1);
assert.equal(potion.system.charges,0);assert.equal(a.system.resources.hitPoints.value,7);
await assert.rejects(spend(potion,p,1),/Charges/);
die=20;await brew({...req,time:7200},p);
assert.deepEqual(state(),[1,0,2,4,14400]);
a.system.proficiencies.nonweapon=[{name:"Brewing",rank:1}];
game.user=p;await requestBrew(a);
assert.equal(messages.at(-1).flags[ns].brew.limit,14);
a.system.proficiencies.nonweapon=[];
await assert.rejects(requestBrew(a),/Learn/);
console.log("Potion recipes, authority, duplicate guards, time, rollback and drinking passed");

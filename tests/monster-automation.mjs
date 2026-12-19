import assert from "node:assert/strict";
import data from "../scripts/bestiary-data.mjs";
import {actorData} from "../scripts/bestiary-actor.mjs";
import {setupBestiary} from "../scripts/bestiary.mjs";
import {sequence,validDuration} from "../scripts/monster.mjs";
globalThis.Hooks={on(){}};
const {strikeEffect,applyStrike,immunity,silverHit}=await import("../scripts/monster-auto.mjs");
import {damageResult} from "../scripts/damage.mjs";
const ns="adnd2e-native",gm={isGM:true,id:"gm"};
let state="complete081",card;
const docs=data.map(r=>({...actorData(r,"081"),id:r.id}));
const get=name=>docs.find(d=>d.name===name);
const updates=[];
globalThis.game={user:gm,users:{activeGM:gm},settings:{get:()=>state,set:async(n,k,v)=>state=v},
 packs:new Map([["world.adnd2e-monsters",{documentName:"Actor",getIndex:async()=>docs,getDocuments:async q=>docs.filter(d=>q._id.$in.includes(d.id))}]])};
globalThis.CONFIG={Actor:{documentClass:{updateDocuments:async rows=>{
 for(const row of rows){
  const doc=docs.find(d=>d.id===row._id);
  updates.push(row._id);
  for(const [path,value] of Object.entries(row)){
   if(path==="_id")continue;
   const keys=path.split("."),last=keys.pop();
   const parent=keys.reduce((d,k)=>d[k]??={},doc);
   parent[last]=value;
  }
 }
}}}};
globalThis.ChatMessage={getSpeaker:()=>({}),create:async m=>{card=m.flags?.[ns].areaSave;return {id:"test"}}};
globalThis.foundry={utils:{escapeHTML:String,randomID:()=>"test"}};
await setupBestiary();
assert.equal(state,"complete096");
assert.equal(new Set(updates).size,updates.length);
for(const [i,r] of data.entries()){
 const m=actorData(r).system.monster;
 assert.deepEqual(docs[i].system.monster,m,r.name);
 if(m.attacks.length)sequence(docs[i]);
}
console.log(updates.length+" profiles changed out of "+docs.length);
const total=updates.length;
await setupBestiary();
assert.equal(updates.length,total);
state="complete081";
const gh=get("Ghoul");
gh.system.monster.attacks=actorData(data.find(r=>r.id===gh.id),"081").system.monster.attacks;
gh.system.monster.attacks[0].bonus=4;
get("Wraith").system.monster.minimumMagic=4;
await setupBestiary();
assert.equal(gh.system.monster.attacks[0].bonus,4);
assert.equal(get("Wraith").system.monster.minimumMagic,4);
assert.equal(updates.length,total);
const w=actorData(data.find(r=>r.name==="Wraith"));
assert.match(immunity(w,{}),/silver/);
assert.equal(immunity(w,{silvered:true}),"");
assert.ok(!silverHit(w,{silvered:true},{}));
assert.ok(silverHit(w,{}, {silvered:true}));
assert.ok(!silverHit(w,{magicBonus:1,silvered:true}));
assert.equal(damageResult(get("Mummy"),11,"S").points,5);
assert.equal(damageResult(get("Vampire"),9,"cold").points,4);
assert.equal(damageResult(get("Lich"),9,"lightning").points,0);
for(const [name,n] of [["Wight",1],["Wraith",1],["Spectre",2],["Vampire",2]]){
 const row=sequence(get(name))[0];assert.equal(row.effect,"energy");assert.equal(row.drain,n);assert.equal(row.allowSave,false);
}
assert.ok(!validDuration("1d6+@level")&&!validDuration("99d99")&&validDuration("1d6+2"));
let granted,formula;
const api={stats:()=>({target:12,bonus:0}),dice:async(_,f)=>{formula=f;return 5},say:async()=>{},interrupt:async()=>{},score:()=>14,grant:async(...args)=>granted=args};
const b={type:"character",name:"Hero",uuid:"hero",hasPlayerOwner:true,system:{identity:{race:"Elf",className:"Fighter"},resources:{hitPoints:{value:12}},training:{}},items:[],effects:[]};
const ghoul=actorData(data.find(r=>r.name==="Ghoul"));
await strikeEffect(ghoul,b,sequence(ghoul)[0],api);
assert.equal(card,undefined);
const ghast=get("Ghast");
await strikeEffect(ghast,b,sequence(ghast)[0],api);
assert.equal(card.rows[0].category,"paralyzation");
await applyStrike(ghast,b,card.rows[0].monsterStrike,true,api);
assert.equal(granted,undefined);
await applyStrike(ghast,b,card.rows[0].monsterStrike,false,api);
assert.equal(formula,"1d6+4");assert.equal(granted[5],5);
await strikeEffect(get("Shadow"),b,sequence(get("Shadow"))[0],api);
assert.equal(granted[5],50);
await strikeEffect(get("Mummy"),b,sequence(get("Mummy"))[0],api);
assert.ok(granted[8].mummyRot);
console.log("Migration, GM edits, silver, immunities, durations, drains, disease and player saves passed.");


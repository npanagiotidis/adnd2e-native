import assert from "node:assert/strict";
import {advancement,levelUp,levelPatch} from "../scripts/advancement.mjs";
const messages=[],rolls=[];
globalThis.Roll=class {
 constructor(f){rolls.push(f);this.total=4}
 async evaluate(){return this}
 async toMessage(m){messages.push(m)}
};
globalThis.foundry={utils:{escapeHTML:String}};
globalThis.ChatMessage={getSpeaker:()=>({}),create:async m=>messages.push(m)};
function actor(className,level,experience,con=16){
 return {uuid:"Actor.F",name:"Test",isOwner:true,system:{
  identity:{className,race:"Human",level,experience},training:{fixedHP:0,hitDiceLog:""},
  abilities:{constitution:{value:con,temporary:0}},combat:{saves:{}},resources:{hitPoints:{max:10,value:6,temporary:3}}
 },toObject(){return {system:structuredClone(this.system)}},
 async update(p){for(const [k,v] of Object.entries(p)){
  const path=k.split("."),last=path.pop();path.reduce((o,i)=>o[i],this)[last]=v;
 }}};
}
for(const [c,xp,die] of [["Fighter",2000,10],["Paladin",2250,10],["Ranger",2250,10],["Thief",1250,6],["Bard",1250,6],["Mage",2500,4],["Illusionist",2500,4],["Cleric",1500,8],["Druid",2000,8],["Psionicist",2200,6]]){
 const a=actor(c,1,xp-1);
 assert.equal(advancement(a).ready,false);
 a.system.identity.experience++;
 const v=advancement(a);
 assert.equal(v.ready,true);
 assert.equal(v.dice,"1d"+die);
 assert.equal(a.system.identity.level,1);
 for(let i=1;i<20;i++){
  a.system.identity.level=i;
  assert.ok(advancement(a).threshold>0);
 }
}
const a=actor("Fighter",1,1999,18);
await assert.rejects(levelUp(a,1));
assert.equal(rolls.length,0);
a.system.identity.experience=20000;
const results=await Promise.allSettled([levelUp(a,1),levelUp(a,1)]);
assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
assert.deepEqual(rolls,["1d10"]);
assert.equal(a.system.identity.level,2);
assert.equal(a.system.identity.experience,20000);
assert.deepEqual(a.system.resources.hitPoints,{max:18,value:14,temporary:3});
assert.equal(a.system.combat.thac0,19);
assert.equal(a.system.combat.saves.spell,17);
await assert.rejects(levelUp(a,1));
assert.equal(messages.length,1);
const mage=actor("Mage",9,250000,18);
mage.system.training.hitDiceLog="2 2 2 2 2 2 2 2 2";
await levelUp(mage,9);
assert.equal(mage.system.resources.hitPoints.max,42);
assert.equal(rolls.at(-1),"1d4");
mage.system.identity.experience=375000;
await levelUp(mage,10);
assert.equal(mage.system.resources.hitPoints.max,43);
assert.equal(mage.system.training.fixedHP,1);
assert.equal(rolls.length,2);
const high=actor("Fighter",9,500000);
high.system.resources.hitPoints.value=0;
await levelUp(high,9);
assert.equal(high.system.resources.hitPoints.value,0);
assert.equal(high.system.resources.hitPoints.max,13);
const druid=actor("Druid",11,300000);
assert.equal(advancement(druid).ready,false);
druid.system.identity.rankApproval=12;
assert.equal(advancement(druid).ready,true);
assert.equal(advancement(actor("Druid",16,3500000)).ready,false);
assert.equal(advancement(actor("Druid",16,500000)).ready,true);
assert.equal(advancement(actor("Bard",20,3000000)).ready,false);
assert.equal(advancement(actor("Fighter/Mage",1,5000)).ready,false);
const low=actor("Mage",1,2500,1);
assert.equal(levelPatch(low,advancement(low),1).gain,1);
assert.throws(()=>levelPatch(low,advancement(low),5));
console.log("Level thresholds, player action, double clicks, manual HP, CON, logged dice, fixed gains and caps OK");

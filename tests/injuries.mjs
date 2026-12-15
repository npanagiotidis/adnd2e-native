import assert from "node:assert/strict";
import {lookup,bodies,preview,injuryFor} from "../scripts/injuries.mjs";
for(const body of bodies.slice(1))for(const kind of ["B","P","S"])
 for(let loc=1;loc<=10;loc++)for(let severity=1;severity<=16;severity++)
  for(const on of [true,false]){
   const r=lookup(body,kind,loc,severity,{armor:on,helm:on,shield:on,hasShield:on});
   assert.ok(r.place);
   assert.doesNotMatch(preview(r),/undefined|NaN/);
   if(severity<=3)assert.equal(preview(r),"");
   if(severity>12)assert.equal(preview(r),preview(lookup(body,kind,loc,12,{armor:on,helm:on,shield:on,hasShield:on})));
  }
assert.equal(lookup("Humanoid","P",9,4,{shield:true}).bleed,0);
assert.equal(lookup("Humanoid","B",10,8).zero,true);
assert.equal(lookup("Humanoid","S",5,6).stun,4);
assert.equal(lookup("Humanoid","S",5,6,{armor:true}).stun,undefined);
assert.equal(lookup("Monster","S",1,9).move,1/3);
assert.equal(lookup("Animal","P",10,12).dead,true);
assert.equal(lookup("Monster (serpentine)","B",2,8).place,"Tail");
assert.equal(lookup("Monster","Fire",2,8),null);
assert.equal(injuryFor({type:"npc",system:{training:{creature:"Bird"}},items:[]},{kind:"P/S"},4,6,()=>null).body,"Animal");
console.log("Injury chart coverage OK");

const {magicalLevel,bandageTarget}=await import("../scripts/treatment.mjs");
for(const [source,amount,result] of [
 ["Cure Light Wounds",8,2],["Cure Serious Wounds",4,1],["Cure Critical Wounds",7,0],
 ["Heal",0,0],["Lay on Hands",4,3],["Lay on Hands",5,2],["Magical healing",10,1]
])assert.equal(magicalLevel(3,source,amount),result);
const effect=(bleed,internal=false)=>({active:true,getFlag:()=>({bleed,internal})});
const major=effect(2),severe=effect(3),b={effects:[effect(3,true),effect(1),major,severe]};
assert.equal(bandageTarget({system:{}},b),major);
assert.equal(bandageTarget({system:{proficiencies:{nonweapon:[{name:"Healing"}]}}},b),severe);

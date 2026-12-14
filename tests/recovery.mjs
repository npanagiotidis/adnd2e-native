import assert from "node:assert/strict";
import {treatment,rate,interruptRecovery,recoveryHTML} from "../scripts/recovery.mjs";
import {settle} from "../scripts/calendar.mjs";
const D=86400;
const gm={isGM:true,id:"gm"};
globalThis.game={user:gm,users:{activeGM:gm}};
globalThis.foundry={utils:{escapeHTML:String}};
function pc(id,skills=[]){
 const flags={},hp={value:1,max:90};
 return {id,name:id,flags,hp,type:"character",effects:[],getFlag:(_,k)=>flags[k],
 system:{resources:{hitPoints:hp},identity:{className:"Fighter"},training:{bedDays:0},abilities:{constitution:{value:18,temporary:0}},proficiencies:{nonweapon:skills.map(name=>({name}))}},
 async update(p){for(const [k,v] of Object.entries(p)){
  if(k.startsWith("flags."))flags[k.split(".").at(-1)]=v;
  else if(k.endsWith("bedDays"))this.system.training.bedDays=v;
  else if(k.endsWith("hitPoints.value"))hp.value=v;
  else throw Error(k)
 }},
 async updateEmbeddedDocuments(_,updates){for(const u of updates)this.meals=u["system.quantity"]}
 };
}
const a=pc("a"),b=pc("b",["Healing"]),c=pc("c",["Healing","Herbalism"]),team=[a,b,c];
const feed=p=>p.meals?[{id:"meals",system:{quantity:p.meals}}]:[];
const tick=(p,t)=>settle(p,t,feed,team);
const set=(p,m,h="",t=0)=>p.update(treatment(p,m,h,team,t));
assert.match(recoveryHTML(team.map(actor=>({actor}))),/Complete bed rest/);
assert.deepEqual([rate("travel"),rate("travel",b),rate("rest"),rate("rest",b),rate("rest",c),rate("bed",c)],[0,1,1,2,3,3]);
await set(a,"rest","b");
await tick(a,D-1);assert.equal(a.hp.value,1);
await tick(a,D);await tick(a,D);assert.equal(a.hp.value,3);
await set(a,"rest","c",D);
await tick(a,2*D);assert.equal(a.hp.value,6);
assert.throws(()=>treatment(c,"bed","",team,2*D),/Reassign/);
await set(a,"bed","",2*D);
await tick(a,8*D);assert.equal(a.hp.value,24);
await tick(a,9*D);assert.equal(a.hp.value,31);
await tick(a,23*D);assert.equal(a.hp.value,81);
await tick(a,30*D);assert.equal(a.hp.value,90);
await set(a,"off");
a.hp.value=1;
await tick(a,31*D);assert.equal(a.hp.value,1);
a.flags.foodSince=31*D;a.meals=2;
await set(a,"bed","",31*D);
await tick(a,35*D);assert.equal(a.hp.value,7);
assert.equal(a.flags.recovery.streak,0);
assert.equal(a.meals,0);
a.meals=8;await tick(a,42*D);
assert.equal(a.hp.value,32);
await interruptRecovery({combatants:[{actor:a}]});
assert.equal(a.flags.recovery,null);
a.system.training.bedDays=2;
assert.throws(()=>treatment(a,"travel","b",team,0),/bed rest/);
await set(a,"bed","",42*D);
await tick(a,43*D);assert.equal(a.system.training.bedDays,1);
a.effects=[{active:true,statuses:new Set(["dead"])}];
await tick(a,44*D);
assert.equal(a.hp.value,35);assert.equal(a.flags.recovery,null);
const six=Array.from({length:6},(_,i)=>pc("patient"+i));
team.push(...six);
for(const p of six)await set(p,"rest","b");
assert.throws(()=>treatment(c,"rest","b",team,0),/six/);
assert.throws(()=>treatment(c,"rest","c",team,0),/another/);
const late=pc("late");team.push(late);
late.flags.foodSince=0;
await set(late,"rest","",D/2);
await tick(late,D);assert.equal(late.flags.recovery.hungry,true);
await tick(late,1.5*D);assert.equal(late.hp.value,1);
late.meals=1;
await tick(late,2.5*D);assert.equal(late.hp.value,2);
game.user={isGM:false};
assert.throws(()=>treatment(c,"bed","",team,0));
console.log("Recovery: 24h, care limits, week bonus, caps, provisions, interrupted rest, death, GM checks OK");

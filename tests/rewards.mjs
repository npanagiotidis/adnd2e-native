import assert from "node:assert/strict";
import {endRewards,sources,collect} from "../scripts/rewards.mjs";
const gm={id:"gm",isGM:true},journal=[],actors=new Map(),posts=[];
const pc={id:"pc",name:"Ria",type:"character",hasPlayerOwner:true,system:{identity:{experience:0,level:1,className:"Cleric",paths:[]}},payments:{},getFlag(n,k){return k==="encounterPayments"?this.payments:null}};
const bag=()=>{const items=[];items.get=id=>items.find(i=>i.id===id);return items};
const npc=id=>({id,uuid:id,name:id,type:"npc",isToken:true,items:bag(),getFlag:(n,k)=>id==="vault"&&k==="partyVault",
 system:{training:{hd:2},resources:{hitPoints:{value:0,max:10},coins:{gp:6,sp:5,pp:0,cp:0,ep:0}},monster:{xp:35,overrideXP:true,attacks:[]}},
 async update(p){for(const [k,v] of Object.entries(p))this.system.resources.coins[k.split(".").pop()]=v},
 async createEmbeddedDocuments(_,docs){this.items.push(...docs);return docs},
 async deleteEmbeddedDocuments(_,[id]){return this.items.splice(this.items.findIndex(i=>i.id===id),1)}});
const monster=npc("monster"),vault=npc("vault"),linked=npc("linked"),other=npc("other");
other.hasPlayerOwner=true;linked.isToken=false;
monster.items.push({id:"rope",name:"Rope",type:"equipment",system:{quantity:2},toObject(){return {name:this.name,system:{...this.system}}}},{id:"weapon",name:"Sword",type:"weapon",system:{quantity:1,equipped:true}});
actors.set("pc",pc);actors.contents=[pc,vault];
let ended=0,approve=false;
const combat={id:"c",round:3,started:true,combatants:[pc,monster,linked,other].map(actor=>({actor,id:actor.id,name:actor.name,token:{id:actor.id,actorLink:actor===linked}})),async endCombat(){ended++}};
combat.combatants.get=id=>combat.combatants.find(c=>c.id===id);
globalThis.game={combat,combats:new Map([["c",combat]]),user:gm,users:{activeGM:gm},actors,journal,time:{worldTime:5}};
globalThis.ChatMessage={create:m=>posts.push(m)};
globalThis.CONFIG={JournalEntry:{documentClass:{create:async data=>{
 const flags=data.flags["adnd2e-native"];
 const j={getFlag:(n,k)=>flags[k],setFlag:async(n,k,v)=>flags[k]=structuredClone(v)};
 journal.push(j);return j;
}}},Actor:{documentClass:{updateDocuments:async updates=>{
 for(const p of updates){
  assert.equal(p._id,pc.id);
  pc.system.identity.experience=p["system.identity.experience"];
  pc.payments.c=p["flags.adnd2e-native.encounterPayments.c"];
 }
}}}};
globalThis.foundry={utils:{escapeHTML:String,randomID:()=>"award"},applications:{api:{DialogV2:{
 prompt:async()=>new Set(["pc0","foe0","loot0"]),
 confirm:async({content})=>{assert.match(content,/Ria \+35 XP/);assert.match(content,/Rope x2/);return approve}
}}}};
const rows=sources(combat);
assert.equal(rows.length,1);assert.equal(rows[0].items.length,1);
await endRewards(combat);
assert.equal(ended,0);assert.equal(pc.system.identity.experience,0);
const update=vault.update;
vault.update=async()=>{};
await assert.rejects(collect(combat,rows),/cancelled/);
assert.equal(monster.system.resources.coins.gp,6);
vault.update=update;
monster.system.resources.coins.gp=7;
await assert.rejects(collect(combat,rows),/changed/);
monster.system.resources.coins.gp=6;
approve=true;
await Promise.all([endRewards(combat),endRewards(combat)]);
assert.equal(ended,1);
assert.equal(pc.system.identity.experience,35);
assert.equal(vault.system.resources.coins.gp,12);
assert.equal(vault.system.resources.coins.sp,10);
assert.equal(monster.system.resources.coins.gp,0);
assert.equal(monster.items.length,1);assert.equal(vault.items[0].system.quantity,2);
assert.equal(posts.at(-1).whisper[0],"gm");
assert.equal(sources(combat).length,0);
foundry.applications.api.DialogV2.confirm=async({content})=>{assert.match(content,/0 new XP/);return true};
await endRewards(combat);
assert.equal(pc.system.identity.experience,35);assert.equal(vault.items.length,1);
game.user={isGM:false};
await assert.rejects(endRewards(combat),/Active GM/);
console.log("Rewards approval, GM permissions, token loot, stale balances, rollback, duplicate protection and XP passed");

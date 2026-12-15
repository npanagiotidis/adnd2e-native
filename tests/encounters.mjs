import assert from "node:assert/strict";
import {registerEncounters,capture,shares,pay,resume} from "../scripts/encounters.mjs";
import {queue} from "../scripts/queue.mjs";
const ns="adnd2e-native",hooks={},messages=[],journal=[],actors=new Map(),combats=new Map(),gm={id:"gm",isGM:true};
let batch=0,partial=false;
globalThis.Hooks={on:(name,fn)=>hooks[name]=fn};
globalThis.game={actors,combats,journal,user:gm,users:{activeGM:gm},time:{worldTime:12}};
globalThis.foundry={utils:{escapeHTML:String,randomID:()=>"B"+(++batch)}};
globalThis.ChatMessage={create:m=>messages.push(m)};
globalThis.ui={notifications:{error:m=>assert.fail(m)}};
globalThis.CONFIG={JournalEntry:{documentClass:{create:async data=>{
 assert.equal(data.ownership.default,0);
 const flags=data.flags[ns];
 const j={getFlag:(n,k)=>flags[k],setFlag:async(n,k,v)=>{flags[k]=structuredClone(v)}};
 journal.push(j);return j;
}}},Actor:{documentClass:{updateDocuments:async updates=>{
 for(const p of updates){
  const a=actors.get(p._id);
  for(const [k,v] of Object.entries(p)){
   if(k.startsWith("flags."))a.payments[k.split(".").at(-1)]=v;
   if(k.startsWith("system."))a.system.identity[k.split(".").at(-1)]=structuredClone(v);
  }
  if(partial){partial=false;throw Error("Connection interrupted")}
 }
}}}};
function pc(id,classes){
 const a={id,name:id,type:"character",system:{identity:{experience:0,level:1,className:classes,paths:[]}},payments:{},getFlag(n,k){return k==="encounterPayments"?this.payments:null}};
 actors.set(id,a);return a;
}
const a=pc("a","Fighter/Mage"),b=pc("b","Cleric");
const npc=(id,hp,xp)=>({id,type:"npc",name:id,system:{training:{hd:2},resources:{hitPoints:{value:hp,max:20}},monster:{xp,overrideXP:true,attacks:[]}}});
const foe=npc("foe",0,35),alive=npc("alive",10,99),vault=npc("vault",0,500);
vault.getFlag=()=>true;
const combat={round:3,id:"fight1",started:true,scene:{name:"Road"},combatants:[{actor:a},{actor:b},{actor:foe,tokenId:"one"},{actor:foe,tokenId:"two"},{actor:alive,tokenId:"three"},{actor:vault,tokenId:"four"},{actor:npc("boss",5,15),defeated:true,tokenId:"five"}]};
combats.set(combat.id,combat);
const snap=capture(combat);
assert.equal(snap.foes.length,4);
const down=snap.foes.filter(f=>f.down);
assert.equal(down.length,3);
assert.deepEqual(shares(down,snap.players).map(p=>p.amount),[43,42]);
assert.throws(()=>shares([...down,down[0]],snap.players));
assert.throws(()=>shares(down,["a","a"]));
assert.throws(()=>shares([{id:"a",xp:-1}],["a"]));
registerEncounters(()=>{});
hooks.preDeleteCombatant({parent:combat});
combat.combatants.splice(2,1);
hooks.preDeleteCombat(combat);
combats.delete(combat.id);
hooks.deleteCombat(combat);await queue(()=>{});
const record=()=>journal[0].getFlag(ns,"records")[0];
assert.equal(record().foes.length,4);
const preview=record().foes;
const award=()=>pay(combat.id,down,snap.players,preview);
await assert.rejects(pay(combat.id,down,snap.players,[]),/changed/);
partial=true;
await assert.rejects(award(),/interrupted/);
assert.equal(record().status,"pending");assert.equal(a.system.identity.experience,43);
await assert.rejects(award(),/Already/);
await resume(combat.id,record().batch);
assert.equal(record().status,"paid");assert.equal(a.system.identity.experience,43);
assert.deepEqual(a.system.identity.paths.map(p=>p.xp),[21,21]);
assert.equal(b.system.identity.experience,42);
assert.equal(messages.length,2);assert.deepEqual(messages[0].whisper,[gm.id]);assert.match(messages[0].content,/85 XP/);
await assert.rejects(award(),/Already/);
hooks.deleteCombat(combat);await queue(()=>{});assert.equal(record().status,"paid");
b.system.identity.experience++;
await assert.rejects(resume(combat.id,record().batch,true),/changed/);
b.system.identity.experience--;
await resume(combat.id,record().batch,true);
assert.equal(record().status,"undone");assert.equal(b.system.identity.experience,0);
assert.deepEqual(a.system.identity.paths,[]);
const attempts=await Promise.allSettled([award(),award()]);
assert.equal(attempts.filter(x=>x.status==="fulfilled").length,1);
assert.equal(a.system.identity.experience,43);
game.user={isGM:false};
await assert.rejects(award(),/GM/);
console.log("Encounter archive, removed foes, multiclass, remainder, interrupted batch, double click, undo and GM access OK");

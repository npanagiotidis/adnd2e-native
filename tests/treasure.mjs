import {generate,describeLoot,deposit,collect} from "../scripts/treasure.mjs";
import assert from "node:assert/strict";
import {configure,conceal,identifyItem,magicAction,magicView,registerMagicItems,spend,bound} from "../scripts/magic-items.mjs";
import {inventoryRows,relocate} from "../scripts/load.mjs";
import {moveItem,transferable} from "../scripts/loot.mjs";
const gm={id:"g",isGM:true},p={id:"p",active:true},other={id:"o",active:true};
const messages=[],hooks={};let serial=0;
globalThis.game={user:gm,users:{activeGM:gm},journal:[]};
globalThis.Hooks={on:(k,f)=>hooks[k]=f};
globalThis.ui={notifications:{warn:()=>{}}};
globalThis.foundry={utils:{escapeHTML:s=>s.replaceAll("<","&lt;"),randomID:()=>String(++serial)}};
globalThis.CONFIG={JournalEntry:{documentClass:{create:async data=>{
 const flags=data.flags["adnd2e-native"];
 const j={...data,getFlag:(_,k)=>flags[k],setFlag:async(_,k,v)=>flags[k]=v};
 game.journal.push(j);return j;
}}}};
globalThis.ChatMessage={getSpeaker:()=>({}),create:async m=>messages.push(m)};
function actor(name){
 const items=[];items.get=id=>items.find(i=>i.id===id);
 return {items,name,id:name,uuid:name,documentName:"Actor",system:{identity:{}},testUserPermission:u=>u===p,
 async createEmbeddedDocuments(_,rows){return rows.map(data=>{
 const i={...structuredClone(data),id:String(++serial),actor:this,isOwner:true,
 toObject(){return structuredClone({system:this.system,type:this.type,name:this.name})},
 async update(patch){for(const [k,v] of Object.entries(patch))if(k==="name")this.name=v;else this.system[k.slice(7)]=v}};
 items.push(i);return i;
 })},async deleteEmbeddedDocuments(_,[id]){return items.splice(items.indexOf(items.get(id)),1)}};
}
const low=async f=>Number(f.split("d")[0]);
const high=async f=>f.split("d").map(Number).reduce((a,b)=>a*b);
for(const t of "ABCDEFGHIJKLMNOPQRSTUVWXYZ"){
 const loot=await generate(t,"pp",low);
 const max=await generate(t,"ep",high);
 for(const l of [loot,max]){
  assert.ok(Object.values(l.coins).every(v=>Number.isSafeInteger(v)&&v>=0));
  assert.ok(l.items.every(r=>r.item.name&&r.item.system.quantity>0));
 }
}
await assert.rejects(generate("None","pp",low));
await assert.rejects(generate("A A A A A A A A A","pp",low));
assert.equal((await generate("B","pp",low)).items.at(-1).item.type,"armor");
assert.equal((await generate("V","pp",high)).items[0].item.type,"weapon");
assert.equal((await generate("Q Q","pp",high)).items.length,8);
assert.equal((await generate("Z","pp",high)).coins.pp,400);
assert.equal((await generate("L N","ep",high)).coins.ep,18);
const zero=()=>({pp:0,ep:0,cp:0,gp:0,sp:0});
function npc(name){
 const a=actor(name),flags={};
 Object.assign(a,{type:"npc",getFlag:(ns,k)=>flags[k],flags,
  update:async p=>{for(const [k,v] of Object.entries(p))if(k.startsWith("flags."))flags[k.split(".").at(-1)]=v;else a.system.resources.coins[k.split(".").at(-1)]=v}});
 a.system.resources={coins:zero(),hitPoints:{value:0,max:10}};
 return a;
}
const b=npc("Chest"),monster=npc("Goblin");
b.flags.partyVault=true;
globalThis.canvas={tokens:{controlled:[{actor:monster}]}};
game.actors={contents:[b,monster]};
const loot=await generate("X J M","pp",low);
assert.match(describeLoot(loot,true),/Potion of Animal Control/);
assert.doesNotMatch(describeLoot(loot),/Animal Control/);
assert.equal(loot.coins.cp,3);assert.equal(loot.coins.gp,2);
game.user=p;await assert.rejects(deposit(loot),/GM/);
game.user=gm;monster.system.resources.hitPoints.value=1;
await assert.rejects(deposit(loot,monster),/defeated/);
monster.system.resources.hitPoints.value=0;
await deposit(loot,monster);
assert.equal(b.items.length,2);
assert.equal(b.system.resources.coins.gp,2);
assert.equal(magicView(b.items[0]).trueName,"Potion of Animal Control");
assert.doesNotMatch(JSON.stringify(b.items[0].toObject()),/Animal Control/);
await identifyItem(b.items[0]);assert.equal(b.items[0].name,"Potion of Animal Control");
await assert.rejects(deposit(loot,monster),/already/);
const [i]=await monster.createEmbeddedDocuments("Item",[{type:"equipment",name:"Rope",system:{quantity:2}}]);
const selection=[{id:i.id,name:i.name,quantity:2}];
const before={...zero(),sp:45};
monster.system.resources.coins={...before};
i.system.equipped=true;await assert.rejects(collect(monster,selection,before),/changed/);
i.system.equipped=false;
const update=b.update;b.update=async()=>{};
await assert.rejects(collect(monster,selection,before),/cancelled/);
assert.deepEqual(monster.system.resources.coins,before);
b.update=update;
await collect(monster,selection,before);
assert.equal(monster.items.length,0);assert.equal(b.items.at(-1).name,"Rope");
assert.equal(b.system.resources.coins.sp,45);assert.deepEqual(monster.system.resources.coins,zero());
await assert.rejects(collect(monster,selection,before),/changed/);
console.log("A-Z hoards, hidden records, identification, duplicate prevention, corpse transfer and rollback OK");

const {enchanted}=await import("../scripts/magic-tables.mjs");
const seq=[1,4];
const extraLoot={coins:zero(),items:[await enchanted(43,low),await enchanted(36,async()=>seq.shift())]};
await deposit(extraLoot);
const [wand,ring]=b.items.slice(-2);
assert.equal(wand.system.charges,0);assert.equal(ring.system.cursed,false);
assert.doesNotMatch(describeLoot(extraLoot),/Conjuration|Clumsiness|cursed|charges/);
await identifyItem(wand);await identifyItem(ring);
assert.equal(wand.system.charges,81);assert.equal(wand.system.chargeMax,100);
assert.equal(ring.system.cursed,true);

const {bindTreasure}=await import("../scripts/treasure.mjs");
const button={dataset:{treasure:"magic"}},status={},panel={refreshClock(){}};
bindTreasure(panel,{querySelectorAll:()=>[button],querySelector:()=>status});
const forms=[],dice=[];
globalThis.Roll=class{async evaluate(){return {total:dice.shift()}}};
foundry.applications={api:{DialogV2:{prompt:async()=>forms.shift()}}};
const start=b.items.length,config=new Map(Object.entries({group:"45",count:"3",curse:"100",charges:"half"}));
forms.push(config,new Map([["row0","keep"],["row1","roll"],["row2","omit"]]),new Map([["row0","keep"],["row1","keep"]]),new Map([["reveal","on"]]));
dice.push(1,1,1,2,1,1,3,1,1,4,1,1);
await button.onclick();
assert.equal(b.items.length,start+2,status.textContent);
assert.equal(dice.length,0);
assert.match(messages.at(-1).content,/2 x Unidentified wand/);
assert.doesNotMatch(messages.at(-1).content,/Conjuration|Fear|curse|charges/i);
const kept=b.items.at(-2),rerolled=b.items.at(-1);
assert.equal(kept.system.cursed,false);
assert.equal(kept.system.charges,0);
await identifyItem(kept);await identifyItem(rerolled);
assert.equal(kept.name,"Wand of Conjuration");
assert.equal(rerolled.name,"Wand of Fear");
assert.equal(rerolled.system.charges,50);
assert.equal(rerolled.system.cursed,true);
forms.push(config,null);
dice.push(1,1,1,2,1,1,3,1,1);
await button.onclick();
assert.equal(b.items.length,start+2);
assert.equal(panel.busy,false);

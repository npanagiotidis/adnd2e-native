import assert from 'node:assert/strict';
const hooks={},msgs=[],formulas=[],rolls=[],ns="adnd2e-native",get=(o,k)=>k.split(".").reduce((r,i)=>r[i],o),set=(o,k,v)=>{const p=k.split('.'),key=p.pop();get(o,p.join('.'))[key]=v};
Object.assign(globalThis,{Hooks:{on:(n,f)=>hooks[n]=f,once:()=>{}},
foundry:{applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String,getProperty:get},documents:{ActiveEffect:{implementation:{getEffectStart:()=>({})}}}},
CONFIG:{statusEffects:[]},canvas:{ready:false,grid:{measurePath:()=>({distance:0})}},game:{user:{id:"gm",isGM:true},actors:[]},
ChatMessage:{getSpeaker:()=>({}),create:async m=>msgs.push(m)},document:{createElement:()=>({})},ui:{notifications:{warn:m=>{throw Error(m)}}},
Roll:class{constructor(f){this.formula=f;formulas.push(f)}async evaluate(){this.total=rolls.shift();assert.ok(Number.isInteger(this.total),this.formula);this.dice=[{total:this.total,results:[{result:this.total}]}];return this}async toMessage(){}}});
game.settings={get:(_,k)=>({criticalMode:"normal",fumbleMode:"none"})[k]};
const play=await import("../scripts/play.mjs");
const d=await import("../scripts/defenses.mjs");
let uid=0;
function make(name){
 const a={name,uuid:name,documentName:"Actor",type:"character",effects:[],items:[],
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:5},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
 toObject(){return {system:structuredClone(this.system)}},
 async update(p){for(const [k,v] of Object.entries(p))set(this,k,v)},
 async createEmbeddedDocuments(_,docs){return docs.map(raw=>{
  const data=structuredClone({_id:"e"+(++uid),...raw}),e={active:true,id:data._id,statuses:new Set(data.statuses),getFlag:(ns,k)=>data.flags[ns][k],toObject:()=>structuredClone(data),setFlag:async(n,k,v)=>data.flags[n][k]=v,delete:async()=>this.deleteEmbeddedDocuments("",[data._id]),update:async p=>{for(const [k,v] of Object.entries(p))if(k.includes("."))set(data,k,v);else data[k]=structuredClone(v)}};
  this.effects.push(e);return e})},
 async updateEmbeddedDocuments(_,docs){for(const doc of docs)await this.effects.find(e=>e.id===doc._id).update(doc)},
 async deleteEmbeddedDocuments(_,ids){this.effects=this.effects.filter(e=>!ids.includes(e.id))}
 };return a;
}
const a=make("A"),b=make("B");
globalThis.fromUuid=async id=>id==="A"?a:b;

const {librarySpells}=await import("../scripts/magic.mjs");
const {summonKind}=await import("../scripts/companions.mjs");
const {firstRule,colorResult}=await import("../scripts/first-circle.mjs");
const {ruleFor,compileRule,contains}=await import("../scripts/automation.mjs");
const {equipmentAC}=await import("../scripts/items.mjs");
foundry.utils.randomID=()=>"c"+(++uid);
foundry.applications.api.DialogV2={confirm:async()=>true};
a.getActiveTokens=()=>[];
game.users={activeGM:game.user};
game.actors=[a,b];

const rows=librarySpells().filter(s=>s.level===2);
assert.equal(rows.length,71);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level two spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.2.web":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.2.web").mode,"record");
game.settings.get=settings;
assert.equal(ruleFor("ranger.2.barkskin"),ruleFor("priest.2.barkskin"));
let passed=false,bonus;
play.connect((actor,id)=>actor.system.magic.prepared.includes(id)&&rows.find(s=>s.id===id),async(t,c,m)=>{bonus=m;return passed},(t,c,m)=>({target:10,bonus:m}));
a.system.abilities.wisdom={value:15,temporary:0};
b.system.training.protection=0;
b.system.abilities.strength={value:12,temporary:0};
b.system.combat.saves.paralyzation=10;
const cast=async(id,numbers=[],targets=[b],variant)=>{
 a.system.identity.className=id.startsWith("wizard")?"Mage":"Cleric";
 a.system.magic.prepared=[id];
 rolls.push(...numbers);
 await play.resolve(a,{id,variant},targets.map(actor=>({actor})));
 assert.deepEqual(rolls,[]);assert.deepEqual(a.system.magic.prepared,[]);
};
const effect=(actor,kind)=>actor.effects.find(e=>e.getFlag(ns,"kind")===kind);
const card=()=>msgs.filter(m=>m.flags?.[ns].areaSave).at(-1).flags[ns].areaSave;
const hp=()=>b.system.resources.hitPoints.value;
const advance=async t=>{game.time.worldTime=t;await Promise.all([expireSpells(),expireSpells()])};
await cast("wizard.2.melf-s-acid-arrow",[4]);assert.equal(hp(),36);
rolls.push(6);await advance(60);assert.equal(hp(),30);await advance(120);assert.ok(!effect(b,"Melf's Acid Arrow"));
await cast("priest.2.heat-metal");
rolls.push(2,3,4,5,1);
await advance(180);assert.equal(hp(),28);await advance(420);assert.equal(hp(),15);
await advance(540);assert.equal(hp(),15);assert.ok(!effect(b,"Heat Metal"));
await cast("priest.2.barkskin");assert.equal(equipmentAC(b,false),5);
await cast("wizard.2.strength",[3]);assert.equal(formulas.at(-1),"1d4");assert.equal(effect(b,"Strength").getFlag(ns,"strengthGain"),3);
await assert.rejects(cast("priest.2.resist-fire-resist-cold",[],[b],"Invalid"),/valid/);
assert.equal(a.system.magic.prepared.length,1);
await cast("priest.2.resist-fire-resist-cold",[],[b],"Fire");
assert.equal(damageResult(b,9,"fire").points,4);
assert.equal(damageResult(b,9,"cold").points,9);
await cast("priest.2.heat-metal");assert.ok(!effect(b,"Heat Metal"));
b.hasPlayerOwner=true;
await cast("wizard.2.flaming-sphere",[6]);assert.equal(card().rows[0].bonus,3);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);assert.equal(hp(),12);
await cast("wizard.2.stinking-cloud",[2]);assert.equal(card().rows[0].category,"poison");
await play.applyPlayerSave(a,b,card().name,card().rows[0],true);assert.ok(!effect(b,"Stinking Cloud"));
await cast("wizard.2.web");assert.equal(card().rows[0].bonus,-2);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(effect(b,"Web").toObject().system.changes[0].value,"0");
await cast("wizard.2.shatter",[9]);assert.equal(card().rows[0].damage,9);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),4);
await cast("wizard.2.blindness");assert.equal(card().name,"Blindness");
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);assert.ok(effect(b,"blind"));
await cast("priest.2.goodberry",[6],[]);assert.equal(effect(a,"Goodberry").getFlag(ns,"berries"),6);
await cast("wizard.2.forget");assert.equal(card().rows[0].bonus,-2);
await assert.rejects(cast("wizard.2.web",[],[]),/Select/);
console.log("Level 2 saves, elemental resistance, damage ticks, nonstacking, class dice and target checks passed");

await cast("wizard.2.know-alignment");
assert.equal(card().name,"Know Alignment");
assert.equal(card().rows[0].alignment,undefined);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.deepEqual(msgs.at(-1).whisper,["gm"]);
const {immobile}=await import("../scripts/conditions.mjs");
b.effects=[];a.effects=[];
await cast("wizard.2.tasha-s-uncontrollable-hideous-laughter");
assert.equal(card().rows[0].bonus,-4);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(immobile(b),false);
await advance(600);assert.equal(immobile(b),true);
await advance(660);assert.equal(immobile(b),true);
await advance(720);assert.equal(immobile(b),false);
assert.equal(b.effects[0].toObject().system.changes[0].value,"-2");
await advance(840);assert.equal(b.effects.length,0);
game.combat={started:true,id:"combat",round:3,combatants:[]};
b.hasPlayerOwner=false;b.system.resources.hitPoints.value=40;
await cast("wizard.2.melf-s-acid-arrow",[3]);
rolls.push(6);
game.combat.round=4;
await Promise.all([expireSpells(),expireSpells()]);
assert.equal(hp(),31);
game.combat.round=3;await expireSpells();game.combat.round=4;await expireSpells();
assert.equal(hp(),31);
game.combat.round=5;await expireSpells();assert.equal(b.effects.length,0);
console.log("Private alignment checks, laughter stages and reversed combat rounds passed");

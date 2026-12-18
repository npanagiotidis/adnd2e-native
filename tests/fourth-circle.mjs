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
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:8},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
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

const rows=librarySpells().filter(s=>s.level===4);
assert.equal(rows.length,67);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level four spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.4.confusion":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.4.confusion").mode,"record");
game.settings.get=settings;
assert.equal(ruleFor("ranger.4.free-action"),ruleFor("priest.4.free-action"));
let passed=false,bonus;
play.connect((actor,id)=>actor.system.magic.prepared.includes(id)&&librarySpells().find(s=>s.id===id),async(t,c,m)=>{bonus=m;return passed},(t,c,m)=>({target:10,bonus:m}));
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


const {immunityReason}=await import("../scripts/resistance.mjs");
const {deal}=await import("../scripts/damage.mjs");
const {protectedBy}=await import("../scripts/gear-wards.mjs");
await assert.rejects(cast("priest.4.spell-immunity",[],[b],"Wish"),/valid/);
assert.equal(a.system.magic.prepared.length,1);
await cast("priest.4.spell-immunity",[],[b],"Fireball");
assert.equal(immunityReason(a,b,{name:"Fireball"}),"Spell Immunity");
assert.equal(immunityReason(a,b,{name:"Lightning Bolt"}),"");
await cast("priest.4.free-action");
assert.equal(protectedBy(b,"free"),true);
assert.equal(immunityReason(a,b,{name:"Slow"}),"Free Action");
b.hasPlayerOwner=true;
await cast("wizard.4.confusion",[2]);
assert.equal(card().rows[0].bonus,-2);
rolls.push(6);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
const confusion=effect(b,"Confusion");
assert.equal(confusion.getFlag(ns,"pulse"),0);
game.time.worldTime=60;rolls.push(8);
await expireSpells();await expireSpells();
assert.equal(confusion.getFlag(ns,"pulse"),1);
game.time.worldTime=120;rolls.push(1);
await expireSpells();
assert.equal(confusion.getFlag(ns,"pulse"),Number.MAX_SAFE_INTEGER);
await cast("wizard.4.contagion");
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(effect(b,"disease").toObject().system.changes.length,4);
await cast("priest.3.cure-disease");
assert.ok(!effect(b,"disease"));
await cast("priest.4.protection-from-lightning",[],[]);
assert.equal(await deal(b,a,70,"lightning",play.adjust),0);
assert.equal(await deal(b,a,13,"lightning",play.adjust),3);
assert.ok(!effect(a,"Protection From Lightning"));
await cast("priest.4.protection-from-lightning");
assert.equal(damageResult(b,25,"lightning").points,12);
await cast("priest.4.produce-fire",[10]);
assert.equal(formulas.at(-1),"1d4+8");
assert.equal(hp(),30);
await cast("priest.4.detect-lie");
assert.equal(card().rows[0].bonus,-1);
await cast("wizard.4.improved-invisibility");
assert.equal(effect(b,"Improved Invisibility").toObject().duration.value,720);
await cast("wizard.4.minor-globe-of-invulnerability",[],[]);
assert.ok(immunityReason(b,a,{name:"Magic Missile"}));
assert.equal(immunityReason(b,a,{name:"Dispel Magic"}),"");
assert.equal(immunityReason(b,a,{name:"Ice Storm"}),"");
await cast("wizard.4.fire-shield",[],[],"Warm");
await cast("wizard.4.ice-storm",[14],[a]);
assert.equal(a.system.resources.hitPoints.value,30);
await cast("priest.4.cloak-of-bravery");
await cast("wizard.4.fear");
assert.equal(card().rows[0].bonus,4);
assert.ok(!effect(b,"Cloak of Bravery"));
b.hasPlayerOwner=false;
b.system.identity.className="Fighter";
b.system.proficiencies={weapons:["Long sword"],specialty:"Long sword",nonweapon:[]};
const {catalog}=await import("../scripts/gear.mjs");
b.items=[structuredClone(catalog.find(i=>i.name==="Long sword"))];
Object.assign(b.items[0].system,{equipped:true,damageBonus:0});
rolls.push(19,5);
await play.resolve(b,{name:"Attack",bonus:0,ac:10,mode:"",weapon:"Melee",damageRoll:"1d6"},[{actor:a}]);
assert.equal(a.system.resources.hitPoints.value,25);
assert.equal(hp(),25);
console.log("Level four player saves, immunity, confusion, disease, wards and area damage passed");

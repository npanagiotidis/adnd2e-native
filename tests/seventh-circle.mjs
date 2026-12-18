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
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:15},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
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

const rows=librarySpells().filter(s=>s.level===7);
assert.equal(rows.length,48);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level seven spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.7.finger-of-death":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.7.finger-of-death").mode,"record");
game.settings.get=settings;
assert.equal(ruleFor("ranger.7.wind-walk"),ruleFor("priest.7.wind-walk"));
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

function undo(){
 const m=msgs.filter(m=>m.flags?.[ns].undo&&!m.flags[ns].undo.done).at(-1);assert.ok(m);
 let btn;
 hooks.renderChatMessageHTML({isAuthor:true,getFlag:(n,k)=>m.flags[n][k],update:async p=>{for(let [k,v] of Object.entries(p))set(m,k,v)}},{querySelector:()=>null,append:b=>btn=b});
 return btn.onclick()
}
const {deathPlan}=await import("../scripts/sixth-circle.mjs");
const {castingBlock}=await import("../scripts/casting.mjs");
const {immune}=await import("../scripts/conditions.mjs");
const {planRevival}=await import("../scripts/revival.mjs");
const c=make("C");game.actors.push(c);
globalThis.fromUuid=async id=>game.actors.find(v=>v.uuid===id);
b.hasPlayerOwner=c.hasPlayerOwner=true;c.system.training.protection=0;

await cast("wizard.7.delayed-blast-fireball",[23],[b,c],"Immediate");
assert.equal(formulas.at(-1),"10d6+10");
assert.equal(card().rows.length,2);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),11);
assert.equal(hp(),29);
const prev=card();
await cast("wizard.7.delayed-blast-fireball",[],[b],"2");
foundry.applications.api.DialogV2.prompt=async()=>[b];
game.time.worldTime=60;await expireSpells();assert.equal(card(),prev);
game.time.worldTime=120;rolls.push(16);await expireSpells();await expireSpells();
assert.equal(card().rows[0].damage,16);
assert.deepEqual(rolls,[]);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],false),16);
assert.equal(hp(),13);
b.system.combat.saves.rod=10;b.system.combat.saves.petrification=10;
await cast("wizard.7.prismatic-spray",[8,1,5]);
assert.deepEqual(card().rows.map(r=>r.category),["spell","petrification"]);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),10);
await play.applyPlayerSave(a,b,card().name,card().rows[1],false);
assert.ok(effect(b,"petrified"));
await effect(b,"petrified").delete();b.system.resources.hitPoints.value=40;
await cast("wizard.7.finger-of-death");
rolls.push(9);assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),9);
assert.equal(hp(),31);assert.ok(!effect(b,"dead"));
await cast("wizard.7.finger-of-death");
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(effect(b,"dead").getFlag(ns,"cause"),"Finger of Death");
await assert.rejects(planRevival(a,b,"Resurrection",15),/Finger of Death/);
await effect(b,"dead").delete();
await cast("priest.7.symbol",[],[b],"Pain");
rolls.push(7);await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(effect(b,"Symbol - Pain").toObject().duration.value,4200);
await cast("priest.7.confusion",[2]);
assert.equal(card().rows[0].bonus,-2);
await assert.rejects(cast("wizard.7.control-undead"),/undead/);
b.system.training.creature="Undead";b.system.training.hd=3;
c.system.training.creature="Undead";c.system.training.hd=7;
await cast("wizard.7.control-undead",[2,6],[b,c]);
assert.equal(effect(b,"Control Undead").toObject().duration.value,1260);
assert.deepEqual(card().rows.map(r=>r.uuid),["C"]);
await cast("priest.7.sunray",[2,28],[b],"Direct");
assert.equal(card().rows[0].damage,28);assert.equal(card().rows[0].half,true);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),14);
await cast("priest.7.holy-word",[3],[c]);
assert.equal(effect(c,"paralyzed").toObject().duration.value,1800);
b.hasPlayerOwner=false;b.system.training.creature="Human";b.system.training.hd=0;
a.system.identity.className="Mage";a.system.magic.prepared=["wizard.7.finger-of-death"];
game.user.targets=[{actor:b,id:"B"}];
await play.dispatch(a,{id:"wizard.7.finger-of-death"});
assert.ok(effect(b,"dead"));
await undo();
assert.ok(!effect(b,"dead"));assert.deepEqual(a.system.magic.prepared,["wizard.7.finger-of-death"]);
await cast("priest.7.wind-walk",[],[a,b]);
assert.match(castingBlock(a,{components:"V"}),/Wind Walk/);
console.log("Level seven rays, detonation, death saves, anti-revival, control, conditions and durations passed");

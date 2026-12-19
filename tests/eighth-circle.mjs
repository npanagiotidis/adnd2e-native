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
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:16},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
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

const rows=librarySpells().filter(s=>s.level===8);
assert.equal(rows.length,22);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level eight spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.8.mass-charm":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.8.mass-charm").mode,"record");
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


const {mazeDie,blindGroup,sertenBonus}=await import("../scripts/eighth-circle.mjs");
const {immobile}=await import("../scripts/conditions.mjs");
globalThis.ADND2E={RuleEngine:{checkResistance:async()=>({applicable:false})}};
await cast("wizard.8.mass-charm");
assert.equal(card().rows[0].bonus,-2);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.ok(effect(b,"charm"));
await cast("wizard.8.serten-s-spell-immunity",[],[b,c]);
assert.equal(effect(b,"Serten's Spell Immunity").toObject().duration.value,4800);
assert.equal(sertenBonus(b,{name:"Fireball"}),9);
assert.equal(sertenBonus(b,{name:"Flame Strike",kind:"priest"}),5);
await cast("wizard.8.mass-charm");
assert.equal(card().rows[0].bonus,3);
await cast("wizard.8.mind-blank");
assert.equal(immunityReason(a,b,{name:"Mass Charm"}),"Mind Blank");
assert.equal(immunityReason(a,b,{name:"Fireball"}),"");
assert.deepEqual(mazeDie(2),["2d4",10]);assert.deepEqual(mazeDie(18),["1d4",1]);
await cast("wizard.8.maze",[10]);
assert.equal(formulas.at(-1),"4d4");assert.ok(immobile(b));
await effect(b,"Maze").delete();
await cast("wizard.8.power-word-blind",[3],[b,c]);
assert.equal(effect(c,"blind").toObject().duration.value,180);
assert.equal(effect(b,"blind").toObject().duration.value,180);
await effect(b,"blind").delete();await effect(c,"blind").delete();
b.system.resources.hitPoints.value=24;c.system.resources.hitPoints.value=85;
assert.deepEqual(blindGroup([c,b]).selected,[b]);
await cast("wizard.8.power-word-blind",[],[c,b]);
assert.ok(!effect(c,"blind"));assert.equal(effect(b,"blind").toObject().duration.value,null);
b.system.resources.hitPoints.value=40;c.system.resources.hitPoints.value=40;
await assert.rejects(cast("priest.7.symbol",[],[c],"Death"),/valid/);
await cast("wizard.8.symbol",[6],[c],"Stunning");
assert.ok(effect(c,"stunned"));
await cast("wizard.8.bigby-s-clenched-fist",[20,10],[c]);
assert.equal(c.system.resources.hitPoints.value,30);
await cast("wizard.8.otto-s-irresistible-dance",[2],[c]);
assert.ok(immobile(c));
await cast("wizard.8.incendiary-cloud",[1]);
game.time.worldTime=60;await expireSpells();assert.equal(hp(),40);
game.time.worldTime=120;rolls.push(12);await expireSpells();await expireSpells();
assert.equal(card().rows[0].damage,12);assert.equal(hp(),40);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(hp(),28);
game.time.worldTime=180;rolls.push(21);await expireSpells();
assert.equal(card().rows[0].damage,21);
await play.applyPlayerSave(a,b,card().name,card().rows[0],true);
assert.equal(hp(),18);
const previous=card();
game.time.worldTime=240;rolls.push(14);await expireSpells();await expireSpells();
assert.equal(card(),previous);assert.equal(hp(),11);
game.time.worldTime=300;await expireSpells();assert.ok(!effect(b,"Incendiary Cloud"));
console.log("Level eight wards, saves, HP budgets, symbols, maze and cloud ticks passed.");

game.user.targets=[{actor:c,id:"C"}];
a.system.magic.prepared=["wizard.8.symbol"];
foundry.applications.api.DialogV2.prompt=async()=>"Death";
foundry.applications.api.DialogV2.confirm=async()=>false;
await assert.rejects(play.dispatch(a,{id:"wizard.8.symbol"}),/cancelled/);
assert.deepEqual(a.system.magic.prepared,["wizard.8.symbol"]);
foundry.applications.api.DialogV2.confirm=async()=>true;
await play.dispatch(a,{id:"wizard.8.symbol"});
assert.ok(effect(c,"dead"));
await undo();
assert.ok(!effect(c,"dead"));assert.deepEqual(a.system.magic.prepared,["wizard.8.symbol"]);
console.log("Wizard death symbol cancellation and GM undo passed");

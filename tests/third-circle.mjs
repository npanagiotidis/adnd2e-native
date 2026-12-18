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

const rows=librarySpells().filter(s=>s.level===3);
assert.equal(rows.length,66);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level three spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.3.blink":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.3.blink").mode,"record");
game.settings.get=settings;
assert.equal(ruleFor("ranger.3.water-breathing"),ruleFor("priest.3.water-breathing"));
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

await cast("wizard.3.blink",[],[]);
assert.equal(effect(a,"Blink").toObject().duration.value,300);
await cast("priest.3.magical-vestment",[],[]);
assert.equal(equipmentAC(a,false),5);
await cast("wizard.3.water-breathing",[1],[a,b]);
assert.equal(effect(b,"Water Breathing").toObject().duration.value,180*60);
assert.ok((await import("../scripts/underwater.mjs")).breathesWater(b));
await assert.rejects(cast("wizard.3.vampiric-touch",[],[a]),/living/);
assert.equal(a.system.magic.prepared.length,1);
a.system.resources.hitPoints.value=37;
await cast("wizard.3.vampiric-touch",[9]);
assert.equal(hp(),31);
assert.equal(a.system.resources.hitPoints.value,40);
assert.equal(effect(a,"Vampiric Touch").getFlag(ns,"temporary"),6);
await play.adjust(b,a,-8);
assert.equal(a.system.resources.hitPoints.value,38);
b.hasPlayerOwner=true;
await cast("priest.3.call-lightning",[21]);
assert.equal(formulas.at(-1),"7d8");
assert.equal(card().rows[0].damage,21);
assert.equal(hp(),31);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),10);
assert.equal(hp(),21);
await cast("priest.3.hold-animal");
assert.equal(card().rows[0].bonus,-4);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.ok(effect(b,"paralyzed"));
await assert.rejects(cast("wizard.3.hold-undead"),/undead/);
b.system.training.creature="Undead";b.system.training.hd=2;b.name="Skeleton";
await cast("wizard.3.hold-undead",[2,1]);
assert.equal(effect(b,"paralyzed").toObject().duration.value,420);
assert.equal(summonKind("Animate Dead"),"undead");

await assert.rejects(cast("priest.3.water-walk",[],[a,b]),/recipient/);
await cast("priest.3.protection-from-fire",[],[]);
const {deal}=await import("../scripts/damage.mjs");
assert.equal(await deal(b,a,45,"fire",play.adjust),0);
assert.equal(effect(a,"Protection From Fire").getFlag(ns,"firePool"),15);
assert.equal(await deal(b,a,19,"fire",play.adjust),4);
assert.ok(!effect(a,"Protection From Fire"));
await cast("priest.3.protection-from-fire");
assert.equal(damageResult(b,21,"fire").points,10);

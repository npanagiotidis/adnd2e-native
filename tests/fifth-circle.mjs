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
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:10},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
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

const rows=librarySpells().filter(s=>s.level===5);
assert.equal(rows.length,63);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level five spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.5.chaos":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.5.chaos").mode,"record");
game.settings.get=settings;
assert.equal(ruleFor("ranger.5.air-walk"),ruleFor("priest.5.air-walk"));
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

const {arrival,cloudBand}=await import("../scripts/fifth-circle.mjs");
const {castingBlock}=await import("../scripts/casting.mjs");
assert.match(arrival("Very familiar",1),/20 ft/);
assert.match(arrival("Viewed once",93),/Low/);
assert.equal(arrival("Never seen",84),"On target.");
await cast("wizard.5.teleport",[4],[],"Studied carefully");
assert.match(msgs.at(-1).content,/High by 10 ft/);
await cast("wizard.5.major-creation",[],[],"Gems");
assert.equal(effect(a,"Major Creation").toObject().duration.value,6000);
await cast("wizard.5.airy-water");
assert.equal((await import("../scripts/underwater.mjs")).breathesWater(b),true);
await cast("priest.5.true-seeing",[],[]);
await cast("wizard.2.mirror-image",[2],[b]);
assert.equal(await d.imageTarget(b,true,a),false);
b.hasPlayerOwner=true;
await cast("wizard.5.feeblemind");
assert.equal(card().rows[0].bonus,-4);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.match(castingBlock(b,{components:"V"}),/Feeblemind/);
await cast("priest.6.heal",[1]);
assert.ok(!effect(b,"Feeblemind"));
await cast("wizard.5.dismissal");
assert.equal(card().rows[0].bonus,0);
b.system.identity.className="Fighter";
await cast("wizard.5.chaos",[1]);
assert.equal(card().rows[0].bonus,-2);
rolls.push(6);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(effect(b,"Chaos").getFlag(ns,"pulse"),0);
rolls.push(1);game.time.worldTime=60;
await expireSpells();
assert.equal(effect(b,"Chaos").getFlag(ns,"pulse"),Number.MAX_SAFE_INTEGER);
await cast("priest.5.insect-plague");
assert.equal(hp(),39);
assert.match(castingBlock(b,{components:"V"}),/Insect Plague/);
game.time.worldTime=120;
await expireSpells();await expireSpells();
assert.equal(hp(),38);
await effect(b,"Insect Plague").delete();
await cast("wizard.5.cloudkill",[5]);
assert.equal(hp(),33);
game.time.worldTime=180;rolls.push(4);
await expireSpells();await expireSpells();
assert.equal(hp(),29);
await effect(b,"Cloudkill").delete();
b.system.training.hd=4;
assert.equal(cloudBand(b),"lethal");
b.system.training.hdBonus=1;
assert.equal(cloudBand(b),"penalty");
foundry.applications.api.DialogV2.confirm=async()=>false;
await assert.rejects(cast("wizard.5.cloudkill"),/cancelled/);
assert.deepEqual(a.system.magic.prepared,["wizard.5.cloudkill"]);
foundry.applications.api.DialogV2.confirm=async()=>true;
await cast("wizard.5.cloudkill");
assert.equal(card().rows[0].category,"poison");
assert.equal(card().rows[0].bonus,-4);
await play.applyPlayerSave(a,b,card().name,card().rows[0],true);
assert.ok(!effect(b,"dead"));
b.system.training.hd=6;b.system.training.hdBonus=0;
await cast("wizard.5.cloudkill");
assert.equal(card().rows[0].bonus,0);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.ok(effect(b,"dead"));
function undo(){
 const m=msgs.filter(m=>m.flags?.[ns].undo&&!m.flags[ns].undo.done).at(-1);assert.ok(m);
 let btn;
 hooks.renderChatMessageHTML({isAuthor:true,getFlag:(n,k)=>m.flags[n][k],update:async p=>{for(let [k,v] of Object.entries(p))set(m,k,v)}},{querySelector:()=>null,append:b=>btn=b});
 return btn.onclick()
}
await effect(b,"dead").delete();
b.hasPlayerOwner=false;b.system.training.hd=3;
a.system.identity.className="Mage";a.system.magic.prepared=["wizard.5.cloudkill"];
game.user.targets=[{actor:b,id:"B"}];
await play.dispatch(a,{id:"wizard.5.cloudkill"});
assert.ok(effect(b,"dead"));
await undo();
assert.ok(!effect(b,"dead"));
assert.deepEqual(a.system.magic.prepared,["wizard.5.cloudkill"]);
b.system.training.creature="Undead";
await cast("wizard.5.cloudkill");
assert.ok(!effect(b,"dead"));
b.system.training.creature="Human";
await cast("priest.5.animal-growth");
assert.equal(effect(b,"Animal Growth").toObject().duration.value,1200);
await cast("wizard.5.animal-growth");
assert.equal(effect(b,"Animal Growth").toObject().duration.value,600);
await assert.rejects(cast("priest.5.plane-shift",[],[a,b],"Unwilling target"),/one unwilling/);
globalThis.ADND2E={RuleEngine:{checkResistance:async()=>({applicable:false})}};
b.hasPlayerOwner=true;
await cast("wizard.5.domination");
assert.equal(card().rows[0].bonus,-2);
await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.ok(effect(b,"charm"));
console.log("Level five saves, teleport, immunities, ongoing damage, death and GM undo passed");

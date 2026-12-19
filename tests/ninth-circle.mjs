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
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:18},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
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

const rows=librarySpells().filter(s=>s.level===9);
assert.equal(rows.length,18);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level nine spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.9.weird":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.9.weird").mode,"record");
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



const {immobile}=await import("../scripts/conditions.mjs");
const {checkKill}=await import("../scripts/ninth-circle.mjs");
const victim=value=>({system:{resources:{hitPoints:{value}}}});
checkKill([victim(60)],"Single");
checkKill(Array(12).fill(victim(10)),"Group");
assert.throws(()=>checkKill(Array(13).fill(victim(10)),"Group"));
assert.throws(()=>checkKill([victim(10),victim(11)],"Group"));
const kill="wizard.9.power-word-kill";
a.system.magic.prepared=[kill];
game.user.targets=[{actor:c,id:"C"}];
foundry.applications.api.DialogV2.prompt=async()=>"Single";
c.system.resources.hitPoints.value=61;
await assert.rejects(play.dispatch(a,{id:kill}),/60 current/);
c.system.resources.hitPoints.value=40;
foundry.applications.api.DialogV2.confirm=async()=>false;
await assert.rejects(play.dispatch(a,{id:kill}),/cancelled/);
assert.deepEqual(a.system.magic.prepared,[kill]);
foundry.applications.api.DialogV2.confirm=async()=>true;
await play.dispatch(a,{id:kill});
assert.ok(effect(c,"dead"));
await undo();
assert.ok(!effect(c,"dead"));
await cast("wizard.9.temporal-stasis");
assert.ok(immobile(b));
await play.adjust(a,b,-10);
assert.equal(hp(),40);
await cast("wizard.9.mordenkainen-s-disjunction");
assert.ok(!immobile(b));
foundry.applications.api.DialogV2.prompt=async({ok})=>ok.callback(null,{form:{elements:{m0_0:{value:"blast"},m0_1:{value:"blast"},m0_2:{value:""},m0_3:{value:""},m1_0:{value:"direct"},m1_1:{value:""},m1_2:{value:""},m1_3:{value:""}}}});
await cast("wizard.9.meteor-swarm",[11,12],[b,c],"4 large");
assert.equal(c.system.resources.hitPoints.value,29);
assert.equal(hp(),40);
const swarm=card();
assert.deepEqual(swarm.rows.map(r=>r.damage),[11,12]);
await play.applyPlayerSave(a,b,swarm.name,swarm.rows[0],true);
await play.applyPlayerSave(a,b,swarm.name,swarm.rows[1],false);
assert.equal(hp(),23);
await cast("wizard.9.foresight",[5],[]);
assert.ok(effect(a,"Foresight").getFlag(ns,"foresight"));
await cast("wizard.9.time-stop",[2],[]);
await cast("wizard.9.weird");
rolls.push(3);
await play.applyPlayerSave(a,b,card().name,card().rows[0],true);
assert.ok(effect(b,"paralyzed")&&effect(b,"Weird - weakness"));
await cast("wizard.9.bigby-s-crushing-hand",[2]);
assert.equal(hp(),21);
rolls.push(3,4,5);
game.time.worldTime=180;
await expireSpells();
await expireSpells();
assert.equal(hp(),9);
assert.deepEqual(formulas.slice(-3),["2d10","2d10","4d10"]);
console.log("Level nine lethal checks, undo, stasis, disjunction, meteor overlaps, saves and hand ticks passed.");

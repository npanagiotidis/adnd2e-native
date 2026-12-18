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

const rows=librarySpells().filter(s=>s.level===6);
assert.equal(rows.length,62);
let presets=0;
for(const s of rows){
 const r=ruleFor(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else{
  presets++;assert.equal(r.second,s.name);
  for(const n of [3,5,20])assert.ok(compileRule(r,n).rounds>=0);
 }
}
console.log(rows.length+" level six spells, "+presets+" defaults");
const {expireSpells}=await import("../scripts/casting.mjs");
const {damageResult}=await import("../scripts/damage.mjs");
game.time={worldTime:0};
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.6.chain-lightning":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.6.chain-lightning").mode,"record");
game.settings.get=settings;
assert.equal(ruleFor("ranger.6.find-the-path"),ruleFor("priest.6.find-the-path"));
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
foundry.applications.api.DialogV2.confirm=async()=>false;
await assert.rejects(cast("wizard.6.disintegrate"),/cancelled/);
assert.deepEqual(a.system.magic.prepared,["wizard.6.disintegrate"]);
foundry.applications.api.DialogV2.confirm=async()=>true;
await cast("wizard.6.chain-lightning",[25,19],[b,c]);
assert.deepEqual(formulas.slice(-2),["12d6","11d6"]);
assert.deepEqual(card().rows.map(r=>r.damage),[25,19]);
assert.equal(hp(),40);
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],true),12);
assert.equal(await play.applyPlayerSave(a,c,card().name,card().rows[1],false),19);
assert.equal(hp(),28);assert.equal(c.system.resources.hitPoints.value,21);
await cast("priest.6.blade-barrier",[20]);
await play.applyPlayerSave(a,b,card().name,card().rows[0],true);
assert.equal(hp(),28);
assert.equal(effect(a,"Blade Barrier").toObject().duration.value,45*60);
await cast("wizard.6.otiluke-s-freezing-sphere",[15],[b],"Cold ray");
assert.equal(formulas.at(-1),"15d4+30");
assert.equal(card().rows[0].half,false);
await cast("wizard.6.death-fog",[2]);
assert.equal(hp(),27);
game.time.worldTime=240;await expireSpells();await expireSpells();
assert.equal(hp(),5);
await effect(b,"Death Fog").delete();
await cast("priest.6.heroes-feast",[7]);
assert.equal(hp(),12);
assert.ok(immune(b,"poisoned","magical")&&immune(b,"frightened","magical"));
await cast("wizard.6.globe-of-invulnerability",[],[]);
assert.ok(immunityReason(b,a,{name:"Ice Storm"}));
assert.equal(immunityReason(b,a,{name:"Cone of Cold"}),"");
await cast("wizard.6.tenser-s-transformation",[],[]);
assert.match(castingBlock(a,{components:"V"}),/Transformation/);
await play.adjust(b,a,-43);
assert.equal(a.system.resources.hitPoints.value,34);
await effect(a,"Tenser's Transformation").delete();
globalThis.ADND2E={RuleEngine:{checkResistance:async()=>({applicable:false})}};
await cast("wizard.6.mass-suggestion");
assert.equal(card().rows[0].bonus,-4);
await cast("wizard.6.mass-suggestion",[],[b,c]);
assert.equal(card().rows[0].bonus,-1);
b.system.training.hd=1;c.system.training.hd=6;
const mixed=deathPlan([c,b]);assert.equal(mixed.formula,"4d20");
assert.deepEqual(mixed.select(5),[b]);assert.deepEqual(mixed.select(6),[b,c]);
b.hasPlayerOwner=false;
a.system.magic.prepared=["wizard.6.death-spell"];game.user.targets=[{actor:b,id:"B"}];rolls.push(6);
await play.dispatch(a,{id:"wizard.6.death-spell"});
assert.equal(effect(b,"dead").getFlag(ns,"cause"),"Death Spell");
await assert.rejects(planRevival(a,b,"Raise Dead",15),/Death Spell/);
await undo();
assert.ok(!effect(b,"dead"));assert.deepEqual(a.system.magic.prepared,["wizard.6.death-spell"]);
await cast("wizard.6.anti-magic-shell",[],[]);
assert.ok(immunityReason(b,a,{name:"Disintegrate"}));
console.log("Chain damage, saves, immunity, death, undo, exposure and temporary HP passed.");

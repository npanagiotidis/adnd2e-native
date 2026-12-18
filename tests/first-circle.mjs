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
  const data=structuredClone({_id:"e"+(++uid),...raw}),e={active:true,id:data._id,statuses:new Set(data.statuses),getFlag:(ns,k)=>data.flags[ns][k],toObject:()=>structuredClone(data),setFlag:async(n,k,v)=>data.flags[n][k]=v,delete:async()=>this.deleteEmbeddedDocuments("",[data._id]),update:async p=>Object.assign(data,structuredClone(p))};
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
const rows=librarySpells().filter(s=>s.level===1);
assert.equal(rows.length,69);
for(const s of rows){
 const r=firstRule(s.id);
 if(!r)assert.ok(play.automatic(s.name)||summonKind(s.name),s.name);
 else for(const n of [1,5,20])assert.ok(compileRule(r,n).rounds>=0);
}
assert.equal(firstRule("ranger.1.entangle"),firstRule("priest.1.entangle"));
const settings=game.settings.get;
game.settings.get=(n,k)=>k==="spellRules"?{"wizard.1.grease":{mode:"record"}}:settings(n,k);
assert.equal(ruleFor("wizard.1.grease").mode,"record");
game.settings.get=settings;
assert.equal(colorResult(6,6).save,true);
assert.equal(colorResult(3,3).save,false);
assert.ok(contains("wedge",{x:0,y:0},{x:1,y:0},{x:20,y:10},20,20));
assert.ok(!contains("wedge",{x:0,y:0},{x:1,y:0},{x:1,y:4},20,20));
let passed=false,bonus;
play.connect((actor,id)=>actor.system.magic.prepared.includes(id)&&rows.find(s=>s.id===id),async(t,c,m)=>{bonus=m;return passed},(t,c,m)=>({target:10,bonus:m}));
a.system.abilities.wisdom={value:15,temporary:0};
b.system.training.protection=0;
b.system.abilities.strength={value:12,temporary:0};
const cast=async(id,numbers=[],targets=[b])=>{
 a.system.identity.className=id.startsWith("wizard")?"Mage":"Cleric";
 a.system.magic.prepared=[id];
 rolls.push(...numbers);
 await play.resolve(a,{id},targets.map(actor=>({actor})));
 assert.deepEqual(rolls,[]);assert.deepEqual(a.system.magic.prepared,[]);
};
const effect=(actor,kind)=>actor.effects.find(e=>e.getFlag(ns,"kind")===kind);
await assert.rejects(cast("wizard.1.shocking-grasp",[],[]),/exactly/);
assert.equal(a.system.magic.prepared.length,1);
foundry.applications.api.DialogV2.confirm=async()=>false;
await assert.rejects(cast("wizard.1.shocking-grasp"),/cancelled/);
assert.equal(a.system.magic.prepared.length,1);
foundry.applications.api.DialogV2.confirm=async()=>true;
await cast("wizard.1.shocking-grasp",[9]);assert.equal(formulas.at(-1),"1d8+5");assert.equal(b.system.resources.hitPoints.value,31);
await cast("wizard.1.armor");assert.equal(equipmentAC(b,false),6);
await play.adjust(a,b,-13);assert.ok(effect(b,"Armor"));await play.adjust(a,b,-1);assert.equal(equipmentAC(b,false),10);
await cast("wizard.1.friends",[3,5],[]);
assert.equal(effect(a,"Friends").toObject().duration.value,480);
assert.equal(effect(a,"Friends").toObject().system.changes[0].value,"5");
await cast("wizard.1.light");assert.equal(effect(b,"Light").toObject().duration.value,3000);
await cast("priest.1.light");assert.equal(effect(b,"Light").toObject().duration.value,6600);
await cast("wizard.1.spook");assert.equal(bonus,-2);assert.ok(effect(b,"frightened"));
await cast("wizard.1.chill-touch",[2]);assert.equal(b.system.resources.hitPoints.value,15);
assert.ok(b.effects.some(e=>e.getFlag(ns,"kind").startsWith("chill-")));
await cast("priest.1.entangle");assert.equal(effect(b,"Entangle").toObject().system.changes[0].value,"0");
b.hasPlayerOwner=true;b.system.identity.level=1;
await cast("wizard.1.color-spray",[2,6]);assert.ok(effect(b,"unconscious"));
b.system.identity.level=6;
await cast("wizard.1.color-spray",[1]);
const card=()=>msgs.filter(m=>m.flags?.[ns].areaSave).at(-1).flags[ns].areaSave;
assert.equal(card().rows[0].risk,"blind");assert.ok(!effect(b,"blind"));
rolls.push(3);await play.applyPlayerSave(a,b,card().name,card().rows[0],false);
assert.equal(effect(b,"blind").toObject().duration.value,180);
await cast("priest.1.command");
assert.equal(card().name,"Command");await play.applyPlayerSave(a,b,"Command",card().rows[0],true);
assert.ok(!effect(b,"Command"));
b.system.identity.level=1;
await cast("priest.1.command");assert.ok(effect(b,"Command"));
b.system.training.immuneThrough=1;await cast("wizard.1.shocking-grasp");assert.equal(b.system.resources.hitPoints.value,15);
console.log("69 spells covered, scaling, immunity, touch confirmation, target checks, player saves and effects passed");

const {profile}=await import("../scripts/items.mjs");
const {catalog}=await import("../scripts/gear.mjs");
const gear=name=>{const i=structuredClone(catalog.find(e=>e.name===name));i.id=name;i.system.equipped=true;i.system.quantity=5;return i};
await assert.rejects(cast("priest.1.shillelagh",[],[]),/Equip/);
const club=gear("Club");a.items=[club];
await cast("priest.1.shillelagh",[],[]);
assert.equal(profile(a,club,b).damage,"2d4");
b.system.training.size="L";assert.equal(profile(a,club,b).damage,"1d4+1");
assert.equal(profile(a,gear("Long sword"),b).damage,"1d12");
const sling=gear("Sling"),stone=gear("Sling stone");a.items=[sling,stone];
await cast("priest.1.magical-stone",[],[]);
assert.equal(profile(a,sling,b).stones.getFlag(ns,"remaining"),3);
b.system.training.creature="Undead";
assert.equal(profile(a,sling,b).damage,"2d4");
stone.id="other";assert.equal(profile(a,sling,b).damage,"1d4");
console.log("Shillelagh and Magical Stone bind to the selected gear only");

function undo(){
 const m=msgs.filter(m=>m.flags?.[ns].undo&&!m.flags[ns].undo.done).at(-1);assert.ok(m);
 let btn;
 hooks.renderChatMessageHTML({isAuthor:true,getFlag:(n,k)=>m.flags[n][k],update:async p=>{for(let [k,v] of Object.entries(p))set(m,k,v)}},{querySelector:()=>null,append:b=>btn=b});
 return btn.onclick()
}

b.system.training.immuneThrough=0;b.hasPlayerOwner=false;
a.items=[];a.system.identity.className="Mage";a.system.magic.prepared=["wizard.1.shocking-grasp"];
game.user.targets=[{actor:b,id:"B"}];rolls.push(6);
await play.dispatch(a,{id:"wizard.1.shocking-grasp"});
assert.equal(b.system.resources.hitPoints.value,9);
await undo();
assert.equal(b.system.resources.hitPoints.value,15);
assert.deepEqual(a.system.magic.prepared,["wizard.1.shocking-grasp"]);
console.log("GM undo restores HP and the prepared spell");

globalThis.ADND2E={RuleEngine:{checkResistance:async()=>({applicable:false})}};
b.hasPlayerOwner=true;b.system.training.creature="Human";
await cast("wizard.1.charm-person");
assert.equal(card().name,"Charm Person");
assert.equal(await play.applyPlayerSave(a,b,card().name,card().rows[0],false),undefined);
assert.ok(effect(b,"charm"));

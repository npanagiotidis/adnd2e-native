import assert from 'node:assert/strict';
const hooks={},msgs=[],formulas=[],rolls=[],ns="adnd2e-native",get=(o,k)=>k.split(".").reduce((r,i)=>r[i],o),set=(o,k,v)=>{const p=k.split('.'),key=p.pop();get(o,p.join('.'))[key]=v};
Object.assign(globalThis,{Hooks:{on:(n,f)=>hooks[n]=f,once:()=>{}},
foundry:{applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String,getProperty:get},documents:{ActiveEffect:{implementation:{getEffectStart:()=>({})}}}},
CONFIG:{statusEffects:[]},canvas:{ready:false,grid:{measurePath:()=>({distance:0})}},game:{user:{id:"gm",isGM:true},actors:[]},
ChatMessage:{getSpeaker:()=>({}),create:async m=>msgs.push(m)},document:{createElement:()=>({})},ui:{notifications:{warn:m=>{throw Error(m)}}},
Roll:class{constructor(f){this.formula=f;formulas.push(f)}async evaluate(){this.total=rolls.shift();assert.ok(Number.isInteger(this.total),this.formula);this.dice=[{total:this.total,results:[{result:this.total}]}];return this}async toMessage(){}}});
game.settings={get:(_,k)=>({criticalMode:"normal",fumbleMode:"none"})[k]};
const play=await import("../scripts/play.mjs");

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
const {resisted,immunityReason,deviceSpell,spellLevel}=await import("../scripts/resistance.mjs");
game.users={activeGM:game.user,get:()=>game.user};
foundry.utils.randomID=()=>"test";
play.connect((actor,id)=>({name:id,kind:"wizard",level:3}),async()=>false,(actor,k,mod)=>({target:actor.system.combat.saves[k],bonus:mod}));
const c=make("C"),d=make("D"),e=make("E"),f=make("F");
b.system.training.spellImmunities="Slow\n FiReBALL ; Silence, 15' Radius";
c.system.training.immuneThrough=3;
d.system.training.magicResistance=e.system.training.magicResistance=50;
f.system.training.magicResistance=100;
for(const actor of [b,c,f])actor.system.combat.saves.spell=0;
e.hasPlayerOwner=true;
game.user.targets=[b,c,d,e,f].map(actor=>({actor,id:actor.uuid}));
a.system.magic.prepared=["Fireball"];
rolls.push(18,50,51,100);
await play.dispatch(a,{id:"Fireball"});
assert.equal(rolls.length,0);
const rows=msgs.find(m=>m.flags?.[ns]?.areaSave).flags[ns].areaSave.rows;
assert.equal(rows.length,1);
assert.equal(rows[0].uuid,e.uuid);
await play.applyPlayerSave(a,e,"Fireball",rows[0],true);
assert.equal(e.system.resources.hitPoints.value,31);
for(const actor of [b,c,d,f])assert.equal(actor.system.resources.hitPoints.value,40);
assert.equal(formulas.filter(f=>f==="1d100").length,3);
const bolt=deviceSpell({name:"Forked Lightning Bolt"});
assert.equal(spellLevel(bolt),3);
assert.ok(immunityReason(a,c,bolt));
c.system.training.immuneThrough=2;
assert.equal(immunityReason(a,c,bolt),"");
assert.ok(immunityReason(a,b,{name:"Silence, 15\u2019 Radius"}));
f.system.training.lowerMR=true;
const never=()=>assert.fail("Unexpected MR roll");
assert.equal(await resisted(a,f,bolt,null,never,()=>{}),false);
f.system.training.spellImmunities="Lightning Bolt";
assert.equal(await resisted(a,f,bolt,null,never,()=>{}),true);
assert.equal(await resisted(d,d,bolt,null,never,()=>{}),false);
console.log("Spell immunity, device aliases, individual MR and area saves passed");

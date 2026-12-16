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
play.connect((actor,id)=>({kind:"wizard",name:id}),async()=>false);
function undo(){
 const m=msgs.filter(m=>m.flags?.[ns].undo&&!m.flags[ns].undo.done).at(-1);assert.ok(m);
 let btn;
 hooks.renderChatMessageHTML({isAuthor:true,getFlag:(n,k)=>m.flags[n][k],update:async p=>{for(let [k,v] of Object.entries(p))set(m,k,v)}},{querySelector:()=>null,append:b=>btn=b});
 return btn.onclick()
}
const hp=()=>b.system.resources.hitPoints.value;
const {entries,risk,scrollSpell,readSpell}=await import("../scripts/scrolls.mjs");
const {magicAction,registerMagicItems,spend}=await import("../scripts/magic-items.mjs");
const {interrupt,plan}=await import("../scripts/declarations.mjs");
const {catalog}=await import("../scripts/catalog.mjs");
let count=0;
for(const [kind,levels] of Object.entries(catalog))for(const [j,names] of levels.entries())for(const raw of names){
 const name=raw.replace(/^!/,"");
 const [s]=entries({name:kind+" scroll - L"+(j+1)+" "+name,type:"equipment",system:{}});
 assert.equal(s.name,name);count++;
}
game.users={activeGM:game.user,get:()=>game.user};
foundry.utils.randomID=()=>"test";
game.user.targets=[{actor:b,id:"t"}];
const title="Wizard scroll - L1 Magic Missile, L3 Fireball, L1 Magic Missile";
const item={id:"sheet",actor:a,isOwner:true,type:"equipment",name:title,system:{quantity:1,charges:3,chargeMax:3,chargeCost:1,power:title},
 async update(p){for(const [k,v] of Object.entries(p))if(k==="name")this.name=v;else set(this,k,v)}};
a.items.push(item);a.items.get=id=>id===item.id?item:null;
const pick=index=>({id:entries(item)[index].id,scroll:{item:item.id,title:item.name,count:item.system.charges,index}});
const [raise]=entries({...item,name:"Priest scroll - L5 Raise Dead"});
assert.equal(raise.rank,10);
assert.equal(raise.id,"priest.5.raise-dead");
assert.equal(risk({system:{identity:{className:"Cleric",level:5}}},raise).chance,20);
assert.throws(()=>risk({system:{identity:{className:"Paladin",level:12}}},raise),/Requires/);
const original=pick(1);
assert.equal(scrollSpell(a,original).rank,6);
assert.equal(risk(a,{kind:"wizard",minimum:18}).chance,65);
assert.throws(()=>risk(a,{kind:"priest",minimum:1}),/Requires/);
const identity=a.system.identity;
for(const [className,chance] of [["Bard",15],["Thief",25]]){
 a.system.identity={className,level:10};assert.equal(risk(a,{kind:"priest"}).chance,chance);
 a.system.identity.level=9;assert.throws(()=>risk(a,{kind:"wizard"}),/Requires/);
}
a.system.identity=identity;
registerMagicItems({dispatch:play.dispatch});
await assert.rejects(spend(item,game.user,3),/Choose/);
let selection=null;
foundry.applications.api.DialogV2={prompt:async()=>selection};
await magicAction(item,"use");assert.equal(item.system.charges,3);
selection={index:1,area:false};
a.system.magic.prepared=[original.id];a.system.magic.missingMaterials=true;a.system.magic.silenced=true;
await assert.rejects(magicAction(item,"use"),/Silence/);
a.system.magic.silenced=false;
game.user.targets=[];await assert.rejects(magicAction(item,"use"),/target/);
game.user.targets=[{actor:b,id:"t"}];assert.equal(item.system.charges,3);
rolls.push(18);
await magicAction(item,"use");
assert.equal(formulas.at(-1),"6d6");
assert.equal(hp(),22);assert.equal(item.system.charges,2);
assert.equal(item.name,"Wizard scroll - L1 Magic Missile, L1 Magic Missile");
assert.deepEqual(a.system.magic.prepared,[original.id]);
await assert.rejects(play.dispatch(a,original),/changed/);
await undo();assert.equal(hp(),40);assert.equal(item.name,title);assert.equal(item.system.charges,3);
const phase={key:"round",open:true},battle=game.combat={started:true,id:"combat",round:1,getFlag:()=>phase,scene:{id:"scene"}};
const c={id:"mage",parent:battle,actor:a,flags:{[ns]:{}},getFlag(n,k){return this.flags[n][k]},async update(p){for(const [k,v] of Object.entries(p))if(k.includes("."))set(this,k,v)}};
battle.combatants=[c];battle.combatants.get=id=>id===c.id?c:null;
a.system.combat.initiativeModifier=0;
game.user.targets[0].parent=battle.scene;
selection=[3,""];rolls.push(8);
await play.dispatch(a,original);assert.equal(plan(c).speed,3);
assert.equal(item.system.charges,3);await interrupt(a);await interrupt(a);
assert.equal(plan(c).status,"interrupted");assert.equal(item.system.charges,2);
assert.deepEqual(a.system.magic.prepared,[original.id]);
game.combat=null;
const notes=[];a.system.identity={className:"Thief",level:10};
assert.equal(await readSpell(a,pick(0),async()=>1,(_,s)=>notes.push(s)),false);
assert.match(notes.at(-1),/mishap/);assert.equal(item.system.charges,1);
a.system.identity=identity;
await readSpell(a,pick(0),async()=>99,()=>{});
assert.equal(item.name,"Spent spell scroll");assert.equal(item.system.chargeMax,0);
item.name="Priest scroll - L1 Cure Light Wounds";
Object.assign(item.system,{charges:1,chargeMax:1,power:item.name});
a.system.identity={...identity,className:"Cleric"};
b.system.resources.hitPoints.value=20;
game.user.targets=[{actor:b,id:"t"}];
rolls.push(6);
await play.dispatch(a,pick(0));
assert.equal(hp(),26);
assert.equal(item.system.charges,0);
await undo();assert.equal(hp(),20);assert.equal(item.system.charges,1);
console.log(count+" scroll entries, casting, cancellation, failure, interruption, prepared copies and undo OK");

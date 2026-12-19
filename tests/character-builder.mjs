import assert from "node:assert/strict";
import {stats,options,races,alignments} from "../scripts/core.mjs";
import {eligible,draft,details,train,gear,cost,budget,validate,finish} from "../scripts/character-builder.mjs";
const messages=[];
globalThis.game={user:{id:"owner"},users:[{isGM:true,id:"dm"},{id:"other"}]};
globalThis.ChatMessage={getSpeaker:()=>({}),create:m=>messages.push(m)};
globalThis.Roll=class{constructor(formula){this.formula=formula}async evaluate(){this.total=this.formula==="1d100"?67:4;return this}};
globalThis.ui={notifications:{warn(m){throw Error(m)},info(){}}};
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={applications:{api:{ApplicationV2:class{async render(){this.html=await this._renderHTML();return this}async close(){}},HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String}};
function blank(){return {name:"New",uuid:"a",isOwner:true,type:"character",items:[],system:{
 identity:{level:1},training:{},magic:{prepared:[],known:[]},resources:{coins:{gp:0},hitPoints:{max:0,value:0}},
 abilities:Object.fromEntries(stats.map(k=>[k,{value:10}])),combat:{saves:{}},proficiencies:{weapons:[],nonweapon:[],specialty:""}},
 toObject(){return {system:structuredClone(this.system)}},
 async createEmbeddedDocuments(_,docs){docs.forEach((v,i)=>v.id="id"+i);this.items.push(...docs);return docs},
 async deleteEmbeddedDocuments(_,ids){this.items=this.items.filter(i=>!ids.includes(i.id))},
 async update(delta){for(const [k,v] of Object.entries(delta)){const keys=k.split("."),last=keys.pop();keys.reduce((a,k)=>a[k],this)[last]=v}}
}}
const make=a=>({...draft(a),scores:[18,15,16,15,17,18],race:"Human",className:"Fighter",fundsRoll:{formula:"5d4",total:10}});
const a=blank(),d=make(a);
assert(!eligible({...a,isOwner:false}));
assert.throws(()=>details({...d,className:"Paladin"}));
assert.throws(()=>details({...d,race:"Elf",scores:[10,3,3,3,3,3]}));
assert.equal(budget({...d,className:"Mage",fundsRoll:{formula:"1d4 + 1",total:3}}).gp,30);
train(d,"train",details(d).prof.choices[0]);
train(d,"specialize",d.prof.weapons[0]);
train(d,"learn","Swimming");
d.cart=[gear.findIndex(i=>cost(i)>0&&cost(i)<100)];
assert.throws(()=>validate({...d,noFunds:true}));
await finish(a,d,{});
assert.equal(a.system.resources.hitPoints.max,6);
assert.equal(a.system.training.exceptional,67);
assert.equal(a.items.length,2);
assert.equal(a.system.proficiencies.specialty,d.prof.weapons[0]);
const {gp,sp,cp}=a.system.resources.coins;
assert.equal(gp*100+sp*10+cp,budget(d).left);
assert.deepEqual(messages[0].whisper,["owner","dm"]);
assert(!eligible(a));
const b=blank();b.system.resources.coins.gp=15;
const elf={...make(b),race:"Elf",className:"Fighter/Mage"};
assert.equal(details(elf).preview.system.abilities.dexterity.value,16);
await finish(b,elf,{visionEffect:n=>({n})});
assert.equal(b.system.identity.paths.length,2);
assert.equal(b.system.abilities.dexterity.value,15);
assert.equal(b.system.resources.coins.gp,15);
assert.equal(b.system.resources.hitPoints.max,5);
const c=blank(),dc=make(c);c.update=async()=>{};
await assert.rejects(finish(c,dc,{}),/cancelled/);
assert.equal(c.items.length,0);
c.system.identity.level=2;
await assert.rejects(finish(c,dc,{}),/changed/);
const {openBuilder}=await import("../scripts/builder-window.mjs");
const actor=blank(),panel=await openBuilder(actor),root={querySelector:()=>({})};
const click=async(build="next")=>{panel._replaceHTML(panel.html,{querySelector:()=>root});await root.onclick({target:{closest:()=>({dataset:{build}})}})};
await click();
for(const [name,value] of [["race","Human"],["className","Fighter"]])root.onchange({target:{name,value}});
await click();assert.match(panel.html,/Weapon proficiencies/);
assert.match(panel.html,/aria-current="step" class="current">3 Training/);
assert.match(panel.html,/<main tabindex="0" aria-label="Training"[^>]+overflow:auto/);
assert.match(panel.html,/<\/main><footer>.*Back.*Continue/);
assert.match(panel.html,/Shared INT slots/);
await click();await click("funds");await click("back");await click();
assert.match(panel.html,/40 gp/);
await click();assert.match(panel.html,/Base saves/);assert(eligible(actor));
await click();assert(!eligible(actor));
console.log("Character Builder OK");

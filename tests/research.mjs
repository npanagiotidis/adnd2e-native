import assert from "node:assert/strict";
import {stats} from "../scripts/core.mjs";
const gm={id:"g",active:true,isGM:true},p={id:"p",active:true},ns="adnd2e-native",msgs=[],flags={};
let serial=0,die=86,approve=true,clockError=false,fee=100,enabled=true;
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={utils:{escapeHTML:String,randomID:()=>"AbC"+(++serial)},applications:{sheets:{},api:{HandlebarsApplicationMixin:()=>class{},DialogV2:{
 prompt:async d=>d.ok.callback(null,{form:{elements:{sheet:{value:"parchment"},pen:{value:"quill"},title:{value:"Mist Path"},tier:{value:"0"},description:{value:"Step through mist"}}}}),confirm:async()=>approve}}}};
globalThis.ChatMessage={getSpeaker:()=>({}),create:m=>msgs.push(m)};
globalThis.Roll=class{constructor(f){this.formula=f}async evaluate(){this.total=die;return this}async toMessage(m){msgs.push(m)}};
const items=[];items.get=id=>items.find(i=>i.id===id);
const a={id:"A",uuid:"A",type:"character",name:"Test",isOwner:true,items,testUserPermission:u=>u===p,
 system:{identity:{className:"Mage",level:9},abilities:Object.fromEntries(stats.map(k=>[k,{value:18,temporary:0}])),training:{},
 resources:{hitPoints:{value:10},coins:{gp:500,pp:0,cp:0,sp:0,ep:0}},magic:{rested:true,open:true,schools:[],known:[],prepared:[],research:[]}},
 async update(p){for(const [k,v] of Object.entries(p)){const route=k.split("."),last=route.pop();route.reduce((o,n)=>o[n],this)[last]=v}},
 async createEmbeddedDocuments(_,rows){return rows.map(raw=>{
  const item={...structuredClone(raw),id:String(++serial),async update(p){for(const [k,v] of Object.entries(p))if(k==="name")this.name=v;else this.system[k.slice(7)]=v}};
  items.push(item);return item;
 })},
 async updateEmbeddedDocuments(_,rows){for(const r of rows)items.get(r._id).system.quantity=r["system.quantity"]},
 async deleteEmbeddedDocuments(_,ids){for(const k of ids)items.splice(items.indexOf(items.get(k)),1)}
};
globalThis.game={user:p,users:{activeGM:gm},actors:{get:k=>k===a.id?a:null},settings:{get:(_,k)=>({spellResearch:enabled,researchFee:fee,scrollScribing:true,scribeFee:0})[k]},
 journal:[{ownership:{default:0},getFlag:(_,k)=>k==="magicVault"?true:flags[k],setFlag:async(_,k,v)=>flags[k]=v,unsetFlag:async(_,k)=>delete flags[k]}],
 time:{worldTime:0,async advance(s){if(clockError)throw Error("clock stopped");this.worldTime+=s}}};
const {planResearch,requestResearch,resolveResearch}=await import("../scripts/research.mjs");
const {magicView,spellAction,preparedSpell}=await import("../scripts/magic.mjs");
const {scribe,requestScribe,supplies}=await import("../scripts/scribing.mjs");
const {entries}=await import("../scripts/scrolls.mjs");
await requestResearch(a);
const r=msgs.pop().flags[ns].research;
assert.equal(r.target,85);
const run=()=>resolveResearch(r,p);
game.user=gm;
const balance=()=>a.system.resources.coins.gp;
const m=a.system.magic;
await assert.rejects(resolveResearch(r,{active:true}),/ownership/);
enabled=false;await assert.rejects(run(),/Enable/);enabled=true;
await assert.rejects(resolveResearch({...r,cost:0},p),/changed/);
assert.throws(()=>planResearch(a,{...r,name:"Fireball"}),/unique/);
assert.throws(()=>planResearch(a,{...r,level:9}),/spell level/);
assert.throws(()=>planResearch(a,{...r,name:"Attack"}),/unique/);
a.system.identity.className="Invoker";
assert.throws(()=>planResearch(a,{...r,school:1}),/allowed/);
assert.equal(planResearch(a,{...r,school:5}).target,100);
assert.equal(planResearch(a,{...r,school:0}).target,70);
a.system.identity.className="Mage";
approve=false;assert.match(await run(),/declined/);approve=true;
clockError=true;await assert.rejects(run(),/clock stopped/);clockError=false;
assert.equal(balance(),500);assert.deepEqual(m.research,[]);
const results=await Promise.allSettled([run(),run()]);
assert.equal(results.filter(v=>v.status==="fulfilled").length,1);
assert.equal(balance(),400);assert.equal(game.time.worldTime,14*86400);
assert.equal(m.known.length,0);assert.equal(m.research[0].complete,false);
const id=m.research[0].id;
assert.match(id,/^wizard\.1\.research-[a-z0-9]+$/);
game.user=p;await requestResearch(a,id);game.user=gm;
const retry=msgs.pop().flags[ns].research;
die=85;await resolveResearch(retry,p);
assert.equal(balance(),400);assert.equal(game.time.worldTime,21*86400);
assert.deepEqual(m.known,[id]);assert.equal(m.research.length,1);
await assert.rejects(resolveResearch(retry,p),/pending/);
enabled=false;
await spellAction(a,"memorize",id);await spellAction(a,"finish");
assert.equal(preparedSpell(a,id).name,"Mist Path");
await a.createEmbeddedDocuments("Item",supplies);
game.user=p;await requestScribe(a,id);game.user=gm;
await scribe(msgs.pop().flags[ns].scribe,p);
assert.equal(entries(items.at(-1))[0].id,id);
enabled=true;
a.system.identity.className="Cleric";m.open=true;m.prepared=[];
die=18;
await resolveResearch({...r,kind:"priest",name:"Sacred Echo",level:2,cost:200,target:18,time:game.time.worldTime},p);
assert.equal(balance(),200);
const prayer=m.research.find(v=>v.kind==="priest");
assert.ok(magicView(a).books[0].levels[1].known.some(v=>v.id===prayer.id));
await spellAction(a,"memorize",prayer.id);await spellAction(a,"finish");
assert.equal(preparedSpell(a,prayer.id).name,"Sacred Echo");
console.log("Research, retry, specialization, GM approval, rejection, rollback, memorization and scribing passed");

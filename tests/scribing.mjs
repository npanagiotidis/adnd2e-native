import assert from "node:assert/strict";
import {stats} from "../scripts/core.mjs";
const gm={id:"g",active:true,isGM:true},p={id:"p",active:true},flags={},msgs=[],rolls=[],ns="adnd2e-native";
let serial=0,die=86,approve=true,clockError=false,fee=10,enabled=true;
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={utils:{escapeHTML:String,randomID:()=>String(++serial)},applications:{sheets:{},api:{HandlebarsApplicationMixin:()=>class{},DialogV2:{
 prompt:async d=>d.ok.callback(null,{form:{elements:{sheet:{value:"parchment"},pen:{value:"quill"}}}}),confirm:async()=>approve}}}};
globalThis.ChatMessage={create:m=>msgs.push(m)};
globalThis.Roll=class{constructor(f){assert.equal(f,"1d100")}async evaluate(){this.total=die;return this}async toMessage(m,opts){assert.equal(opts.rollMode,"selfroll");assert.deepEqual(m.whisper,["g"]);rolls.push(m)}};
const items=[];items.get=id=>items.find(i=>i.id===id);
const a={id:"A",type:"character",name:"Scribe",isOwner:true,items,testUserPermission:u=>u===p,
 system:{identity:{className:"Mage",level:9},abilities:Object.fromEntries(stats.map(k=>[k,{value:18,temporary:0}])),training:{},
 resources:{hitPoints:{value:10},coins:{gp:100,pp:0,cp:0,sp:0,ep:0}},magic:{rested:true,open:false,schools:[],known:["wizard.3.fireball"],prepared:["wizard.3.fireball"]}},
 async update(p){for(const [k,v] of Object.entries(p))this.system.resources.coins[k.split(".").at(-1)]=v},
 async createEmbeddedDocuments(_,rows){return rows.map(raw=>{
  const item={...structuredClone(raw),id:String(++serial),async update(p){for(const [k,v] of Object.entries(p))if(k==="name")this.name=v;else this.system[k.slice(7)]=v}};
  items.push(item);return item;
 })},
 async updateEmbeddedDocuments(_,rows){for(const r of rows)items.get(r._id).system.quantity=r["system.quantity"]},
 async deleteEmbeddedDocuments(_,ids){for(const k of ids)items.splice(items.indexOf(items.get(k)),1)}
};
globalThis.game={user:p,users:{activeGM:gm},actors:{get:id=>id===a.id?a:null},settings:{get:(_,k)=>({scrollScribing:enabled,scribeFee:fee})[k]},
 journal:[{ownership:{default:0},getFlag:(_,k)=>k==="magicVault"?true:flags[k],setFlag:async(_,k,v)=>flags[k]=v,unsetFlag:async(_,k)=>delete flags[k]}],
 time:{worldTime:0,async advance(s){if(clockError)throw Error("clock stopped");this.worldTime+=s}}};
const {scribe,requestScribe,supplies}=await import("../scripts/scribing.mjs");
const {entries,readSpell}=await import("../scripts/scrolls.mjs");
await a.createEmbeddedDocuments("Item",supplies);
for(const i of items)i.system.quantity=3;
const request=async()=>{
 game.user=p;await requestScribe(a,a.system.magic.prepared[0]);game.user=gm;
 return msgs.pop().flags[ns].scribe;
};
const r=await request();
assert.equal(r.cost,30);
const state=()=>[items.length,items[0].system.quantity,items[3].system.quantity,items[5].system.quantity,a.system.resources.coins.gp,game.time.worldTime];
const initial=state();
const run=()=>scribe(r,p);
await assert.rejects(scribe(r,{active:true}),/ownership/);
enabled=false;await assert.rejects(run(),/Enable/);enabled=true;
a.system.identity.level=8;await assert.rejects(run(),/level 9/);a.system.identity.level=9;
fee=11;await assert.rejects(run(),/fee/);fee=10;
await assert.rejects(scribe({...r,pen:"ink"},p),/quill/);
a.system.resources.coins.gp=1;await assert.rejects(run(),/Insufficient/);a.system.resources.coins.gp=100;
items[0].system.bag="pack";await assert.rejects(run(),/Unpack/);items[0].system.bag="";
approve=false;assert.match(await run(),/declined/);approve=true;
clockError=true;await assert.rejects(run(),/clock stopped/);clockError=false;
assert.deepEqual(state(),initial);assert.equal(Object.keys(flags).length,0);
const both=await Promise.allSettled([run(),run()]);
assert.equal(both.filter(v=>v.status==="fulfilled").length,1);
assert.deepEqual(state(),[7,2,2,2,70,259200]);
assert.equal(a.system.magic.prepared.length,1);
const read=i=>readSpell(a,{id:entries(i)[0].id,scroll:{item:i.id,index:0,title:i.name,count:1}},()=>assert.fail(),(_,s)=>msgs.push(s));
const good=items.at(-1);
assert.equal(entries(good)[0].name,"Fireball");
assert.equal(await read(good),true);
assert.equal(good.system.charges,0);
a.system.identity={className:"Cleric",level:7};a.system.magic.prepared=["priest.2.silence-15-radius"];
fee=0;die=100;
const cleric=await request();
const receipt=await scribe(cleric,p);
assert.doesNotMatch(receipt,/fault|100%|failed/i);
const faulty=items.at(-1);
assert.match(faulty.name,/Priest scroll/);
assert.equal(a.system.resources.coins.gp,70);
const journal=game.journal;game.journal=[];
await assert.rejects(read(faulty),/restore/i);assert.equal(faulty.system.charges,1);
game.journal=journal;
assert.equal(await read(faulty),false);
assert.equal(faulty.system.charges,0);
assert.match(msgs.at(-1),/faulty/);
assert.equal(rolls.length,2);
console.log("Wizard and priest scrolls, costs, materials, GM secrecy, rollback, duplicate and failed reading passed");

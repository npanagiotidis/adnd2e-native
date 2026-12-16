import assert from "node:assert/strict";
import {catalog} from "../scripts/gear.mjs";
import {techniques,craftRows,requestCraft,resolveCraft,registerCrafting} from "../scripts/crafting.mjs";
import {proficiencyView} from "../scripts/proficiencies.mjs";
const ns="adnd2e-native",gm={isGM:true,active:true,id:"g"},p={id:"p",active:true},messages=[],hooks={},numbers=[];
let enabled=true,approved=true,stopTime=false,cancelItem=false,unable=false;
const materials=catalog.find(i=>i.system.kind==="repair-supplies");
const gear={type:"armor",id:"a",name:"Mail",system:{quantity:1,durability:4}};
const first={...structuredClone(materials),id:"b"},second={...structuredClone(materials),id:"c"};
second.system.quantity=6;
const items=[gear,first,second];items.get=id=>items.find(i=>i.id===id);
const a={id:"pc",type:"character",name:"Test",isOwner:true,items,testUserPermission:u=>u===p,
 system:{identity:{className:"Fighter",level:10},resources:{hitPoints:{value:10}},abilities:{intelligence:{value:15,temporary:0},strength:{value:16,temporary:0}},
 proficiencies:{weapons:[],nonweapon:["Armorer","Blacksmithing","Weaponsmithing"].map(name=>({name,detail:"",rank:0}))}},
 async updateEmbeddedDocuments(type,rows){
  assert.equal(type,"Item");
  for(const row of rows)for(const [k,v] of Object.entries(row))if(k!=="_id"&&!(cancelItem&&row._id===gear.id))items.get(row._id).system[k.slice(7)]=v;
 }};
globalThis.game={user:p,users:{activeGM:gm},actors:{get:id=>id===a.id?a:null},settings:{get:()=>enabled},
 time:{worldTime:0,async advance(s){if(stopTime)throw Error("clock stopped");this.worldTime+=s}}};
globalThis.Hooks={on:(n,f)=>hooks[n]=f};
globalThis.ChatMessage={create:async m=>messages.push(m),getSpeaker:()=>({})};
globalThis.foundry={utils:{escapeHTML:String},applications:{api:{DialogV2:{
 prompt:async d=>d.ok.callback(null,{form:{elements:{skill:{value:"0"},hours:{value:"3"}}}}),
 confirm:async()=>approved}}}};
globalThis.Roll=class{
 constructor(s){this.n=parseInt(s)}
 async evaluate(){this.dice=[{results:numbers.splice(0,this.n).map(result=>({result}))}];return this}
 async toMessage(m){messages.push(m)}
};
registerCrafting(()=>unable);
const known=proficiencyView(a).known;
assert.deepEqual(techniques(known,"armor").map(v=>v.limit),[13,14]);
assert.deepEqual(techniques(known,"weapon").map(v=>v.limit),[14,12]);
assert.equal(craftRows([{type:"armor",wear:{repair:true}}],known)[0].canCraft,true);
assert.equal(craftRows([{type:"weapon",wear:{repair:true}}],[known[0]])[0].canCraft,false);
await requestCraft(a,"a");
const req=messages.pop().flags[ns].craft;
assert.equal(req.limit,13);
game.user=gm;
const run=()=>resolveCraft(req,p);
const state=()=>[gear.system.durability,first.system.quantity,second.system.quantity,game.time.worldTime];
const initial=state();
await assert.rejects(resolveCraft(req,{active:true}),/ownership/);
await assert.rejects(resolveCraft({...req,limit:19},p),/changed/);
await assert.rejects(resolveCraft({...req,hours:7},p),/supplies/);
enabled=false;await assert.rejects(run(),/wear/);enabled=true;
game.combat={started:true};await assert.rejects(run(),/combat/);game.combat=null;
unable=true;await assert.rejects(run(),/combat/);unable=false;
second.system.bag="bag";await assert.rejects(run(),/supplies/);second.system.bag="";
gear.system.equipped=true;await assert.rejects(run(),/Unequip/);gear.system.equipped=false;
approved=false;assert.match(await run(),/declined/);approved=true;
assert.deepEqual(state(),initial);
numbers.push(1,2,3);stopTime=true;await assert.rejects(run(),/clock stopped/);stopTime=false;
assert.deepEqual(state(),initial);
numbers.push(1,2,3);cancelItem=true;await assert.rejects(run(),/cancelled/);cancelItem=false;
assert.deepEqual(state(),initial);
numbers.push(13,14,20);
const attempts=await Promise.allSettled([run(),run()]);
assert.equal(attempts.filter(v=>v.status==="fulfilled").length,1);
assert.deepEqual(state(),[5,0,4,10800]);
assert.deepEqual(messages.at(-1).whisper,["p","g"]);
numbers.push(20);
await resolveCraft({...req,hours:1,before:5,time:10800},p);
assert.deepEqual(state(),[5,0,3,14400]);
console.log("Proficiency checks, partial repair, time, supplies, duplicate requests and rollback passed");

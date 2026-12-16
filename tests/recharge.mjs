import assert from "node:assert/strict";
import {stats} from "../scripts/core.mjs";
import {catalog} from "../scripts/catalog.mjs";
const gm={id:"g",active:true,isGM:true},p={id:"p",active:true},msgs=[],rolls=[],ns="adnd2e-native",defaults={};
let die=10,approve=true,clockError=false,pick=0;
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={utils:{escapeHTML:String},applications:{sheets:{},api:{HandlebarsApplicationMixin:()=>class{},DialogV2:{
 prompt:async d=>d.ok.callback(null,{form:{elements:{batch:{value:String(pick)}}}}),confirm:async()=>approve}}}};
globalThis.ChatMessage={create:m=>msgs.push(m)};
globalThis.Roll=class{constructor(f){assert.equal(f,"1d20")}async evaluate(){this.total=die;return this}async toMessage(m,opts){assert.equal(opts.rollMode,"selfroll");assert.deepEqual(m.whisper,["g"]);rolls.push(m)}};
const device={id:"wand",name:"Wand of Fire",type:"equipment",system:{quantity:1,charges:3,chargeMax:5,chargeCost:1,price:200,power:"Fire",description:"",notes:"",weight:1,equipped:false},
 async update(p){for(const [k,v] of Object.entries(p))if(k==="name")this.name=v;else this.system[k.slice(7)]=v}};
const items=[device];items.get=id=>items.find(i=>i.id===id);
const a={id:"A",type:"character",name:"Tester",isOwner:true,items,testUserPermission:u=>u===p,
 system:{identity:{className:"Mage",level:18},abilities:Object.fromEntries(stats.map(k=>[k,{value:18,temporary:0}])),training:{save:0},combat:{saves:{spell:10}},
 resources:{hitPoints:{value:10},coins:{gp:100,pp:0,cp:0,sp:0,ep:0}},magic:{rested:true,open:false,schools:[],known:[],prepared:[]}},
 async update(p){for(const [k,v] of Object.entries(p))if(k==="system.magic.prepared")this.system.magic.prepared=v;else this.system.resources.coins[k.split(".").at(-1)]=v}
};
globalThis.game={user:p,users:{activeGM:gm},actors:{get:id=>id===a.id?a:null},settings:{get:(_,k)=>defaults[k],register:(_,k,d)=>defaults[k]=d.default},
 time:{worldTime:0,async advance(s){if(clockError)throw Error("clock stopped");this.worldTime+=s}}};
const {registerRecharge,rechargeRows,rechargeOptions,requestRecharge,recharge,powers}=await import("../scripts/recharge.mjs");
registerRecharge(()=>false,()=>0);
const m=a.system.magic;
function setup(name,spell){
 device.name=name;
 const priest=name==="Staff of Curing",kind=priest?"priest":"wizard";
 a.system.identity.className=priest?"Cleric":"Mage";
 m.known=[priest?"Prayer":"Enchant an Item",spell].map(s=>{
  const level=catalog[kind].findIndex(rows=>rows.includes(s))+1;
  assert.ok(level,s);
  return kind+"."+level+"."+s.toLowerCase().replace(/[^a-z0-9]+/g,"-");
 });
 m.prepared=[...m.known,m.known[1]];
}
const opts=()=>rechargeOptions(a,device.id);
assert.equal(defaults.rechargeMode,"off");
assert.throws(opts,/Enable/);
defaults.rechargeMode="safe";
for(const [name,spells] of Object.entries(powers))for(const spell of spells){
 setup(name,spell);
 assert.equal(opts().choices[0].name,spell);
}
setup("Wand of Fire","Fireball");
const request=async()=>{
 game.user=p;await requestRecharge(a,device.id);game.user=gm;
 return msgs.pop().flags[ns].recharge;
};
pick=1;
const req=await request();
assert.equal(req.n,2);assert.equal(req.cost,20);
const run=()=>recharge(req,p);
const state=()=>[a.system.resources.coins.gp,[...m.prepared],game.time.worldTime,device.name,{...device.system}];
const initial=state();
await assert.rejects(recharge(req,{active:true}),/ownership/);
await assert.rejects(recharge({...req,n:3},p),/count/);
await assert.rejects(recharge({...req,cost:0},p),/terms/);
device.system.secretId="X";assert.throws(opts,/identified/);delete device.system.secretId;
device.system.ground=true;assert.throws(opts,/identified/);delete device.system.ground;
m.open=true;assert.throws(opts,/Finish/);m.open=false;
a.system.resources.coins.gp=1;await assert.rejects(run(),/Insufficient/);a.system.resources.coins.gp=100;
approve=false;assert.match(await run(),/declined/);approve=true;
assert.deepEqual(state(),initial);
die=11;clockError=true;await assert.rejects(run(),/clock stopped/);clockError=false;
assert.deepEqual(state(),initial);
const results=await Promise.allSettled([run(),run()]);
assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
assert.deepEqual(state().slice(0,3),[80,[],7200]);
assert.equal(device.system.charges,5);
assert.ok(!rechargeRows(a,[{id:"wand"}])[0].recharge);
pick=0;device.system.charges=0;
setup("Rod of Terror","Fear");die=10;
assert.match(await recharge(await request(),p),/no charges/);
assert.equal(device.system.charges,0);assert.equal(device.system.chargeMax,5);
assert.equal(a.system.resources.coins.gp,70);assert.equal(m.prepared.length,1);
setup("Staff of Curing","Cure Light Wounds");
device.system.mindId="sentient";
defaults.rechargeMode="dust";die=1;
device.system.relicId="abc";
assert.ok(!rechargeRows(a,[{id:device.id}])[0].recharge);
delete device.system.relicId;
const strict=await request();
const before=state();clockError=true;
await assert.rejects(recharge(strict,p),/clock stopped/);
assert.deepEqual(state(),before);clockError=false;
assert.match(await recharge(strict,p),/dust/);
assert.equal(device.system.mindId,"");assert.equal(device.name,"Inert dust");assert.equal(device.system.chargeMax,0);
assert.equal(rolls.length,3);
console.log("All recharge recipes, capacity, payment, rollback, private saves, duplicates, safe and dust modes passed");

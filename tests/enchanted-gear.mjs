import assert from "node:assert/strict";
import {syncGear,variant} from "../scripts/enchanted-gear.mjs";
import {registerMagicItems,spend} from "../scripts/magic-items.mjs";
import {physical} from "../scripts/abilities.mjs";
import {prepareLoad} from "../scripts/load.mjs";
const ns="adnd2e-native",gm={isGM:true,id:"gm"};
globalThis.game={user:gm,users:{activeGM:gm},settings:{get:(_,k)=>k==="coinWeight"?50:"specific"}};
const items=[],effects=[];
items.get=id=>items.find(i=>i.id===id);
let writes=0,serial=0;
function effect(d){return {...d,id:d._id||String(++serial),active:true,statuses:new Set(),getFlag(ns,k){return this.flags[ns][k]}}}
const hp={value:7,max:10};
const a={items,effects,type:"character",system:{combat:{},training:{},identity:{className:"Fighter",race:"Human"},
 abilities:{strength:{value:16,temporary:0},dexterity:{value:10,temporary:0}},
 resources:{hitPoints:hp,movement:12,bodyWeight:180,clothed:false},_source:{resources:{movement:12}}},
 createEmbeddedDocuments(_,ds){writes++;effects.push(...ds.map(effect))},
 updateEmbeddedDocuments(_,ds){writes++;for(const d of ds)effects[effects.findIndex(e=>e.id===d._id)]=effect(d)},
 deleteEmbeddedDocuments(_,ids){writes++;for(const id of ids)effects.splice(effects.findIndex(e=>e.id===id),1)}};
function add(name,type="equipment"){
 const id=String(++serial),i={name,id,uuid:"Item."+id,type,actor:a,system:{quantity:1,equipped:true,weight:0}};
 items.push(i);return i.system;
}
const changes=()=>effects.map(e=>e.system.changes.map(c=>Number(c.value)));
assert.equal(await variant("Girdle of Giant Strength",()=>96),"Girdle of Giant Strength (Storm 24)");
assert.equal(await variant("Ring of Protection",()=>83),"Ring of Protection +2 (5 ft radius)");
assert.equal(await variant("Cloak of Protection",()=>95),"Cloak of Protection +4");
add("Ring of Protection +2");
const strong=add("Ring of Protection +6");
add("Cloak of Protection +3");
await syncGear(a);await syncGear(a);
assert.equal(writes,1);assert.deepEqual(changes(),[[-6,1],[-3,3]]);
strong.equipped=false;
const armor=add("Leather","armor");armor.category="Leather";
await syncGear(a);assert.deepEqual(changes(),[[-2,2],[-3,3]]);
armor.magicArmor=true;
await syncGear(a);assert.deepEqual(changes(),[[2]]);
armor.magicArmor=false;
const shield=add("Shield","armor");shield.shield="Small";
await syncGear(a);assert.deepEqual(changes(),[[-2,2]]);
items.length=0;await syncGear(a);assert.equal(effects.length,0);
const belt=add("Girdle of Giant Strength (Fire 22)");belt.secretId="hidden";
await syncGear(a);assert.equal(effects.length,0);
belt.secretId="";await syncGear(a);assert.deepEqual(changes(),[[22,0]]);
belt.bag="bag";add("Gauntlets of Ogre Power");await syncGear(a);
assert.deepEqual(physical(a,"Thrown"),{hit:3,damage:6});
assert.equal(physical(a,"Bow").damage,0);
items.length=0;add("Boots of Speed").weight=60;
await syncGear(a);prepareLoad(a);assert.equal(a.system.resources.movement,20);
hp.value=0;await syncGear(a);assert.equal(effects.length,0);
hp.value=7;
globalThis.Hooks={on(){}};
globalThis.foundry={utils:{escapeHTML:String}};
globalThis.ChatMessage={getSpeaker:()=>({})};
const rolls=[];
globalThis.Roll=class{constructor(f){this.formula=f;this.total=6}evaluate(){return this}toMessage(){rolls.push(this.formula)}};
const s=add("Potion of Healing"),p=items.at(-1);
Object.assign(s,{charges:1,chargeMax:1,chargeCost:1});
p.update=d=>{s.charges=d["system.charges"]};
const adjust=(_,a,n)=>hp.value=Math.min(hp.max,hp.value+n);
registerMagicItems({adjust,isDead:()=>false});
const attempts=await Promise.allSettled([spend(p,gm,1),spend(p,gm,1)]);
assert.deepEqual(attempts.map(t=>t.status),["fulfilled","rejected"]);
assert.equal(hp.value,10);assert.equal(s.charges,0);
s.charges=1;await assert.rejects(spend(p,gm,1),/injured/);
hp.value=1;p.name="Potion of Extra-healing";
registerMagicItems({adjust:()=>{throw Error("cancel")},isDead:()=>false});
await assert.rejects(spend(p,gm,1),/cancel/);assert.equal(s.charges,1);
registerMagicItems({adjust,isDead:()=>false});await spend(p,gm,1);
assert.deepEqual(rolls,["2d4+2","3d8+3"]);
console.log("Protection, identification, strength, speed, potion charges and recovery OK");

// Passive modifiers must be reversible and must not feed back into their own rank.
items.length=0;
a.system.abilities.dexterity.value=13;
a.system._source.abilities={dexterity:{value:13,temporary:0}};
const gloves=add("Gauntlets of Dexterity");
await syncGear(a);
assert.deepEqual(changes(),[[2]]);
a.system.abilities.dexterity.temporary=2;
await syncGear(a);
assert.deepEqual(changes(),[[2]]);
gloves.equipped=false;
const custom=add("Silver token");
custom.equipBonuses=JSON.stringify({ac:2,saves:1,damage:-1,initiative:2,charisma:3,invalid:9});
const second=add("Silver token");
second.equipBonuses=custom.equipBonuses;
await syncGear(a);
assert.deepEqual(changes(),[[-2,1,-1,-2,3]]);
custom.equipped=second.equipped=false;
await syncGear(a);assert.equal(effects.length,0);
custom.equipped=true;custom.secretId="hidden";
await syncGear(a);assert.equal(effects.length,0);
custom.secretId="";custom.equipBonuses='{"ac":99,"damage":-2}';
await syncGear(a);assert.deepEqual(changes(),[[-2]]);
custom.ground=true;await syncGear(a);assert.equal(effects.length,0);

import assert from "node:assert/strict";
import {weaponBoost,weaponHint} from "../scripts/weapon-powers.mjs";
import {library,makeEntry} from "../scripts/magic-library.mjs";
import {magicView,magicAction} from "../scripts/magic-items.mjs";
const gm={isGM:true,id:"gm"};
globalThis.game={user:gm,users:{activeGM:gm}};
let choice,formula,chat;
globalThis.foundry={utils:{escapeHTML:String},applications:{api:{HandlebarsApplicationMixin:()=>class{},DialogV2:{prompt:async()=>choice}},sheets:{}}};
globalThis.ChatMessage={getSpeaker:()=>({}),create:m=>chat=m};
globalThis.Roll=class{constructor(f){formula=f}evaluate(){this.total=6;return this}toMessage(){}};
const {profile,weaponDamage}=await import("../scripts/items.mjs");
const hero={items:[],effects:[],system:{training:{damage:0},identity:{className:"Fighter"},abilities:{strength:{value:12,temporary:0}}}};
const cases=[
 ["Tiny or Small",{size:"T"},1],
 ["larger than man-sized",{size:"L"},1],
 ["vs. reptiles",{creature:"Reptile"},3],
 ["regenerating creatures",{},2],
 ["vs. lycanthropes",{creature:"Lycanthrope"},2],
 ["vs. magic users",{},1]
];
for(const [part,training,boost] of cases){
 const {item}=await makeEntry(library.find(e=>e.id===108&&e.title.includes(part)).key,async()=>1);
 assert.equal(item.type,"weapon",part);
 const target={system:{training,monster:{regen:3},identity:{className:"Mage"}}};
 const base=item.system.magicBonus;
 assert.ok(weaponHint(item));
 assert.equal(weaponBoost(item,hero),0);
 const resolved=profile(hero,item,target);
 assert.equal(resolved.boost,boost,part);
 item.system.damageBonus=0;
 await weaponDamage(hero,"",item,false,{resolved,training:{damage:0}},item);
 assert.ok(formula.endsWith("+ ("+(base+boost)+")"),formula);
 assert.equal(item.system.magicBonus,base);
 item.system.secretId="unknown";
 assert.equal(weaponBoost(item,target),0);
 assert.equal(weaponHint(item),"");
}
const device={id:"wand",name:"Wand of Fire",actor:hero,type:"equipment",isOwner:true,system:{quantity:1,charges:4,chargeMax:10,chargeCost:1},update(p){this.system.charges=p["system.charges"]}};
hero.items.get=()=>device;
assert.match(magicView(device).automation.join(" "),/Fireball \/ 2 charges/);
choice=null;
await magicAction(device,"manual-device");
assert.equal(device.system.charges,4);
choice={label:"Flame",cost:5};
await assert.rejects(magicAction(device,"manual-device"),/charge cost/);
choice.cost=3;
await magicAction(device,"manual-device");
assert.equal(device.system.charges,1);
assert.match(chat.content,/spent 3/);
assert.match(magicView(device).automation.join(" "),/insufficient/);
game.user={isGM:false};
await assert.rejects(magicAction(device,"manual-device"),/active GM/);
assert.ok(!magicView(device).manual);
device.system.secretId="hidden";
assert.deepEqual(magicView(device).automation,[]);
delete device.system.secretId;
device.name="Potion of Speed";
assert.match(magicView(device).automation[0],/5d4 rounds/);
device.name="Wizard scroll - L1 Sleep";
assert.match(magicView(device).automation[0],/erased/);
game.user=gm;
await assert.rejects(magicAction(device,"refill"),/Unknown/);
console.log("Six compendium weapon bonuses, manual activation, charge checks and item guidance passed.");

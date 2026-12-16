import assert from "node:assert/strict";
import {registerItemSaves,targets,attacks,outcome,itemSaves} from "../scripts/item-saves.mjs";
import {deal} from "../scripts/damage.mjs";


const ns="adnd2e-native",gm={isGM:true,id:"g"},messages=[],prompts=[],rolls=[],cards=[],warnings=[];
let enabled=false,setting;
globalThis.game={user:gm,users:{activeGM:gm},settings:{get:()=>enabled,register:(n,k,s)=>setting=s}};
globalThis.Hooks={on(){}};
globalThis.ChatMessage={create:async m=>{
 const msg={...m,id:messages.length+1,getFlag(n,k){return this.flags[n][k]},async setFlag(n,k,v){this.flags[n][k]=v}};
 messages.push(msg);return msg;
}};
globalThis.ui={notifications:{warn:m=>warnings.push(m)}};
globalThis.Roll=class{
 constructor(s){assert.equal(s,"1d20")}
 async evaluate(){this.total=rolls.shift();return this}
 async toMessage(m,opts){assert.equal(opts.rollMode,"selfroll");assert.deepEqual(m.whisper,["g"]);messages.push(m)}
};
globalThis.foundry={utils:{escapeHTML:s=>s.replaceAll("<","&lt;")},applications:{api:{DialogV2:{prompt:async d=>{
 assert.ok(prompts.length);const f=prompts.shift();if(!f)return null;
 if(typeof f==="function")return f(d);
 return d.ok.callback(null,{form:{elements:f}});
}}}}};
const {breathDamage}=await import("../scripts/monster-auto.mjs");
const {deviceDamage}=await import("../scripts/devices.mjs");
registerItemSaves(c=>cards.push(c));
assert.equal(setting.default,false);assert.equal(setting.scope,"world");assert.equal(setting.restricted,true);
assert.equal(Object.keys(targets).length,13);assert.equal(Object.keys(attacks).length,9);
for(const material in targets)for(const kind in attacks){
 const result=outcome(material,kind,0,10);
 if(!result)continue;
 assert.equal(outcome(material,kind,0,result.need).ok,true);
 assert.equal(outcome(material,kind,0,result.need-1).ok,false);
 assert.equal(outcome(material,kind,40,1).ok,false);
 assert.equal(outcome(material,kind,-40,20).ok,true);
}
assert.equal(outcome("Cloth","fall",0,10),null);
assert.equal(outcome("Potions","fire",1,16).ok,true);
assert.equal(outcome("Glass","lightning",0,16).ok,false);
assert.throws(()=>outcome("Glass","invalid",0,1));
const items=[];items.get=id=>items.find(i=>i.id===id);
const a={items,name:"Mage",uuid:"A",documentName:"Actor"};
const potion={name:"<Potion>",id:"p",type:"equipment",system:{quantity:2},async update(p){this.system.quantity=p["system.quantity"]},async delete(){items.splice(items.indexOf(this),1)}};
items.push(potion);
const adjust=async()=>{};
await deal(a,a,10,"fire",adjust,true);
await assert.rejects(itemSaves(a),/Enable/);
enabled=true;
await breathDamage(a,a,12,true,adjust,"fire");
await deal(a,a,12,"fire",adjust);
await deal(a,a,0,"acid",adjust,true);
assert.equal(messages.length,0);
await breathDamage(a,a,12,false,adjust,"fire");
assert.equal(cards.length,1);const msg=messages[0];
assert.deepEqual(msg.whisper,["g"]);
assert.equal(msg.getFlag(ns,"itemExposure").kind,"fire");
const pick={attack:{value:"fire"},pick0:{checked:true},mat0:{value:"Potions"},mod0:{valueAsNumber:1}};
const remove={remove0:{checked:true}};
prompts.push(null);
await itemSaves(a,"fire",msg);assert.equal(msg.getFlag(ns,"itemExposure").done,false);
prompts.push(pick,null);rolls.push(15);
await itemSaves(a,"fire",msg);assert.equal(potion.system.quantity,2);
assert.ok(messages.at(-1).flavor.includes("&lt;Potion>"));
await assert.rejects(itemSaves(a,"fire",msg),/Already/);
prompts.push(pick);rolls.push(16);await itemSaves(a);
assert.equal(potion.system.quantity,2);
prompts.push(pick,remove);rolls.push(1);await itemSaves(a);
assert.equal(potion.system.quantity,1);
prompts.push(pick,d=>{potion.name="Changed";return d.ok.callback(null,{form:{elements:remove}})});rolls.push(1);await itemSaves(a);
assert.match(warnings.pop(),/changed/);
potion.system.cursed=potion.system.equipped=true;
prompts.push(pick,remove);rolls.push(1);await itemSaves(a);
assert.match(warnings.pop(),/bound/);
potion.system.equipped=false;
await deviceDamage(a,a,{damage:5,damageType:"lightning"},false,adjust);
assert.equal(cards.length,2);
game.user={id:"p",isGM:false};
await assert.rejects(itemSaves(a),/active GM/);
game.user=gm;
prompts.push(pick,remove);rolls.push(1);await itemSaves(a);
assert.equal(items.length+rolls.length+prompts.length+warnings.length,0);
console.log("DMG item saves, access, prompts, rolls, stack handling and stale inventory passed");

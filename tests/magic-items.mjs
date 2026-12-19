import assert from "node:assert/strict";
import {configure,conceal,identifyItem,magicAction,magicView,registerMagicItems,spend,bound} from "../scripts/magic-items.mjs";
import {inventoryRows,relocate} from "../scripts/load.mjs";
import {moveItem,transferable} from "../scripts/loot.mjs";
const gm={id:"g",isGM:true},p={id:"p",active:true},other={id:"o",active:true};
const messages=[],hooks={};let serial=0;
globalThis.game={user:gm,users:{activeGM:gm},journal:[]};
globalThis.Hooks={on:(k,f)=>hooks[k]=f};
globalThis.ui={notifications:{warn:()=>{}}};
globalThis.foundry={utils:{escapeHTML:s=>s.replaceAll("<","&lt;"),randomID:()=>String(++serial)}};
globalThis.CONFIG={JournalEntry:{documentClass:{create:async data=>{
 const flags=data.flags["adnd2e-native"];
 const j={...data,getFlag:(_,k)=>flags[k],setFlag:async(_,k,v)=>flags[k]=v};
 game.journal.push(j);return j;
}}}};
globalThis.ChatMessage={getSpeaker:()=>({}),create:async m=>messages.push(m)};
function actor(name){
 const items=[];items.get=id=>items.find(i=>i.id===id);
 return {items,name,id:name,uuid:name,documentName:"Actor",system:{identity:{}},testUserPermission:u=>u===p,
 async createEmbeddedDocuments(_,rows){return rows.map(data=>{
 const i={...structuredClone(data),id:String(++serial),actor:this,isOwner:true,
 toObject(){return structuredClone({system:this.system,type:this.type,name:this.name})},
 async update(patch){for(const [k,v] of Object.entries(patch))if(k==="name")this.name=v;else this.system[k.slice(7)]=v}};
 items.push(i);return i;
 })},async deleteEmbeddedDocuments(_,[id]){return items.splice(items.indexOf(items.get(id)),1)}};
}
const chest=actor("Chest"),a=actor("Scout");
const [wand]=await chest.createEmbeddedDocuments("Item",[{type:"equipment",name:"Wand of Cold",system:{quantity:1,weight:1,notes:"Keep cold",description:"Rare"}}]);
const conf={chargeMax:5,charges:4,chargeCost:2,power:"Frost <test>",cursed:true};
await assert.rejects(configure(wand,{...conf,charges:6}),/charges/);
await configure(wand,conf);await conceal(wand,"Blue stick");
assert.equal(game.journal[0].ownership.default,0);
assert.equal(magicView(wand).trueName,"Wand of Cold");
assert.doesNotMatch(JSON.stringify(wand.toObject()),/Cold|Frost|Keep cold|Rare/);
await moveItem(chest,[a],wand.id,1);
const i=a.items[0];assert.equal(i.name,"Blue stick");assert.equal(i.system.charges,0);assert.equal(i.system.chargeMax,0);assert.equal(i.system.cursed,false);
game.user=p;assert.equal(magicView(i).trueName,undefined);assert.equal(inventoryRows(a)[0].charged,false);
await assert.rejects(identifyItem(i),/GM/);await assert.rejects(magicAction(i,"lift"),/GM/);
game.user=gm;await assert.rejects(spend(i,p,4),/Identify/);
await identifyItem(i);assert.equal(i.name,"Wand of Cold");assert.equal(i.system.charges,4);assert.equal(i.system.cursed,true);assert.equal(i.system.notes,"Keep cold");
assert.equal(i.system.description,"Rare");assert.equal(inventoryRows(a)[0].charged,true);
await assert.rejects(spend(i,other,4),/owner/);
const results=await Promise.allSettled([spend(i,p,4),spend(i,p,4)]);
assert.equal(results.filter(r=>r.status==="fulfilled").length,1);assert.equal(i.system.charges,2);
assert.match(messages[0].content,/&lt;test>/);
registerMagicItems();globalThis.fromUuid=async uuid=>uuid===a.uuid?a:null;
game.user=p;await magicAction(i,"use");const request=messages.at(-1);
const msg={author:p,getFlag:(n,k)=>request.flags[n][k]};
game.user=gm;
await hooks.createChatMessage(msg,{},other.id);assert.equal(i.system.charges,2);
await hooks.createChatMessage(msg,{},p.id);assert.equal(i.system.charges,0);
await assert.rejects(spend(i,p,0),/insufficient/);await magicAction(i,"refill");assert.equal(i.system.charges,5);
i.system.equipped=true;assert.ok(bound(i));assert.equal(transferable(a,i),false);
assert.equal(hooks.preDeleteItem(i),false);assert.equal(hooks.preUpdateItem(i,{system:{equipped:false}}),false);
await assert.rejects(relocate(a,i.id,"ground"),/bound/);
await magicAction(i,"lift");assert.ok(!bound(i));await relocate(a,i.id,"ground");
await assert.rejects(spend(i,p,5),/unpack/);
game.user=p;assert.equal(hooks.preUpdateItem(i,{system:{charges:9}}),false);
console.log("Concealment, GM record, loot transfer, owner request, duplicate charges, refill, curse and release OK");

game.user=gm;
const [charm]=await a.createEmbeddedDocuments("Item",[{type:"equipment",name:"Lucky charm",system:{quantity:1}}]);
foundry.applications={api:{DialogV2:{prompt:async d=>d.ok.callback(null,{form:{elements:new Proxy({},{get:(_,key)=>({valueAsNumber:key==="saves"?2:0})})}})}}};
await magicAction(charm,"equip-bonuses");
assert.equal(magicView(charm).bonuses,"Saving throws +2");
await conceal(charm,"Old coin");
assert.equal(charm.system.equipBonuses,"");
game.user=p;
assert.equal(hooks.preUpdateItem(charm,{"system.equipBonuses":"{}"}),false);
assert.equal(magicView(charm).bonuses,"");
await assert.rejects(magicAction(charm,"equip-bonuses"),/GM/);
game.user=gm;
await identifyItem(charm);
assert.equal(magicView(charm).bonuses,"Saving throws +2");

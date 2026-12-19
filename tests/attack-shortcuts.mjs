import assert from "node:assert/strict";
const hooks={},macros=[],assigned=[],warn=[];
const weapon={id:"w1",name:"Sword",type:"weapon",system:{equipped:true}};
const actor={type:"character",name:"Player",isOwner:true,uuid:"Actor.A",system:{training:{}},items:[weapon]};
Object.assign(globalThis,{
 Hooks:{on:(n,f)=>hooks[n]=f,once(){}},
 game:{user:{targets:[],assignHotbarMacro:(m,s)=>assigned.push([m,s])},macros},
 Macro:{create:async data=>{const m={...data,isOwner:true,getFlag:(n,k)=>data.flags[n][k]};macros.push(m);return m}},
 ui:{notifications:{info(){},warn:t=>warn.push(t)}},fromUuid:async id=>id===actor.uuid?actor:null,
 foundry:{utils:{randomID:()=>"token"+macros.length},applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}}}
});
const {bindAttack,registerShortcuts,useFavorite}=await import("../scripts/attack-shortcuts.mjs");
let attack;
registerShortcuts((a,x)=>{assert.equal(a,actor);attack=x});
const star={},box={querySelector:q=>q==="[data-favorite]"?star:{},addEventListener(){}};
const root={querySelector:q=>q==="[data-quick-strike]"?box:q.includes("bonus")?{value:"2"}:q.includes("ac")?{value:"10"}:null};
bindAttack(root,actor);
let data;
star.ondragstart({dataTransfer:{setData:(k,v)=>data=JSON.parse(v)},stopPropagation(){}});
assert.equal(hooks.hotbarDrop(null,{type:"Item"},"7"),undefined);
assert.equal(hooks.hotbarDrop(null,data,"7"),false);
await new Promise(r=>setImmediate(r));
assert.equal(assigned[0][1],7);
await star.onclick({stopPropagation(){}});
assert.equal(macros.length,1);
assert.equal(hooks.chatMessage(null,"hello"),undefined);
assert.equal(hooks.chatMessage(null,macros[0].command),false);
await new Promise(r=>setImmediate(r));
assert.equal(attack.bonus,2);assert.equal(attack.name,"Attack");assert(!attack.targets);
assert.deepEqual(warn,[]);
weapon.id="w2";
await assert.rejects(useFavorite(macros[0].command,assert.fail),/Equip/);
actor.isOwner=false;
await assert.rejects(useFavorite(macros[0].command,assert.fail),/not owned/);
console.log("Attack hotbar drag, reuse, activation, ownership and equipment checks passed");

import assert from "node:assert/strict";
import {registerMagicItems,spend,magicAction} from "../scripts/magic-items.mjs";
import {deviceDamage,planDevice} from "../scripts/devices.mjs";
const gm={id:"gm",isGM:true},pc={id:"player",active:true},hooks={},cards=[],messages=[],flags={};
const actor=uuid=>({uuid,name:uuid,documentName:"Actor",type:"character",effects:[],system:{
 identity:{race:"Human",className:"Mage"},abilities:{intelligence:{value:12,temporary:0}},resources:{hitPoints:{value:12,max:50}}}});
const a=actor("caster"),b=actor("first"),c=actor("second");
a.testUserPermission=u=>u===pc;
const tokens=[b,c].map(actor=>({id:actor.uuid,actor,visible:true,document:{},center:{x:1,y:1}}));
a.getActiveTokens=()=>[];
globalThis.canvas={ready:true,scene:{id:"scene",grid:{distance:5,size:100,units:"ft"}},tokens:{controlled:[],placeables:tokens,get:id=>tokens.find(t=>t.id===id)}};
globalThis.game={user:gm,users:{activeGM:gm},time:{worldTime:0},combat:{started:true,id:"combat",round:1}};
globalThis.Hooks={on:(k,f)=>hooks[k]=f};
globalThis.ChatMessage={getSpeaker:()=>({}),create:m=>messages.push(m)};
globalThis.fromUuid=async id=>id===a.uuid?a:null;
let accept=false,choice=null;
globalThis.foundry={utils:{escapeHTML:String},applications:{api:{DialogV2:{
 confirm:async()=>accept,prompt:async opts=>opts.window.title.startsWith("Area")?tokens:choice}}}};
globalThis.Roll=class{
 constructor(formula){this.total=formula==="6d6"?16:9;this.dice=[{results:[1,1,2,3,4,5].map(result=>({result}))}]}
 evaluate(){return this}toMessage(){}
};
const i={name:"Wand of Fire",id:"wand",isOwner:true,actor:a,type:"equipment",
 system:{charges:12,chargeCost:1,chargeMax:12,quantity:1},getFlag:(_,k)=>flags[k],
 update(p){for(const [k,v] of Object.entries(p))if(k==="system.charges")this.system.charges=v;else flags[k.split(".").at(-1)]=v}};
a.items={get:id=>id===i.id?i:null};
const api={blocked:()=>false,isDead:()=>false,illnessSave:(_,k)=>{assert.equal(k,"rod");return {target:12,bonus:1}},
 adjust:(_,b,n)=>{b.system.resources.hitPoints.value+=n},publishSaves:(_,name,rows)=>cards.push({name,rows})};
registerMagicItems(api);
const req=(power,targets=[b.uuid])=>({power,targets,scene:"scene",itemName:i.name});
const cast=power=>spend(i,gm,i.system.charges,req(power));
await magicAction(i,"use");assert.equal(i.system.charges,12);
await assert.rejects(cast("Unknown"),/power/);
await assert.rejects(spend(i,gm,12,req("Fireball",["missing"])),/unavailable/);
await assert.rejects(spend(i,pc,12,req("Fireball")),/approval/);
game.user=pc;pc.targets=new Set([tokens[0]]);choice={power:"Fireball",area:true};
await magicAction(i,"use");
const request=messages.at(-1),msg={author:pc,getFlag:(n,k)=>request.flags[n][k]};
game.user=gm;
const trigger=()=>hooks.createChatMessage(msg,{},pc.id);
await trigger();assert.equal(i.system.charges,12);
accept=true;await trigger();await trigger();
assert.equal(i.system.charges,10);assert.equal(cards.length,1);
const [r1,r2]=cards[0].rows;
assert.equal(r1.damage,18);assert.equal(r2.damage,18);
assert.equal(await deviceDamage(a,b,r1,true,api.adjust),9);
c.type="npc";c.system.monster={damageRates:{fire:50}};
assert.equal(await deviceDamage(a,c,r2,false,api.adjust),9);
await assert.rejects(cast("Burning Hands"),/round/);
game.combat.round++;
i.name="Wand of Paralyzation";
await cast("Paralyzation");assert.equal(cards.at(-1).rows[0].conditionRequest.rounds,9);
i.name="Staff of Curing";await cast("Cure Wounds");assert.equal(b.system.resources.hitPoints.value,12);
await assert.rejects(cast("Cure Wounds"),/limit/);
game.time.worldTime=86400;await cast("Cure Wounds");
i.name="Rod of Terror";await cast("Terror");assert.equal(cards.at(-1).rows[0].terror,true);
for(const [name,power] of [["Wand of Frost","Cone of Cold"],["Wand of Lightning","Lightning Bolt"],["Staff of the Magi","Ice Storm"],["Staff of Power","Fireball"],["Wand of Magic Missiles","Magic Missile"],["Wand of Fear","Fear"]]){
 game.combat.round++;
 i.name=name;
 assert.equal(planDevice(i,req(power),gm,api).p.name,power);
}
i.system.charges=1;i.name="Wand of Fire";
await assert.rejects(cast("Fireball"),/charges/);assert.equal(i.system.charges,1);
console.log("Devices: area preview, approval, cancellation, saves, resistance, limits and charges OK");

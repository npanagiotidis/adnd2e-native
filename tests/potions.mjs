import assert from "node:assert/strict";
import {registerMagicItems,spend} from "../scripts/magic-items.mjs";
import {expirePotions,fireWard,protectedAttack,potionActive} from "../scripts/potions.mjs";
import {submerged} from "../scripts/underwater.mjs";
import {enchanted} from "../scripts/magic-tables.mjs";
import {queue} from "../scripts/queue.mjs";
const ns="adnd2e-native",gm={isGM:true,id:"gm"},hooks={},messages=[],rolls=[];
globalThis.Hooks={on:(name,fn)=>hooks[name]=fn};
globalThis.ChatMessage={getSpeaker:()=>({}),create:m=>messages.push(m)};
globalThis.foundry={utils:{escapeHTML:String},documents:{ActiveEffect:{implementation:{getEffectStart:()=>({})}}}};
globalThis.Roll=class{
 constructor(formula){this.formula=formula;this.total=rolls.shift();assert.ok(Number.isInteger(this.total),formula)}
 evaluate(){return this}
 toMessage(m){messages.push(m)}
};
let cancel=false;
const a={uuid:"Actor.1",name:"Ria",effects:[],system:{training:{magicalYears:0},identity:{className:"Fighter"}},
 update(p){this.system.training.magicalYears=p["system.training.magicalYears"]},
 createEmbeddedDocuments(type,[d]){
  assert.equal(type,"ActiveEffect");if(cancel)return [];
  const e={...d,active:true,getFlag:(n,k)=>d.flags[n][k],setFlag:(n,k,v)=>d.flags[n][k]=v,delete(){a.effects.splice(a.effects.indexOf(e),1)}};
  a.effects.push(e);return [e];
 }};
globalThis.game={user:gm,users:{activeGM:gm},time:{worldTime:0},actors:[a]};
const i={id:"p",uuid:"Actor.1.Item.p",actor:a,type:"equipment",update(p){this.system.charges=p["system.charges"]}};
a.items={get:()=>i};
function fill(name,n=1){
 i.name="Potion of "+name;
 i.system={charges:n,chargeMax:n,chargeCost:1,quantity:1};
}
const use=()=>spend(i,gm,i.system.charges);
registerMagicItems({blocked:()=>false,isDead:()=>false});
const tick=async seconds=>{game.time.worldTime+=seconds;hooks.updateWorldTime();await queue(()=>{})};
const seq=[3,8];
const generated=await enchanted(1,async()=>seq.shift());
assert.equal(generated.item.name,"Potion of Invisibility");assert.equal(generated.item.system.charges,8);
fill("Invisibility",8);rolls.push(3);
const results=await Promise.allSettled([use(),use()]);
assert.deepEqual(results.map(r=>r.status),["fulfilled","rejected"]);
assert.equal(i.system.charges,7);
assert.deepEqual(a.effects[0].statuses,["invisible"]);
await assert.rejects(use(),/already/);
await tick(1799);assert.equal(a.effects.length,1);await tick(1);assert.equal(a.effects.length,0);
fill("Speed");game.combat={started:true,id:"battle",round:3};rolls.push(5);
await use();
assert.equal(a.system.training.magicalYears,1);assert.equal(a.effects[0].system.changes[0].value,"2");
game.combat.round+=3;await expirePotions();await tick(180);
assert.ok(potionActive(a,"Haste"));
game.combat.round+=2;await expirePotions();assert.equal(a.effects.length,0);
assert.equal(a.system.training.magicalYears,1);
fill("Invulnerability");rolls.push(7);await use();
assert.ok(protectedAttack(a,a,false,{},null,false));
assert.ok(!protectedAttack(a,a,false,{magicBonus:1},null,false));
game.combat.round+=2;await expirePotions();game.combat=null;await expirePotions();
await tick(299);assert.equal(a.effects.length,1);await tick(1);assert.equal(a.effects.length,0);
fill("Giant Strength");a.system.identity.className="Mage";await assert.rejects(use(),/Warriors/);
assert.equal(i.system.charges,1);a.system.identity.className="Paladin";
rolls.push(6,20);await use();assert.equal(a.effects[0].system.changes[0].value,"24");await tick(3600);
fill("Fire Resistance");await use();
assert.deepEqual(fireWard(a,"fire",23,"6d6+1"),{damage:11,bonus:4});
assert.deepEqual(fireWard(a,"cold",23,"6d6"),{damage:23,bonus:0});
await tick(600);assert.equal(fireWard(a,"fire",23,"6d6").damage,23);
fill("Water Breathing",2);
const water={breathing:false};
a.effects.push({active:true,getFlag:(n,k)=>k==="kind"?"hazard-water":k==="water"?water:null});
rolls.push(64);await use();assert.ok(submerged(a).breathing);assert.equal(water.breathing,false);
await tick(64*60);assert.equal(submerged(a).breathing,false);assert.equal(i.system.charges,1);
a.effects.length=0;fill("Flying");rolls.push(5);cancel=true;
await assert.rejects(use(),/cancelled/);assert.equal(i.system.charges,1);cancel=false;
for(const name of ["Flying","Levitation","ESP","Clairaudience","Clairvoyance"]){
 fill(name);rolls.push(6);await use();assert.equal(a.effects.length,1);
 if(name==="Flying")assert.equal(a.effects[0].system.changes[0].value,"18");
 await tick(name==="ESP"?360:3600);assert.equal(a.effects.length,0);
}
assert.equal(rolls.length,0);
assert.ok(messages.some(m=>m.content?.includes("Speed ended")));
console.log("Potion effects, charges, expiry, overlap, class limits, change of clocks and rollback OK");

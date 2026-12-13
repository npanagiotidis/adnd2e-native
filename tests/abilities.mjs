import assert from "node:assert/strict";
import {strength,dexterity,constitution,intelligence,wisdom,charisma,abilityView,hpMaximum,physical,defense,reaction} from "../scripts/abilities.mjs";
for(let n=1;n<=25;n++){
 for(const row of [strength(n),dexterity(n),constitution(n,true),constitution(n,false),intelligence(n),wisdom(n),charisma(n)]){
  assert.ok(Object.values(row).every(v=>v!==undefined&&!Number.isNaN(v)));
 }
}
for(const [p,hit,dmg] of [[0,1,2],[1,1,3],[50,1,3],[51,2,3],[75,2,3],[76,2,4],[90,2,4],[91,2,5],[97,2,5],[99,2,5],[100,3,6]]){
 const row=strength(18,p);assert.equal(row.hit,hit);assert.equal(row.damage,dmg);
}
assert.equal(strength(18,100).label,"18/00");
assert.equal(strength(18,97).locked,3);
assert.equal(strength(19,100).damage,7);
assert.equal(strength(25).carry,1535);
assert.equal(dexterity(19).missile,3);
assert.equal(dexterity(15).ac,-1);
assert.equal(dexterity(1).ac,5);
assert.equal(constitution(17,true).hp,3);
assert.equal(constitution(17,false).hp,2);
assert.equal(constitution(25,true).poison,4);
assert.equal(constitution(25,true).regen,1);
assert.equal(intelligence(8).level,0);
assert.equal(intelligence(18).learn,85);
assert.equal(intelligence(19).limit,null);
assert.deepEqual(wisdom(24).bonus.slice(-2),[6,6]);
assert.equal(wisdom(2).fail,60);
assert.equal(wisdom(1).mind,-6);
assert.ok(wisdom(20).immune.includes("Hold Person"));
assert.equal(charisma(18).reaction,7);
assert.equal(reaction(5,"hostile"),"Flight");
assert.equal(reaction(14,"indifferent"),"Cautious");
assert.equal(reaction(19,"friendly"),"Hostile");
const abilities=Object.fromEntries(["strength","dexterity","constitution","intelligence","wisdom","charisma"].map((k,i)=>[k,{value:[18,19,17,18,17,17][i],temporary:0}]));
const s={identity:{race:"High Elf",className:"Fighter/Mage",level:18},abilities,training:{exceptional:97,hitDiceLog:"8, 6, 5",fixedHP:0},combat:{armorClass:10},magic:{known:[],schools:[],prepared:[]}};
const a={system:s,effects:[],items:[],uuid:"fixture",isOwner:true,toObject:()=>({system:s}),async update(p){for(const [k,v] of Object.entries(p))s.magic[k.split(".").pop()]=v}};
assert.equal(abilityView(a).str.label,"18/97");
assert.deepEqual(physical(a,"Long sword"),{hit:2,damage:5});
assert.deepEqual(physical(a,"Bow"),{hit:3,damage:0});
assert.deepEqual(physical(a,"Bow",{strBow:true}),{hit:5,damage:5});
assert.deepEqual(physical(a,"Crossbow"),{hit:3,damage:0});
assert.deepEqual(physical(a,"Thrown"),{hit:5,damage:5});
assert.equal(defense(a),-4);assert.equal(defense(a,true),0);
assert.equal(hpMaximum(s),28);assert.equal(hpMaximum(s,1),25);
s.identity.race="Halfling";assert.equal(abilityView(a).can,false);
s.identity.className="Mage";assert.equal(hpMaximum(s),25);
s.training.hitDiceLog="";assert.equal(hpMaximum(s),null);
s.training.hitDiceLog="1,2";abilities.constitution.value=23;assert.equal(hpMaximum(s),12);
abilities.constitution.value=1;assert.equal(hpMaximum(s),2);
const formulas=[],totals=[85,86];
Object.assign(globalThis,{Hooks:{on(){},once(){}},foundry:{applications:{api:{HandlebarsApplicationMixin:()=>class{}},sheets:{}},utils:{escapeHTML:String}},game:{user:{isGM:false},settings:{get:()=>true}},ChatMessage:{getSpeaker:()=>({})},Roll:class{constructor(f){formulas.push(f)}async evaluate(){this.total=totals.shift();return this}async toMessage(){}}});
const {equipmentAC}=await import("../scripts/items.mjs");
assert.equal(equipmentAC(a),6);
a.items.push({type:"armor",system:{equipped:true,armorValue:5}});
assert.equal(equipmentAC(a),1);
const {magicView,spellAction}=await import("../scripts/magic.mjs");
const levels=magicView(a).books[0].levels;assert.equal(levels.length,9);
const [first,second]=levels[0].learn;
await spellAction(a,"rollLearn",first.id);assert.deepEqual(s.magic.known,[first.id]);
await spellAction(a,"rollLearn",second.id);assert.deepEqual(s.magic.known,[first.id]);
abilities.intelligence.value=9;assert.equal(magicView(a).books[0].levels.length,4);
s.magic.known=levels[0].learn.slice(0,6).map(e=>e.id);
await assert.rejects(spellAction(a,"learn",levels[0].learn[6].id),/INT limit/);
s.identity.className="Cleric";abilities.wisdom.value=24;
assert.equal(magicView(a).books[0].levels[5].max,6);
console.log("Tables 1–6, exceptional STR, attack and armor, HP, reactions, learning and slots OK");

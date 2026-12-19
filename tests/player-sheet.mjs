import assert from "node:assert/strict";
const ns="adnd2e-native",owner={id:"player",active:true,targets:new Set()},gm={id:"gm",active:true,isGM:true};
const messages=[];
Object.assign(globalThis,{
 Hooks:{on(){},once(){}},
 game:{user:owner,users:{activeGM:gm},settings:{get:()=>undefined},actors:[]},
 canvas:{scene:{id:"scene"},ready:false},
 foundry:{applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String}},
 ChatMessage:{getSpeaker:()=>({}),create:async m=>messages.push(m)}
});
const {magicView,spellAction,preparedSpell}=await import("../scripts/magic.mjs");
const {spellCards,quickKey,visibleTargets}=await import("../scripts/player-sheet.mjs");
const {connect}=await import("../scripts/play.mjs");
connect(preparedSpell,async()=>false);
const shield="wizard.1.shield",missile="wizard.1.magic-missile",cure="priest.1.cure-light-wounds",fire="wizard.3.fireball";
const a={type:"character",isOwner:true,uuid:"actor",name:"Test",effects:[],items:[],
 system:{identity:{className:"Mage/Cleric",level:5},abilities:{intelligence:{value:18,temporary:0},wisdom:{value:16,temporary:0}},training:{},
 magic:{known:[shield,missile,fire],prepared:[shield,missile,missile,fire,cure],schools:[],rested:true,open:false}},
 async update(p){for(const [k,v] of Object.entries(p))this.system.magic[k.split(".").at(-1)]=v}};
const deck=spellCards(magicView(a));
assert.deepEqual(deck.levels,[1,3]);assert.equal(deck.cards.length,4);
const find=id=>deck.cards.find(s=>s.id===id);
assert.equal(find(missile).qty,2);assert.equal(find(shield).aim,"Self");
assert.equal(find(cure).aim,"One target");assert.equal(find(cure).time,5);
assert.equal(find(fire).area,true);assert.equal(find(fire).time,3);
assert.equal(quickKey(a,find(shield)),null);
const phase={key:"r1",open:true},combat=game.combat={round:1,id:"b",started:true,getFlag:()=>phase};
const c={actor:a,parent:combat,getFlag:()=>null};combat.turns=combat.combatants=[c];
owner.targets.add({id:"orc",name:"Orc",actor:{},document:{},isVisible:true});
owner.targets.add({id:"hidden",name:"Secret",actor:{},document:{hidden:true},isVisible:false});
assert.deepEqual(visibleTargets(owner),["Orc"]);
owner.targets.clear();
await spellAction(a,"cast",shield,0,null,false,quickKey(a,find(shield)));
const request=messages.at(-1).flags[ns].play;
assert.equal(request.time,1);assert.equal(request.declare,"r1");assert.deepEqual(request.targets,[]);
assert.equal(a.system.magic.prepared.length,5);
a.system.magic.silenced=true;
await assert.rejects(spellAction(a,"cast",missile,0,null,false,"r1"),/Silence/);
a.system.magic.silenced=false;
phase.open=false;assert.equal(quickKey(a,find(shield)),null);
delete game.combat;
a.system.magic.open=true;
await spellAction(a,"memorize",cure);
assert.equal(spellCards(magicView(a)).cards.find(x=>x.id===cure).qty,2);
await spellAction(a,"unprepare",cure);
await spellAction(a,"finish");assert.ok(preparedSpell(a,cure));
a.system.identity={className:"Abjurer",level:1};
Object.assign(a.system.magic,{open:true,known:[missile,shield],prepared:[missile],schools:[missile+"=1",shield+"=0"]});
await assert.rejects(spellAction(a,"memorize",missile),/specialty/);
await spellAction(a,"memorize",shield);
assert.equal(magicView(a).ready,2);
console.log("Prepared spell cards, prayer copies, specialist slots, silence, targets and declaration time passed");

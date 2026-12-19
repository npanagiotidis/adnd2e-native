import {ninthChoices} from "./ninth-circle.mjs";
import {seventhChoices} from "./seventh-circle.mjs";
import {sixthChoices} from "./sixth-circle.mjs";
import {fifthChoices,fifthTarget} from "./fifth-circle.mjs";
import {spellOptions} from "./fourth-circle.mjs";
import {classGroup} from "./core.mjs";
import {score,wisdom} from "./abilities.mjs";

const ns="adnd2e-native";
export function installSecond(add){
 const w=(...args)=>add("wizard",...args),p=(...args)=>add("priest",...args);
 const save={save:"negate"},record={mode:"record"};
 w("Alter Self","self","Disguise and physical adaptations. GM checks movement and shape.",0,2,{durationDie:"3d4"});
 w("Bind","self","Control a rope. GM adjudicates knots and restraints.",0,1,{time:2});
 w("Continual Light","one","Permanent 60 ft illumination on a willing bearer. GM handles hostile use.");
 w("Darkness, 15' Radius","one","15 ft darkness on a token. GM checks interactions with magical light.",10,1);
 w("Deeppockets","self","Track the enchanted garment. GM checks pocket capacity.",720,60);
 w("Detect Evil","self","GM reports qualifying emanations along the search path.",0,5);
 w("Detect Invisibility","self","GM reveals invisible creatures and objects within the search area.",0,5);
 w("ESP","single","GM describes surface thoughts after the scan.",0,1,save);
 w("Flaming Sphere","many","Select creatures struck directly. Save negates 2d4 fire. GM handles nearby heat and later movement.",0,1,{...save,mode:"damage",damageType:"fire",value:"2d4",shared:true});
 w("Fog Cloud","self","GM places the fog and checks visibility and wind.",4,1);
 w("Fools' Gold","self","Track the altered coins. GM resolves inspection.",0,60);
 w("Forget","many","One to four targets. Save adjusted by Wisdom and group size.",0,0,{...record,...save,time:2});
 w("Hypnotic Pattern","many","Select up to 24 HD. Damage ends fascination. GM handles the end of concentration.",0,0,save);
 w("Improved Phantasmal Force","self","Describe the illusion. GM checks disbelief and ends it after concentration.");
 w("Irritation","many","Itching against up to four targets. GM may end the penalties if the target scratches immediately.",3,0,save);
 w("Knock","self","GM opens up to two eligible closures or suppresses a wizard lock.",0,0,record);
 w("Leomund's Trap","self","GM records the false trap on the chosen object.",0,0,record);
 w("Levitate","one","Willing target. GM checks weight, vertical movement and attacks.",0,10);
 w("Locate Object","self","Describe the object and direction. GM checks distance and obstructions.",0,1);
 w("Magic Mouth","self","GM records a message and its trigger on an object.",0,0,record);
 w("Melf's Acid Arrow","single","Confirm a hit. 2d4 acid now, plus one extra round per three caster levels. Remove the effect to neutralize.",1,0,{mode:"damage",value:"2d4",damageType:"acid"});
 w("Misdirection","one","GM resolves the false reading when a divination is attempted.",480);
 w("Protection From Cantrips","one","Blocks the Cantrip spell.",300,60);
 w("Pyrotechnics","many","Fireworks mode. Failed save blinds for 1d4+1 rounds. GM verifies a flame source.",1,0,{...save,durationDie:"1d4",mode:"condition",condition:"blind"});
 w("Ray of Enfeeblement","single","Save or suffer weakness. GM checks unusual creatures and multi-die damage.",0,1,save);
 w("Rope Trick","self","GM tracks entry, occupancy and exit.",0,20);
 w("Scare","many","Under 6 HD only. Elves, half-elves and priests may save. GM checks planar immunity.",0,1,{...save,durationDie:"1d4"});
 w("Shatter","single","Select a crystalline creature. Save halves sonic damage. GM handles objects.",0,0,{mode:"damage",value:"@leveld6",cap:6,damageType:"sound",save:"half",shared:true});
 w("Spectral Hand","self","GM resolves remote touch attacks and destruction of the hand.",0,2);
 w("Stinking Cloud","many","Poison save or nausea. Assumes immediate exit. GM checks creatures remaining inside.",1,0,{...save,category:"poison",durationDie:"1d4",time:2});
 w("Strength","one","Roll by class. GM checks racial limits and exceptional Strength.",0,60,{casting:"1 turn"});
 w("Summon Swarm","self","GM places the swarm and checks movement, distraction and damage.");
 w("Tasha's Uncontrollable Hideous Laughter","many","INT modifies the save. Collapse next round, recover in the following round, then suffer weakness.",0,1,save);
 w("Web","many","Save at -2 to escape if space permits. GM checks anchoring, escape and burning.",0,20,{...save,mod:-2});
 w("Whispering Wind","self","GM delivers the message at the chosen destination.",0,0,record);
 w("Wizard Lock","self","GM records a permanent magical lock on the opening.",0,0,{...record,time:2});
 p("Augury","self","Roll the omen privately. GM gives the answer.",0,0,{...record,casting:"2 rounds"});
 p("Barkskin","one","Unarmored base AC 6, improved every four levels. GM checks other magical protections.",4,1);
 p("Detect Charm","self","GM privately identifies eligible charm effects.",10);
 p("Dust Devil","self","GM places a whirlwind and resolves attacks and cloud dispersal.",0,2);
 p("Enthrall","many","Select eligible listeners. GM checks language, attitude and end of speech.",0,0,save);
 p("Find Traps","self","GM reveals eligible traps along the search path.",30);
 p("Fire Trap","self","GM records the ward. Discharge deals 1d4 + level fire, save for half.",0,0,record);
 p("Flame Blade","self","GM resolves melee hits for 1d4+4 fire, +2 against undead.",4);
 p("Goodberry","self","Roll enchanted berries. GM tracks consumption and the daily healing limit.",1,1,{unit:1440});
 p("Heat Metal","many","Select exposed metal wearers after item saves. GM checks injuries in round five.",7);
 p("Messenger","single","Choose a suitable animal. GM handles the route and delivery.",0,1,{...save,unit:1440});
 p("Obscurement","self","GM places mist around the priest and adjusts visibility.",0,4);
 p("Produce Flame","self","GM resolves thrown flames for 1d4+1 fire and ignition.",0,1);
 p("Resist Fire/Resist Cold","one","Choose one element. Half damage and +3 against matching spell attacks.",0,1);
 p("Snake Charm","many","Select snakes within the caster HP limit. Choose their disposition.",0,0,{time:5});
 p("Speak With Animals","self","GM voices eligible animals and determines their reactions.",0,2);
 p("Spiritual Hammer","self","GM resolves attacks using the summoned hammer bonus.",3,1);
 p("Trip","many","Initial save or fall prone. GM checks surface, size, later crossings and stun.",0,10,save);
 p("Warp Wood","self","GM checks affected wood volume and item saves.",0,0,record);
 p("Withdraw","self","GM adjudicates the priest's additional mental actions.",1);
 p("Wyvern Watch","self","GM triggers the ward on entry, then checks paralysis.",480);
}

export const choices={
 ...ninthChoices,...seventhChoices,...fifthChoices,...sixthChoices,
 "Spell Immunity":spellOptions,
 "Fire Shield":["Warm","Chill"],
 Emotion:["Courage","Fear","Friendship","Happiness","Hate","Hope","Hopelessness","Sadness"],
 "Resist Fire/Resist Cold":["Fire","Cold"],
 "Snake Charm":["Angry","Calm","Torpid"]
};
export function checkSecond(r,targets,rank,a){
 const n=targets.length,hd=b=>b.system.training.hd||b.system.identity.level;
 if(["Hold Plant","Cloak of Bravery"].includes(r.second)&&n>4)throw Error("Choose up to four recipients.");
 if(r.second==="Rainbow Pattern"&&targets.reduce((sum,b)=>sum+Number(hd(b)),0)>24)throw Error("Choose up to 24 Hit Dice.");
 if(r.second==="Confusion"&&n>rank+4)throw Error("Choose up to level plus four creatures.");
 if(r.second==="Detect Lie")r.mod=-wisdom(score(a,"wisdom")).mind;
 if(["Flame Walk","Water Walk"].includes(r.second)&&n>Math.max(1,rank-4))throw Error("One recipient at level five, plus one per additional level.");
 if(r.second==="Hold Animal"&&(n>4||targets.some(b=>b.system.training.creature==="Undead")))throw Error("Choose up to four animals.");
 if(r.second==="Hold Undead"&&(n>3||targets.some(b=>b.system.training.creature!=="Undead")||targets.reduce((sum,b)=>sum+Number(hd(b)),0)>rank))throw Error("Select up to three undead within your caster level in HD.");
 if(r.second==="Vampiric Touch"&&(targets.some(b=>b.uuid===a.uuid||b.system.training.creature==="Undead"||b.system.resources.hitPoints.value<=0||!b.system.resources.hitPoints.max)||!a.system.resources.hitPoints.max))throw Error("Choose another living target and set maximum HP.");
 if(["Forget","Irritation"].includes(r.second)&&n>4)throw Error("Choose up to four targets.");
 if(r.second==="Hypnotic Pattern"&&targets.reduce((sum,b)=>sum+hd(b),0)>24)throw Error("Choose up to 24 Hit Dice.");
 if(r.second==="Snake Charm"&&targets.reduce((sum,b)=>sum+b.system.resources.hitPoints.value,0)>a.system.resources.hitPoints.value)throw Error("The snakes exceed your HP limit.");
 if(r.second.startsWith("Tasha")&&n>Math.max(1,Math.floor(rank/3)))throw Error("One target per three caster levels.");
}
export function secondTarget(r,b,count){
 const name=r.second,int=score(b,"intelligence"),id=b.system.identity,hd=b.system.training.hd||id.level;
 const rule={...r};
 if(name==="Hold Animal"||name==="Hold Plant")rule.mod+=[0,-4,-2,-1,0][count];
 if(name==="Control Undead"&&hd<=3)rule.save="";
 if(name==="Hold Undead"&&/\b(skeletons?|zombies?|ghouls?)\b/i.test(b.name))rule.save="";
 if(name==="Mass Suggestion")rule.mod-=count===1?4:1;
 if(name==="Eyebite"){
  if(b.system.training.creature==="Undead")return null;
  if(r.variant==="Sleep"&&hd<=4)rule.mod-=2;
  if(["Charm","Sicken"].includes(r.variant)&&b.type==="npc"&&b.system.training.creature==="Monster")rule.mod+=2;
 }
 if(name==="Suggestion"||name==="Mass Suggestion"){
  if(b.system.training.creature==="Undead")return null;
  rule.mod+=wisdom(score(b,"wisdom")).mind;
 }
 if(name==="Scare"){
  if(hd>=6||b.system.training.creature==="Undead")return null;
  if(!/elf/i.test(id.race)&&!id.className.split("/").some(c=>classGroup(c)==="priest"))rule.save="";
 }
 if(name==="Forget"||name==="Irritation")rule.mod+=count===1?(name==="Forget"?-2:-3):count===2?-1:0;
 if(["Forget","Mass Charm","Confusion","Chaos","Domination","Emotion","Fire Charm"].includes(name))rule.mod+=wisdom(score(b,"wisdom")).mind;
 if(name.startsWith("Tasha")){
  if(int<=4)return null;
  rule.mod+=int<=7?-6:int<=12?-4:int<=14?-2:0;
 }
 return fifthTarget(rule,b,int,hd);
}
export function strengthDie(b){
 const groups=b.system.identity.className.split("/").map(classGroup);
 return groups.includes("warrior")?"1d8":groups.some(k=>k==="priest"||k==="rogue")?"1d6":"1d4";
}
export const warded=(b,type)=>["fire","cold"].includes(type)&&b?.effects?.some(e=>e.active&&e.getFlag?.(ns,"kind")==="Resist Fire/Resist Cold"&&e.getFlag(ns,"element")===type);
export function pulseDice(name,step){
 if(name==="Heat Metal")return [null,"1d4","2d4","2d4","2d4","1d4"][step];
 if(name==="Melf's Acid Arrow"&&step>0)return "2d4";
}


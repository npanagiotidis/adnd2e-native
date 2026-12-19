import {privateSkill,sheetSkill} from "./searches.mjs";
import {turnRows,turningRules,commandMode} from "./turning.mjs";
import {classLevel} from "./core.mjs";
import {worn} from "./items.mjs";
import {levelGuide,family,races,sightRange,innateMR} from "./core.mjs";
// Player's Handbook, chapters 2 and 3. Token overrides are removed with the race Item.
export function visionEffect(feet){
 return {name:"Infravision · "+feet+" ft",transfer:true,flags:{"adnd2e-native":{vision:feet}},system:{changes:[
  {key:"token.sight.enabled",type:"override",value:"true",priority:10},
  {key:"token.sight.visionMode",type:"override",value:"darkvision",priority:11},
  {key:"token.sight.range",type:"upgrade",value:String(feet),priority:12},
  {key:"token.detectionModes.basicSight.range",type:"upgrade",value:String(feet),phase:"final",priority:13}
 ]}};
}
export function vision(a){
 const race=a.system.identity.race;
 return sightRange(race,a.system.training.stout);
}
export async function rollLineage(a){
 if(a.system.training.stout>=0)return a.system.training.stout;
 for(const [chance,range] of [[15,60],[25,30]]){
  const r=await new Roll("1d100").evaluate();
  await r.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:"Stout ancestry · "+range+" ft on "+chance+"%"});
  if(r.total<=chance)return range;
 }
 return 0;
}
async function syncVision(a){
 const item=a.items.get(a.system.identity.raceItemId);
 if(item?.type!=="race")return;
 if(a.system.identity.race==="Halfling"&&a.system.training.stout<0){
  await a.update({"system.training.stout":await rollLineage(a)});
 }
 const range=vision(a);
 const effect=item.effects.find(e=>e.getFlag("adnd2e-native","vision"));
 if(effect&&effect.getFlag("adnd2e-native","vision")!==range)await effect.delete();
 if(range&&!item.effects.some(e=>e.getFlag("adnd2e-native","vision")===range))
  await item.createEmbeddedDocuments("ActiveEffect",[visionEffect(range)]);
}
Hooks.once("ready",async()=>{
 if(!game.user.isGM||game.users.activeGM!==game.user)return;
 for(const a of game.actors)try{await syncVision(a)}catch(err){console.error("Infravision",a.name,err)}
});
const languages={
 Human:"Regional language · unlimited class advancement, dual-class eligible",
 Elf:"Common, elf, gnome, halfling, goblin, hobgoblin, orc, gnoll",
 "Half-Elf":"Common, elf, gnome, halfling, goblin, hobgoblin, orc, gnoll",
 Dwarf:"Common, dwarf, gnome, goblin, kobold, orc",
 Gnome:"Common, dwarf, gnome, halfling, goblin, kobold, burrowing mammals",
 Halfling:"Common, halfling, dwarf, elf, gnome, goblin, orc"
};
const skillNames=["Pick pockets","Open locks","Find / remove traps","Move silently","Hide in shadows","Detect noise","Climb walls","Read languages"];
const racial={Elf:[5,-5,0,5,10,5],Dwarf:[0,10,15,0,0,0,-10,-5],Gnome:[0,5,10,5,5,10,-15],"Half-Elf":[10,0,0,0,5],Halfling:[5,5,5,10,15,5,-15,-5]};
const dexMods={9:[-15,-10,-10,-20,-10],10:[-10,-5,-10,-15,-5],11:[-5,0,-5,-10],12:[0,0,0,-5],16:[0,5],17:[5,10,0,5,5],18:[10,15,5,10,10],19:[15,20,10,15,15]};
const armorMods={"Leather":[],"None":[5,0,0,10,5,0,10],"Elven chain":[-20,-5,-5,-10,-10,-5,-20],"Padded / studded":[-30,-10,-10,-20,-20,-10,-30],"Chain (Bard)":[-25,-10,-10,-15,-15,-10,-25,-5],"Heavier":[]};
const casting={
 Abjurer:"Abjuration / Alteration, Illusion",Conjurer:"Conjuration / Greater Divination, Invocation",
 Diviner:"Greater Divination / Conjuration",Enchanter:"Enchantment / Invocation, Necromancy",
 Illusionist:"Illusion / Necromancy, Invocation, Abjuration",Invoker:"Invocation / Enchantment, Conjuration",
 Necromancer:"Necromancy / Illusion, Enchantment",Transmuter:"Alteration / Abjuration, Necromancy"
};
export const specialist=a=>a.system.identity.className.split("/").find(n=>Object.hasOwn(casting,n));
const backstab=l=>Math.min(5,2+Math.floor((l-1)/4));
export function attackMod(a,target,weapon,kind,mode){
 const race=family(a.system.identity.race),{className}=a.system.identity,has=n=>className.split("/").includes(n);
 const enemy=family(target?.system.identity.race)||kind;
 const foe=kind||enemy;
 let mod=0;
 if(race==="Elf"&&["Bow","Long sword","Short sword"].includes(weapon))mod++;
 if(race==="Halfling"&&["Sling","Thrown"].includes(weapon))mod++;
 if(["Melee","Long sword","Short sword"].includes(weapon)){
  if(race==="Dwarf"&&["Orc","Half-Orc","Goblin","Hobgoblin"].includes(foe))mod++;
  if(race==="Gnome"&&["Kobold","Goblin"].includes(foe))mod++;
 }
 const attacker=a.system.training.creature||race;
 const giant=["Ogre","Troll","Ogre mage","Giant","Titan"].includes(attacker);
 if((foe==="Dwarf"&&giant)||(foe==="Gnome"&&(giant||["Gnoll","Bugbear"].includes(attacker))))mod-=4;
 if(has("Ranger")&&foe&&foe===a.system.training.enemy)mod+=4;
 if(has("Thief")&&mode==="backstab")mod+=4;
 if(mode==="aura")mod--;

 return mod;
}
export const kinds=["Orc","Half-Orc","Goblin","Hobgoblin","Kobold","Gnoll","Bugbear","Ogre","Troll","Ogre mage","Giant","Titan","Dwarf","Gnome","Undead","Dragon","Woodland","Bird","Mammal","Reptile","Lycanthrope","Other"];
export function innate(a){
 const {race,level,className}=a.system.identity;
 if(race==="Drow")return ["Dancing Lights","Faerie Fire","Darkness",...(level>=4?["Levitate","Know Alignment","Detect Magic"]:[]),...(className.split("/").includes("Cleric")?["Clairvoyance","Detect Lie","Suggestion","Dispel Magic"]:[])];
 if(race==="Deep Gnome")return ["Blindness","Blur","Change Self"];
 if(race==="Duergar")return ["Enlarge","Invisibility"];
 return [];
}
export function features(a){
 const {identity:{race:profile,className,level:l},training:t,abilities}=a.system;
 const race=family(profile);
 const armor=worn(a,"armor")?.system.category||t.armor;
 const has=n=>className.split("/").includes(n),notes=[],checks=[],daily=[];
 const note=(...n)=>notes.push(...n);
 const check=(name,goal,formula="1d100",high=false)=>checks.push({name,goal,formula,high});
 const stat=k=>abilities[k].value+abilities[k].temporary;
 const use=(key,label)=>daily.push({key,label,used:t.used.includes(key)});
 const sight=vision(a);
 if(sight)note("Infravision "+sight+" ft · token darkvision");
 if(races[profile]?.info)note(races[profile].info);
 if(innateMR(a))check("General magic resistance",innateMR(a));
 if(profile==="Deep Gnome")check("Freeze in place",60);
 if(profile.startsWith("Tallfellow")){check("Notice secret door",1,"1d6");note("Forest surprise +2")}
 for(const power of innate(a))use("power:"+power,power);
 if(languages[race]&&!races[profile]?.parent)note("Languages available · "+languages[race]);
 if(["Elf","Halfling"].includes(race))note("Quiet approach · enemy surprise −4, or −2 through a door. Requires no metal armor and isolation or a qualifying elf / halfling group.");
 if(race==="Elf")note("Attack +1 · bows except crossbows, long and short swords");
 if(race==="Halfling"){
  note("Attack +1 · sling or thrown. No exceptional Strength.",profile==="Halfling"?(sight===60?"Pure Stout":sight===30?"Mixed Stout":"No Stout ancestry"):profile);
  if(sight&&profile!=="Kender"){check("Passage slope",3,"1d4");check("Underground direction",3,"1d6")}
 }
 if(race==="Gnome"||race==="Dwarf"){
  note("Magic item malfunction · check only eligible items. Class and item exceptions apply.","Underground checks require concentration. Structural checks within 10 ft.");
  check("Magic item works",80);check("Passage slope",5,"1d6");
  if(race==="Gnome"){
   note("Melee +1 vs kobolds and goblins. Large foes including gnolls and bugbears attack at −4.");
   check("Unsafe construction",7,"1d10");check("Depth",4,"1d6");check("Direction",3,"1d6");
  }else{
   note("Melee +1 vs orcs, half-orcs, goblins and hobgoblins. Ogres, trolls, ogre magi, giants and titans attack at −4.");
   check("New passage",5,"1d6");check("Moving walls",4,"1d6");check("Stone traps and pits",3,"1d6");check("Depth",3,"1d6");
  }
 }
 const raceNotes=notes.splice(0);
 const guide=className.split("/").map(c=>levelGuide(profile,c,classLevel(a,c))).filter(Boolean).join(" / ");
 if(guide)note("Standard level limits · "+guide);

 if(has("Thief")||has("Bard"))note("Rogue · d6 through level 10");
 if(has("Druid"))note("Priest · d8 through level 9");
 if(has("Psionicist"))note("Psionicist · d6 through level 9");
 if(has("Cleric")&&classLevel(a,"Cleric")>=8)note("Stronghold and followers available");
 if(has("Thief")&&classLevel(a,"Thief")>=10)note("Thieves’ guild and followers available");
 if(has("Bard")&&classLevel(a,"Bard")>=9)note("Stronghold · 10d6 soldiers");
 if(has("Druid")&&classLevel(a,"Druid")===15)note("Grand Druid · six floating spell levels in addition to the base allocation");
 if(has("Druid")&&classLevel(a,"Druid")>=17)note("Hierophant · hibernation and access to elemental planes by rank");
 const warriorLevel=classLevel(a,"warrior");
 if(["Fighter","Paladin","Ranger"].some(has))note("Warrior · d10 through level 9 · "+(warriorLevel>=13?"2/1":warriorLevel>=7?"3/2":"1/1")+" standard melee attacks");
 if(has("Fighter")){
  if(className==="Fighter")note("Melee specialization · +"+"1 attack, +2 damage in melee · "+(warriorLevel>=13?"5/2":warriorLevel>=7?"2/1":"3/2")+" attacks");
  if(warriorLevel>=9)note("Stronghold and followers available");
 }
 if(has("Paladin")){
  const l=classLevel(a,"Paladin");
  note("Detect evil intent · 60 ft, concentrate in one direction","Disease immunity · saves +2 · protection aura 10 ft (−1 to attacks by summoned or specifically evil foes)","Holy sword · dispel hostile magic within 15 ft up to your level","Cure disease · "+Math.ceil(l/5)+" per week","Lawful good · tithe 10% · ten magic items maximum");
  use("hands","Lay on hands · "+2*l+" HP");
  if(l>=4)note("Warhorse quest available");
  if(l>=9)note("Priest magic · caster level "+Math.min(9,l-8));
 }
 if(has("Ranger")){
  const l=classLevel(a,"Ranger");
  note("Tracking bonus +"+Math.floor(l/3)+" · light armor permits two-weapon fighting without standard penalties","Animal empathy · hostile animals save vs rods at −"+Math.ceil(l/3),"Species enemy · +4 to hit, −4 to reactions");
  if(l>=8)note("Animal and Plant magic · caster level "+Math.min(9,l-7));
  if(l>=10)note("2d6 followers");
 }
 if(has("Cleric"))note("Priest · d8 through level 9 · all spheres except Animal, Plant and Weather. Elemental up to 3rd.");
 if(has("Druid")){
  const l=classLevel(a,"Druid");
  note("Druidic language · fire and electricity saves +2","Major spheres · All, Animal, Elemental, Healing, Plant, Weather. Minor · Divination.");
  if(l>=3)note("Identify plants, animals and pure water · pass through undergrowth · woodland languages");
  if(l>=7){note("Immune to charms from woodland creatures");}
  if(l>=12)note("Druid hierarchy · advancement requires available rank");
  if(l>=16)note("Hierophant · natural poison immunity, longevity and disguise");
 }
 const psion=has("Psionicist");
 const wis=Math.min(18,Math.max(15,stat("wisdom")));
 const potential=20+2*(wis-15)+Math.max(0,Math.min(18,stat("constitution"))-15)+Math.max(0,Math.min(18,stat("intelligence"))-15);
 const maxPSP=potential+(classLevel(a,"Psionicist")-1)*(10+wis-15);
 if(psion){
  const n=Math.min(20,classLevel(a,"Psionicist"));
  const limit={Elf:7,"Half-Elf":7,Dwarf:8,Gnome:9,Halfling:10}[race];
  note("PSP "+Math.max(0,maxPSP-t.spentPSP)+" / "+maxPSP+" · Mind Blank · +2 vs enchantment and charm",
   "Disciplines "+(1+Math.ceil((n-1)/4))+" · Sciences "+Math.ceil(n/2)+" · Devotions "+[3,5,7,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25][n-1]+" · Defense modes "+Math.min(5,Math.ceil(n/2)),
   "Recovery per hour · light activity 3, rest 6, sleep 12 · no PSP expenditure during recovery");
  if(limit)note("Standard psionicist racial limit · "+limit);
 }
 const school=specialist(a);
 if(has("Mage")||school)note("Wizard · d4 through level 10 · spellbook and Intelligence limits");
 if(school)note("School / opposition · "+casting[school],"Specialist · one extra school spell per unlocked level. School saves +1 and enemy saves −1. Learn +15% in school, −15% outside.");
 if(has("Thief"))note("Backstab · +4 attack and ×"+backstab(classLevel(a,"Thief"))+" base damage on first qualifying hit","Thieves’ cant · light armor and no shield");
 if(has("Bard")){
  const l=classLevel(a,"Bard");
  note("Influence reactions · inspire allies for "+l+" rounds within "+l*10+" ft · countersong once per encounter (save vs spell)");
  check("Bard lore",Math.min(100,l*5));
 }
 if((has("Thief")||has("Bard"))&&classLevel(a,"rogue")>=10)check("Read scroll without mishap",has("Bard")?85:75);
 const turn=has("Cleric")?classLevel(a,"Cleric"):has("Paladin")?classLevel(a,"Paladin")-2:0;
 const turnRules=turningRules(),turning=turnRows(turn,turnRules);
 const mayCommand=turnRules.raven&&has("Cleric")&&!/[GE]$/.test(a.system.identity.alignment);
 const thief=has("Thief"),bard=has("Bard"),ranger=has("Ranger");
 const skillLevel=classLevel(a,thief||bard?"rogue":"Ranger");
 const budget=thief?60+30*(skillLevel-1):bard?20+15*(skillLevel-1):0;
 const skills=[];
 let spent=0;
 if(thief||bard||ranger){
  const base=thief?[15,10,5,10,5,15,60,0]:bard?[10,null,null,null,null,20,50,5]:
   [null,null,null,[15,21,27,33,40,47,55,62,70,78,86,94,99][Math.min(12,skillLevel-1)],[10,15,20,25,31,37,43,49,56,63,70,77,85,93,99][Math.min(14,skillLevel-1)]];
  base.forEach((v,i)=>{
   if(v==null)return;
   const points=budget?(t["p"+i]??0):0;spent+=points;
   const raceMod=racial[race]?.[i]??0,dexMod=dexMods[Math.max(9,Math.min(19,stat("dexterity")))]?.[i]??0,armorMod=armorMods[armor]?.[i]??0;
   const value=v+points+raceMod+dexMod+armorMod;
   const blocked=thief&&worn(a,"shield")?"Shield equipped":(armor==="Chain (Bard)"&&!bard)||armor==="Heavier"||(ranger&&["Elven chain","Chain (Bard)"].includes(armor))?"Armor restriction":thief&&i===7&&skillLevel<4?"Requires Thief level 4":"";
   const detail="Base "+v+" / Points "+points+" / "+race+" "+raceMod+" / DEX "+dexMod+" / "+armor+" "+armorMod;
   const goal=blocked?0:Math.min(ranger?99:95,Math.max(0,value));
   skills.push({i,detail,blocked,trap:i===2,privateRoll:privateSkill(i),name:skillNames[i],points,goal,alloc:!!budget,max:thief?30+15*(skillLevel-1):budget});
  });
 }
 const equipped=key=>!t.transformed&&a.effects?.some(e=>e.active&&e.getFlag?.("adnd2e-native","gearKey")===key);
 function grant(i,goal,detail,cap=95){
  const row=skills.find(r=>r.i===i);
  if(!row)skills.push({i,name:skillNames[i],detail,goal,cap,alloc:false,privateRoll:privateSkill(i)});
  else if(!row.blocked&&row.goal<goal)Object.assign(row,{detail:row.detail+" / "+detail,goal,cap});
 }
 if(equipped("dexterity")){
  if(thief){
   for(const row of skills)if(row.i<=1&&!row.blocked){
    row.goal=Math.min(95,row.goal+10);
    row.detail+=" / Gauntlets +10";
   }
  }else{
   grant(0,45,"Gauntlets of Dexterity");
   grant(1,37,"Gauntlets of Dexterity");
  }
 }
 if(equipped("climbing")){
  grant(6,thief?99:95,"Gauntlets of Swimming and Climbing",thief?99:95);
  note("Swimming movement 15 underwater / 18 surface. No water breathing.");
 }
 return {fighter:className==="Fighter",psion,maxPSP,raceNotes,notes,checks,daily,turning,turn,turnRules,mayCommand,skills,budget,spent,ranger,thief,bard,druid:has("Druid"),kinds,
  armor:Object.keys(armorMods).filter(k=>k!=="Chain (Bard)"||bard).map(k=>({name:k,selected:armor===k})),
  enemy:kinds.map(k=>({name:k,selected:t.enemy===k})),creature:kinds.map(k=>({name:k,selected:t.creature===k}))};
}
async function report(a,roll,flavor){
 return roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML(flavor)});
}
export async function activate(a,cmd,arg){
 const f=features(a),t=a.system.training;
 if(cmd==="psionic"&&f.psion){
  const [goal,cost]=arg;
  if(!Number.isInteger(goal)||!Number.isInteger(cost)||cost<0||cost>f.maxPSP-t.spentPSP)throw Error("Check power score and available PSPs.");
  const roll=await new Roll("1d20").evaluate();
  const ok=roll.total===1||(roll.total!==20&&roll.total<=goal);
  const spend=ok?cost:Math.ceil(cost/2);
  await a.update({"system.training.spentPSP":t.spentPSP+spend});
  return report(a,roll,"Power check ≤ "+goal+(ok?" · Success":" · Failed")+" · "+spend+" PSP spent");
 }
 if(cmd==="backDamage"||cmd==="specialDamage"){
  if(cmd==="backDamage"?!f.thief:!f.fighter)return;
  const [base,other]=arg,bonus=other+t.damage;
  if(!Number.isSafeInteger(base)||!Number.isSafeInteger(bonus)||base<1)throw Error("Enter the base damage rolled and the flat bonus.");
  const multiplier=cmd==="backDamage"?backstab(classLevel(a,"Thief")):1;
  const add=bonus+(cmd==="specialDamage"?2:0);
  return report(a,await new Roll(String(base)+" * "+multiplier+" + ("+add+")").evaluate(),cmd==="backDamage"?"Backstab · base ×"+multiplier:"Specialized melee damage · +2");
 }
 if(cmd==="turn"){
  const row=f.turning[arg?.row??arg];
  if(!row||row.need==="-")throw Error("This creature is beyond your turning level.");
  const evil=commandMode(a,arg?.command,row),need=parseInt(row.need,10);
  const task=row.world+" - "+(evil?"Command":"Turn")+" - "+row.name;
  if(need){
   const r=await new Roll("1d20").evaluate();
   const ok=r.total-row.penalty>=need;
   await report(a,r,task+" - penalty "+row.penalty+" - need "+row.need+(ok?" - Success":" - Failed"));
   if(!ok)return;
  }
  const destroy=row.need.startsWith("D")&&!evil;
  await report(a,await new Roll("2d6").evaluate(),row.need==="1*"&&!evil?task+" - destroy only if unable to escape":destroy?"Destroy · "+row.name:task);
  if(row.need==="D*"&&!evil)await report(a,await new Roll("2d4").evaluate(),"Additionally turned · "+row.name);
  return;
 }
 if(cmd==="skill")return sheetSkill(a,features,arg);
 const entry=f.checks[arg];
 if(!entry?.goal)throw Error("Check skill availability and allocated points.");
 const roll=await new Roll(entry.formula??"1d100").evaluate();
 await report(a,roll,entry.name+" ≤ "+entry.goal+(roll.total<=entry.goal?" · Success":" · Failure"));
}

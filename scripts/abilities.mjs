import {immobile as isImmobile} from "./conditions.mjs";
import {family} from "./core.mjs";
// PHB Tables 1–6. Scores are evaluated after racial effects and temporary changes.
const clamp=n=>Math.min(25,Math.max(1,n));
export function score(a,key){
 const v=a.system.abilities[key];
 return v?v.value+v.temporary:10;
}
export const warrior=a=>a.system.identity.className.split("/").some(c=>["Fighter","Ranger","Paladin"].includes(c));
export const exceptional=a=>warrior(a)&&family(a.system.identity.race)!=="Halfling"&&score(a,"strength")===18;
const strengthRows=[
 [1,-5,-4,1,3,1,0],[2,-3,-2,1,5,1,0],[3,-3,-1,5,10,2,0],[5,-2,-1,10,25,3,0],
 [7,-1,0,20,55,4,0],[9,0,0,35,90,5,1],[11,0,0,40,115,6,2],[13,0,0,45,140,7,4],
 [15,0,0,55,170,8,7],[16,0,1,70,195,9,10],[17,1,1,85,220,10,13],[18,1,2,110,255,11,16],
 [19,3,7,485,640,16,50,8],[20,3,8,535,700,17,60,10],[21,4,9,635,810,17,70,12],
 [22,4,10,785,970,18,80,14],[23,5,11,935,1130,18,90,16],[24,6,12,1235,1440,19,95,17],[25,7,14,1535,1750,19,99,18]];
const percentRows=[[50,1,3,135,280,12,20],[75,2,3,160,305,13,25],[90,2,4,185,330,14,30],[99,2,5,235,380,15,35,3],[100,3,6,335,480,16,40,6]];
export function strength(n,p=0){
 const use=n===18&&p>0&&p<=100;
 const [,hit,damage,carry,press,doors,bars,locked=0]=use?percentRows.find(r=>p<=r[0]):strengthRows.find(r=>clamp(n)<=r[0]);
 return {hit,damage,carry,press,doors,bars,locked,label:use?"18/"+(p===100?"00":String(p).padStart(2,"0")):String(n)};
}
export function dexterity(n){
 const d=clamp(n);
 const reaction=[0,-6,-4,-3,-2,-1][d]??(d<=15?0:d===16?1:d<=18?2:d<=20?3:d<=23?4:5);
 const ac=[0,5,5,4,3,2,1][d]??(d<=14?0:d<=17?14-d:d<=20?-4:d<=23?-5:-6);
 return {reaction,missile:reaction,ac,dodge:ac===0?0:-ac};
}
export function shockChance(n){return [0,25,30,35,40,45,50,55,60,65,70,75,80,85,88,90,95,97,99,99,99,99,99,99,99,100][clamp(n)]}
export function survival(n){return [0,30,35,40,45,50,55,60,65,70,75,80,85,90,92,94,96,98,100][Math.max(0,Math.min(18,n))]}
export function constitution(n,isWarrior){
 const c=clamp(n);
 const hp=c===1?-3:c<=3?-2:c<=6?-1:c<=14?0:c===15?1:!isWarrior?2:c<=19?c-14:c===20?5:c<=23?6:7;
 const poison=c===1?-2:c===2?-1:c<19?0:c<=20?1:c<=22?2:c<=24?3:4;
 return {hp,poison,minimum:c<20?1:c===20?2:c<=22?3:4,regen:c>=20?26-c:0,shock:shockChance(n),survival:survival(n)};
}
export function intelligence(n){
 const i=clamp(n);
 return {languages:[0,0,1,1,1,1,1,1,1,2,2,2,3,3,4,4,5,6,7,8,9,10,11,12,15,20][i],
 level:i<9?0:Math.min(9,Math.floor(i/2)),learn:[35,40,45,50,55,60,65,70,75,85,95,96,97,98,99,100,100][i-9]??0,
 limit:i<9?0:([6,7,7,7,9,9,11,11,14,18][i-9]??null),illusion:Math.max(0,i-18)};
}
const bonus=[[1],[1],[2],[2],[3],[4],[1,4],[2,4],[3,5],[4,5],[5,5],[6,6],[6,7]];
const immunities=[
 ["Cause Fear","Charm Person","Command","Friends","Hypnotism"],["Forget","Hold Person","Ray of Enfeeblement","Scare"],
 ["Fear"],["Charm Monster","Confusion","Emotion","Fumble","Suggestion"],["Chaos","Feeblemind","Hold Monster","Magic Jar","Quest"],
 ["Geas","Mass Suggestion","Rod of Rulership"],["Antipathy/Sympathy","Death Spell","Mass Charm"]];
export function wisdom(n){
 const w=clamp(n);
 return {mind:[0,-6,-4,-3,-2,-1,-1,-1][w]??Math.min(4,Math.max(0,w-14)),
 fail:w===1?80:w===2?60:Math.max(0,(13-w)*5),bonus:bonus.slice(0,Math.max(0,w-12)).flat(),
 immune:immunities.slice(0,Math.max(0,w-18)).flat()};
}
export function charisma(n){
 const c=clamp(n);
 return {hench:[0,0,1,1,1,2,2,3,3,4,4,4,5,5,6,7,8,10,15,20,25,30,35,40,45,50][c],
 loyalty:c<=8?c-9:c<=13?0:[1,3,4,6,8,10,12,14,16,18,20,20][c-14],
 reaction:c<=7?c-8:c<=12?0:c<=15?c-12:c-11};
}
export function physical(a,category,opts={}){
 if(a.system.training.transformed)return {hit:0,damage:0};
 const missile=["Bow","Crossbow","Thrown","Sling"].includes(category)||opts.projectile||opts.enchanted;
 const ogre=(!missile||category==="Thrown")&&score(a,"strength")<19&&a.effects?.some(e=>e.active&&e.getFlag?.("adnd2e-native","kind")==="gear-ogre");
 const str=ogre?strength(18,100):strength(score(a,"strength"),exceptional(a)?a.system.training.exceptional:0);
 const force=category==="Thrown"||!missile||category==="Bow"&&opts.strBow;
 const mod=v=>force?v:category==="Bow"?Math.min(0,v):0;
 return {hit:mod(str.hit)+(missile?dexterity(score(a,"dexterity")).missile:0),damage:mod(str.damage)};
}
export function defense(a,deny=false){
 if(a.system.training.transformed)return 0;
 const mod=dexterity(score(a,"dexterity")).ac;
 const immobile=isImmobile(a);
 return deny||immobile||a.system.training.bedDays>0?Math.max(0,mod):mod;
}
export function hpMaximum(s,loss=0){
 const raw=s.training.hitDiceLog?.trim();
 if(!raw)return null;
 const rolls=raw.split(/[ ,]+/).map(Number);
 if(rolls.length>10||rolls.some(v=>!Number.isInteger(v)||v<1||v>12))throw Error("Enter 1–10 raw Hit Dice, separated by spaces or commas.");
 const c=constitution(s.abilities.constitution.value+s.abilities.constitution.temporary-loss,warrior({system:s}));
 return Math.max(1,rolls.reduce((sum,v)=>sum+Math.max(1,Math.max(c.minimum,v)+c.hp),s.training.fixedHP||0));
}
export function regenerate(a,turns,excluded){
 const rate=constitution(score(a,"constitution"),warrior(a)).regen;
 const hp=a.system.resources.hitPoints;
 if(!rate||!Number.isSafeInteger(turns)||turns<rate||!Number.isSafeInteger(excluded)||excluded<0)throw Error("Check elapsed turns and damage excluded from regeneration.");
 return Math.max(0,Math.min(Math.floor(turns/rate),hp.max-hp.value-excluded));
}
export function abilityView(a){
 const get=k=>score(a,k),can=exceptional(a),t=a.system.training;
 const str=strength(get("strength"),can?t.exceptional:0),int=intelligence(get("intelligence")),wis=wisdom(get("wisdom"));
 return {can,str,dex:dexterity(get("dexterity")),con:constitution(get("constitution"),warrior(a)),
 int:{...int,known:int.limit??"All"},wis:{...wis,extra:wis.bonus.join(", ")||"—",immuneList:wis.immune.join(", ")},cha:charisma(get("charisma"))};
}
// DMG table 59. A favorable reaction adjustment lowers this roll.
export function reaction(total,stance){
 const limits={friendly:[7,11,15,18],indifferent:[6,11,14,18],threatening:[3,3,9,15],hostile:[0,0,8,12]}[stance];
 if(stance==="hostile"&&total<=5)return "Flight";
 return ["Friendly","Indifferent","Cautious","Threatening","Hostile"][limits.findIndex(n=>total<=n)]??"Hostile";
}

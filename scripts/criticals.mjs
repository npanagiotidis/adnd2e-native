import {logEvent} from "./combat-log.mjs";
import {bound} from "./magic-items.mjs";
import {score} from "./abilities.mjs";
import {relocate} from "./load.mjs";
const ns="adnd2e-native";
const critical={
 maximum:"House - Maximum damage",
 dice:"DMG - Roll damage dice twice",
 extra:"DMG - Immediate extra attack",
 tactics:"Combat & Tactics I - Double dice",
 injury:"Combat & Tactics II - Injuries and death saves",
 double:"House - Double total damage",
 plus:"House - Maximum dice plus rolled dice",
 normal:"Off - Automatic hit, normal damage"
};
const fumble={
 table:"1d6 - fall / drop / no extra effect",dex:"DEX check, then 1d6 on failure",manual:"GM decides in chat",none:"Automatic miss only"
};
export function registerCriticals(){
 const register=(key,name,hint,choices,value)=>game.settings.register(ns,key,{name,hint,choices,scope:"world",config:true,type:String,default:value});
  register("criticalMode","Critical Hit System","DMG uses natural 20. Combat & Tactics requires a natural 18+ and a hit by 5+. System II resolves injuries in chat. Off keeps automatic hits on 20.",critical,"maximum");
 register("houseTrigger","House rules - Critical threshold","Only for House modes. Expanded ranges still require a hit.",{twenty:"Natural 20",nineteen:"Natural 19-20",eighteen:"Natural 18-20",margin:"Natural 18+ and hit by 5+"},"twenty");
 register("fumbleMode","Fumbles (natural 1)","1-2 prone, 3-4 drop the equipped weapon, 5-6 no extra effect. DEX check succeeds on 1d20 at or below DEX.",fumble,"table");
}
function read(key,choices,fallback){
 const mode=game.settings.get(ns,key);
 return typeof mode==="string"&&Object.hasOwn(choices,mode)?mode:fallback;
}
export function criticalMode(){return read("criticalMode",critical,"maximum")}
export function criticalHit(natural,total,needed){
 const mode=criticalMode(),margin=total-needed;
 if(natural===1||mode==="normal"||natural!==20&&margin<0)return null;
 if(mode==="tactics"||mode==="injury")return natural>=18&&margin>=5?mode:null;
 if(mode==="dice"||mode==="extra")return natural===20?mode:null;
 const triggers={twenty:20,nineteen:19,eighteen:18,margin:18};
 const trigger=read("houseTrigger",triggers,"twenty");
 return natural>=triggers[trigger]&&(trigger!=="margin"||margin>=5)?mode:null;
}
const sizes=["T","S","M","L","H","G"];
const size=v=>sizes.includes(v)?sizes.indexOf(v):2;
export function injuryPlan(attacker,target,gear,ammo){
 const weapon=gear?.system,kind=ammo?.system.kind||weapon?.kind;
 const attackSize=size(attacker.system.training.size),defender=size(target.system.training.size);
 const source=weapon?.ammo==="heavy"?"L":["Bow","Crossbow"].includes(weapon?.category)?"M":ammo?.system.size||weapon?.size;
 const diff=size(source)-defender;
 const location=attackSize-defender>=2?"1d6+4":defender-attackSize>=2?"1d6":"1d10";
 const severity=diff<0?"1d6":diff===0?"2d4":diff===1?"2d6":"2d8";
 return {location,severity,kind:kind||"Unspecified",manual:!source||!kind||kind==="-"};
}
export function damagePlan(damage,factor,bonus,mode){
 const [,count,faces,flat=""]=damage.match(/^(\d+)d(\d+)([+-]\d+)?$/);
 if(["tactics","injury","triple"].includes(mode)){
  const n=mode==="tactics"?factor+1:factor*(mode==="triple"?3:2);
  return {formula:"("+Number(count)*n+"d"+faces+flat+") + ("+bonus+")",maximize:false,multiplier:1,label:mode==="triple"?"Combat & Tactics II - Triple dice":critical[mode]};
 }
 if(mode==="plus")return {formula:"("+damage+" + "+Number(count)*Number(faces)+") * "+factor+" + ("+bonus+")",maximize:false,multiplier:factor,label:critical.plus};
 const dice=mode==="dice"?damage.replace(/^([0-9]+)d/,(_,n)=>Number(n)*2+"d"):damage;
 const base="("+dice+") * "+factor+" + ("+bonus+")";
 return {formula:mode==="double"?"("+base+") * 2":base,maximize:mode==="maximum",
  multiplier:factor*(mode==="double"?2:1),label:mode&&mode!=="normal"?critical[mode]:""};
}
export async function resolveFumble(a,gear,naturalStrike){
 const mode=read("fumbleMode",fumble,"table");
 if(mode==="none")return;
 const speaker=ChatMessage.getSpeaker({actor:a});
 const post=content=>ChatMessage.create({speaker,content:foundry.utils.escapeHTML("Fumble - "+content)});
 if(mode==="manual"){logEvent(a,null,{kind:"fumble",label:"GM decides"});return post("GM decides the consequence.")}
 if(mode==="dex"){
  const dex=score(a,"dexterity"),roll=await new Roll("1d20").evaluate();
  await roll.toMessage({speaker,flavor:"Fumble - DEX "+dex+(roll.total<=dex?" - avoided":" - failed")});
  if(roll.total<=dex)return;
 }
 const roll=await new Roll("1d6").evaluate();
 const fall=roll.total<=2,drop=roll.total<=4&&!fall;
 const result=fall?"Prone":!drop?"No extra effect":bound(gear)?"Weapon stays bound":gear?"Dropped "+gear.name+" - Inventory: Ground":
  naturalStrike?"No weapon to drop":"Drop weapon manually - no weapon equipped";
 logEvent(a,null,{kind:"fumble",label:"d6 "+roll.total+" / "+result});
 await roll.toMessage({speaker,flavor:foundry.utils.escapeHTML("Fumble - "+result)});
 if(fall&&!a.statuses?.has("prone"))await a.toggleStatusEffect("prone",{active:true});
 if(drop&&gear&&!bound(gear))await relocate(a,gear.id,"ground");
}

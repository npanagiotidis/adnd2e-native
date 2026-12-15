import {score} from "./abilities.mjs";
import {checkResult} from "./proficiencies.mjs";

const ns="adnd2e-native";
const levels=["Stopped","Minor","Major","Severe"];
const read=e=>e.getFlag(ns,"injury");
const skill=a=>a.system.proficiencies?.nonweapon?.find(v=>v.name==="Healing");
function wounds(b){
 return b.effects.filter(e=>e.active&&read(e)?.bleed>0).sort((a,b)=>read(b).bleed-read(a).bleed);
}
export function bandageTarget(a,b){
 return wounds(b).find(e=>!read(e).internal&&(read(e).bleed<3||skill(a)));
}
export function hasBleeding(b){return wounds(b).length>0}
export async function setBleeding(e,level){
 const injury=read(e),name=e.name??e.toObject().name;
 const text=levels[level]+(injury.internal?" internal":"")+" bleeding";
 const label=name.replace(/(?:Minor|Major|Severe)(?: internal)? bleeding/i,level?text:"Bleeding stopped");
 await e.update({name:label,flags:{[ns]:{...e.toObject().flags[ns],injury:{...injury,bleed:level,count:0}}}});
}
async function report(a,b,e,level,source){
 const old=read(e).bleed,label=e.name??e.toObject().name;
 if(level!==old)await setBleeding(e,level);
 const text=source+" - "+b.name+" - "+label.split(" - ")[0]+" - "+levels[old]+" bleeding -> "+(level===old?"unchanged":levels[level]);
 return ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:foundry.utils.escapeHTML(text)});
}
export async function bandage(a,b){
 const e=bandageTarget(a,b);
 if(!e)return;
 const severity=read(e).bleed,trained=skill(a);
 if(severity===1)return report(a,b,e,0,"First Aid");
 const target=trained?score(a,"wisdom")-2+(trained.rank??0):score(a,"intelligence");
 const roll=await new Roll("1d20").evaluate();
 const {limit,success}=checkResult(target,roll.total,severity===3?-4:0);
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:"First Aid - "+(trained?"Healing":"INT")+" "+limit+" or less - "+(success?"Success":"Failure")});
 const next=severity===3?2:trained?0:1;
 return report(a,b,e,success?next:severity,"First Aid");
}
export function magicalLevel(severity,source,amount){
 const power=({"Cure Light Wounds":1,"Cure Serious Wounds":2,"Cure Critical Wounds":3,"Heal":3})[source]??(amount>=10?2:amount>=5?1:0);
 if(!power)return severity;
 return severity===3?3-power:0;
}
export async function treatMagic(a,b,source,amount){
 const e=wounds(b)[0];
 if(!e)return;
 const next=magicalLevel(read(e).bleed,source,amount);
 return report(a,b,e,next,source);
}

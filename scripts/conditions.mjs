import {protectedBy} from "./gear-wards.mjs";
import {deal} from "./damage.mjs";
import {classLevel} from "./core.mjs";
const ns="adnd2e-native";
export const conditions={
 poisoned:["Poisoned","poison","poison","poison","Poison damage set by GM"],
 paralyzed:["Paralyzed","paralysis","paralysis","paralyzation","Cannot act · no DEX defense"],
 petrified:["Petrified","petrified","statue","petrification","Cannot act · no DEX defense"],
 frightened:["Fear","fear","terror","spell","Flee · no attacks or casting"],
 stunned:["Stunned","stun","daze","spell","Cannot act · no DEX defense"],
 sleep:["Asleep","sleep","sleep","spell","Cannot act · damage wakes you"],
 blind:["Blind","blind","blind","spell","Sight impaired"],
 deaf:["Deaf","deaf","deaf","spell","Verbal spells may fail"],
 unconscious:["Unconscious","unconscious","unconscious","spell","Cannot act · no DEX defense"]
};
export function matches(e,key){
 return e.active&&e.getFlag(ns,"kind")!=="wounded"&&(e.getFlag(ns,"kind")===key||e.statuses.has(key)||!!conditions[key]&&e.statuses.has(conditions[key][1]));
}
export function immobile(a){
 const hp=a.system.resources?.hitPoints;
 return ((a.type==="character"||a.system.monster?.trollRegen)&&hp?.max>0&&hp.value<=0)||a.effects.some(e=>e.active&&e.getFlag?.(ns,"kind")==="Tasha's Uncontrollable Hideous Laughter"&&[1,2].includes(e.getFlag(ns,"pulse"))||["Temporal Stasis","Imprisonment","Maze","Trap the Soul","Otto's Irresistible Dance","Symbol - Sleep","Hypnotic Pattern","sleep","asleep","unconscious","paralyzed","stunned","petrified","dead","shockDeath"].some(k=>matches(e,k)));
}
export function afraid(a){return a.effects.some(e=>matches(e,"frightened"))}
export function immune(a,key,source){
 if(["poisoned","frightened"].includes(key)&&a.effects?.some(e=>e.active&&!e.duration?.expired&&e.getFlag?.(ns,"kind")==="Heroes' Feast"))return true;
 if(protectedBy(a,key))return true;
 if(a.type==="npc"&&a.system.monster?.immunities?.[key]===true)return true;
 const race=a.system.identity.race;
 return key==="poisoned"&&(race==="Duergar"&&["magical","alchemical"].includes(source)||source==="natural"&&a.system.identity.className.split("/").includes("Druid")&&classLevel(a,"Druid")>=16)
  ||key==="paralyzed"&&race==="Duergar"||key==="frightened"&&race==="Kender";
}
export function visual(key){
 const row=conditions[key];
 if(!row)return {};
 return {img:"icons/svg/"+row[2]+".svg",statuses:[row[1]],showIcon:globalThis.CONST?.ACTIVE_EFFECT_SHOW_ICON?.ALWAYS??2};
}
export function conditionRows(a){
 return a.effects.filter(e=>e.active&&!e.duration?.expired).flatMap(e=>{
  const key=Object.keys(conditions).find(k=>matches(e,k));
  if(!key)return [];
  const [label,,,,hint]=conditions[key],d=e.duration;
  const n=d?.remaining??d?.value;
  return [{key,id:e.id,label,hint,img:visual(key).img,source:e.name,time:d?.label&&Number.isFinite(n)?d.label:Number.isFinite(n)?Math.max(0,Math.ceil(n))+" "+(d.units??""):"Until removed"}];
 });
}
export function validateCondition(opts){
 const {key,rounds,bonus,source,mode}=opts;
 if(!Object.hasOwn(conditions,key)||!Number.isInteger(rounds)||rounds<0||rounds>9999||!Number.isInteger(bonus)||Math.abs(bonus)>99)throw Error("Check condition, rounds and modifier.");
 const [label,,,normal]=conditions[key];
 const saveKey=mode==="auto"?normal:mode;
 if(!["none","spell","poison","paralyzation","petrification","rod","breath"].includes(saveKey))throw Error("Invalid save.");
 const poison=key==="poisoned";
 if(poison)for(const value of [opts.fail,opts.success])if(!/^(?:\d{1,4}|[1-9]\d?d[1-9]\d{0,2}(?:[+-]\d{1,3})?)$/.test(value))throw Error("Use 0, a number or dice such as 2d6+1.");
 return saveKey;
}
export async function afflict(a,opts,{saving,grant,say,dice,adjust}){
 if(!game.user.isGM&&!(opts.key==="poisoned"&&opts.mode==="auto"&&opts.fail==="0"&&opts.success==="0"&&a.isOwner))throw Error("GM only.");
 const saveKey=validateCondition(opts),{key,rounds,bonus,source}=opts;
 const [label]=conditions[key],poison=key==="poisoned";
 if(immune(a,key,source))return say(a,label+" - immune");
 const saved=saveKey==="none"?false:await saving(a,saveKey,bonus);
 if(saved==null)return;
 if(!saved){
  const changes=key==="blind"?[{key:"token.sight.enabled",type:"override",value:false},{key:"system.training.attack",type:"add",value:"-4"}]:[];
  await grant(a,a,key,label,changes,rounds);
  await say(a,label+" · "+(rounds?rounds+" rounds":"until removed"));
 }
 if(poison){
  const value=saved?opts.success:opts.fail;
  const amount=value.includes("d")?await dice(a,value,"Poison"):Number(value);
  if(amount>0)await deal(a,a,amount,"poison",adjust);
 }
}
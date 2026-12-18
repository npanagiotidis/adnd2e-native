import {fireProtection,fireBonus} from "./third-circle.mjs";
import {protectedBy} from "./gear-wards.mjs";
import {potionActive} from "./potions.mjs";
import {breathesWater,submerged,waterProfile,waterView} from "./underwater.mjs";
import {tracked} from "./history.mjs";
import {deal,validElement} from "./damage.mjs";
import {score} from "./abilities.mjs";
import {rules} from "./load.mjs";
import {checkResult} from "./proficiencies.mjs";

const ns="adnd2e-native";
const check=(v,m)=>{if(!v)throw Error(m)};
const activeGM=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const status=(a,key)=>a.effects.find(e=>e.active&&e.getFlag(ns,"kind")==="hazard-"+key);
const read=e=>e?.getFlag(ns,"exposure");
const fireTypes={fire:"Fire",burn:"Burning",oil:"Flaming oil",acid:"Acid",heat:"Extreme heat",cold:"Extreme cold"};
const swimSkill=a=>a.system.proficiencies?.nonweapon?.find(v=>v.name==="Swimming");
const inCombat=a=>game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===a.uuid)?game.combat:null;
const stamp=b=>({combat:b?.id??"",round:b?.round??0});
export const fallDice=feet=>{
 check(Number.isSafeInteger(feet)&&feet>=0,"Enter a whole number of feet.");
 return Math.min(20,Math.floor(feet/10));
};
export function airRounds(con,exerted,short){
 check(Number.isFinite(con)&&con>0,"Set Constitution first.");
 return Math.max(1,Math.ceil(con/(3*(exerted?2:1)*(short?2:1))));
}
function overloaded(a){
 const load=rules(a);
 return load.base>0&&load.mv*3<=load.base;
}
export function environmentView(a){
 const rawAir=read(status(a,"air")),air=rawAir?.label==="Underwater"&&breathesWater(a)?null:rawAir,fire=read(status(a,"fire")),skill=swimSkill(a);
 const water=waterView(a);
 const waterOptions=Object.entries({salt:"Salt water",dim:"Overcast",night:"Dark",murk:"Ink / mud",breathing:"Water breathing",aquatic:"Aquatic creature",free:"Free Action"}).map(([key,label])=>({key,label,checked:["breathing","free"].includes(key)?status(a,"water")?.getFlag(ns,"water")?.[key]:water?.[key]}));
 return {air,fire,water,waterOptions,gm:activeGM(),trained:!!skill,swim:score(a,"strength")+(skill?.rank||0),
  breath:Math.max(1,Math.ceil(score(a,"constitution")/3)),manual:!inCombat(a),ongoing:!!(air||fire),
  lost:a.system.training.exposureLoss||0,penalty:(air?.checks||0)*2};
}
async function hit(a,type,formula,api){
 check(a.system.resources.hitPoints.max>0,"Set maximum HP first.");
 check(validElement(formula),"Use 1d6, 2d4+1 or a positive number.");
 const kind=type==="fall"?"":type==="acid"?"acid":type==="cold"?"cold":"fire";
 const amount=await api.dice(a,formula,type==="fall"?"Falling":fireTypes[type]);
 await deal(a,a,Math.max(0,amount),kind,api.adjust);
}
async function stop(a,key,api,label){
 const e=status(a,key);
 check(e,"No active exposure.");
 await e.delete();
 await api.say(a,a.name+" - "+label);
}
async function advance(a,combat,api){
 for(const key of ["air","fire"]){
  const e=status(a,key),d=read(e);
  if(!d||d.failed||api.isDead(a)||key==="air"&&d.label==="Underwater"&&breathesWater(a))continue;
  if(combat&&d.combat===combat.id&&d.round>=combat.round)continue;
  const next={...d,...stamp(combat)};
  if(key==="fire"){
   if((fireProtection(a)||fireBonus(a)||potionActive(a,"Fire Resistance")||protectedBy(a,"flame"))){await stop(a,key,api,"Normal fire ignored");continue}
   await hit(a,d.type,d.formula,api);
   if(--next.left<=0||api.isDead(a)){await stop(a,key,api,"Burning ended");continue}
  }else if(d.left>0){
   next.left--;
   await api.say(a,a.name+" - "+d.label+" - "+next.left+" safe rounds left"+(next.left?"":" - CON check next round"));
  }else{
   const target=score(a,"constitution")-2*d.checks;
   const roll=await api.dice(a,"1d20",d.label+" - CON "+target+" or less");
   next.checks++;
   next.failed=!checkResult(target,roll,0).success;
   await api.say(a,a.name+" - "+(next.failed?"Must breathe now. GM resolves rescue or death in Combat / Environment.":"Still holding breath"));
  }
  await e.setFlag(ns,"exposure",next);
 }
}
export async function environmentAction(a,cmd,v,api){
 if(cmd==="swim"){
  const skill=swimSkill(a);
  check((a.isOwner||activeGM())&&skill&&!api.isDead(a)&&!api.blocked(a),"Requires Swimming proficiency and an able character.");
  const base=score(a,"strength")+skill.rank;
  const {limit}=checkResult(base,1,v.mod);
  const roll=await api.dice(a,"1d20","Swimming - STR "+limit+" or less");
  return api.say(a,a.name+" - Swimming "+(checkResult(base,roll,v.mod).success?"succeeded":"failed - GM checks whether submerged"));
 }
 check(activeGM(),"Active GM only.");
 return tracked(a,[],"Environment - "+cmd,async()=>{
  check(activeGM(),"Active GM only.");
  if(cmd==="extinguish")return stop(a,"fire",api,"Extinguished");
  if(cmd==="surface"||cmd==="rescue"){
   const wet=submerged(a);
   if(wet){
    const air=status(a,"air"),water=status(a,"water");
    if(air)await air.delete();
    if(water)await water.delete();
    return api.say(a,"Surfaced - underwater conditions cleared.");
   }
   check(cmd==="rescue","Not submerged.");
   return stop(a,"air",api,"Breathing restored");
  }
  check(!api.isDead(a),"Already dead.");
  if(cmd==="fatal"){
   check(!submerged(a)?.breathing&&read(status(a,"air"))?.failed,"No failed breath check.");
   if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm death"},content:"<p>No air or rescue available? Mark this actor dead?</p>",rejectClose:false}))return;
   await api.markDeath(a,api.grant);
   await status(a,"water")?.delete();
   return stop(a,"air",api,"Died from lack of air");
  }
  if(cmd==="advance"){
   check(!inCombat(a),"Combat advances active hazards automatically.");
   return advance(a,null,api);
  }
  if(cmd==="drown"||cmd==="water"){
   const air=status(a,"air"),previous=submerged(a);
   check(!air||read(air)?.label==="Underwater","Resolve suffocation first.");
   check(cmd==="water"?previous:!previous,"Underwater state changed. Reopen Environment.");
   const water=waterProfile(v),breathes=water.aquatic||water.breathing;
   const left=breathes||air?0:airRounds(score(a,"constitution"),v.exert||overloaded(a),v.short);
   await api.grant(a,a,"hazard-water","Submerged - "+water.depth+" ft",[],0,"icons/svg/water-drop.svg",[],{water});
   if(breathes&&air)await air.delete();
   if(!breathes&&!air)await api.grant(a,a,"hazard-air","Underwater",[],0,"icons/svg/clockwork.svg",[],{exposure:{label:"Underwater",left,checks:0,failed:false,...stamp(inCombat(a))}});
   const burning=status(a,"fire");
   if(burning)await burning.delete();
   const w=waterView(a);
   return api.say(a,"Submerged - visibility "+w.vision+" ft"+(w.air?" - breathing underwater":" - holding breath: "+read(status(a,"air")).left+" rounds")+(burning?" - fire extinguished":""));
  }
  if(cmd==="suffocate"){
   check(!submerged(a),"Use underwater conditions to change breathing.");
   check(!status(a,"air"),"Resolve the existing air timer first.");
   const label="Suffocating";
   const left=airRounds(score(a,"constitution"),v.exert||overloaded(a),v.short);
   await api.grant(a,a,"hazard-air",label,[],0,"icons/svg/clockwork.svg",[],{exposure:{label,left,checks:0,failed:false,...stamp(inCombat(a))}});
   return api.say(a,a.name+" - "+label+" - holding breath for "+left+" rounds");
  }
  if(cmd==="fall"){
   const n=fallDice(v.feet);
   if(v.feet>=5&&(protectedBy(a,"feather")||a.effects?.some(e=>e.active&&e.getFlag?.("adnd2e-native","kind")==="Feather Fall")))return api.say(a,"Feather falling - no falling damage.");
   if(!n)return api.say(a,"Fall under 10 feet - no damage");
   return hit(a,cmd,n+"d6",api);
  }
  check(Object.hasOwn(fireTypes,cmd),"Unknown exposure.");
  if(["fire","burn","oil"].includes(cmd)&&(fireProtection(a)||fireBonus(a)||potionActive(a,"Fire Resistance")||protectedBy(a,"flame")))return api.say(a,"Fire resistance - normal fire ignored.");
  check(!submerged(a)||!["fire","burn","oil"].includes(cmd),"Surface first. Flames go out underwater.");
  const burn=cmd==="burn"||cmd==="oil";
  const rounds=cmd==="oil"?2:v.rounds;
  if(burn){
   check(!status(a,"fire"),"Extinguish or finish the existing fire first.");
   check(Number.isInteger(rounds)&&rounds>=1&&rounds<=100,"Choose 1 to 100 rounds including this one.");
  }
  const formula=cmd==="oil"?"2d6":String(v.dice).toLowerCase().replace(/\s/g,"");
  await hit(a,cmd,formula,api);
  if(burn&&rounds>1&&!api.isDead(a)){
   const exposure={type:cmd,formula:cmd==="oil"?"1d6":formula,left:rounds-1,...stamp(inCombat(a))};
   await api.grant(a,a,"hazard-fire","Burning",[],0,"icons/svg/fire.svg",[],{exposure});
   await api.say(a,a.name+" - "+exposure.left+" more rounds of "+exposure.formula+" fire");
  }
 });
}
export async function environmentRound(combat,change,options,api){
 if(!activeGM()||!combat.started||change.round!==combat.round||!Number.isInteger(change.round)||change.round<2||options?.direction===-1)return;
 const actors=new Set(combat.combatants.filter(c=>!c.defeated).map(c=>c.actor).filter(Boolean));
 for(const a of actors){
  if(!a.effects?.some(e=>e.active&&read(e)))continue;
  try{
   await tracked(a,[],"Environment round "+change.round,async()=>{
    if(activeGM()&&combat.started&&combat.round===change.round)await advance(a,combat,api);
   });
  }catch(e){ui.notifications.warn(e.message)}
 }
}

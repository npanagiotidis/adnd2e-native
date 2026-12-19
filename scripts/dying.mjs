import {bandageTarget,bandage,hasBleeding} from "./treatment.mjs";
import {tracked} from "./history.mjs";
const ns="adnd2e-native",hpPath="system.resources.hitPoints.value";
const flag=(e,k)=>e.getFlag(ns,k);
const status=a=>a.effects.find(e=>e.active&&flag(e,"kind")==="wounded");
export const isDead=a=>a.effects.some(e=>e.active&&(e.statuses.has("dead")||["dead","shockDeath"].includes(flag(e,"kind"))));
export function woundView(a){
 const hp=a.system.resources?.hitPoints;
 if(a.type!=="character"||!hp||hp.max<=0||hp.value>0||isDead(a))return null;
 const stable=!!status(a)?.getFlag(ns,"stable");
 return {stable,dying:!stable,remaining:Math.max(0,10+hp.value),hp:hp.value};
}
export async function clearWound(a){
 const ids=a.effects.filter(e=>flag(e,"kind")==="wounded").map(e=>e.id);
 if(ids.length)await a.deleteEmbeddedDocuments("ActiveEffect",ids);
}
async function announce(a,text){
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:foundry.utils.escapeHTML(a.name+" - "+text)});
}
async function setWound(a,stable,grant,combat=game.combat,round=combat?.round){
 const name=stable?"Stable - unconscious":"Dying - bleeding";
 await grant(a,a,"wounded",name,[],0,"icons/svg/unconscious.svg",["unconscious"],
  {stable,combatId:combat?.id??"",lastRound:round??0});
 await announce(a,name+" ("+a.system.resources.hitPoints.value+" HP)");
}
export async function reconcileHP(a,previous,grant,markDeath,combat=game.combat,round=combat?.round){
 const hp=a.system.resources.hitPoints;
 if(a.type==="npc"){
  if(hp.value>0||hp.max<=0||a.getFlag?.(ns,"partyVault"))return;
  if(!isDead(a))await markDeath(a,grant,false,"Zero HP");
  for(const c of combat?.combatants??[]){
   if(c.actor?.uuid===a.uuid&&!c.defeated)await c.update({defeated:true},{turnEvents:false});
  }
  return;
 }
 if(a.type!=="character"||isDead(a))return;
 if(hp.value>0){
  if(status(a)){await clearWound(a);await announce(a,"Recovered consciousness")}
  return;
 }
 if(hp.max<=0)return;
 if(hp.value<=-10){
  await markDeath(a,grant);
  await announce(a,"Dead ("+hp.value+" HP)");
  return;
 }
 const current=status(a),stable=hp.value>previous||hp.value===previous&&!!current?.getFlag(ns,"stable");
 if(!current||stable!==flag(current,"stable"))await setWound(a,stable,grant,combat,round);
}
async function bleed(a,grant,markDeath,combat,round){
 const wound=status(a);
 if(!woundView(a)?.dying)return;
 if(combat&&wound&&flag(wound,"combatId")===combat.id&&flag(wound,"lastRound")>=round)return;
 const old=a.system.resources.hitPoints.value;
 if(wound&&combat){await wound.setFlag(ns,"combatId",combat.id);await wound.setFlag(ns,"lastRound",round)}
 if(old>-10)await a.update({[hpPath]:old-1});
 await reconcileHP(a,old,grant,markDeath,combat,round);
 if(wound&&!isDead(a))await announce(a,"Bleeding -1 HP ("+(old-1)+" HP)");
}
export function checkAid(helper,tokens){
 if(tokens.length!==1||!tokens[0].actor||tokens[0].actor.uuid===helper.uuid)throw Error("Target one other bleeding character.");
 const patient=tokens[0].actor;
 if(!isDead(patient)&&patient.system.resources.hitPoints.value>0&&hasBleeding(patient)){
  if(bandageTarget(helper,patient))return patient;
  throw Error("Severe bleeding requires Healing proficiency. Internal bleeding requires magic or GM treatment.");
 }
 if(!woundView(patient)?.dying||patient.system.resources.hitPoints.value<=-10)throw Error("Target a bleeding character or a dying ally at 0 to -9 HP.");
 return patient;
}
// The action already runs inside the declaration history transaction.
export async function firstAid(helper,tokens,grant){
 if(!game.user.isGM)throw Error("An active GM is required.");
 let patient;
 try{patient=checkAid(helper,tokens)}catch(e){return announce(helper,"First Aid - no longer applicable. No change.")}
 if(!woundView(patient)?.dying)return bandage(helper,patient);
 await setWound(patient,true,grant);
 await announce(helper,"First Aid - stabilized "+patient.name);
}
export function aidAction(a,cmd,grant,markDeath){
 if(!game.user.isGM)throw Error("GM only.");
 return tracked(a,[],cmd==="aid"?"First Aid":"Bleeding",async()=>{
  if(!woundView(a)?.dying)throw Error("No active bleeding.");
  if(a.system.resources.hitPoints.value<=-10)return reconcileHP(a,0,grant,markDeath);
  if(cmd==="aid")return setWound(a,true,grant);
  if(game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===a.uuid))throw Error("Bleeding is automatic in combat.");
  return bleed(a,grant,markDeath);
 });
}
export async function bleedRound(combat,change,options,grant,markDeath){
 const round=change.round;
 if(game.user!==game.users.activeGM||!combat.started||!Number.isInteger(round)||round<2||options?.direction===-1)return;
 const actors=[...new Map(combat.combatants.filter(c=>c.actor?.type==="character").map(c=>[c.actor.uuid,c.actor])).values()];
 for(const a of actors){
  if(!woundView(a)?.dying)continue;
  await tracked(a,[],"Bleeding round "+round,async()=>{
   if(game.user===game.users.activeGM&&combat.started)await bleed(a,grant,markDeath,combat,round);
  });
 }
}

import {plan,unable} from "./tactics.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native";
export const phase=b=>b?.started&&b.getFlag(ns,"roundState");
export function visibleTurns(b,user){
 return b.turns.filter(c=>user.isGM||!c.hidden&&!c.token?.hidden&&c.visible!==false);
}
export function delayRequest(c){
 const p=plan(c);
 if(!p||p.status!=="pending"||!phase(c.parent)?.open)throw Error("Delay a declared action before turns begin.");
 return {combat:c.parent.id,id:c.id,key:p.key,delayed:!p.delayed,stamp:p.stamp};
}
export function applyDelay(req,user){
 return queue(async()=>{
  const b=game.combat,s=phase(b),c=b?.combatants.get(req.id);
  if(game.user!==game.users.activeGM||!user?.active||!s?.open||req.combat!==b.id||req.key!==s.key||
     !c?.actor||!c.actor.testUserPermission(user,"OWNER")||c.defeated||unable(c)||!visibleTurns(b,user).includes(c))throw Error("Cannot change this declaration.");
  const p=plan(c);
  if(!p||p.status!=="pending"||p.stamp!==req.stamp||req.delayed!==!p.delayed)throw Error("Action changed.");
  await c.update({["flags."+ns+".plan"]:JSON.stringify({...p,delayed:req.delayed})},{turnEvents:false});
 });
}
export async function delay(c){
 const req=delayRequest(c),gm=game.users.activeGM;
 if(!gm)throw Error("An active GM is required.");
 if(game.user===gm)return applyDelay(req,gm);
 return ChatMessage.create({whisper:[gm.id,game.user.id],content:foundry.utils.escapeHTML(c.name+(req.delayed?" - Delay Action":" - Cancel Delay")),flags:{[ns]:{battleDelay:req}}});
}
export function listenDelay(){
 Hooks.on("createChatMessage",async(msg,opts,id)=>{
  if(game.user!==game.users.activeGM||msg.author?.id!==id)return;
  const req=msg.getFlag(ns,"battleDelay");
  if(!req)return;
  try{await applyDelay(req,msg.author)}
  catch(e){await ChatMessage.create({whisper:[id,game.user.id],content:"Delay unavailable. Check the current declaration."})}
 });
}

export function targetToken(c){
 const map=globalThis.canvas;
 if(!map?.ready||!map.scene||!c?.actor||c.parent!==game.combat||!visibleTurns(c.parent,game.user).includes(c))return;
 const doc=c.token;
 if(!doc||doc.parent?.id!==map.scene.id||map.scene.tokens.get(doc.id)!==doc)return;
 const token=doc.object;
 if(!token?.setTarget||token.actor?.uuid!==c.actor.uuid||!game.user.isGM&&!token.isVisible)return;
 return token;
}
export function toggleTarget(c,add=false){
 const token=targetToken(c);
 if(!token)throw Error("Target unavailable in the current scene.");
 const selected=game.user.targets.has(token);
 if(selected&&(add||game.user.targets.size===1))token.setTarget(false,{releaseOthers:false});
 else if(selected){
  for(const other of [...game.user.targets])if(other!==token)other.setTarget(false,{releaseOthers:false});
 }else token.setTarget(true,{releaseOthers:!add});
}
export function readiness(turns){
 const eligible=turns.filter(c=>c.actor&&!c.defeated&&!unable(c));
 const waiting=eligible.filter(c=>!plan(c));
 return {total:eligible.length,declared:eligible.length-waiting.length,waiting};
}
export function declaredTargets(p){
 const map=globalThis.canvas;
 return (p?.targets??[]).map(([id,uuid])=>{
  const doc=map?.ready&&map.scene?.tokens.get(id);
  if(!doc||doc.actor?.uuid!==uuid)return "Unavailable";
  if(!game.user.isGM&&(doc.hidden||!doc.object?.isVisible||game.combat.turns.some(c=>c.token===doc&&(c.hidden||c.visible===false))))return "Out of sight";
  return doc.name;
 });
}

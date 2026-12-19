import {phase,targetToken,visibleTurns} from "./battle-actions.mjs";
import {plan,unable} from "./tactics.mjs";
import {gear,castingTime,playerAttack} from "./declarations.mjs";
import {sequence} from "./monster.mjs";
import {worn} from "./items.mjs";
import {immobile,afraid} from "./conditions.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",gm=()=>!!game.user.isGM&&game.user===game.users.activeGM;
const esc=v=>foundry.utils.escapeHTML(String(v));
const standard=x=>x?.name==="Attack"&&!x.id&&!x.breath&&!x.charge&&!x.brace&&!x.technique&&!x.pursuit&&!x.mode&&!x.extra;
function available(c){
 return c?.actor?.isOwner&&c.parent===game.combat&&phase(c.parent)&&!c.defeated&&!unable(c)&&!immobile(c.actor)&&!afraid(c.actor)&&visibleTurns(c.parent,game.user).includes(c);
}
function opponent(c,id,uuid){
 if(!id||!uuid)return;
 const other=c.parent.turns.find(t=>t.token?.id===id&&t.actor?.uuid===uuid);
 if(!other||other.defeated||other.actor.system.resources?.hitPoints?.value<=0||uuid===c.actor.uuid)return;
 return targetToken(other);
}
// Rebuild a plain attack. Never replay a previous roll, modifier, special maneuver or resource use.
export function repeatAttack(c){
 if(!available(c)||!phase(c.parent).open||plan(c))return;
 const raw=c.getFlag(ns,"plan");
 if(!raw)return;
 const p=JSON.parse(raw),x=p.x,a=c.actor;
 if(!p.stamp||p.round!==c.parent.round-1||p.status!=="done"||!standard(x)||p.targets?.length!==1)return;
 const token=opponent(c,...p.targets[0]);
 if(!token)return;
 const request={name:"Attack",weapon:"Melee",ac:10,bonus:0,side:"auto",height:"auto",mode:"",screen:""};
 let label;
 try{
  if(x.routine){
   if(!gm()||JSON.stringify(sequence(a))!==p.gear)return;
   Object.assign(request,{routine:true,attackRow:x.attackRow,fullRoutine:!!x.fullRoutine});
   label=p.label;
  }else{
   const w=worn(a,"weapon");
   if(!w||a.system.training.transformed||gear(a,x)!==p.gear||x.bonus||x.rear||x.projectile||x.enchanted||x.denyDex||x.ignoreShield)return;
   label=w.name;
  }
 }catch{return}
 return {request,token,label,stamp:p.stamp};
}
export function canRedirect(c,p=plan(c)){
 if(!available(c)||p?.status!=="pending"||!standard(p.x)||p.targets?.length!==1)return false;
 if(phase(c.parent).open)return gm();
 return c.parent.combatant===c&&(gm()||playerAttack(c,p));
}
export function listenRedirect(){
 Hooks.on("createChatMessage",async(msg,opts,id)=>{
  if(!gm()||msg.author?.id!==id)return;
  const r=msg.getFlag(ns,"redirectAttack");
  if(!r)return;
  try{
   const b=game.combat,c=b?.combatants.get(r.id);
   if(!c||b.id!==r.combat||phase(b)?.key!==r.key)throw Error("Combat changed.");
   await changeTarget(c,r.stamp,opponent(c,r.target,r.uuid),msg.author);
  }catch{
   await ChatMessage.create({whisper:[id,game.user.id],content:"Target unchanged. Check your turn and select one active opponent."});
  }
 });
}
export async function changeTarget(c,stamp,token,user=game.user){
 if(!gm()){
  const p=plan(c),host=game.users.activeGM;
  if(!host||!canRedirect(c,p)||!stamp||stamp!==p.stamp||!token?.actor||opponent(c,token.id,token.actor.uuid)!==token||p.targets[0][0]===token.id)throw Error("On your turn, choose another visible opponent.");
  const redirectAttack={combat:c.parent.id,key:p.key,id:c.id,stamp,target:token.id,uuid:token.actor.uuid};
  return ChatMessage.create({whisper:[host.id,game.user.id],content:"Change target request: "+esc(c.name)+" &rarr; "+esc(token.name),flags:{[ns]:{redirectAttack}}});
 }
 return queue(async()=>{
  const p=plan(c);
  if(!canRedirect(c,p)||!stamp||stamp!==p.stamp)throw Error("Declaration changed. Select the pending attack again.");
  if(!token||!token.actor||opponent(c,token.id,token.actor.uuid)!==token)throw Error("Select another active combatant in this scene.");
  if(p.targets[0][0]===token.id&&p.targets[0][1]===token.actor.uuid)throw Error("Already targeting this combatant.");
  if(user!==game.user){
   const b=c.parent,visible=visibleTurns(b,user);
   if(!user?.active||!playerAttack(c,p)||phase(b).open||b.combatant!==c||!c.actor.testUserPermission(user,"OWNER")||
      !visible.includes(c)||!visible.some(t=>t.token?.id===token.id))throw Error("Cannot change this target.");
  }
  const revised={...p,stamp:foundry.utils.randomID(),targets:[[token.id,token.actor.uuid]]};
  await c.update({["flags."+ns+".plan"]:JSON.stringify(revised)},{turnEvents:false});
 });
}
export function spellPicker(list,selected,level){
 const levels=[...new Set(list.map(p=>p.level))].sort((a,b)=>a-b);
 const filter=levels.includes(level)?level:0;
 const options=list.filter(p=>!filter||p.level===filter);
 const current=options.find(p=>p.id===selected)??options[0];
 if(!current)return "";
 const time=castingTime(current.id,current.name);
 const button=(cmd,label,main=false)=>'<button type="button" class="'+(main?"bb-main":"")+'" data-battle-cmd="'+cmd+'">'+label+'</button>';
 const selector=levels.length>1?'<select data-spell-level aria-label="Spell level"><option value="0">All levels</option>'+levels.map(n=>'<option value="'+n+'" '+(n===filter?'selected':'')+'>Level '+n+'</option>').join("")+'</select>':"";
 return '<div class="bb-casting"><div class="bb-spell">'+selector+'<select data-prepared aria-label="Prepared spell">'+options.map(p=>'<option value="'+esc(p.id)+'" '+(p===current?'selected':'')+'>L'+p.level+' / '+esc(p.name)+' ('+p.qty+')</option>').join("")+'</select></div>'+
  '<div class="bb-actions">'+(time!=null?button("quick","Cast +"+time,true):"")+button("cast",time==null?"Cast":"Edit time",time==null)+(current.area?button("area",time==null?"Area":"Area +"+time):"")+(current.counter?button("counter","Counterspell"):"")+'</div></div>';
}

import {isMonster,naturalSpeed,profiles,routineChoice} from "./monster.mjs";
import {plan,unable} from "./tactics.mjs";
import {route} from "./declarations.mjs";
import {phase,targetToken} from "./battle-actions.mjs";
import {aimBreath} from "./monster-auto.mjs";
import {worn} from "./items.mjs";
import {immobile,afraid} from "./conditions.mjs";
const ns="adnd2e-native",esc=v=>foundry.utils.escapeHTML(String(v));
const gm=()=>game.user.isGM&&game.user===game.users.activeGM;
const live=(b,key)=>gm()&&game.combat===b&&phase(b)?.open&&phase(b).key===key;
const base={name:"Attack",weapon:"Melee",ac:10,bonus:0,mode:"",side:"auto",height:"auto"};
export function actions(a){
 const list=[],add=(label,speed,x,aim=true)=>list.push({label:label+" (+"+speed+")",x,aim});
 if(a.system.monster?.attacks?.length){
  try{
   const full=routineChoice(a,{});
   add(full.label,full.speed,{...base,routine:true});
   const rows=profiles(a);
   for(const [attackRow,row] of rows.entries()){
    const x={...base,routine:true,attackRow};
    const pick=routineChoice(a,x);
    add("#"+(attackRow+1)+" "+pick.label+" / "+row.damage,pick.speed,x);
    if(rows.length>1)add("Full attack via #"+(attackRow+1)+" "+row.name,pick.speed,{...x,fullRoutine:true});
   }
  }catch(e){ui.notifications.warn(esc(a.name+" - "+e.message))}
 }
 const w=worn(a,"weapon");
 if(w)add(w.name,a.system.combat.weaponSpeed,{...base});
 if(a.system.monster?.breathEnabled)add("Breath - confirm area",naturalSpeed(a),{...base,breath:true});
 add("Parry",0,{...base,technique:"parry"},false);
 add("General action",0,{name:"Other",time:0,label:"General action"},false);
 return list;
}
function eligible(c){
 const a=c.actor;
 return isMonster(a)&&!a.hasPlayerOwner&&!a.system.training.transformed&&!c.defeated&&!plan(c)&&!unable(c)&&!immobile(a)&&!afraid(a)&&a.system.resources.hitPoints.value>0;
}
function signature(a,list){
 return JSON.stringify([a.flags?.[ns]?.bestiaryId||a.token?.actorId||a.id,profiles(a),list]);
}
export function groups(b){
 if(!live(b,phase(b)?.key))return [];
 const map=new Map();
 for(const c of b.turns){
  if(!eligible(c))continue;
  const a=c.actor,list=actions(a),key=signature(a,list);
  if(!map.has(key))map.set(key,{title:a.prototypeToken?.name||a.name,list,key,members:[]});
  map.get(key).members.push({id:c.id,uuid:a.uuid,name:c.name});
 }
 return [...map.values()];
}
export async function rollGroup(b,key,jobs){
 const errors=[];
 let rolled=0;
 for(const {group,member,index,foe} of jobs){
  try{
   const c=b.combatants.get(member.id),a=c?.actor;
   if(!live(b,key)||!c||a?.uuid!==member.uuid||!eligible(c)||signature(a,actions(a))!==group.key)throw Error("Combatant or declaration changed.");
   const action=group.list[index];
   if(!action)throw Error("Select an action.");
   const x={...action.x,declare:key};
   let tokens=[];
   if(action.aim){
    const target=foe&&b.combatants.get(foe.id),token=target&&targetToken(target);
    if(!token||target.defeated||token.actor.uuid!==foe.uuid||token.actor.uuid===a.uuid)throw Error("Select another active token in the current scene.");
    tokens=x.breath?await aimBreath(a,[token]):[token];
    if(!tokens)throw Error("Area cancelled.");
   }
   if(!live(b,key)||!eligible(c))throw Error("Round or declaration changed.");
   await route(a,x,tokens,x.name,game.user.id);
   rolled++;
  }catch(e){errors.push(member.name+" - "+e.message)}
 }
 return {rolled,errors};
}
export async function chooseGroup(b){
 const key=phase(b)?.key,sets=groups(b);
 if(!sets.length)throw Error("No eligible GM monsters awaiting a declaration.");
 const targets=b.turns.filter(c=>!c.defeated&&targetToken(c)).map(c=>({id:c.id,uuid:c.actor.uuid,name:c.name,selected:game.user.targets.has(targetToken(c))}));
 const selected=targets.filter(t=>t.selected);
 const content='<div class="bb-groups"><p>Choose an action and target per group. Override individual rows as needed. Each monster rolls its own d10. Parry and General action need no target.</p>'+sets.map((g,i)=>{
  const choices=g.list.map((v,k)=>'<option value="'+k+'">'+esc(v.label)+'</option>').join("");
  const foes=targets.map((t,k)=>'<option value="'+k+'" '+(selected.length===1&&t.selected?"selected":"")+'>'+esc(t.name)+'</option>').join("");
  return '<fieldset><legend>'+esc(g.title)+' &times; '+g.members.length+'</legend><div><b>Group</b><select aria-label="Group action" name="a'+i+'"><option value="">Skip group</option>'+choices+'</select><select aria-label="Group target" name="t'+i+'"><option value="">No target</option>'+foes+'</select></div>'+g.members.map((m,j)=>{
   const k=i+"_"+j;
   return '<div><span>'+esc(m.name)+'</span><select aria-label="Individual action" name="a'+k+'"><option value="">Group action</option><option value="skip">Skip</option>'+choices+'</select><select aria-label="Individual target" name="t'+k+'"><option value="">Group target</option>'+targets.map((t,n)=>t.uuid===m.uuid?"":'<option value="'+n+'">'+esc(t.name)+'</option>').join("")+'</select></div>';
  }).join("")+'</fieldset>';
 }).join("")+'</div>';
 const form=await foundry.applications.api.DialogV2.prompt({window:{title:"Monster initiative"},position:{width:720},content,rejectClose:false,ok:{label:"Declare and roll",callback:(_,btn)=>new FormData(btn.form)}});
 if(!form)return;
 const jobs=[];
 sets.forEach((group,i)=>group.members.forEach((member,j)=>{
  const k=i+"_"+j,index=form.get("a"+k)||form.get("a"+i),target=form.get("t"+k)||form.get("t"+i);
  if(!index||index==="skip")return;
  jobs.push({group,member,index:Number(index),foe:targets[target]});
 }));
 if(!jobs.length)throw Error("Select at least one action.");
 const {rolled,errors}=await rollGroup(b,key,jobs);
 ui.notifications.info("Monster declarations: "+rolled+" / "+jobs.length);
 if(errors.length)await foundry.applications.api.DialogV2.wait({window:{title:"Check remaining declarations"},content:"<p>"+errors.map(esc).join("<br>")+"</p>",buttons:[{action:"ok",label:"Close"}],rejectClose:false});
}

import {drinks,countWater} from "./loot.mjs";
import {recoveryTick,interruptRecovery} from "./recovery.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",day=86400;
const steps=new Map([[60,"1 Round"],[600,"1 Turn"],[3600,"1 Hour"],[28800,"8 Hours"],[day,"1 Day"]]);
const esc=s=>foundry.utils.escapeHTML(String(s));
import {stamp,registerDate,editDate} from "./campaign-clock.mjs";
const flag=(a,k)=>a.getFlag?.(ns,k);
const path=k=>"flags."+ns+"."+k;
const now=()=>game.time?.worldTime??0;
const dead=a=>a.effects?.some(e=>e.active&&(e.statuses?.has("dead")||["dead","shockDeath"].includes(flag(e,"kind"))));
export function restRecord(a){
 const days=flag(a,"restDays")??[];
 const today=Math.floor(now()/day);
 return {[path("restDays")]:[...new Set([...days,today])].slice(-30),[path("lastRest")]:now()};
}
export function recoveryReset(a,remaining){
 return Number.isFinite(flag(a,"bedSince"))?{[path("bedSince")]:remaining>0?now():null}:{};
}
export function mealReset(a){
 return Number.isFinite(flag(a,"foodSince"))?{[path("foodSince")]:now()}:{};
}
export function elapsed(start,time){
 return Number.isFinite(start)?Math.max(0,Math.floor((time-start)/day)):0;
}
export async function settle(a,time,stacks,actors=[]){
 if(!game.user.isGM||a.type!=="character")return [];
 const food=flag(a,"foodSince"),bed=flag(a,"bedSince"),days=elapsed(food,time),rest=elapsed(bed,time);
 const plan=flag(a,"recovery");
 const water=flag(a,"waterSince"),thirst=elapsed(water,time);
 if(!days&&!thirst&&!rest&&!plan?.mode)return [];
 let firstMiss=Infinity;
 const patch={},notes=[],updates=[];
 if(dead(a)){
  if(plan?.mode)patch[path("recovery")]=null;
  if(days)patch[path("foodSince")]=time;
  if(thirst)patch[path("waterSince")]=time;
  if(rest)patch[path("bedSince")]=null;
 }else{
  if(days){
   let need=days;
   for(const i of stacks(a)){
    const take=Math.min(i.system.quantity,need);
    updates.push({_id:i.id,"system.quantity":i.system.quantity-take});
    need-=take;
    if(!need)break;
   }
   if(need)firstMiss=food+(days-need+1)*day;
   patch[path("foodSince")]=food+days*day;
   notes.push((days-need)+" ration(s) consumed"+(need?", missing "+need:""));
  }
  if(thirst){
   let need=thirst;
   for(const i of drinks(a)){
    const take=Math.min(i.system.quantity,need);
    updates.push({_id:i.id,"system.quantity":i.system.quantity-take});
    need-=take;
    if(!need)break;
   }
   if(need)firstMiss=Math.min(firstMiss,water+(thirst-need+1)*day);
   patch[path("waterSince")]=water+thirst*day;
   notes.push((thirst-need)+" water consumed"+(need?", missing "+need:""));
  }
  if(rest){
   const left=Math.max(0,a.system.training.bedDays-rest);
   patch["system.training.bedDays"]=left;
   patch[path("bedSince")]=left?bed+rest*day:null;
   notes.push("bed rest: "+left+" day(s) left");
  }
 }
 if(plan?.mode&&!dead(a)){
  const tick=recoveryTick(a,time,actors,firstMiss);
  Object.assign(patch,tick.patch);notes.push(...tick.notes);
 }
 if(!Object.keys(patch).length)return [];
 // Commit the interval before decrementing inventory so a failed item write cannot charge twice.
 await a.update(patch);
 if(updates.length)await a.updateEmbeddedDocuments("Item",updates);
 return notes;
}
export async function advance(seconds){
 if(!game.user.isGM||!steps.has(seconds))throw Error("Invalid time advance.");
 if(game.combat?.started){
  if(seconds!==60)throw Error("Finish combat before skipping time.");
  return game.combat.nextRound();
 }
 return game.time.advance(seconds);
}
export function clockHTML(){
 return `<div class="party-clock"><div><strong>Time &amp; Calendar</strong> <time></time></div>
 <div class="party-actions">${game.user.isGM?'<button type="button" data-edit-date>Edit date &amp; time</button>':""}${[...steps].map(([n,s])=>`<button type="button" data-step="${n}">+${s}</button>`).join("")}</div>
 <small data-clock-note></small></div>`;
}
function timers(a){
 const active=Array.from(a.effects??[]).filter(e=>e.active&&!e.duration?.expired&&Number.isFinite(e.duration?.remaining)&&e.duration.remaining>0);
 return active.map(e=>e.name+" · "+(e.duration.label||Math.ceil(e.duration.remaining)+" "+e.duration.units)).join(" / ");
}
export function bindClock(panel,root,supplies){
 const edit=root.querySelector("[data-edit-date]");
 const rows=[...root.querySelectorAll("[data-member]")];
 const actor=r=>panel.members[Number(r.dataset.member)].actor;
 const refresh=()=>{
  panel.refreshRecovery?.();
  panel.refreshLoot?.();
  panel.refreshExploration?.();
  panel.refreshTravel?.();
  panel.refreshScreen?.();
  root.querySelector("time").textContent=stamp(now());
  if(edit)edit.disabled=!!panel.busy;
  const combat=game.combat?.started;
  root.querySelector("[data-clock-note]").textContent=combat?"Combat active. +1 Round ends the current round for everyone.":"World time · 1 round = 1 minute · 1 exploration turn = 10 minutes";
  for(const b of root.querySelectorAll("[data-step]"))b.disabled=!!panel.busy||!!combat&&b.dataset.step!=="60";
  for(const r of rows){
   const a=actor(r),left=a.system.training.bedDays,last=flag(a,"lastRest");
   r.querySelector("[data-stock]").textContent=supplies(a);
   if(a.items)r.querySelector("[data-water]").textContent=countWater(a);
   r.querySelector("[data-timers]").textContent=timers(a);
   const detail=r.querySelector("[data-rest]");
   detail.textContent=Number.isFinite(last)?"Last rest: "+stamp(last):"";
   detail.title=(flag(a,"restDays")??[]).map(d=>stamp(d*day).split(" ")[0]).join(", ");
   for(const c of r.querySelectorAll("[data-auto]")){
    const k=c.dataset.auto,start=flag(a,k);
    c.checked=Number.isFinite(start);
    c.disabled=!!panel.busy||(k==="bedSince"&&flag(a,"recovery")?.mode==="bed")||(!c.checked&&(dead(a)||k==="bedSince"&&!left));
    c.title=c.checked?"Next: "+stamp(start+day):"Enable from current world time";
   }
   r.querySelector("[data-bed]").textContent=left+" d";
  }
 };
 panel.refreshClock=refresh;
 if(edit)edit.onclick=async()=>{
  if(panel.busy||!game.user.isGM)return;
  panel.busy=true;refresh();
  try{await editDate()}
  catch(e){ui.notifications.error(e.message)}
  finally{panel.busy=false;refresh();panel.refreshDomains?.();panel.refreshEncounters?.()}
 };
 for(const r of rows)for(const c of r.querySelectorAll("[data-auto]"))c.onchange=async()=>{
  const a=actor(r),key=c.dataset.auto,value=c.checked?now():null;
  if(!game.user.isGM||panel.busy)return refresh();
  panel.busy=true;refresh();
  try{await queue(()=>a.update({[path(key)]:value}))}
  catch(e){ui.notifications.error(e.message)}
  finally{panel.busy=false;refresh()}
 };
 for(const b of root.querySelectorAll("[data-step]"))b.onclick=async()=>{
  if(panel.busy)return;
  panel.busy=true;refresh();
  try{
   const seconds=Number(b.dataset.step);
   if(game.combat?.started&&!await foundry.applications.api.DialogV2.confirm({window:{title:"End round?"},content:"<p>Skip the remaining turns and start the next combat round?</p>",rejectClose:false}))return;
   await advance(seconds);
   await queue(()=>{});
  }catch(e){ui.notifications.error(e.message)}
  finally{panel.busy=false;refresh()}
 };
 refresh();
}
export function registerClock(members,refresh,stacks){
 Hooks.on("combatStart",combat=>interruptRecovery(combat));
 Hooks.on("createCombatant",c=>{if(c.parent?.started)return interruptRecovery(c.parent,[c])});
 registerDate(()=>refresh());
 CONFIG.time.roundTime=60;
 CONFIG.time.turnTime=0;
 for(const hook of ["updateCombat","deleteCombat","updateActor","updateItem","createItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])
  Hooks.on(hook,()=>{refresh()});
 Hooks.on("updateWorldTime",(time,delta)=>{
  refresh();
  if(delta<=0||!game.user.isGM||game.users.activeGM?.id!==game.user.id)return;
  queue(async()=>{
   const notes=[];
   const actors=members().map(m=>m.actor);
   for(const a of actors){
    try{
     const lines=await settle(a,time,stacks,actors);
     if(lines.length)notes.push(a.name+": "+lines.join(" · "));
    }catch(e){ui.notifications.error(a.name+": check inventory and recovery. "+e.message)}
   }
   refresh();
   if(notes.length)await ChatMessage.create({content:"<b>"+esc(stamp(time))+"</b><br>"+notes.map(esc).join("<br>"),whisper:game.users.filter(u=>u.isGM).map(u=>u.id)});
  }).catch(e=>ui.notifications.error(e.message));
 });
}

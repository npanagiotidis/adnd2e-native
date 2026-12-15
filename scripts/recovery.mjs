import {stamp} from "./campaign-clock.mjs";
import {constitution,score,warrior} from "./abilities.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",day=86400;
const modes={off:"Off",travel:"Travel",rest:"Rest",bed:"Complete bed rest"};
const flag=(a,k)=>a.getFlag?.(ns,k);
const plan=a=>flag(a,"recovery")??{};
const key="flags."+ns+".recovery",bedKey="flags."+ns+".bedSince";
const knows=(a,name)=>a?.system.proficiencies?.nonweapon?.some(v=>v.name===name);
const conscious=a=>a?.system.resources?.hitPoints?.value>0&&!a.effects?.some(e=>e.active&&(e.statuses?.has("dead")||e.statuses?.has("unconscious")||["dead","shockDeath"].includes(flag(e,"kind"))));
const healer=a=>conscious(a)&&knows(a,"Healing")&&!a.system.training.bedDays&&plan(a).mode!=="bed";
const patients=(actors,id)=>actors.filter(b=>plan(b).healer===id&&plan(b).mode!=="off");
const esc=s=>foundry.utils.escapeHTML(String(s));
export function rate(mode,h){
 if(mode==="bed")return 3;
 if(mode==="travel")return healer(h)?1:0;
 if(mode==="rest")return !healer(h)?1:knows(h,"Herbalism")?3:2;
 return 0;
}
export function treatment(a,mode,id,actors,time){
 if(!game.user.isGM||a.type!=="character"||!Object.hasOwn(modes,mode))throw Error("Invalid recovery plan.");
 if(mode==="off")id="";
 else{
  if(!conscious(a)||game.combat?.started)throw Error("Choose a living character above 0 HP outside combat.");
  if(a.system.training.bedDays>0&&mode!=="bed")throw Error("This character requires bed rest.");
  if(mode==="bed"){
   if(patients(actors,a.id).length)throw Error("Reassign this healer's patients first.");
   id="";
  }
  if(id){
   const h=actors.find(b=>b.id===id);
   if(a===h||!healer(h))throw Error("Select another available healer.");
   if(patients(actors,id).filter(b=>b!==a).length>=6)throw Error("A healer can tend up to six patients.");
  }
 }
 const old=plan(a);
 if((old.mode??"off")===mode&&(old.healer??"")===id)return {};
 const patch={[key]:mode==="off"?null:{mode,healer:id,since:time,streak:0,hungry:false}};
 if(mode==="bed"&&a.system.training.bedDays>0&&!Number.isFinite(flag(a,"bedSince")))patch[bedKey]=time;
 if(old.mode==="bed"&&mode!=="bed")patch[bedKey]=null;
 return patch;
}
export function recoveryTick(a,time,actors,firstMiss){
 const p=plan(a),patch={},notes=[];
 if(!Number.isFinite(p.since)||!Object.hasOwn(modes,p.mode)||p.mode==="off")return {patch,notes};
 if(!conscious(a)){
  patch[key]=null;
  notes.push("recovery stopped");
  return {patch,notes};
 }
 const n=Math.max(0,Math.floor((time-p.since)/day));
 const end=p.since+n*day;
 const hungry=firstMiss> end&&firstMiss<=time;
 if(!n){
  if(hungry&&!p.hungry)patch[key]={...p,hungry:true};
  return {patch,notes};
 }
 // An exhausted stack leaves all subsequent meals in this time jump uncovered.
 const fed=firstMiss<=end?Math.max(0,Math.ceil((firstMiss-p.since)/day)-1):n;
 const start=p.hungry?1:0, eligible=Math.max(0,fed-start);
 const h=actors.find(b=>b.id===p.healer&&b!==a);
 const base=rate(p.mode,h);
 let bonus=0,streak=0;
 if(p.mode==="bed"){
  const consecutive=(start?0:p.streak||0)+eligible;
  const weeks=Math.floor(consecutive/7);
  if(weeks)bonus=weeks*Math.max(0,constitution(score(a,"constitution"),warrior(a)).hp);
  if(fed===n)streak=consecutive%7;
 }
 const hp=a.system.resources.hitPoints;
 const gain=Math.max(0,Math.min(hp.max-hp.value,eligible*base+bonus));
 if(gain)patch["system.resources.hitPoints.value"]=hp.value+gain;
 patch[key]={...p,since:end,streak,hungry};
 notes.push(modes[p.mode]+" +"+gain+" HP ("+(hp.value+gain)+"/"+hp.max+")");
 if(n>eligible)notes.push((n-eligible)+" day(s) without food or water");
 if(p.healer&&!healer(h))notes.push("healer unavailable");
 return {patch,notes};
}
export function recoveryHTML(members){
 return `<section class="recovery-view" hidden>
 <small>Select a plan only with adequate food, water and sleep. Automatic food or water shortages block healing. Changing a plan starts a fresh 24 hours. Off stops recovery.</small>
 <div class="party-list"><table><thead><tr><th>Character</th><th>HP</th><th>Activity</th><th>Healer</th><th>HP / day</th></tr></thead><tbody>
 ${members.map(({actor:a},i)=>`<tr data-patient="${i}"><td><strong>${esc(a.name)}</strong><small data-next></small></td>
 <td data-hp></td><td><select aria-label="Activity for ${esc(a.name)}" data-mode>${Object.entries(modes).map(([v,s])=>`<option value="${v}">${s}</option>`).join("")}</select></td>
 <td><select aria-label="Healer for ${esc(a.name)}" data-healer></select></td><td data-rate></td></tr>`).join("")}
 </tbody></table></div>
 <small>Travel requires Healing. Rest gives 1 HP, 2 with Healing or 3 with Healing and Herbalism. Complete bed rest gives 3 HP plus a positive CON bonus every 7 consecutive days. Combat stops recovery for participants.</small></section>`;
}
export function bindRecovery(panel,root){
 const view=root.querySelector(".recovery-view"),main=root.querySelector(".party-main");
 const actors=panel.members.map(m=>m.actor);
 const rows=[...view.querySelectorAll("[data-patient]")];
 for(const b of root.querySelectorAll("[data-view]"))b.onclick=()=>{
  const recovery=b.dataset.view==="recovery";
  root.querySelector(".gm-screen").hidden=b.dataset.view!=="screen";
  if(b.dataset.view==="screen")panel.refreshScreen?.();
  view.hidden=!recovery;main.hidden=b.dataset.view!=="party";
  root.querySelector(".party-domains").hidden=b.dataset.view!=="domains";
  if(b.dataset.view==="domains")panel.refreshDomains?.();
  root.querySelector(".party-loot").hidden=b.dataset.view!=="loot";
  root.querySelector(".party-encounters").hidden=b.dataset.view!=="encounters";
  root.querySelector(".party-exploration").hidden=b.dataset.view!=="exploration";
  root.querySelector(".party-travel").hidden=b.dataset.view!=="travel";
  if(b.dataset.view==="travel")panel.refreshTravel?.();
  if(b.dataset.view==="exploration")panel.refreshExploration?.();
  if(b.dataset.view==="encounters")panel.refreshEncounters?.(true);
  if(b.dataset.view==="loot")panel.refreshLoot?.();
  for(const tab of root.querySelectorAll("[data-view]"))tab.setAttribute("aria-pressed",String(tab===b));
  panel.setPosition({height:"auto"});
 };
 panel.refreshRecovery=()=>{
  for(const [i,row] of rows.entries()){
   const a=actors[i],p=plan(a),hp=a.system.resources.hitPoints;
   const mode=row.querySelector("[data-mode]"),care=row.querySelector("[data-healer]");
   mode.value=p.mode??"off";
   mode.disabled=!!panel.busy||(!p.mode&&(!conscious(a)||!!game.combat?.started));
   const options='<option value="">None</option>'+actors.filter(h=>h!==a&&healer(h)).map(h=>
    `<option value="${esc(h.id)}">${esc(h.name)}${knows(h,"Herbalism")?" + Herbs":""} (${patients(actors,h.id).length}/6)</option>`).join("");
   if(care.dataset.options!==options){care.innerHTML=options;care.dataset.options=options}
   care.value=p.healer||"";
   care.disabled=!!panel.busy||!["rest","travel"].includes(mode.value);
   row.querySelector("[data-hp]").textContent=hp.value+" / "+hp.max;
   row.querySelector("[data-rate]").textContent=rate(p.mode,actors.find(h=>h.id===p.healer));
   row.querySelector("[data-next]").textContent=Number.isFinite(p.since)?"Next: "+stamp(p.since+day)+(p.mode==="bed"?" · "+p.streak+"/7":"")+(p.hungry?" · Missing provisions":"")+(p.healer&&!care.value?" · Healer unavailable":""):"";
  }
 };
 for(const [i,row] of rows.entries()){
  for(const select of row.querySelectorAll("select"))select.onchange=async()=>{
   if(panel.busy)return panel.refreshRecovery();
   const a=actors[i],mode=row.querySelector("[data-mode]").value,id=row.querySelector("[data-healer]").value;
   panel.busy=true;panel.refreshClock();
   try{await queue(async()=>{
    if(game.actors.get(a.id)!==a)throw Error("Reopen Party to refresh the roster.");
    const patch=treatment(a,mode,id,actors,game.time.worldTime);
    if(Object.keys(patch).length)await a.update(patch);
   })}catch(e){ui.notifications.warn(e.message)}
   finally{panel.busy=false;panel.refreshClock()}
  };
 }
 panel.refreshRecovery();
}
export function interruptRecovery(combat,participants=combat.combatants){
 if(!game.user.isGM||game.user.id!==game.users.activeGM?.id)return;
 return queue(async()=>{
  for(const a of new Set(participants.map(c=>c.actor).filter(a=>a?.type==="character"))){
   if(plan(a).mode||Number.isFinite(flag(a,"bedSince")))await a.update({[key]:null,[bedKey]:null});
  }
 }).catch(e=>ui.notifications.error(e.message));
}

import {battleSummary} from "./combat-log.mjs";
import {stamp} from "./campaign-clock.mjs";
import {isCompanion} from "./companions.mjs";
import {grantXP} from "./careers.mjs";
import {isMonster,monsterView} from "./monster.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const gm=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const book=()=>game.journal.find(j=>j.getFlag(ns,"encounterLedger")===true);
const archive=()=>book()?.getFlag(ns,"records")??[];
const saved=id=>archive().find(e=>e.id===id);
const locked=e=>e&&["pending","paid","reversing"].includes(e.status);
const clone=o=>JSON.parse(JSON.stringify(o));
const recent=new Map();
async function save(e){
 check(gm(),"Only the active GM can record XP.");
 let j=book();
 if(!j)j=await CONFIG.JournalEntry.documentClass.create({name:"Encounter XP · GM Ledger",ownership:{default:0},flags:{[ns]:{encounterLedger:true}}},{renderSheet:false});
 check(j,"The GM ledger could not be created.");
 const records=[clone(e),...archive().filter(r=>r.id!==e.id)];
 await j.setFlag(ns,"records",records);
 check(saved(e.id)?.status===e.status&&saved(e.id)?.batch===e.batch,"Could not verify the saved ledger.");
}
export function fallen(c){
 const a=c.actor,h=a.system.resources?.hitPoints;
 return !!(c.defeated||h?.max>0&&h.value<=0||a.effects?.some(e=>e.active&&e.statuses?.has("dead")));
}
export function capture(b,prior){
 const foes=new Map((prior?.foes??[]).filter(f=>f.down).map(f=>[f.id,f]));
 const players=new Set(prior?.players??[]);
 for(const c of b.combatants){
  const a=c.actor;
  if(a?.type==="character"){players.add(a.id);continue}
  if(!isMonster(a)||isCompanion(a))continue;
  const id=c.tokenId||c.token?.id||c.id;
  const row={id,name:c.name||a.name,xp:monsterView(a).award,down:fallen(c)};
  foes.set(id,row);
 }
 return {id:b.id,title:(b.scene?.name||"Encounter")+" / "+b.id.slice(-5),round:b.round||0,time:game.time.worldTime,status:"open",foes:[...foes.values()],players:[...players]};
}
export function snapshot(b){
 const prior=saved(b.id);
 if(locked(prior))return prior;
 const e=capture(b,recent.get(b.id)??prior);
 recent.set(b.id,e);
 return e;
}
export function shares(foes,ids){
 check(ids.length&&new Set(ids).size===ids.length,"Select distinct recipients.");
 check(foes.length&&new Set(foes.map(f=>f.id)).size===foes.length,"Choose distinct opponents.");
 check(foes.every(f=>Number.isSafeInteger(f.xp)&&f.xp>=0),"XP must be a non-negative integer.");
 const total=foes.reduce((s,f)=>s+f.xp,0);
 check(Number.isSafeInteger(total)&&total>0,"Enter a positive XP total.");
 const each=Math.floor(total/ids.length);
 return ids.map((id,i)=>({id,amount:each+Number(i<total%ids.length)}));
}
function identity(a){
 const i=a.system.identity;
 return {experience:i.experience,dual:!!i.dual,level:i.level,className:i.className,paths:Array.from(i.paths??[],p=>({name:p.name,level:p.level,xp:p.xp,approval:p.approval??0}))};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const receipt=(a,id)=>a.getFlag(ns,"encounterPayments")?.[id];
const marker=id=>"flags."+ns+".encounterPayments."+id;
function current(id){
 const b=game.combats.get(id);
 return b?snapshot(b):saved(id);
}
export function pay(id,chosen,ids,preview){
 return queue(async()=>{
  check(gm(),"Active GM only.");
  const e=current(id);
  check(e&&!locked(e),"Already awarded or pending. Refresh the encounter.");
  check(same(e.foes,preview),"Opponents changed. Refresh first.");
  check(chosen.every(f=>e.foes.some(v=>v.id===f.id)),"Opponent no longer present.");
  const awards=shares(chosen,ids).map(({id,amount})=>{
   const a=game.actors.get(id);
   check(a?.type==="character","Recipient unavailable. Refresh first.");
   const before=identity(a),patch=amount?grantXP(a,amount):{};
   const after={...before,experience:before.experience+amount,paths:patch["system.identity.paths"]??before.paths};
   return {id,name:a.name,amount,before,after};
  });
  const pending={...e,status:"pending",batch:foundry.utils.randomID(),chosen,awards};
  await save(pending);
  return finish(pending);
 });
}
async function finish(e){
 const undo=e.status==="reversing";
 const patches=[];
 for(const row of e.awards){
  if(!row.amount)continue;
  const a=game.actors.get(row.id);
  check(a?.type==="character",row.name+" is missing. Restore the actor to resume.");
  const paid=receipt(a,e.id)===e.batch;
  if(paid!==undo)continue;
  const from=undo?row.after:row.before,to=undo?row.before:row.after;
  check(same(identity(a),from),a.name+" changed. Check XP and class history before continuing.");
  const patch={_id:a.id,"system.identity.experience":to.experience,[marker(e.id)]:undo?null:e.batch};
  if(!same(from.paths,to.paths))patch["system.identity.paths"]=to.paths;
  patches.push(patch);
 }
 if(patches.length)await CONFIG.Actor.documentClass.updateDocuments(patches);
 check(e.awards.every(r=>!r.amount||(receipt(game.actors.get(r.id),e.id)===e.batch)!==undo),"Incomplete update. Resume to process remaining characters.");
 const result={...e,status:undo?"undone":"paid"};
 await save(result);
 try{
  await ChatMessage.create({content:"<b>"+(undo?"Encounter XP reversed":"Encounter XP")+"</b><br>"+e.awards.map(r=>esc(r.name)+" "+(undo?"−":"+")+r.amount+" XP").join("<br>")});
 }catch{ui.notifications.warn("XP saved. Chat report unavailable.")}
 return result;
}
export function resume(id,batch,undo=false){
 return queue(async()=>{
  check(gm(),"Active GM only.");
  let e=saved(id);
  check(e&&e.batch===batch,"Refresh the encounter first.");
  if(undo){
   check(e.status==="paid","Only completed awards can be undone.");
   for(const r of e.awards.filter(r=>r.amount)){
    const a=game.actors.get(r.id);
    check(a&&receipt(a,id)===batch&&same(identity(a),r.after),"Cannot undo: "+r.name+" has changed.");
   }
   e={...e,status:"reversing"};
   await save(e);
  }
  check(["pending","reversing"].includes(e.status),"Nothing to resume.");
  return finish(e);
 });
}
export function registerEncounters(refresh){
 function cache(b){
  if(gm()&&b?.started)snapshot(b);
 }
 Hooks.on("preDeleteCombat",b=>{cache(b)});
 Hooks.on("preDeleteCombatant",c=>{cache(c.parent)});
 Hooks.on("preDeleteToken",t=>{
  if(gm())for(const b of game.combats)if(b.scene?.id===t.parent?.id)cache(b);
 });
 Hooks.on("deleteCombat",b=>{
  if(!gm())return;
  const e=capture(b,recent.get(b.id)??saved(b.id));
  queue(async()=>{
   if(!locked(saved(b.id))&&e.foes.length)await save(e);
   const ledger=saved(b.id),down=e.foes.filter(f=>f.down);
   const paid=ledger?.status==="paid";
   const total=(paid?ledger.chosen:down).reduce((sum,f)=>sum+f.xp,0);
   const details=paid?ledger.awards.map(r=>esc(r.name)+" +"+r.amount+" XP").join("<br>"):ledger?.status==="pending"||ledger?.status==="reversing"?"Incomplete XP transfer. Resume in Party / Encounters.":"XP not awarded. Review in Party / Encounters.";
   await ChatMessage.create({whisper:[game.user.id],content:"<b>Combat complete &middot; "+esc(e.title)+" - "+total+" XP</b><p>"+down.length+" defeated NPCs &middot; "+e.round+" rounds</p>"+battleSummary(b)+(e.foes.length||paid?"<p>"+details+"</p>":"")});
   recent.delete(b.id);
   refresh();
  }).catch(err=>ui.notifications.error("Encounter archive: "+err.message));
 });
 for(const event of ["createCombatant","updateCombatant","deleteCombatant"])Hooks.on(event,c=>{
  const b=c.parent;
  cache(b);
  if(event==="deleteCombatant"&&gm()&&b?.started&&recent.get(b.id)?.foes.some(f=>f.down)){
   const record=recent.get(b.id);
   queue(async()=>{if(!locked(saved(b.id))&&game.combats.get(b.id))await save(record)}).catch(e=>ui.notifications.warn(e.message));
  }
 });
}
export const encounterHTML=`<section class="party-encounters" hidden>
 <div class="enc-toolbar"><select aria-label="Encounter" data-battle></select><button type="button" data-reload>Refresh</button></div>
 <div data-results></div></section>`;
export function bindEncounters(panel,root,members){
 const view=root.querySelector(".party-encounters"),list=view.querySelector("[data-battle]"),body=view.querySelector("[data-results]");
 function draw(){
  const e=current(list.value);
  if(!e){body.textContent="Start combat to track opponents. Finished encounters appear here automatically.";return}
  const when=stamp(e.time);
  const title=`<div class="enc-title"><b>${esc(when)} · Round ${e.round}</b><strong>${esc(e.status.toUpperCase())}</strong></div>`;
  if(locked(e)){
   const undo=e.status==="paid";
   body.innerHTML=title+`<p>${e.chosen.map(f=>esc(f.name)+" ("+f.xp+")").join(", ")}</p>
   <div class="party-list"><table><tbody>${e.awards.map(r=>`<tr><td>${esc(r.name)}</td><td>+${r.amount} XP</td><td>${r.before.experience} → ${r.after.experience}</td></tr>`).join("")}</tbody></table></div>
   <button type="button" data-resume>${undo?"Undo award":e.status==="reversing"?"Resume undo":"Resume award"}</button>`;
   body.querySelector("[data-resume]").onclick=()=>run(async()=>{
    if(undo&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Undo encounter XP?"},content:"<p>Restore the listed XP totals? Later XP or class changes will block this action.</p>",rejectClose:false}))return;
    await resume(e.id,e.batch,undo);
   });
   return;
  }
  const pcs=new Map(members().map(({actor:a})=>[a.id,a]));
  for(const id of e.players){const a=game.actors.get(id);if(a?.type==="character")pcs.set(id,a)}
  const participants=[...pcs.values()];
  const fought=participants.some(a=>e.players.includes(a.id));
  body.innerHTML=title+`<div class="enc-grid">
   <div><strong>Opponents · XP</strong><div class="party-list">${e.foes.map((f,i)=>`<div class="enc-foe"><label><input type="checkbox" data-foe="${i}" ${f.down?"checked":""}>${esc(f.name)}<small>${f.down?"Defeated / 0 HP":"Other"}</small></label><input type="number" aria-label="XP for ${esc(f.name)}" required min="0" step="1" value="${f.xp}" data-worth="${i}"></div>`).join("")||"No NPCs in this encounter."}</div></div>
   <div><strong>Party · XP share</strong><div class="party-list">${participants.map((a,i)=>`<label class="enc-pc"><input type="checkbox" data-pc="${i}" ${(!fought||e.players.includes(a.id))?"checked":""}>${esc(a.name)}<b data-share="${i}"></b></label>`).join("")||"No player characters."}</div></div>
   </div><small>Check defeated foes and recipients. Award only after combat is complete. Any spare points go to the first checked characters. Editing XP here affects this encounter only.</small>
   <div class="enc-toolbar"><strong data-total-xp></strong><button type="button" data-pay>Award XP</button></div>`;
  const btn=body.querySelector("[data-pay]"),total=body.querySelector("[data-total-xp]");
  const picks=()=>{
   const foes=[...body.querySelectorAll("[data-foe]:checked")].map(el=>{
    const i=el.dataset.foe;
    return {...e.foes[i],xp:body.querySelector('[data-worth="'+i+'"]').valueAsNumber};
   });
   const ids=[...body.querySelectorAll("[data-pc]:checked")].map(el=>participants[el.dataset.pc].id);
   return {foes,ids,rows:shares(foes,ids)};
  };
  const show=()=>{
   for(const cell of body.querySelectorAll("[data-share]"))cell.textContent="";
   try{
    const {rows,foes}=picks();
    for(const r of rows)body.querySelector('[data-share="'+participants.findIndex(a=>a.id===r.id)+'"]').textContent="+"+r.amount;
    total.textContent=foes.length+" foes · "+rows.reduce((n,r)=>n+r.amount,0)+" XP · "+rows.length+" recipients";
    btn.disabled=!gm();
   }catch(err){total.textContent=err.message;btn.disabled=true}
  };
  body.oninput=show;show();
  btn.onclick=()=>run(async()=>{
   const {foes,ids,rows}=picks();
   const content=rows.map(r=>esc(game.actors.get(r.id).name)+" +"+r.amount+" XP").join("<br>");
   if(await foundry.applications.api.DialogV2.confirm({window:{title:"Finalize encounter XP?"},content:"<p>"+content+"</p>",rejectClose:false}))
    await pay(e.id,foes,ids,e.foes);
  });
 }
 async function run(fn){
  if(panel.busy)return;
  panel.busy=true;
  try{await fn()}catch(err){ui.notifications.warn(err.message)}
  finally{
   panel.busy=false;
   for(const row of root.querySelectorAll("[data-member]"))row.querySelector("[data-total]").textContent=panel.members[Number(row.dataset.member)].actor.system.identity.experience;
   panel.refreshClock();panel.refreshEncounters();
  }
 }
 panel.refreshEncounters=(preferCurrent=false)=>{
  if(view.hidden||panel.busy)return;
  const live=game.combat?.started?game.combat:null;
  const prior=preferCurrent&&live?live.id:list.value;
  const rows=[...(live?[snapshot(live)]:[]),...archive().filter(r=>r.id!==live?.id)];
  list.innerHTML=rows.map(r=>`<option value="${esc(r.id)}">${r.id===live?.id?"Current · ":""}${esc(r.title)} · ${esc(r.status)}</option>`).join("");
  if(rows.some(r=>r.id===prior))list.value=prior;
  draw();
 };
 list.onchange=draw;
 view.querySelector("[data-reload]").onclick=()=>panel.refreshEncounters();
}

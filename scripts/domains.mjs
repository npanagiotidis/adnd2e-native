import {vault,chest} from "./loot.mjs";
import {queue} from "./queue.mjs";
import {classLevel} from "./core.mjs";
import {score,charisma} from "./abilities.mjs";

const ns="adnd2e-native",day=86400,month=30*day;
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=v=>foundry.utils.escapeHTML(String(v));
const now=()=>Math.floor(game.time.worldTime);
const rules={Fighter:[9,true],Cleric:[8,false],Bard:[9,true],Ranger:[10,false],Thief:[10,false]};
const properties=["Castle","Temple","Guildhall","Estate","Other property"];
const roles=["Hireling","Mercenary","Follower"];
const people=()=>game.actors.contents.filter(a=>a.type==="npc"&&!a.getFlag(ns,"partyVault"));
const read=v=>v?.getFlag(ns,"domains")??{rows:[],receipts:[]};
export function eligibility(a,rows){
 const holds=rows.some(r=>r.owner===a.id&&!r.npc);
 return a.system.identity.className.split("/").filter(c=>Object.hasOwn(rules,c)).map(c=>{
  const [level,needs]=rules[c],current=classLevel(a,c);
  return {ready:current>=level&&(!needs||holds),text:c+" "+current+" / "+level+(needs&&!holds?" (needs a holding)":"")};
 });
}
export function due(r,t){
 const periods=Math.max(0,Math.floor((t-r.since)/month));
 const total=periods*r.cost;
 check(Number.isSafeInteger(total)&&total>=0,"Invalid account balance.");
 return {periods,total,days:Math.ceil((r.since+(periods+1)*month-t)/day)};
}
export function invoice(rows,t){
 const sum=rows.reduce((n,r)=>n+due(r,t).total,0);
 check(Number.isSafeInteger(sum),"Invalid invoice.");
 return sum;
}
export async function domainAction(action,v){
 check(game.user.isGM&&(!game.users.activeGM||game.user.id===game.users.activeGM.id),"Active GM only.");
 const bank=vault(),book=read(bank),rows=book.rows,t=now();
 const row=rows.find(r=>r.id===v.id);
 const owner=game.actors.get(row?.owner??v.owner);
 const npc=game.actors.get(row?.npc??v.npc);
 if(action==="pay"){
  const amount=invoice(rows,t);
  check(amount>0&&amount===v.amount,"Invoice changed. Review the current balance.");
  const gp=bank.system.resources.coins.gp;
  check(Number.isSafeInteger(gp)&&gp>=amount,"Not enough GP in Party Inventory.");
  const updated=rows.map(r=>({...r,since:r.since+due(r,t).periods*month}));
  const receipts=[{time:t,amount},...book.receipts].slice(0,12);
  await bank.update({"system.resources.coins.gp":gp-amount,["flags."+ns+".domains"]:{rows:updated,receipts}});
  return "Paid "+amount+" GP from Party Inventory.";
 }
 if(action==="add"){
  check(owner?.type==="character","Select a character.");
  check(properties.includes(v.kind)||roles.includes(v.kind),"Choose a role or property.");
  check(Number.isSafeInteger(v.cost)&&v.cost>=0&&v.cost<=1000000,"Enter a whole cost from 0 to 1000000 GP.");
  const person=roles.includes(v.kind),name=v.name.trim();
  if(person){
   check(people().includes(npc),"Choose a world NPC.");
   check(!rows.some(r=>r.npc===npc.id),"NPC already employed.");
   check(Number.isInteger(v.loyalty)&&v.loyalty>=0&&v.loyalty<=20,"Enter base loyalty from 0 to 20.");
   if(v.kind==="Follower")check(eligibility(owner,rows).some(c=>c.ready)||v.override,"Check class requirements or select GM exception.");
  }else check(name&&name.length<=80,"Name your property.");
  const item={id:foundry.utils.randomID(),owner:owner.id,kind:v.kind,npc:person?npc.id:null,
   name:person?npc.name:name,loyalty:person?v.loyalty:0,cost:v.cost,since:t};
  const b=bank??await chest();
  await b.setFlag(ns,"domains",{...book,rows:[...rows,item]});
  return "Added "+item.name;
 }
 check(row,"Entry no longer exists.");
 if(action==="remove"){
  check(!due(row,t).total,"Pay outstanding costs first.");
  await bank.setFlag(ns,"domains",{...book,rows:rows.filter(r=>r!==row)});
  return "Removed "+row.name+" from the ledger.";
 }
 check(["loyalty","morale"].includes(action)&&npc?.type==="npc"&&row.npc&&owner?.type==="character","Check NPC and leader.");
 check(Number.isInteger(v.mod)&&Math.abs(v.mod)<=20,"Modifier must be between -20 and 20.");
 const loyalty=action==="loyalty";
 const base=loyalty?row.loyalty:npc.system.training.morale;
 const bonus=loyalty?charisma(score(owner,"charisma")).loyalty:0;
 const target=base+bonus+v.mod;
 check(Number.isFinite(target),"Set NPC morale first.");
 const roll=await new Roll("2d10").evaluate();
 const label=npc.name+" / "+action+" / "+base+(loyalty?" + CHA ("+bonus+")":"")+" + modifier ("+v.mod+") = "+target+" / "+(roll.total<=target?"Pass":"Fail");
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:npc}),flavor:esc(label),whisper:[game.user.id]},{rollMode:"selfroll"});
 return label;
}
export const domainHTML=`<section class="party-domains" hidden>
 <div class="domain-line"><label>Leader<select data-d="owner"></select></label>
 <label>Role or holding<select data-d="kind">${[...roles,...properties].map(k=>"<option>"+k+"</option>").join("")}</select></label>
 <label data-person>World NPC<select data-d="npc"></select></label>
 <label data-property hidden>Property name<input data-d="name" maxlength="80"></label>
 <label data-person>Base loyalty<input data-d="loyalty" type="number" min="0" max="20" value="10"></label>
 <label>GP / 30 days<input data-d="cost" type="number" min="0" value="0"></label>
 <button type="button" data-domain="add">Add</button></div>
 <div data-followers hidden><span></span> <label><input type="checkbox" data-d="override"> GM exception</label></div>
 <div class="domain-line"><strong data-budget></strong><button type="button" data-domain="pay"></button>
 <label>Roll modifier<input data-d="mod" type="number" min="-20" max="20" value="0"></label></div>
 <small>Full 30-day periods only. Pay all deducts shared GP. Loyalty uses the leader's CHA adjustment. Both checks are private 2d10 rolls. The GM decides consequences.</small>
 <div data-accounts></div><details><summary>Recent payments</summary><div data-receipts></div></details>
 </section>`;
export function bindDomains(panel,root){
 const view=root.querySelector(".party-domains"),get=s=>view.querySelector(s),field=k=>get('[data-d="'+k+'"]');
 const status=root.querySelector("[role=status]");
 const options=(k,actors)=>{
  const el=field(k),prev=el.value;
  el.innerHTML=actors.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("")||'<option value="">None available</option>';
  if(actors.some(a=>a.id===prev))el.value=prev;
 };
 function choices(){
  const kind=field("kind").value,person=roles.includes(kind);
  for(const el of view.querySelectorAll("[data-person]"))el.hidden=!person;
  get("[data-property]").hidden=person;
  get("[data-followers]").hidden=kind!=="Follower";
  const a=game.actors.get(field("owner").value);
  get("[data-followers] span").textContent=a&&eligibility(a,read(vault()).rows).map(c=>c.text+(c.ready?" eligible":"")).join(" / ")||"No standard follower benefit";
 }
 view.onchange=e=>{
  if([field("owner"),field("kind")].includes(e.target)){field("override").checked=false;choices()}
 };
 panel.refreshDomains=()=>{
  if(view.hidden)return;
  const bank=vault(),{rows,receipts}=read(bank),t=now(),amount=invoice(rows,t);
  options("owner",game.actors.contents.filter(a=>a.type==="character"));
  options("npc",people().filter(a=>!rows.some(r=>r.npc===a.id)));
  choices();
  const monthly=rows.reduce((n,r)=>n+r.cost,0);
  get("[data-budget]").textContent="Party "+(bank?.system.resources.coins.gp??0)+" GP / Upkeep & wages "+monthly+" GP per 30 days";
  const pay=get('[data-domain="pay"]');
  pay.dataset.amount=amount;pay.textContent="Pay all ("+amount+" GP)";pay.disabled=!amount;
  get("[data-accounts]").innerHTML=rows.length?`<table><thead><tr><th>Holding or NPC</th><th>Leader</th><th>GP / 30d</th><th>Due</th><th>Checks & management</th></tr></thead><tbody>${rows.map(r=>{
   const d=due(r,t),npc=r.npc&&game.actors.get(r.npc);
   return `<tr data-row="${esc(r.id)}"><td><strong>${esc(npc?.name??r.name)}</strong><br>${esc(r.kind)}${r.npc&&!npc?" (missing)":""}</td>
   <td>${esc(game.actors.get(r.owner)?.name??"Missing")}</td><td>${r.cost}</td><td>${d.total} GP<br><small>${r.cost?"Next in "+d.days+"d":"No cost"}</small></td>
   <td><div class="domain-line">${npc?`<button type="button" data-domain="loyalty">Loyalty ${r.loyalty}</button><button type="button" data-domain="morale">Morale ${npc.system.training.morale}</button>`:""}
   <button type="button" data-domain="remove">${r.npc?"Dismiss":"Remove"}</button></div></td></tr>`;
  }).join("")}</tbody></table>`:"Add a holding or recruit an existing NPC to start.";
  get("[data-receipts]").textContent=receipts.map(r=>((game.time.calendar?.format?.(r.time))??"Day "+Math.floor(r.time/day))+" / "+r.amount+" GP").join("  |  ")||"No payments yet.";
 };
 view.onclick=async e=>{
  const btn=e.target.closest("[data-domain]");
  if(!btn||panel.busy)return;
  const action=btn.dataset.domain;
  if(action==="remove"&&!globalThis.confirm("Remove this entry and waive any partial period? The actor will remain in the world."))return;
  const v=Object.fromEntries([...view.querySelectorAll("[data-d]")].map(el=>[el.dataset.d,el.type==="number"?el.valueAsNumber:el.type==="checkbox"?el.checked:el.value]));
  v.id=btn.closest("[data-row]")?.dataset.row;v.amount=Number(btn.dataset.amount);
  panel.busy=true;
  try{
   status.textContent=await queue(()=>domainAction(action,v));
   if(action==="add"){field("name").value="";field("override").checked=false}
  }catch(err){status.textContent=err.message;ui.notifications.warn(err.message)}
  finally{panel.busy=false;panel.refreshDomains();panel.refreshLoot()}
 };
}

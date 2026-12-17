import {gearArt} from "./core-art.mjs";
import {lampInUse} from "./lights.mjs";
import {onGround,inventory} from "./load.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",keys=["pp","gp","ep","sp","cp"];
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,msg)=>{if(!v)throw Error(msg)};
function gm(){
 check(game.user.isGM,"GM only.");
 check(!game.users?.activeGM||game.user.id===game.users.activeGM.id,"Use the active GM for shared loot.");
}
export const water={img:gearArt["Day Water"],name:"Day Water",type:"equipment",system:{kind:"day-water",quantity:1,weight:4,price:0}};
export const drinks=a=>a.items.filter(i=>i.type==="equipment"&&!i.system.capacity&&i.system.quantity>0&&!onGround(a,i)&&
 (i.system.kind==="day-water"||i.system.kind!=="day-ration"&&/^(?:day water|daily water|water|water ration[s]?)$/i.test(i.name.trim())));
export const countWater=a=>drinks(a).reduce((n,i)=>n+i.system.quantity,0);
export const vault=()=>game.actors.contents.find(a=>a.type==="npc"&&a.getFlag(ns,"partyVault")===true);
export async function chest(){
 gm();
 return vault()??await CONFIG.Actor.documentClass.create({name:"Party Inventory",type:"npc",img:"icons/svg/chest.svg",ownership:{default:0},flags:{[ns]:{partyVault:true}}},{renderSheet:false});
}
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const purse=a=>a.system.resources.coins;
const sum=v=>keys.filter(k=>v[k]).map(k=>v[k]+" "+k.toUpperCase()).join(", ")||"0";
function split(from,targets,n){
 check(valid(n)&&n>0,"Enter a positive whole quantity.");
 check(targets.length&&new Set(targets.map(a=>a.id)).size===targets.length&&!targets.some(a=>a.id===from?.id),"Choose distinct recipients.");
 const each=Math.floor(n/targets.length);
 return {each,total:each*targets.length};
}
export function coinPlan(from,targets,values){
 const changes=new Map(),shares={},left={};
 check(from||targets.length===1,"Choose a destination.");
 function change(a,k,delta){
  const next=purse(a)[k]+delta;
  check(valid(next),"Insufficient funds or invalid balance.");
  if(!changes.has(a))changes.set(a,{_id:a.id});
  changes.get(a)["system.resources.coins."+k]=next;
 }
 for(const k of keys){
  const n=values[k]??0;
  check(valid(n),"Enter whole, non-negative coin amounts.");
  if(!n)continue;
  if(from)check(n<=purse(from)[k],"Not enough "+k.toUpperCase()+".");
  const {each,total}=targets.length?split(from,targets,n):{each:n,total:n};
  left[k]=n-total;
  if(!each)continue;
  shares[k]=each;
  if(from)change(from,k,-total);
  for(const a of targets)change(a,k,each);
 }
 check(changes.size,"No coins to transfer. Check amounts and recipients.");
 return {patches:[...changes.values()],shares,left};
}
export async function coins(from,targets,values){
 gm();
 const {patches,shares,left}=coinPlan(from,targets,values);
 const actors=[...(from?[from]:[]),...targets];
 const before=new Map(actors.map(a=>[a.id,Object.fromEntries(keys.map(k=>[k,purse(a)[k]]))]));
 const update=p=>CONFIG.Actor.documentClass.updateDocuments(p);
 try{
  const result=await update(patches);
  check(result.length===patches.length,"Coin update cancelled.");
 }catch(e){
  const undo=[];
  for(const p of patches){
   const a=actors.find(x=>x.id===p._id),rev={_id:a.id};
   for(const k of keys){
    const field="system.resources.coins."+k;
    if(field in p&&purse(a)[k]===p[field])rev[field]=before.get(a.id)[k];
   }
   if(Object.keys(rev).length>1)undo.push(rev);
  }
  if(undo.length)check((await update(undo)).length===undo.length,"Check balances: rollback incomplete.");
  throw e;
 }
 return sum(shares)+(targets.length>1?" each":"")+(sum(left)!=="0"?" · remainder "+sum(left):"");
}
export function transferable(a,i){
 return !!i&&!lampInUse(i)&&["equipment","armor","weapon"].includes(i.type)&&!i.system.equipped&&!onGround(a,i)&&i.system.quantity>0&&
  !a.items.some(other=>other.system.bag===i.id);
}
export async function moveItem(from,targets,id,n){
 gm();
 const item=from.items.get(id);
 check(transferable(from,item),"Unequip the item, pick it up or empty its container first.");
 const original=item.system.quantity;
 check(!(item.system.chargeMax||item.system.cursed)||original===1,"Transfer one magic item at a time.");
 check(n<=original,"Not enough items.");
 const {each,total}=split(from,targets,n);
 check(each>0,"Not enough items for one per recipient.");
 check(!item.system.capacity||each===1,"Transfer one container per recipient.");
 const created=[];
 try{
  for(const a of targets){
   const data=item.toObject();
   delete data._id;delete data._stats;delete data.folder;
   Object.assign(data.system,{quantity:each,equipped:false,ground:false,bag:""});
   const [copy]=await a.createEmbeddedDocuments("Item",[data]);
   check(copy,"Transfer cancelled.");
   created.push(copy);
  }
  check(from.items.get(id)===item&&item.system.quantity===original&&transferable(from,item),"Source changed. Retry.");
  if(total===original){
   const removed=await from.deleteEmbeddedDocuments("Item",[id]);
   check(removed.length===1,"Removal cancelled.");
  }else{
   await item.update({"system.quantity":original-total});
   check(item.system.quantity===original-total,"Quantity update cancelled.");
  }
 }catch(e){
  const rolled=await Promise.allSettled(created.map(c=>c.delete()));
  check(rolled.every((r,i)=>r.status==="fulfilled"&&!targets[i].items.get(created[i].id)),"Transfer interrupted. Verify both inventories.");
  throw e;
 }
 return item.name+" × "+each+(targets.length>1?" each":"")+" · "+(original-total)+" left";
}
export function lootHTML(members,extra=""){
 const options=members.map(({actor:a},i)=>`<option value="${i}">${esc(a.name)}</option>`).join("");
 return `<section class="party-loot" hidden>
 ${extra}
 <div class="loot-line"><strong>Party Inventory</strong><span data-weight></span><button type="button" data-loot="open">Open chest sheet</button></div>
 <div class="loot-money">${keys.map(k=>`<label>${k.toUpperCase()} <b data-balance="${k}">0</b><input type="number" min="0" step="1" placeholder="0" data-coin="${k}"></label>`).join("")}</div>
 <div class="party-actions"><button type="button" data-loot="add">Add loot</button><button type="button" data-loot="spend">Spend</button><button type="button" data-loot="deposit">Deposit from member</button><button type="button" data-fill>Fill balances</button><button type="button" data-loot="pay">Distribute coins</button></div>
 <div class="loot-line"><label>Member <select data-owner>${options}</select></label><span data-wallet></span></div>
 <div class="loot-line"><label>Source <select data-source><option value="vault">Chest</option><option value="member">Member</option></select></label>
 <select aria-label="Inventory stack" data-stack></select><input aria-label="Total quantity" data-qty type="number" min="1" step="1" value="1"><button type="button" data-loot="move">Distribute item</button></div>
 <div class="loot-line"><span>New supplies</span><input aria-label="Supply quantity" data-new type="number" min="1" step="1" value="1"><button type="button" data-loot="food">Add Day Rations</button><button type="button" data-loot="water">Add Day Water</button></div>
 <div class="loot-line"><strong>Recipients</strong><button type="button" data-pick-all>All / none</button><span data-preview></span></div><div data-recipients>${members.map(({actor:a},i)=>`<label><input type="checkbox" value="${i}" checked>${esc(a.name)}</label>`).join("")}</div>
 <small>Enter totals. Coins and items split equally among checked characters. Remainders stay in the chest. Member deposits go to the chest. Only carried, unequipped items and empty containers can move.</small>
 </section>`;
}
export function bindLoot(panel,root,food,supplies){
 const view=root.querySelector(".party-loot"),get=s=>view.querySelector(s);
 const member=()=>panel.members[get("[data-owner]").value]?.actor;
 const source=()=>get("[data-source]").value==="member"?member():vault();
 const stack=get("[data-stack]");
 const picks=[...view.querySelectorAll("[data-recipients] input")];
 const preview=()=>{
  const selected=picks.filter(c=>c.checked).length;
  const shares=Object.fromEntries(keys.map(k=>[k,Math.floor((get('[data-coin="'+k+'"]').valueAsNumber||0)/selected)]));
  get("[data-preview]").textContent=selected?selected+" selected / "+sum(shares)+" each":"Select recipients";
 };
 get("[data-fill]").onclick=()=>{
  const v=vault();
  for(const k of keys)get('[data-coin="'+k+'"]').value=v?purse(v)[k]:0;
  preview();
 };
 get("[data-pick-all]").onclick=()=>{
  const choose=!picks.every(c=>c.checked);
  for(const c of picks)c.checked=choose;
  preview();
 };
 view.addEventListener("input",preview);
 panel.refreshLoot=()=>{
  preview();
  const v=vault(),a=member(),prev=stack.value;
  for(const k of keys)get('[data-balance="'+k+'"]').textContent=v?purse(v)[k]:0;
  get("[data-weight]").textContent=v?inventory(v,game.settings.get(ns,"coinWeight")).total+" lb · "+supplies(v)+" food / "+countWater(v)+" water":"Created on first use";
  get("[data-wallet]").textContent=a?sum(purse(a)):"";
  const list=source()?.items.filter(i=>transferable(source(),i))??[];
  stack.innerHTML=list.map(i=>`<option value="${esc(i.id)}">${esc(i.name)} × ${i.system.quantity}</option>`).join("")||'<option value="">No transferable items</option>';
  if(list.some(i=>i.id===prev))stack.value=prev;
  get('[data-loot="move"]').textContent=get("[data-source]").value==="member"?"Deposit item":"Distribute item";
 };
 get("[data-source]").onchange=get("[data-owner]").onchange=panel.refreshLoot;
 for(const b of view.querySelectorAll("[data-loot]"))b.onclick=async()=>{
  if(panel.busy)return;
  const action=b.dataset.loot,a=member(),id=stack.value,deposit=get("[data-source]").value==="member";
  const targets=[...view.querySelectorAll("[data-recipients] input:checked")].map(c=>panel.members[c.value].actor);
  const fields=[...view.querySelectorAll("[data-coin]")];
  const values=Object.fromEntries(fields.map(f=>[f.dataset.coin,f.validity.badInput?NaN:Number(f.value)]));
  const n=get(action==="move"?"[data-qty]":"[data-new]").valueAsNumber;
  const status=root.querySelector("[role=status]");
  panel.busy=true;
  try{
   const result=await queue(async()=>{
    gm();
    for(const actor of [a,...targets].filter(Boolean))check(game.actors.get(actor.id)===actor,"Roster changed. Reopen Party.");
    if(action==="pay"||action==="move"&&!deposit)check(targets.length,"Select recipients first.");
    if(action==="deposit"||action==="move"&&deposit)check(a,"Choose a member.");
    const v=await chest();
    if(action==="open"){v.sheet.render({force:true});return ""}
    if(action==="food"||action==="water"){
     check(valid(n)&&n>0,"Enter a positive whole quantity.");
     const data=structuredClone(action==="food"?food:water);
     data.system.quantity=n;
     check((await v.createEmbeddedDocuments("Item",[data])).length,"Cancelled.");
     return data.name+" × "+n;
    }
    const names=targets.map(t=>t.name).join(", ");
    if(action==="move")return (deposit?a.name+" → Chest":"Chest → "+names)+" · "+await moveItem(deposit?a:v,deposit?[v]:targets,id,n);
    const routes={add:[null,[v],"New loot"],spend:[v,[],"Spent"],deposit:[a,[v],a?.name+" → Chest"],pay:[v,targets,"Chest → "+names]};
    const [from,to,label]=routes[action];
    const message=await coins(from,to,values);
    for(const f of fields)f.value="";
    return label+" · "+message;
   });
   status.textContent=result;
   if(result)await ChatMessage.create({content:"<b>Party Inventory</b><br>"+esc(result),whisper:game.users.filter(u=>u.isGM).map(u=>u.id)});
  }catch(e){ui.notifications.warn(e.message)}
  finally{panel.busy=false;panel.refreshClock()}
 };
 panel.refreshLoot();
}

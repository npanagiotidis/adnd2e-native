import {wearEnabled,condition,repairCost} from "./durability.mjs";
import {queue} from "./queue.mjs";
import {transferable,moveItem} from "./loot.mjs";
import {catalog} from "./gear.mjs";
import {score} from "./abilities.mjs";
import {checkResult} from "./proficiencies.mjs";

const ns="adnd2e-native",units={pp:500,gp:100,ep:50,sp:10,cp:1};
const esc=v=>foundry.utils.escapeHTML(String(v));
const assert=(ok,text)=>{if(!ok)throw Error(text)};
const gm=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const stores=()=>game.settings.get(ns,"shops")??[];
const store=id=>stores().find(s=>s.id===id);
const valid=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const purse=a=>a.system.resources.coins;
const amount=p=>Object.entries(units).reduce((s,[key,value])=>s+p[key]*value,0);
const format=n=>(n/100).toFixed(2)+" gp";
function credit(p,n){
 for(const [k,v] of Object.entries(units)){
  p[k]+=Math.floor(n/v);
  n%=v;
 }
}
export function payment(from,to,n){
 assert(valid(n,1)&&[from,to].every(p=>Object.keys(units).every(k=>valid(p[k]))&&valid(amount(p))),"Invalid balance or price.");
 assert(amount(from)>=n,"Insufficient funds.");
 assert(valid(amount(to)+n),"Balance limit exceeded.");
 const debit={...from},deposit={...to};
 let left=n;
 for(const [k,v] of Object.entries(units)){
  const count=Math.min(debit[k],Math.floor(left/v));
  debit[k]-=count;left-=count*v;
 }
 if(left){
  const [k,v]=Object.entries(units).reverse().find(([k,v])=>debit[k]&&v>left);
  debit[k]--;credit(debit,v-left);
 }
 credit(deposit,n);
 return [debit,deposit];
}
export function price(cp,rate,n,side,bargain=false){
 assert(Number.isFinite(cp)&&cp>0&&valid(rate,1,1000)&&valid(n,1,9999)&&["buy","sell"].includes(side),"Invalid trade terms.");
 const value=cp*rate/100*(bargain?(side==="buy"?0.9:1.1):1);
 const result=(side==="buy"?Math.ceil(value-1e-8):Math.floor(value+1e-8))*n;
 assert(valid(result,1),"Price below one copper or too large.");
 return result;
}
const itemRow=i=>({id:i.id,name:i.name,cp:i.system.price,quantity:i.system.quantity,type:i.type});
const eligible=(a,i)=>transferable(a,i)&&!i.system.bag&&Number.isFinite(i.system.price)&&i.system.price>0;
const merchant=a=>a?.type==="npc"&&!a.hasPlayerOwner&&!a.getFlag(ns,"partyVault")&&!a.isToken;
const same=(i,r)=>i&&r&&i.name===r.name&&i.system.price===r.cp&&i.type===r.type;
async function save(s,id){
 assert(gm(),"Active GM only.");
 const list=stores().filter(v=>v.id!==id);
 if(s)list.push(s);
 await game.settings.set(ns,"shops",list);
}
function quote(req,user){
 assert(gm()&&user?.active,"An active GM and player are required.");
 const s=store(req.shop),npc=game.actors.get(req.shop),pc=game.actors.get(req.pc);
 assert(s&&merchant(npc)&&pc?.type==="character"&&pc.testUserPermission(user,"OWNER"),"Shop closed or character unavailable.");
 assert(s.version===req.version,"Terms changed. Reopen the shop.");
 const buying=req.side==="buy",source=buying?npc:pc,dest=buying?pc:npc;
 const i=source.items.get(req.item),listed=s.stock.find(r=>r.id===req.item);
 assert(eligible(source,i)&&i.system.quantity>=req.n&&(!buying||same(i,listed)&&listed.quantity>=req.n),"Item unavailable or stock changed.");
 const rate=buying?s.ask:s.bid;
 const total=price(i.system.price,rate,req.n,req.side);
 assert(total===req.total&&req.name===i.name,"Price or item changed. Reopen the shop.");
 assert(!req.haggle||s.haggle,"Haggling is disabled.");
 const custom=!buying&&!catalog.some(c=>c.type===i.type&&c.name===i.name&&c.system.price===i.system.price);
 return {s,npc,pc,source,dest,i,rate,total,approval:custom||game.settings.get(ns,"shopApproval")!==false};
}
const coinPatch=(a,p)=>({_id:a.id,...Object.fromEntries(Object.keys(units).map(k=>["system.resources.coins."+k,p[k]]))});
async function exchange(source,dest,i,n,total,service){
 const actors=[dest,source],before=actors.map(a=>({...purse(a)}));
 const after=payment(...before,total);
 const update=patches=>CONFIG.Actor.documentClass.updateDocuments(patches);
 const matches=(a,p)=>Object.keys(units).every(k=>purse(a)[k]===p[k]);
 try{
  const result=await update(actors.map((a,j)=>coinPatch(a,after[j])));
  assert(result.length===2&&actors.every((a,j)=>matches(a,after[j])),"Payment cancelled.");
  if(service)await service();
  else{
   assert(source.items.get(i.id)===i,"Item changed during payment.");
   await moveItem(source,[dest],i.id,n);
  }
  return {wallet:before[0],remaining:after[0]};
 }catch(e){
  const undo=actors.flatMap((a,j)=>matches(a,after[j])?[coinPatch(a,before[j])]:[]);
  if(undo.length)await update(undo);
  assert(actors.every((a,j)=>matches(a,before[j])),"Payment rollback incomplete. GM must verify both purses.");
  throw e;
 }
}
export async function trade(req,user){
 const q=quote(req,user);
 const summary=q.pc.name+" / "+q.s.name+" / "+req.side+" "+req.n+" x "+q.i.name+" / "+format(q.total);
 if(q.approval){
  const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Merchant approval"},content:"<p>"+esc(user.name+" / "+summary)+(req.haggle?" / CHA check for 10% adjustment":"")+"</p>",defaultYes:false,rejectClose:false});
  if(!ok)return "Declined / "+summary;
 }
 return queue(async()=>{
  const {s,pc,npc,source,dest,i,rate,approval}=quote(req,user);
  assert((!approval||q.approval)&&q.i===i&&q.pc===pc&&q.npc===npc,"Terms changed. Reopen the shop.");
  let total=q.total,note="";
  payment(purse(dest),purse(source),total);
  if(req.haggle){
   const target=score(pc,"charisma"),r=await new Roll("1d20").evaluate();
   const ok=checkResult(target,r.total,0).success;
   if(ok)total=price(i.system.price,rate,req.n,req.side,true);
   note=" / CHA "+r.total+" vs "+target+(ok?" passed":" failed");
  }
  assert(quote(req,user).i===i,"Item changed.");
  const {wallet,remaining}=await exchange(source,dest,i,req.n,total);
  if(req.side==="buy"){
   const stock=s.stock.flatMap(row=>{
    if(row.id!==req.item)return [row];
    const remaining=npc.items.get(row.id);
    return remaining?[itemRow(remaining)]:[];
   });
   try{await save({...s,stock},s.id)}
   catch{note+=" / Stock display stale. GM must refresh the shop."}
   const coins=sign=>Object.keys(units).map(k=>[k,sign*(wallet[k]-remaining[k])])
    .filter(([,n])=>n>0).map(([k,n])=>n+" "+k).join(", ");
   const change=coins(-1);
   return [
    "Purchase completed - "+pc.name+" / "+s.name,
    "Bought "+req.n+" x "+req.name,
    "Paid "+coins(1)+(change?" / Change "+change:""),
    "Total deducted "+format(total),
    "Wallet "+format(amount(wallet))+" -> "+format(amount(remaining)),
    ...(note?[note.slice(3)]:[])
   ].join("\n");
  }
  return "Completed / "+pc.name+" / "+s.name+" / "+req.side+" "+req.n+" x "+req.name+" / "+format(total)+note;
 });
}
const prompt=(title,body,label)=>foundry.applications.api.DialogV2.prompt({window:{title},rejectClose:false,
 content:'<div style="display:grid;gap:10px;max-height:62vh;overflow:auto">'+body+'</div>',
 ok:{label,callback:(_,b)=>new FormData(b.form)}});
async function manage(a){
 assert(gm()&&merchant(a)&&game.actors.get(a.id)===a,"Use a world NPC without player owners. Active GM only.");
 const s=store(a.id),items=a.items.filter(i=>eligible(a,i));
 const checks=items.map(i=>'<label style="display:block"><input type="checkbox" name="stock" value="'+esc(i.id)+'" '+(s?.stock.some(r=>r.id===i.id)?"checked":"")+'> '+esc(i.name)+" x "+i.system.quantity+" / "+format(i.system.price)+" each</label>").join("");
 const form=await prompt("Merchant / "+a.name,
  '<label><input type="checkbox" name="open" '+(s?"checked":"")+'> Open shop to all players</label>'+
  (wearEnabled()?'<label>Blacksmith fee per lost point (% of base price, 0 disables)<input type="number" min="0" max="100" step="1" name="smith" required value="'+(s?.smith??0)+'"></label><small>For example, 5% per point costs 50% for a broken item.</small>':'')+
  '<label>Player buys at %<input type="number" min="1" max="1000" name="ask" value="'+(s?.ask??100)+'" required></label>'+
  '<label>Player sells at % (max 80% of asking rate)<input type="number" min="1" max="1000" name="bid" value="'+(s?.bid??50)+'" required></label>'+
  '<label><input type="checkbox" name="haggle" '+(s?.haggle?"checked":"")+'> Allow CHA bargaining (10%)</label>'+
  '<fieldset><legend>Stock visible to all players</legend>'+(checks||"Add priced, unequipped items to Inventory first.")+'</fieldset>'+
  '<small>Save again after restocking. Only selected items are listed. Uncheck Open to close the shop. The NPC pays from its own coins.</small>',"Save shop");
 if(!form)return;
 await queue(async()=>{
  assert(merchant(a)&&game.actors.get(a.id)===a&&store(a.id)?.version===s?.version,"Merchant changed. Reopen.");
  if(!form.has("open"))return save(null,a.id);
  const ask=Number(form.get("ask")),bid=Number(form.get("bid"));
  assert(valid(ask,1,1000)&&valid(bid,1,Math.floor(ask*0.8)),"Check rates. Buying back must stay below resale, including bargaining.");
  const stock=form.getAll("stock").map(id=>{
   const i=a.items.get(id);
   assert(eligible(a,i),"Stock changed. Reopen.");
   return itemRow(i);
  });
  const smith=form.has("smith")?Number(form.get("smith")):s?.smith??0;
  assert(valid(smith,0,100),"Invalid blacksmith fee.");
  await save({id:a.id,name:a.name,smith,version:foundry.utils.randomID(),ask,bid,stock,haggle:form.has("haggle")},a.id);
 });
 ui.notifications.info(form.has("open")?"Shop updated.":"Shop closed.");
}
export async function openShop(a){
 if(a.type==="npc")return manage(a);
 assert(a.type==="character"&&a.isOwner&&game.actors.get(a.id)===a&&game.users.activeGM,"Choose an owned world character with a GM online.");
 const shops=stores();
 assert(shops.length,"No shops are open.");
 const first=await prompt("Shopping / "+a.name,'<label>Merchant<select name="shop">'+shops.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join("")+'</select></label>'+
 '<label>Transaction<select name="side"><option value="buy">Buy from merchant</option><option value="sell">Sell to merchant</option></select></label>',"Browse");
 if(!first)return;
 const s=store(first.get("shop")),side=first.get("side"),buy=side==="buy";
 assert(s,"Merchant closed.");
 const rate=buy?s.ask:s.bid;
 const rows=(buy?s.stock:a.items.filter(i=>eligible(a,i)).map(itemRow)).filter(r=>r.cp*rate>=100||buy);
 assert(rows.length,"No eligible items. Check price, bags and equipped items.");
 const list=rows.map((r,j)=>'<option value="'+j+'">'+esc(r.name)+" x "+r.quantity+" / "+format(price(r.cp,rate,1,side))+" each</option>").join("");
 const form=await prompt(s.name+" / "+(buy?"Buy":"Sell"),'<strong>Wallet '+format(amount(purse(a)))+'</strong><label>Stock<select name="row">'+list+'</select></label>'+
  '<label>Quantity<input name="n" type="number" min="1" max="9999" value="1" required></label>'+
  (s.haggle?'<label><input type="checkbox" name="haggle"> Bargain with CHA. Success improves your price by 10%. Failure trades at the listed rate.</label>':"")+
  '<small>Coins are exchanged automatically. Custom sales require GM approval.</small>',"Review");
 if(!form)return;
 const row=rows[Number(form.get("row"))],n=Number(form.get("n")),haggle=form.has("haggle");
 assert(row&&valid(n,1,row.quantity),"Check stock and quantity.");
 const total=price(row.cp,rate,n,side);
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm transaction"},content:"<p>"+esc(side+" "+n+" x "+row.name+" / "+format(total)+(haggle?" / on success "+format(price(row.cp,rate,n,side,true)):""))+"</p>",defaultYes:false,rejectClose:false});
 if(!ok)return;
 const id=game.users.activeGM?.id;
 assert(id,"No active GM.");
 const tradeRequest={pc:a.id,shop:s.id,version:s.version,side,item:row.id,name:row.name,n,total,haggle};
 return ChatMessage.create({whisper:[...new Set([id,game.user.id])],content:esc(a.name+" requested / "+side+" "+n+" x "+row.name+" / "+s.name+" / "+format(total)),flags:{[ns]:{tradeRequest}}});
}
function repairQuote(req,user){
 assert(gm()&&user?.active&&wearEnabled(),"Active GM and equipment wear required.");
 const s=store(req.shop),npc=game.actors.get(req.shop),pc=game.actors.get(req.pc);
 assert(s?.smith&&s.version===req.version&&merchant(npc)&&pc?.type==="character"&&pc.testUserPermission(user,"OWNER"),"Blacksmith, terms or owner changed.");
 const i=pc.items.get(req.item),cost=repairCost(i,s.smith);
 assert(i.name===req.name&&condition(i)===req.value&&cost===req.total,"Item or price changed. Ask for a new quote.");
 payment(purse(pc),purse(npc),cost);
 return {pc,npc,i,s,cost};
}
export async function repair(req,user){
 const q=repairQuote(req,user);
 const summary=q.pc.name+" / "+q.s.name+" / "+q.i.name+" "+req.value+"/10 to 10/10 / "+format(q.cost);
 if(!user.isGM&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Approve blacksmith repair"},content:"<p>"+esc(user.name+" / "+summary)+"</p>",defaultYes:false,rejectClose:false}))return "Repair declined / "+summary;
 return queue(async()=>{
  const {pc,npc,i,cost}=repairQuote(req,user);
  assert(i===q.i&&npc===q.npc,"Item or merchant changed.");
  const {wallet,remaining}=await exchange(npc,pc,i,1,cost,async()=>{
   assert(pc.items.get(i.id)===i&&condition(i)===req.value&&repairCost(i,q.s.smith)===cost,"Item changed during payment.");
   await i.update({"system.durability":10});
   assert(condition(i)===10,"Repair cancelled.");
  });
  return "Repaired / "+summary+"\nTotal deducted "+format(cost)+" / Wallet "+format(amount(wallet))+" -> "+format(amount(remaining));
 });
}
export async function openRepair(a,id){
 const i=a.items.get(id),shops=stores().filter(s=>s.smith);
 assert(wearEnabled()&&game.users.activeGM&&a.isOwner&&a.type==="character"&&game.actors.get(a.id)===a,"Use an owned character with an active GM.");
 assert(shops.length,"No blacksmith is open. The GM can enable repairs in a merchant shop.");
 const rows=shops.map(s=>({s,total:repairCost(i,s.smith)}));
 const value=condition(i),name=i.name;
 const form=await prompt("Blacksmith / "+a.name,"<p>"+esc(name+" / "+value+"/10 to 10/10")+"</p>"+
  '<label>Full repair<select name="shop">'+rows.map(({s,total},n)=>'<option value="'+n+'">'+esc(s.name+" / "+format(total))+'</option>').join("")+'</select></label><small>Payment goes to the merchant after GM approval.</small>',"Confirm repair");
 if(!form)return;
 const {s,total}=rows[Number(form.get("shop"))];
 payment(purse(a),{pp:0,gp:0,ep:0,sp:0,cp:0},total);
 const req={pc:a.id,shop:s.id,version:s.version,item:id,name,value,total,side:"repair"};
 return ChatMessage.create({whisper:[...new Set([game.users.activeGM.id,game.user.id])],content:esc(a.name+" requested repair / "+name+" / "+s.name+" / "+format(total)),flags:{[ns]:{tradeRequest:req}}});
}
export function registerShop(){
 game.settings.register(ns,"shops",{scope:"world",config:false,type:Array,default:[]});
 game.settings.register(ns,"shopApproval",{scope:"world",config:true,name:"Merchants - Require GM approval",type:Boolean,default:true,hint:"Disable for automatic purchases and standard catalog sales. Custom sales always require approval. The active GM must be connected."});
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!gm()||msg.author?.id!==userId||!msg.author.active)return;
  const req=msg.getFlag(ns,"tradeRequest");
  if(!req)return;
  let text;
  try{text=await (req.side==="repair"?repair:trade)(structuredClone(req),msg.author)}
  catch(e){text="Trade / "+e.message}
  await ChatMessage.create({whisper:[...new Set([game.user.id,userId])],content:esc(text).replaceAll("\n","<br>")});
 });
}

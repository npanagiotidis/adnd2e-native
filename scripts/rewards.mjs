import {treasureRows,treasureFields,rollSelected,reviewDrops,dropSummary,checkDrops,storeDrops} from "./encounter-treasure.mjs";
import {snapshot,fallen,shares,pay} from "./encounters.mjs";
import {battleSummary} from "./combat-log.mjs";
import {chest,transferable,moveItem} from "./loot.mjs";
import {queue} from "./queue.mjs";
import {isMonster} from "./monster.mjs";
import {isCompanion} from "./companions.mjs";
const keys=["pp","gp","ep","sp","cp"];
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const guard=b=>check(game.user.isGM&&game.user===game.users.activeGM&&game.combat===b&&b.started,"Active GM and current combat required.");
const purse=a=>a.system.resources.coins;
const money=a=>Object.fromEntries(keys.map(k=>[k,purse(a)?.[k]??0]));
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const format=coins=>keys.filter(k=>coins[k]).map(k=>coins[k]+" "+k.toUpperCase()).join(", ");
const busy=new Set();
export function sources(b){
 guard(b);
 const seen=new Set(),rows=[];
 for(const c of b.combatants){
  const a=c.actor;
  if(!isMonster(a)||isCompanion(a)||a.hasPlayerOwner||!fallen(c)||!a.isToken||c.token?.actorLink!==false||seen.has(a.uuid))continue;
  seen.add(a.uuid);
  const items=a.items.filter(i=>transferable(a,i)&&(!i.system.chargeMax&&!i.system.cursed||i.system.quantity===1))
   .map(i=>({id:i.id,name:i.name,n:i.system.quantity}));
  const coins=money(a);
  if(format(coins)||items.length)rows.push({id:c.id,uuid:a.uuid,name:c.name,items,coins});
 }
 return rows;
}
async function deposit(a,v,values){
 const before=money(v),after={},debit={},refund={},credit={};
 check(same(values,money(a)),"Token coins changed.");
 for(const k of keys){
  const n=values[k];
  check(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(before[k]+n),"Invalid coin balance.");
  after[k]=before[k]+n;
  if(!n)continue;
  const path="system.resources.coins."+k;
  credit[path]=after[k];debit[path]=0;refund[path]=n;
 }
 try{
  await a.update(debit);
  check(!format(money(a))&&same(before,money(v)),"Balances changed.");
  await v.update(credit);
  check(same(money(v),after),"Party deposit cancelled.");
 }catch(e){
  if(same(before,money(v))&&!format(money(a)))await a.update(refund);
  else if(same(after,money(v))&&!format(money(a)))return;
  throw Error(e.message+" Verify token and party balances.");
 }
}
export function collect(b,chosen){
 return queue(async()=>{
  guard(b);
  if(!chosen.length)return [];
  check(new Set(chosen.map(r=>r.uuid)).size===chosen.length,"Duplicate loot source.");
  const current=sources(b);
  for(const r of chosen)check(current.some(x=>same(x,r)),"Loot changed. Review the encounter again.");
  const v=await chest(),report=[];
  check(v,"Party Inventory unavailable.");
  try{
   for(const r of chosen){
    guard(b);
    const c=b.combatants.get(r.id),a=c?.actor;
    check(a?.uuid===r.uuid&&fallen(c)&&a.isToken&&!c.token.actorLink,"Loot source changed.");
    if(format(r.coins)){
     await deposit(a,v,r.coins);
     report.push(r.name+" - "+format(r.coins));
    }
    for(const i of r.items){
     guard(b);
     const item=a.items.get(i.id);
     check(item?.name===i.name&&item.system.quantity===i.n,"Inventory changed.");
     await moveItem(a,[v],i.id,i.n);
     report.push(r.name+" - "+i.name+" x"+i.n);
    }
   }
  }finally{
   if(report.length)await ChatMessage.create({whisper:[game.user.id],content:"<b>Moved to Party Inventory</b><br>"+report.map(esc).join("<br>")});
  }
  return report;
 });
}
function checks(list,prefix,label,checked){
 return list.map((r,i)=>'<label><input type="checkbox" name="'+prefix+i+'" '+(checked(r)?"checked":"")+'>'+esc(label(r))+'</label>').join("")||"<small>None</small>";
}
const lootLabel=r=>r.name+" - "+[format(r.coins),...r.items.map(i=>i.name+" x"+i.n)].filter(Boolean).join(", ");
export async function endRewards(b){
 guard(b);
 if(busy.has(b.id))return;
 busy.add(b.id);
 try{
  const e=snapshot(b),round=b.round,turn=b.turn,loot=sources(b),paid=e.status==="paid";
  check(!["pending","reversing"].includes(e.status),"Resume the XP transfer in Party / Encounters first.");
  const pcs=game.actors.contents.filter(a=>a.type==="character"&&(e.players.includes(a.id)||a.hasPlayerOwner));
  const down=e.foes.filter(f=>f.down),treasure=treasureRows(b);
  const allies=new Set([...b.combatants].filter(c=>c.actor?.hasPlayerOwner).map(c=>c.tokenId||c.token?.id||c.id));
  const dlg=foundry.applications.api.DialogV2;
  const xp=paid?"<p>XP already awarded. No additional XP will be given.</p>":
   '<fieldset><legend>Defeated / 0 HP</legend>'+checks(down,"foe",r=>r.name+" - "+r.xp+" XP"+(allies.has(r.id)?" (player-owned)":""),r=>r.xp>0&&!allies.has(r.id))+'</fieldset>'+
   '<fieldset><legend>XP recipients</legend>'+checks(pcs,"pc",a=>a.name,a=>e.players.includes(a.id))+'</fieldset>';
  const content='<div class="native-rewards"><strong>'+esc(e.title)+' &middot; Round '+round+'</strong>'+battleSummary(b)+xp+
   '<fieldset><legend>Move loot to Party Inventory</legend>'+checks(loot,"loot",lootLabel,()=>false)+'</fieldset>'+treasureFields(treasure)+
   '<small>Only unlinked, defeated GM tokens. Equipped items, items on the ground, lit lamps and nonempty containers stay behind. Uncheck all foes to defer XP.</small></div>';
  const form=await dlg.prompt({window:{title:"End Combat & Rewards"},position:{width:560},content,rejectClose:false,ok:{label:"Review",callback:(_,btn)=>new FormData(btn.form)}});
  if(!form)return;
  const pick=(list,prefix)=>list.filter((_,i)=>form.has(prefix+i));
  const chosen=paid?[]:pick(down,"foe"),ids=pick(pcs,"pc").map(a=>a.id),selected=pick(loot,"loot");
  const rows=chosen.length?shares(chosen,ids):[];
  const drops=await reviewDrops(await rollSelected(treasure,form));
  if(!drops)return;
  guard(b);
  const preview=rows.map(r=>esc(game.actors.get(r.id).name)+" +"+r.amount+" XP").join("<br>");
  const review='<div class="native-rewards"><b>'+rows.reduce((n,r)=>n+r.amount,0)+' new XP</b><p>'+preview+'</p><b>Party Inventory</b><p>'+(selected.map(r=>esc(lootLabel(r))).join("<br>")||"No loot selected")+'</p>'+(drops.length?'<b>Generated treasure</b><p>'+dropSummary(drops)+'</p>':'')+'<p>Apply these rewards now? Foundry will then ask to end combat. Cancelling that last step keeps the rewards.</p></div>';
  if(!await dlg.confirm({window:{title:"Approve rewards"},content:review,rejectClose:false,yes:{label:"Apply and continue"}}))return;
  guard(b);
  const latest=snapshot(b);
  check(b.round===round&&turn===b.turn&&e.status===latest.status&&same(e.foes,latest.foes)&&same(e.players,latest.players),"Encounter changed. Review again.");
  if(selected.length)check(same(loot,sources(b)),"Loot changed. Review again.");
  checkDrops(b,drops);
  if(rows.length)await pay(b.id,chosen,ids,e.foes);
  try{await collect(b,selected);await storeDrops(b,drops)}
  catch(err){throw Error((rows.length?"XP awarded. ":"")+"Loot interrupted. Check Party Inventory before retrying. "+err.message)}
  guard(b);
  await b.endCombat();
 }finally{busy.delete(b.id)}
}

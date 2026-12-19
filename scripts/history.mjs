import {beginLog,finishLog,undoLog} from "./combat-log.mjs";
import {dismissGroup} from "./companions.mjs";
// Serialize GM actions and their undo so simultaneous damage cannot use the same old HP.
const ns="adnd2e-native";
import {queue} from "./queue.mjs";
export {queue};
const fields=["training.energyLoss","training.hitDiceLog","training.fixedHP","identity.level","identity.className","identity.experience","identity.paths","identity.rankApproval","identity.dual","combat.thac0","combat.saves","resources.hitPoints.max","training.exposureLoss","monster.holyLoss","monster.woundedCombat","monster.woundedRound","monster.tickCombat","monster.tickRound","monster.wasLow","monster.rout","magic.focus","training.reactionRound","training.reactions","training.exceptional","magic.known","magic.schools","training.initialCon","training.revived","training.conLoss","training.failedRevival","training.bedDays","resources.hitPoints.value","training.round","training.strikes","training.used","training.weekly","training.song","training.magicalYears","magic.prepared"];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function snapshot(a){
 const data=a.toObject().system;
 const values=Object.fromEntries(fields.map(k=>[k,k==="training.exposureLoss"?(data.training?.exposureLoss||0):k.startsWith("monster.")&&!data.monster?undefined:foundry.utils.getProperty(data,k)]));
 const effects=new Map(a.effects.map(e=>{
  const raw=e.toObject();
  delete raw._stats;
  return [e.id,raw];
 }));
 const bindings=new Map(a.items.filter(i=>i.system.cursed).map(i=>[i.id,[!!i.system.equipped,!!i.system.ground,i.system.bag??"",i.type,i.system.shield??"",i.system.secretId??""]]));
 const scrolls=new Map(a.items.filter(i=>i.type==="equipment"&&!i.system.secretId&&/^(?:(?:Wizard|Priest) scroll - |Spent spell scroll$)/i.test(i.name)).map(i=>[i.id,[i.name,i.system.charges,i.system.chargeMax,i.system.chargeCost,i.system.power??""]]));
 const ammo=new Map(a.items.filter(i=>i.type==="equipment"&&(i.system.ammo||i.system.kind==="holy-water")).map(i=>[i.id,[i.system.quantity,i.system.equipped]]));
 const durability=new Map(a.items.filter(i=>i.type==="weapon"||i.type==="armor").map(i=>[i.id,i.system.durability??10]));
 const weapons=new Map(a.items.filter(i=>i.type==="weapon").map(i=>[i.id,[i.system.equipped,!!i.system.ground,i.system.bag??""]]));
 const plans=new Map((game.combat?.combatants?.filter(c=>c.actor?.uuid===a.uuid)??[]).map(c=>[c.id,c.getFlag(ns,"plan")??null]));
 const defeated=new Map((game.combat?.combatants?.filter(c=>c.actor?.uuid===a.uuid)??[]).map(c=>[c.id,!!c.defeated]));
 return {values,effects,ammo,durability,weapons,plans,scrolls,bindings,defeated};
}
function diff(actor,before){
 const after=snapshot(actor);
 const edits=fields.filter(k=>!equal(before.values[k],after.values[k])).map(k=>[k,before.values[k],after.values[k]]);
 const ids=new Set([...before.effects.keys(),...after.effects.keys()]);
 const effects=[...ids].filter(k=>!equal(before.effects.get(k),after.effects.get(k)))
  .map(k=>[k,before.effects.get(k)??null,after.effects.get(k)??null]);
 const bindings=[...before.bindings].filter(([id,v])=>v[0]&&after.bindings.has(id)&&!after.bindings.get(id)[0]).map(([id,v])=>[id,v,after.bindings.get(id)]);
 const scrolls=[...before.scrolls].filter(([id,v])=>after.scrolls.has(id)&&!equal(v,after.scrolls.get(id))).map(([id,v])=>[id,v,after.scrolls.get(id)]);
 const ammo=[...before.ammo].filter(([id,v])=>after.ammo.has(id)&&!equal(v,after.ammo.get(id))).map(([id,v])=>[id,v,after.ammo.get(id)]);
 const durability=[...before.durability].filter(([id,v])=>after.durability.has(id)&&after.durability.get(id)!==v).map(([id,v])=>[id,v,after.durability.get(id)]);
 const weapons=[...before.weapons].filter(([id,v])=>after.weapons.has(id)&&!equal(v,after.weapons.get(id))).map(([id,v])=>[id,v,after.weapons.get(id)]);
 const declarations=[...before.plans].filter(([id,v])=>after.plans.has(id)&&v!==after.plans.get(id))
  .map(([id,v])=>[id,v,after.plans.get(id),game.combat.id,game.combat.getFlag(ns,"roundState")?.key]);
 const defeats=[...before.defeated].filter(([id,v])=>after.defeated.has(id)&&v!==after.defeated.get(id))
  .map(([id,v])=>[id,v,after.defeated.get(id),game.combat.id]);
 return defeats.length||durability.length||bindings.length||scrolls.length||edits.length||effects.length||ammo.length||weapons.length||declarations.length?{uuid:actor.uuid,edits,effects,ammo,durability,weapons,declarations,defeats,scrolls,bindings}:null;
}
// Only one tracked operation runs at a time in the GM queue.
let links,include,bonds;
export function trackSummon(group,owner){bonds?.push({group,owner})}
export function includeActor(actor){include?.(actor)}
export function linkSaveCard(ref){links?.push(ref)}
export function tracked(a,tokens,name,fn){
 if(!game.user.isGM)return fn();
 return queue(async()=>{
  const actors=[...new Map([a,...tokens.map(t=>t.actor)].map(v=>[v.uuid,v])).values()];
  const before=actors.map(snapshot);
  include=actor=>{if(!actors.some(v=>v.uuid===actor.uuid)){actors.push(actor);before.push(snapshot(actor))}};
  bonds=[];links=[];
  const logId=beginLog(a,tokens,name);
  try{return await fn()}
  finally{
   const cards=links,groups=bonds;bonds=null;links=null;include=null;
   let changes=[];
   try{changes=actors.map((v,i)=>diff(v,before[i])).filter(Boolean)}
   finally{finishLog(logId,changes,actors)}
   if(changes.length||cards.length||groups.length){
    const label=a.name+" · "+name+" → "+actors.filter(v=>changes.some(c=>c.uuid===v.uuid)).map(v=>v.name).join(", ");
    await ChatMessage.create({whisper:[game.user.id],content:foundry.utils.escapeHTML(label),
     flags:{[ns]:{undo:{changes,cards,groups,done:false,...(logId?{logId}:{})}}}});
   }
  }
 });
}
async function restore(msg){
 const undo=msg.getFlag(ns,"undo");
 if(!game.user.isGM||!msg.isAuthor||!undo||undo.done)return;
 const plans=[];
 for(const change of undo.changes){
  const actor=await fromUuid(change.uuid);
  if(!actor||actor.documentName!=="Actor")throw Error("Actor no longer available.");
  const now=snapshot(actor);
  const conflict=(change.defeats??[]).some(([id,,end,b])=>game.combat?.id===b&&now.defeated.has(id)&&now.defeated.get(id)!==end)
    ||(change.declarations??[]).some(([id,,end,b,key])=>game.combat?.id!==b||game.combat.getFlag(ns,"roundState")?.key!==key||now.plans.get(id)!==end)
    ||(change.bindings??[]).some(([id,old,end])=>!equal(now.bindings.get(id),end)||actor.items.some(i=>i.system.equipped&&(
      old[3]==="armor"&&i.type==="armor"&&!!i.system.shield===!!old[4]||
      old[3]==="armor"&&old[4]&&old[4]!=="Buckler"&&i.type==="weapon"&&i.system.twoHands||
      old[3]==="weapon"&&actor.items.get(id).system.twoHands&&i.type==="armor"&&i.system.shield&&i.system.shield!=="Buckler")))
    ||(change.scrolls??[]).some(([id,,end])=>!equal(now.scrolls.get(id),end))
    ||(change.durability??[]).some(([id,,end])=>now.durability.get(id)!==end)
    ||(change.weapons??[]).some(([id,old,end])=>!equal(now.weapons.get(id),end)||old[0]&&[...now.weapons].some(([k,v])=>k!==id&&v[0]))
    ||(change.ammo??[]).some(([id,old,end])=>!equal(now.ammo.get(id),end)||old[1]&&[...now.ammo].some(([k,v])=>k!==id&&v[1]))
    ||change.edits.some(([k,,end])=>!fields.includes(k)||!equal(now.values[k],end))
    ||change.effects.some(([id,,end])=>!equal(now.effects.get(id)??null,end));
  if(conflict)throw Error(actor.name+" changed since this action. Undo newer actions first.");
  plans.push({actor,...change});
 }
 for(const {id,i,itemExposure} of undo.cards??[]){
  if(itemExposure){
   const msg=game.messages.get(id),exposure=msg?.getFlag(ns,"itemExposure");
   if(exposure&&!exposure.done)await msg.setFlag(ns,"itemExposure",{...exposure,done:true,cancelled:true});
   continue;
  }
  const card=game.messages.get(id),data=card?.getFlag(ns,"areaSave");
  if(!data)continue;
  const path="flags."+ns+".areaSave.";
  if(i==null){
   if(data.rows.some(r=>!["pending","Undone"].includes(r.state)))throw Error("Undo resolved saves first.");
   await card.update({[path+"cancelled"]:true});
  }else await card.update({[path+"rows"]:data.rows.map((v,j)=>j===i?{...v,state:"Undone"}:v)});
 }
 for(const ref of undo.groups??[])await dismissGroup(ref.group,ref.owner);
 for(const {actor,edits,effects,ammo=[],durability=[],weapons=[],declarations=[],defeats=[],scrolls=[],bindings=[]} of plans){
  for(const [id,value] of durability)await actor.items.get(id).update({"system.durability":value});
  for(const [id,old] of bindings)if(old[3]!=="weapon")await actor.items.get(id).update({"system.equipped":true});
  for(const [id,[name,charges,chargeMax,chargeCost,power]] of scrolls)await actor.items.get(id).update({name,"system.charges":charges,"system.chargeMax":chargeMax,"system.chargeCost":chargeCost,"system.power":power});
  for(const [id,[equipped,ground,bag]] of weapons)await actor.items.get(id).update({"system.equipped":equipped,"system.ground":ground,"system.bag":bag});
  for(const [id,[quantity,equipped]] of ammo)await actor.items.get(id).update({"system.quantity":quantity,"system.equipped":equipped});
  const remove=effects.filter(([,old,end])=>end&&!old).map(([id])=>id);
  const add=effects.filter(([,old,end])=>old&&!end).map(([,old])=>old);
  const update=effects.filter(([,old,end])=>old&&end).map(([,old])=>old);
  if(remove.length)await actor.deleteEmbeddedDocuments("ActiveEffect",remove);
  if(update.length)await actor.updateEmbeddedDocuments("ActiveEffect",update,{diff:false,recursive:false});
  if(add.length)await actor.createEmbeddedDocuments("ActiveEffect",add,{keepId:true});
  if(edits.length)await actor.update(Object.fromEntries(edits.map(([k,old])=>["system."+k,old])));
  for(const [id,old,,b] of defeats){
   if(game.combat?.id!==b)continue;
   const c=game.combat.combatants.find(v=>v.id===id&&v.actor?.uuid===actor.uuid);
   if(c)await c.update({defeated:old},{turnEvents:false});
  }
  for(const [id,old] of declarations)await game.combat.combatants.get(id).update({["flags."+ns+".plan"]:old});
 }
 await msg.update({["flags."+ns+".undo"]:{done:true,changes:[]}});
 await undoLog(undo.logId);
}
Hooks.on("renderChatMessageHTML",(msg,html)=>{
 if(!game.user.isGM||!msg.isAuthor)return;
 const undo=msg.getFlag(ns,"undo");
 if(!undo)return;
 const btn=document.createElement("button");
 btn.type="button";btn.disabled=undo.done;
 btn.textContent=undo.done?"Undone":"Undo action · Αναίρεση";
 btn.onclick=async()=>{
  btn.disabled=true;
  try{await queue(()=>restore(msg))}
  catch(e){ui.notifications.warn(e.message);btn.disabled=false}
 };
 (html.querySelector(".message-content")??html).append(btn);
});

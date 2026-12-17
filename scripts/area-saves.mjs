import {ravenEnabled} from "./ravenloft.mjs";
import {tracked,linkSaveCard} from "./history.mjs";
const ns="adnd2e-native";
const path="flags."+ns+".areaSave";
const esc=s=>foundry.utils.escapeHTML(String(s));
const get=msg=>msg?.author?.isGM?msg.getFlag(ns,"areaSave"):null;
const allowed=(actor,user)=>actor&&(user.isGM||actor.testUserPermission(user,"OWNER"));
const restricted=row=>row?.deathOdor||row?.raven||row?.illness?.kind==="ravenCurse";
const pending=(card,row)=>card&&!card.cancelled&&row?.state==="pending"&&(!restricted(row)||ravenEnabled());
const submitting=new Set();
export async function publishSaves(a,name,rows){
 if(!rows.length)return;
 const data={caster:a?.uuid??null,name,rows};
 const msg=await ChatMessage.create({speaker:a?ChatMessage.getSpeaker({actor:a}):{alias:'Conditions'},
  content:"<strong>"+esc(name)+" &middot; Saving Throws</strong>",flags:{[ns]:{areaSave:data}}});
 linkSaveCard({id:msg.id});
}
function label(row){
 const cost=row.damage==null?"": " | "+row.damage+" full / "+(row.half?Math.floor(row.damage/2):0)+" saved before resistances";
 if(restricted(row)&&row.state==="pending"&&!ravenEnabled())return row.name+" | Ravenloft checks disabled";
 if(row.state==="pending")return row.name+" | "+row.category+" "+row.target+"+ | modifier "+(row.bonus>=0?"+":"")+row.bonus+cost+(row.risk?" | On failure: "+row.risk:"");
 if(row.state!=="done")return row.name+" | "+row.state;
 return row.name+" | "+row.natural+" ("+row.total+") "+(row.ok?"Saved":"Failed")+(row.amount==null?"":" | "+row.amount+" dmg");
}
async function submit(id,i,button){
 const card=get(game.messages.get(id)),row=card?.rows[i],key=id+":"+i;
 if(!pending(card,row)||submitting.has(key))return;
 submitting.add(key);button.disabled=true;
 try{
  if(!game.users.activeGM)throw Error("An active GM is required.");
  const actor=await fromUuid(row.uuid);
  if(!allowed(actor,game.user))throw Error("Only the owner or GM can roll.");
  const roll=await new Roll("1d20").evaluate();
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:esc(card.name+" - "+row.name+" - Saving Throw"),
   flags:{[ns]:{areaRoll:{id,i}}}},{messageMode:"public"});
 }catch(e){button.disabled=false;ui.notifications.warn(e.message)}
 finally{submitting.delete(key)}
}
export function renderSaves(msg,html){
 const card=get(msg);
 if(!card)return;
 const box=document.createElement("section");
 box.className="native-area-saves";
 if(card.cancelled)box.textContent="Cast undone";
 else card.rows.forEach((row,i)=>{
  const line=document.createElement("div");
  line.textContent=label(row);
  box.append(line);
  if(!pending(card,row))return;
  const actor=foundry.utils.fromUuidSync(row.uuid);
  if(!allowed(actor,game.user))return;
  const btn=document.createElement("button");
  btn.type="button";btn.textContent=row.raven?row.category+" Check":"Saving Throw";
  btn.onclick=()=>submit(msg.id,i,btn);
  line.append(btn);
 });
 (html.querySelector(".message-content")??html).append(box);
}
export async function receiveSave(msg,userId,apply){
 if(game.user!==game.users.activeGM||msg.author?.id!==userId)return;
 const req=msg.getFlag(ns,"areaRoll");
 if(!req||typeof req.id!=="string"||!Number.isInteger(req.i)||req.i<0)return;
 const {id,i}=req,cardMsg=game.messages.get(id),card=get(cardMsg),row=card?.rows[i];
 if(!pending(card,row))return;
 const roll=msg.rolls?.[0],die=roll?.dice?.[0],natural=die?.results?.[0]?.result;
 if(msg.rolls?.length!==1||roll.formula!=="1d20"||roll.dice.length!==1||die.faces!==20||die.results.length!==1||
    !Number.isInteger(natural)||natural<1||natural>20||roll.total!==natural)return;
 const b=await fromUuid(row.uuid);
 if(!allowed(b,msg.author))return;
 await tracked(b,[],card.name+" save",async()=>{
  const current=get(game.messages.get(id));
  if(!pending(current,current?.rows[i])||game.user!==game.users.activeGM||!allowed(b,msg.author))return;
  const a=row.deathOdor||row.conditionRequest||row.raven||row.illness||row.trap?b:await fromUuid(card.caster);
  if(!a)throw Error("Caster missing. Resolve manually.");
  const total=natural+row.bonus,ok=natural===20||(natural!==1&&total>=row.target);
  const rows=current.rows.map(v=>({...v}));
  const result=rows[i];
  Object.assign(result,{state:"Applying",natural,total,ok});
  const update=()=>cardMsg.update({[path+".rows"]:rows.map(v=>({...v}))});
  await update();
  linkSaveCard({id,i});
  try{
   result.amount=await apply(a,b,card.name,row,ok)??null;
   result.state="done";
  }catch(e){result.state="Check with GM";throw e}
  finally{await update()}
 });
}
export function registerSaves(apply){
 Hooks.on("renderChatMessageHTML",renderSaves);
 Hooks.on("createChatMessage",(msg,opts,userId)=>receiveSave(msg,userId,apply).catch(e=>ui.notifications.warn(e.message)));
}

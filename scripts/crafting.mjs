import {condition,durable,wearEnabled} from "./durability.mjs";
import {proficiencyView,checkResult} from "./proficiencies.mjs";
import {queue} from "./queue.mjs";

const ns="adnd2e-native";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const carried=i=>!i.system.ground&&!i.system.bag&&!i.system.equipped;
const supply=i=>i.type==="equipment"&&i.system.kind==="repair-supplies"&&carried(i)&&!i.system.secretId&&!i.system.cursed&&!i.system.chargeMax&&!i.system.capacity&&i.system.quantity>0;
let blocked=()=>false;
export function techniques(known,type){
 const specialist=type==="armor"?"Armorer":"Weaponsmithing";
 return known.filter(v=>v.name===specialist||v.name==="Blacksmithing").map(v=>{
  const mod=v.name==="Blacksmithing"?-2:0;
  const limit=v.target+mod;
  return {index:v.index,name:v.name,limit,mod,chance:Math.max(0,Math.min(19,limit))*5};
 });
}
export function craftRows(rows,known){
 for(const row of rows)if(row.wear?.repair)row.canCraft=techniques(known,row.type).length>0;
 return rows;
}
function inspect(a,id){
 check(wearEnabled()&&a?.type==="character"&&!a.isToken&&game.actors.get(a.id)===a,"Use a world character with equipment wear enabled.");
 check(!game.combat?.started&&!blocked(a)&&a.system.resources.hitPoints.value>0,"Repair only outside combat while able to act.");
 const item=a.items.get(id);
 check(durable(item)&&condition(item)<10&&carried(item),"Unequip, pick up and unpack one damaged item.");
 const skills=techniques(proficiencyView(a).known,item.type);
 check(skills.length,"Learn the appropriate repair proficiency first.");
 const stacks=a.items.filter(supply),count=stacks.reduce((n,i)=>n+i.system.quantity,0);
 check(count,"Carry unpacked Repair supplies from the equipment catalog.");
 return {item,skills,stacks,count,max:Math.min(count,10-condition(item))};
}
export async function requestCraft(a,id){
 const gm=game.users.activeGM;
 check(a.isOwner&&gm,"An active GM and owned character are required.");
 const {item,skills,count,max}=inspect(a,id);
 const before=condition(item),name=item.name;
 const opts=skills.map(v=>'<option value="'+v.index+'">'+esc(v.name)+(v.mod?" (-2)":"")+" / d20 &le; "+v.limit+" ("+v.chance+"%)</option>").join("");
 const attempts=Array.from({length:max},(_,j)=>'<option value="'+(j+1)+'">'+(j+1)+" h / "+(j+1)+" supplies / up to +"+(j+1)+'</option>').join("");
 const choice=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Repair - "+name},rejectClose:false,
  content:'<p>Durability '+before+'/10 &middot; Supplies available '+count+'</p><label>Proficiency<select name="skill">'+opts+'</select></label><label>Work time<select name="hours">'+attempts+'</select></label><p>Each hour uses one supply even on failure. Each successful check restores one point. The GM must approve advancing world time.</p>',
  ok:{label:"Request repair",callback:(_,btn)=>({index:Number(btn.form.elements.skill.value),hours:Number(btn.form.elements.hours.value)})}});
 if(!choice)return;
 const skill=skills.find(v=>v.index===choice.index);
 const craft={actor:a.id,id,name,before,index:skill.index,skill:skill.name,limit:skill.limit,hours:choice.hours,time:game.time.worldTime};
 return ChatMessage.create({whisper:[...new Set([gm.id,game.user.id])],content:esc(a.name+" / "+name+" / "+skill.name+" / requested "+choice.hours+" h"),flags:{[ns]:{craft}}});
}
function verify(r,user){
 check(active()&&user?.active,"Active GM and requester required.");
 const a=game.actors.get(r.actor);
 check(a?.testUserPermission(user,"OWNER"),"Character ownership required.");
 const plan=inspect(a,r.id),skill=plan.skills.find(v=>v.index===r.index);
 check(skill&&skill.name===r.skill&&skill.limit===r.limit&&plan.item.name===r.name&&condition(plan.item)===r.before&&game.time.worldTime===r.time,"Repair conditions or time changed. Request again.");
 check(Number.isSafeInteger(r.hours)&&r.hours>0&&r.hours<=plan.max,"Check repair time and supplies.");
 return {...plan,a,skill};
}
export async function resolveCraft(r,user){
 const q=verify(r,user);
 const summary=q.a.name+" / "+q.item.name+" ("+r.before+"/10) / "+q.skill.name+" / d20 <= "+q.skill.limit+" / "+r.hours+" supplies";
 const approved=await foundry.applications.api.DialogV2.confirm({window:{title:"Approve repair and advance world time?"},defaultYes:false,rejectClose:false,
  content:"<p>"+esc(summary)+"</p><p>Confirm suitable facilities and advance time for everyone by "+r.hours+" h. Failed checks still use supplies and time.</p>"});
 if(!approved)return "Repair declined / "+summary;
 return queue(async()=>{
  const {a,item,stacks,skill}=verify(r,user);
  check(item===q.item&&a===q.a,"Item changed.");
  const roll=await new Roll(r.hours+"d20").evaluate();
  const dice=roll.dice[0].results.map(v=>v.result);
  check(dice.length===r.hours&&dice.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=20),"Invalid proficiency roll.");
  const gain=dice.filter(n=>checkResult(skill.limit,n,0).success).length;
  const edits=[];
  let left=r.hours;
  for(const i of stacks){
   const old=i.system.quantity,take=Math.min(left,old);
   edits.push({i,key:"quantity",old,value:old-take});
   left-=take;
   if(!left)break;
  }
  if(gain)edits.push({i:item,key:"durability",old:r.before,value:r.before+gain});
  const patch=(list,field)=>list.map(e=>({_id:e.i.id,["system."+e.key]:e[field]}));
  const matches=(e,field)=>a.items.get(e.i.id)===e.i&&e.i.system[e.key]===e[field];
  verify(r,user);
  check(!left&&edits.every(e=>matches(e,"old")),"Inventory changed.");
  try{
   await a.updateEmbeddedDocuments("Item",patch(edits,"value"));
   check(edits.every(e=>matches(e,"value")),"Inventory update cancelled.");
   check(active()&&!game.combat?.started&&game.time.worldTime===r.time,"World time or combat changed.");
   await game.time.advance(r.hours*3600);
  }catch(err){
   const changed=edits.filter(e=>matches(e,"value"));
   if(changed.length)await a.updateEmbeddedDocuments("Item",patch(changed,"old"));
   check(edits.every(e=>matches(e,"old")),"GM must review supplies and durability after interrupted repair.");
   throw err;
  }
  const receipt=summary+" / "+r.hours+" h / rolls "+dice.join(", ")+" / "+gain+" successes / durability "+r.before+" -> "+(r.before+gain)+"/10";
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),whisper:[...new Set([user.id,game.user.id])],flavor:esc(receipt)});
 });
}
export function registerCrafting(unable){
 blocked=unable;
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"craft");
  if(!req)return;
  let result;
  try{result=await resolveCraft(structuredClone(req),msg.author)}
  catch(e){result="Repair / "+e.message}
  if(result)await ChatMessage.create({whisper:[...new Set([userId,game.user.id])],content:esc(result)});
 });
}

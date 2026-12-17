import {itemArt as catalogArt} from "./magic-art.mjs";
import {gearArt} from "./core-art.mjs";
import {proficiencyView,checkResult} from "./proficiencies.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="potionBrewing";
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=s=>foundry.utils.escapeHTML(String(s));
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
export const brewingEnabled=()=>game.settings.get(ns,key)===true;
let blocked=()=>false;

// Optional campaign recipes. Outputs match the existing single-dose potion actions.
const reagents={vial:["Empty alchemy vial",50],leaf:["Moonleaf",200],dew:["Mist dew",300],ember:["Ember pearl",500],dust:["Star dust",800],heart:["Titan heartstone",1200]};
export const ingredients=Object.entries(reagents).map(([id,[name,price]])=>({
 name,type:"equipment",img:gearArt[name],system:{kind:"alchemy-"+id,quantity:1,weight:0.1,price}
}));
export const recipes=[
 ["Healing",2,0,{leaf:2}],
 ["Extra-healing",6,-3,{leaf:3,dust:1}],
 ["Water Breathing",3,-1,{dew:2}],
 ["Fire Resistance",4,-1,{ember:2}],
 ["Levitation",4,-1,{dew:1,dust:1}],
 ["Invisibility",6,-2,{dew:2,dust:1}],
 ["Speed",6,-2,{ember:1,dust:2}],
 ["Flying",8,-3,{dew:2,dust:2}],
 ["ESP",4,-2,{leaf:1,dust:1}],
 ["Clairaudience",5,-2,{dew:1,leaf:1,dust:1}],
 ["Clairvoyance",5,-2,{dew:1,dust:2}],
 ["Giant Strength",8,-3,{heart:2,ember:1}],
 ["Invulnerability",8,-4,{heart:2,dust:2}]
].map(([name,hours,mod,parts])=>({name:"Potion of "+name,hours,mod,parts:{vial:1,...parts}}));
export function resultItem(recipe){
 return {name:recipe.name,type:"equipment",img:catalogArt(recipe.name)??"icons/svg/potion.svg",system:{quantity:1,weight:0.5,charges:1,chargeMax:1,chargeCost:1,power:recipe.name}};
}
function ingredient(i,id){
 const s=i.system;
 return i.type==="equipment"&&s.kind==="alchemy-"+id&&s.quantity>0&&!s.ground&&!s.equipped&&!s.bag&&!s.secretId&&!s.cursed&&!s.chargeMax&&!s.capacity;
}
function materials(a,r){
 const edits=[],lines=[];
 let ready=true;
 for(const [id,n] of Object.entries(r.parts)){
  let left=n;
  for(const item of a.items.filter(i=>ingredient(i,id))){
   const old=item.system.quantity,take=Math.min(left,old);
   edits.push({item,old,value:old-take,id});
   left-=take;
   if(!left)break;
  }
  if(left)ready=false;
  lines.push(n+" x "+reagents[id][0]+(left?" (missing "+left+")":""));
 }
 return {ready,edits,label:lines.join(", ")};
}
function options(a){
 check(brewingEnabled()&&a?.type==="character"&&!a.isToken&&game.actors.get(a.id)===a,"Enable Potion Brewing and use a world character.");
 check(!game.combat?.started&&!blocked(a)&&a.system.resources.hitPoints.value>0,"Brew outside combat while able to act.");
 const skills=proficiencyView(a).known.filter(v=>["Herbalism","Brewing"].includes(v.name));
 check(skills.length,"Learn Herbalism or Brewing to prepare potions.");
 return recipes.map(r=>{
  const skill=skills.map(v=>({name:v.name,limit:v.target+r.mod-(v.name==="Brewing"?2:0)})).sort((x,y)=>y.limit-x.limit)[0];
  return {r,skill,...materials(a,r)};
 });
}
export async function requestBrew(a){
 const gm=game.users.activeGM;
 check(a.isOwner&&gm,"An owned character and active GM are required.");
 const list=options(a),first=list.findIndex(v=>v.ready);
 const lines=list.map(({r,skill,label,ready},n)=>
  '<p><label><input type="radio" name="recipe" value="'+n+'" '+(n===first?"checked":"")+(!ready?" disabled":"")+'> <b>'+esc(r.name)+'</b> / '+r.hours+' h</label><br><small>'+esc(label)+'<br>'+skill.name+' / d20 &le; '+skill.limit+' ('+Math.min(19,Math.max(0,skill.limit))*5+'%)</small></p>');
 const choice=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Brew Potion - "+a.name},position:{width:520},rejectClose:false,
  content:'<p>Best available check. Brewing takes an extra -2. Unpack all ingredients first. Failed checks spend the same materials and world time.</p><div style="max-height:46vh;overflow:auto">'+lines.join("<hr>")+'</div>',
  ok:{label:first<0?"Close":"Request brewing",callback:(_,btn)=>btn.form.querySelector('input[name="recipe"]:checked')?.value}});
 if(choice==null||choice===false)return;
 const {r,skill,ready}=list[Number(choice)];
 check(ready,"Missing ingredients.");
 const brew={actor:a.id,name:r.name,skill:skill.name,limit:skill.limit,time:game.time.worldTime};
 return ChatMessage.create({whisper:[...new Set([gm.id,game.user.id])],content:esc(a.name+" requested "+r.name+" / "+r.hours+" h"),flags:{[ns]:{brew}}});
}
function verify(req,user){
 check(active()&&user?.active,"Active GM and requester required.");
 const a=game.actors.get(req.actor);
 check(a?.testUserPermission(user,"OWNER"),"Character ownership required.");
 const plan=options(a).find(v=>v.r.name===req.name);
 check(plan?.ready&&plan.skill.name===req.skill&&plan.skill.limit===req.limit&&req.time===game.time.worldTime,"Recipe, ingredients, proficiency or time changed. Request again.");
 return {a,...plan};
}
export async function brew(req,user){
 const {a,r,skill,label}=verify(req,user);
 const summary=a.name+" / "+r.name+" / "+skill.name+" (d20 <= "+skill.limit+") / "+r.hours+" h / "+label;
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Approve potion brewing?"},defaultYes:false,rejectClose:false,
  content:"<p>"+esc(summary)+"</p><p>Confirm access to a suitable workshop. Spend the ingredients and advance world time for everyone even on failure?</p>"});
 if(!ok)return "Brewing declined / "+summary;
 return queue(async()=>{
  verify(req,user);
  const roll=await new Roll("1d20").evaluate();
  check(Number.isInteger(roll.total)&&roll.total>=1&&roll.total<=20,"Invalid proficiency roll.");
  const {success}=checkResult(skill.limit,roll.total,0);
  const plan=verify(req,user);
  check(plan.a===a,"Character changed.");
  const edits=plan.edits;
  const patch=(list,field)=>list.map(e=>({_id:e.item.id,"system.quantity":e[field]}));
  const matches=(e,field)=>a.items.get(e.item.id)===e.item&&e.item.system.quantity===e[field];
  let made;
  try{
   await a.updateEmbeddedDocuments("Item",patch(edits,"value"));
   check(edits.every(e=>matches(e,"value")),"Ingredient update cancelled.");
   if(success){
    [made]=await a.createEmbeddedDocuments("Item",[resultItem(r)]);
    check(made&&a.items.get(made.id)===made&&made.system.charges===1,"Potion creation cancelled.");
   }
   check(active()&&brewingEnabled()&&!game.combat?.started&&game.time.worldTime===req.time,"Time or permissions changed.");
   await game.time.advance(r.hours*3600);
  }catch(err){
   if(made&&a.items.get(made.id)===made){
    await a.deleteEmbeddedDocuments("Item",[made.id]);
    check(!a.items.get(made.id),"GM must check interrupted brewing.");
   }
   const changed=edits.filter(e=>matches(e,"value"));
   if(changed.length)await a.updateEmbeddedDocuments("Item",patch(changed,"old"));
   check(edits.every(e=>matches(e,"old")),"GM must review ingredient quantities.");
   throw err;
  }
  const receipt=summary+" / rolled "+roll.total+(success?" / Success - one dose added to Inventory":" / Failed - no potion");
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),whisper:[...new Set([game.user.id,user.id])],flavor:esc(receipt)});
 });
}
export function registerBrewing(unable){
 blocked=unable;
 game.settings.register(ns,key,{name:"Alchemy & Potion Brewing",hint:"House rules for Herbalism and Brewing. Add ingredients from the GM equipment catalog. Each batch needs GM approval and advances world time.",scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true});
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"brew");
  if(!req)return;
  let result;
  try{result=await brew(structuredClone(req),msg.author)}
  catch(e){result="Brewing / "+e.message}
  if(result)await ChatMessage.create({whisper:[...new Set([userId,game.user.id])],content:esc(result)});
 });
}

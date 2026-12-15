import {queue} from "./queue.mjs";
const ns="adnd2e-native";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const eligible=i=>["weapon","armor","equipment"].includes(i?.type);
export const bound=i=>!!(i?.system?.cursed&&i.system.equipped);
export const concealed=i=>!!i?.system?.secretId;
export function removable(i){
 check(!bound(i),"This item is bound. The GM must lift its curse first.");
}
const book=()=>game.journal.find(j=>j.getFlag(ns,"magicVault")===true);
const secret=i=>game.user.isGM&&concealed(i)?book()?.getFlag(ns,"entry"+i.system.secretId):null;
export function magicView(i){
 if(!eligible(i))return null;
 const gm=game.user.isGM,s=i.system,hidden=concealed(i),record=secret(i);
 const charged=!hidden&&s.chargeMax>0;
 return {gm,hidden,charged,power:hidden?"":s.power,canUse:charged&&!!i.actor&&i.isOwner&&s.charges>=s.chargeCost,
  trueName:record?.name,curse:gm&&s.cursed,bound:bound(i),visible:gm||charged||hidden||s.power};
}
export async function conceal(i,alias){
 check(active()&&eligible(i)&&!concealed(i),"Active GM only. Check identification.");
 alias=alias.trim();
 check(alias&&alias!==i.name&&alias.length<=100,"Choose a different public name.");
 const id=await recordMagic(i);
 await i.update({name:alias,"system.secretId":id,"system.power":"","system.notes":"","system.description":""});
}
export async function recordMagic(i,generated=false){
 check(active()&&eligible(i)&&!concealed(i),"Active GM and visible magic item required.");
 let j=book();
 if(!j)j=await CONFIG.JournalEntry.documentClass.create({name:"Magic items - GM records",ownership:{default:0},flags:{[ns]:{magicVault:true}}},{renderSheet:false});
 check(j&&Object.values(j.ownership).every(v=>v<=0||v===-1),"Keep the magic journal private to GMs.");
 const id=foundry.utils.randomID(),s=i.system;
 const hidden=generated?{charges:s.charges??0,chargeMax:s.chargeMax??0,chargeCost:s.chargeCost??1,cursed:!!s.cursed}:null;
 await j.setFlag(ns,"entry"+id,{hidden,name:i.name,power:s.power||"",notes:s.notes||"",description:s.description||""});
 check(j.getFlag(ns,"entry"+id)?.name===i.name,"Could not save this item.");
 return id;
}
export async function identifyItem(i){
 check(active()&&eligible(i)&&concealed(i),"Active GM only. Choose an unidentified item.");
 const r=secret(i);
 check(r?.name,"Missing GM record. Restore the original world journal.");
 const restored=r.hidden?{"system.charges":r.hidden.charges,"system.chargeMax":r.hidden.chargeMax,"system.chargeCost":r.hidden.chargeCost,"system.cursed":r.hidden.cursed}:{};
 await i.update({...restored,name:r.name,"system.secretId":"","system.power":r.power,"system.notes":r.notes,"system.description":r.description});
 // Other copies in this world may still reference this record.
}
export async function configure(i,values){
 check(active()&&eligible(i)&&!concealed(i),"Active GM only. Identify before editing.");
 const {chargeMax:max,charges:n,chargeCost:cost,power,cursed}=values;
 check([max,n,cost].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=9999)&&n<=max&&cost>0&&(!max||cost<=max),"Check charges, maximum and cost.");
 check(typeof power==="string"&&power.length<=500&&typeof cursed==="boolean","Check item properties.");
 check(!max||i.system.quantity===1&&!(i.type==="equipment"&&i.system.ammo),"Use a single item other than ammunition for charges.");
 check(!cursed||i.system.quantity===1&&!i.system.capacity&&!(i.type==="equipment"&&i.system.ammo),"Use a single non-ammunition item without storage.");
 await i.update({"system.chargeMax":max,"system.charges":n,"system.chargeCost":cost,"system.power":power.trim(),"system.cursed":cursed});
}
async function setup(i){
 const s=i.system;
 const field=(k,label,v,min=0)=>'<label>'+label+'<input type="number" name="'+k+'" min="'+min+'" max="9999" step="1" required value="'+v+'"></label>';
 const v=await foundry.applications.api.DialogV2.prompt({window:{title:"Magic properties"},rejectClose:false,
 content:'<label>Power shown on use<textarea maxlength="500" name="power">'+esc(s.power||"")+'</textarea></label>'+
 field("max","Maximum charges (0 disables)",s.chargeMax)+field("n","Remaining",s.charges)+field("cost","Cost per use",s.chargeCost,1)+
 '<label><input name="curse" type="checkbox" '+(s.cursed?"checked":"")+'> Curse binds when equipped</label>',
 ok:{label:"Save",callback:(_,btn)=>{const e=btn.form.elements;return {power:e.power.value,chargeMax:e.max.valueAsNumber,charges:e.n.valueAsNumber,chargeCost:e.cost.valueAsNumber,cursed:e.curse.checked}}}});
 if(v)await queue(()=>configure(i,v));
}
export function spend(i,user,expected){
 return queue(async()=>{
  check(active()&&eligible(i)&&i.actor?.items.get(i.id)===i&&(user.isGM||i.actor.testUserPermission(user,"OWNER")),"Item owner required.");
  const s=i.system;
  check(!concealed(i)&&!s.ground&&!s.bag&&s.quantity===1,"Identify, pick up and unpack the item first.");
  check(s.chargeMax>0&&s.charges===expected&&s.chargeCost>=1&&s.charges>=s.chargeCost,"Charges changed or insufficient. Check the item.");
  const actor=i.actor;
  const formula=/^Potion of Healing$/i.test(i.name)?"2d4+2":/^Potion of Extra-healing$/i.test(i.name)?"3d8+3":null;
  let roll,before;
  if(formula){
   const hp=actor.system.resources.hitPoints;
   before=hp.value;
   check(!api.isDead(actor)&&hp.max>0&&before<hp.max,"Healing requires a living, injured character.");
   roll=await new Roll(formula).evaluate();
   check(actor.items.get(i.id)===i&&i.system.charges===expected&&!concealed(i)&&!i.system.ground&&!i.system.bag&&actor.system.resources.hitPoints.value===before&&!api.isDead(actor),"Item or HP changed. Try again.");
  }
  const left=s.charges-s.chargeCost;
  const content="<b>"+esc(i.name)+"</b> - "+esc(i.actor.name)+"<br>"+esc(s.power||"Activated")+"<br>Charges "+left+" / "+s.chargeMax;
  await i.update({"system.charges":left});
  check(i.system.charges===left,"Charge update cancelled.");
  if(roll){
   try{
    await api.adjust(actor,actor,roll.total);
    check(actor.system.resources.hitPoints.value>before,"Healing cancelled.");
   }catch(error){
    if(actor.system.resources.hitPoints.value===before&&i.system.charges===left)await i.update({"system.charges":expected});
    throw error;
   }
   return roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:content});
  }
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:i.actor}),content});
 });
}
export async function magicAction(i,action){
 check(eligible(i),"Select an item.");
 if(action==="use"){
  const gm=game.users.activeGM;
  check(gm&&i.actor&&i.isOwner,"An active GM and owned item are required.");
  if(active())return spend(i,game.user,i.system.charges);
  return ChatMessage.create({whisper:[gm.id],content:"Activate "+esc(i.name),flags:{[ns]:{useMagic:{actor:i.actor.uuid,id:i.id,expected:i.system.charges}}}});
 }
 check(active(),"Use the active GM for item changes.");
 if(action==="setup")return setup(i);
 if(action==="hide"){
  const name=await foundry.applications.api.DialogV2.prompt({window:{title:"Hide identity"},content:'<label>Public name<input name="alias" maxlength="100" required value="Unidentified '+i.type+'"></label><p>Keep the GM records journal in this world. Passive bonuses still apply and may appear in rolls.</p>',rejectClose:false,ok:{label:"Conceal",callback:(_,btn)=>btn.form.elements.alias.value}});
  if(name)return queue(()=>conceal(i,name));
  return;
 }
 return queue(async()=>{
  check(active(),"Active GM only.");
  if(action==="identify")return identifyItem(i);
  if(action==="lift")return i.update({"system.cursed":false});
  if(action==="refill"&&i.system.chargeMax>0)return i.update({"system.charges":i.system.chargeMax});
  throw Error("Unknown item action.");
 });
}
let api;
export function registerMagicItems(options={}){
 api=options;
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"useMagic");
  if(typeof req?.actor!=="string"||typeof req.id!=="string"||!Number.isInteger(req.expected))return;
  try{
   const a=await fromUuid(req.actor);
   if(a?.documentName!=="Actor"||a.pack||!a.testUserPermission(msg.author,"OWNER"))return;
   await spend(a.items.get(req.id),msg.author,req.expected);
  }catch(e){await ChatMessage.create({whisper:[userId,game.user.id],content:esc(e.message)})}
 });
 Hooks.on("preDeleteItem",i=>{if(bound(i)){ui.notifications.warn("Lift the curse first.");return false}});
 Hooks.on("preUpdateItem",(i,change)=>{
  if(!eligible(i))return;
  const s={...change.system};
  for(const [k,v] of Object.entries(change))if(k.startsWith("system."))s[k.slice(7)]=v;
  if(!game.user.isGM&&["cursed","secretId","chargeMax","charges","chargeCost","power"].some(k=>k in s))return false;
  if(bound(i)&&(s.equipped===false||s.ground||s.bag||s.quantity===0))return false;
  if((i.system.chargeMax||i.system.cursed)&&s.quantity!=null&&s.quantity!==1)return false;
 });
}

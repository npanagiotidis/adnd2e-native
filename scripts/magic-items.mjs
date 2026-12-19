import {weaponHint} from "./weapon-powers.mjs";
import {editWards} from "./gear-wards.mjs";
import {bonusSummary,editBonuses} from "./equip-bonuses.mjs";
import {managedArt,currentArt} from "./magic-art.mjs";
import {potionHint,readyPotion,planPotion,drink,registerPotions} from "./potions.mjs";
import {spellScroll,chooseScroll} from "./scrolls.mjs";
import {devicePowers,canActivate,chooseDevice,approveDevice,planDevice,activateDevice} from "./devices.mjs";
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
const book=()=>game.journal?.find(j=>j.getFlag(ns,"magicVault")===true);
const secret=i=>game.user.isGM&&concealed(i)?book()?.getFlag(ns,"entry"+i.system.secretId):null;
// Hidden loot keeps its original identity in the GM journal, including after release.
export function curseOnEquip(i){
 if(!concealed(i))return !!i.system.cursed;
 check(active(),"An active GM is required to equip unidentified items.");
 const entry=secret(i);
 check(entry?.name,"Restore the GM magic journal before equipping this item.");
 return !!(i.system.cursed||entry.hidden?.cursed);
}
export async function restoreBindings(a){
 if(!active())return;
 const updates=a.items.filter(i=>eligible(i)&&i.system.equipped&&!i.system.cursed&&concealed(i)&&secret(i)?.hidden?.cursed)
  .map(i=>({_id:i.id,"system.cursed":true}));
 if(updates.length)await a.updateEmbeddedDocuments("Item",updates);
}
export function requestEquip(a,i){
 const gm=game.users.activeGM;
 check(gm&&i.isOwner,"An active GM and owned item are required.");
 return ChatMessage.create({whisper:[gm.id],content:esc("Equip "+i.name),
  flags:{[ns]:{useMagic:{actor:a.uuid,id:i.id,equip:true,secretId:i.system.secretId}}}});
}
export async function releaseWearer(i){
 check(active()&&eligible(i)&&i.system.equipped&&curseOnEquip(i),"Select a bound item.");
 await i.update({"system.equipped":false,"system.cursed":true},{releaseBinding:true});
 check(!i.system.equipped,"Item release cancelled.");
}
async function liftPermanently(i){
 check(active()&&eligible(i),"Active GM required.");
 const patch={"system.cursed":false};
 if(concealed(i)){
  const r=secret(i);
  check(r?.name,"Restore the GM magic journal first.");
  if(r.hidden?.cursed){
   // A copied item may refer to this same record. Only change this instance.
   const id=foundry.utils.randomID(),j=book();
   check(Object.values(j.ownership).every(v=>v<=0||v===-1),"Keep the magic journal private.");
   await j.setFlag(ns,"entry"+id,{...r,hidden:{...r.hidden,cursed:false}});
   check(j.getFlag(ns,"entry"+id)?.hidden?.cursed===false,"Cannot update GM record.");
   patch["system.secretId"]=id;
  }
 }
 await i.update(patch);
}
const ordinary=e=>e.active&&e.getFlag?.(ns,"kind")==="curse"&&e.getFlag?.(ns,"affliction")?.kind!=="ravenCurse";
export async function selectCurse(b,rank){
 check(active(),"Remove Curse requires the active GM.");
 const options=[];
 for(const i of b.items){
  if(!eligible(i)||!i.system.equipped||!(bound(i)||secret(i)?.hidden?.cursed))continue;
  const name=secret(i)?.name;
  options.push({item:i,label:"Release wearer - "+i.name+(name?" ("+name+")":"")});
 }
 for(const e of b.effects)if(ordinary(e))options.push({effect:e,label:"Remove - "+e.name});
 if(!options.length)return {};
 const selected=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Remove Curse / GM / "+b.name},rejectClose:false,
  content:'<p>Caster level '+rank+'. Select one curse. Released items stay cursed and bind again when equipped.</p><label>Target<select name="curse">'+
   options.map((o,j)=>'<option value="'+j+'">'+esc(o.label)+'</option>').join("")+
   '<option value="resist">Special curse resists (spend spell)</option></select></label>',
  ok:{label:"Resolve",callback:(_,btn)=>btn.form.elements.curse.value}});
 check(selected!=null,"Remove Curse cancelled.");
 if(selected==="resist")return {};
 const chosen=options[selected];
 check(chosen&&(chosen.item||chosen.effect),"Select one curse.");
 return chosen;
}
export async function resolveCurse(b,choice){
 check(active(),"Active GM required.");
 if(choice?.item){
  const i=choice.item;
  check(b.items.get(i.id)===i,"Bound item changed.");
  await releaseWearer(i);
  return b.name+" - released from "+i.name+". The item remains cursed.";
 }
 if(choice?.effect){
  const e=choice.effect;
  check(b.effects.some(v=>v===e)&&ordinary(e),"Curse changed.");
  await b.deleteEmbeddedDocuments("ActiveEffect",[e.id]);
  check(!b.effects.some(v=>v.id===e.id),"Curse removal cancelled.");
  return b.name+" - ordinary curse lifted.";
 }
 return b.name+" - Remove Curse had no effect.";
}
function hints(i){
 if(concealed(i))return [];
 const lines=[],s=i.system;
 const weapon=weaponHint(i);
 if(weapon)lines.push(weapon);
 if(s.chargeMax>0){
  const powers=devicePowers(i),potion=potionHint(i);
  if(spellScroll(i))lines.push("Read one spell. The selected entry is erased even on failure or interruption.");
  else if(potion)lines.push(potion);
  else if(powers.length)for(const p of powers)lines.push(p.name+" / "+p.cost+" charge"+(p.cost===1?"":"s")+(s.charges<p.cost?" (insufficient)":""));
  else lines.push("Manual effect. Activation spends charges and posts the power to chat.");
  if(s.ground||s.bag||s.quantity!==1)lines.push("Pick up and unpack one item to activate.");
  else if(!canActivate(i))lines.push("Insufficient charges.");
 }
 return lines;
}
const isDevice=i=>i.type==="equipment"&&!concealed(i)&&/^(Wand|Staff|Rod) of /i.test(i.name);
export function magicView(i){
 if(!eligible(i))return null;
 const gm=game.user.isGM,s=i.system,hidden=concealed(i),record=secret(i);
 const charged=!hidden&&s.chargeMax>0;
 const bonuses=bonusSummary(i),automation=hints(i);
 return {gm,hidden,charged,bonuses,automation,refill:gm&&!spellScroll(i),manual:gm&&isDevice(i)&&!!i.actor&&s.charges>0&&!s.bag&&!s.ground&&s.quantity===1,power:hidden?"":s.power,canUse:charged&&!!i.actor&&i.isOwner&&canActivate(i),
  trueName:record?.name,curse:gm&&!!(s.cursed||record?.hidden?.cursed),bound:bound(i)||!!(s.equipped&&record?.hidden?.cursed),visible:gm||automation.length>0||charged||hidden||s.power||!!bonuses};
}
export async function conceal(i,alias){
 check(active()&&eligible(i)&&!concealed(i),"Active GM only. Check identification.");
 alias=alias.trim();
 check(alias&&alias!==i.name&&alias.length<=100,"Choose a different public name.");
 const id=await recordMagic(i,true);
 await i.update({...(managedArt(i.img)?{img:"icons/svg/item-bag.svg"}:{}),name:alias,"system.charges":0,"system.chargeMax":0,"system.chargeCost":1,"system.cursed":bound(i),"system.equipBonuses":"","system.secretId":id,"system.identifyClues":"","system.power":"","system.notes":"","system.description":""});
}
export async function magicJournal(){
 check(active(),"Active GM required.");
 let j=book();
 if(!j)j=await CONFIG.JournalEntry.documentClass.create({name:"Magic items - GM records",ownership:{default:0},flags:{[ns]:{magicVault:true}}},{renderSheet:false});
 check(j&&Object.values(j.ownership).every(v=>v<=0||v===-1),"Keep the magic journal private to GMs.");
 return j;
}
export async function recordMagic(i,generated=false){
 check(active()&&eligible(i)&&!concealed(i),"Active GM and visible magic item required.");
 const j=await magicJournal();
 const id=foundry.utils.randomID(),s=i.system;

 const hidden=generated?{charges:s.charges??0,chargeMax:s.chargeMax??0,chargeCost:s.chargeCost??1,cursed:!!s.cursed}:null;
 await j.setFlag(ns,"entry"+id,{hidden,equipBonuses:s.equipBonuses||"",img:managedArt(i.img)?i.img:"",name:i.name,power:s.power||"",notes:s.notes||"",description:s.description||""});
 check(j.getFlag(ns,"entry"+id)?.name===i.name,"Could not save this item.");
 return id;
}
export async function generatedCopy({item,alias}){
 const copy=structuredClone(item);
 if(alias){
  const id=await recordMagic(copy,true);
  copy.name=alias;
  if(managedArt(copy.img))delete copy.img;
  Object.assign(copy.system,{secretId:id,equipBonuses:"",power:"",charges:0,chargeMax:0,chargeCost:1,cursed:false,description:"",notes:""});
 }
 return copy;
}
export async function identifyItem(i){
 check(active()&&eligible(i)&&concealed(i),"Active GM only. Choose an unidentified item.");
 const r=secret(i);
 check(r?.name,"Missing GM record. Restore the original world journal.");
 const restored=r.hidden?{"system.charges":r.hidden.charges,"system.chargeMax":r.hidden.chargeMax,"system.chargeCost":r.hidden.chargeCost,"system.cursed":r.hidden.cursed}:{};
 await i.update({...restored,...(managedArt(r.img)?{img:currentArt(r.img)}:{}),name:r.name,"system.equipBonuses":r.equipBonuses||"","system.secretId":"","system.identifyClues":"","system.power":r.power,"system.notes":r.notes,"system.description":r.description});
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
export function spend(i,user,expected,req={},approved=null){
 return queue(()=>activate(i,user,expected,req,approved));
}
// Called inside the combat queue. Re-entering the same queue would stall the turn.
export function consumeDeclaredPotion(i,user,x){
 check(readyPotion(i)&&i.id===x.potion&&i.name===x.potionName&&i.system.chargeCost===x.cost,"Declared potion changed or unavailable.");
 return activate(i,user,x.expected,{},null);
}
async function activate(i,user,expected,req,approved){
  check(active()&&eligible(i)&&i.actor?.items.get(i.id)===i&&(user.isGM||i.actor.testUserPermission(user,"OWNER")),"Item owner required.");
  const s=i.system;
  check(!spellScroll(i),"Choose a scroll spell first.");
  check(!concealed(i)&&!s.ground&&!s.bag&&s.quantity===1,"Identify, pick up and unpack the item first.");
  check(s.chargeMax>0&&s.charges===expected&&s.chargeCost>=1&&s.charges>=(req.power?1:s.chargeCost),"Charges changed or insufficient. Check the item.");
  const actor=i.actor;
  const plan=req.power?planDevice(i,req,user,api,approved):null;
  const potion=plan?null:await planPotion(i,api);
  const formula=/^Potion of Healing$/i.test(i.name)?"2d4+2":/^Potion of Extra-healing$/i.test(i.name)?"3d8+3":null;
  let roll,before;
  if(formula){
   const hp=actor.system.resources.hitPoints;
   before=hp.value;
   check(!api.isDead(actor)&&hp.max>0&&before<hp.max,"Healing requires a living, injured character.");
   roll=await new Roll(formula).evaluate();
   check(actor.items.get(i.id)===i&&i.system.charges===expected&&!concealed(i)&&!i.system.ground&&!i.system.bag&&actor.system.resources.hitPoints.value===before&&!api.isDead(actor),"Item or HP changed. Try again.");
  }
 const cost=plan?.p.cost??s.chargeCost;
  const left=s.charges-cost;
  const content="<b>"+esc(i.name)+"</b> - "+esc(i.actor.name)+"<br>"+esc(plan?plan.p.name+" / "+plan.targets.map(b=>b.name).join(", "):s.power||"Activated")+"<br>Charges "+left+" / "+s.chargeMax+" (spent "+cost+")";
  if(potion)return drink(i,potion,api,expected,left,content);
  await i.update({...plan?.patch,"system.charges":left});
  check(i.system.charges===left,"Charge update cancelled.");
  if(plan){
   await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content});
   return activateDevice(i,plan,api);
  }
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
}
const studyItem=i=>eligible(i)&&concealed(i)&&!i.system.ground&&!i.system.bag&&i.system.quantity>0;
const dialog=options=>foundry.applications.api.DialogV2.prompt({...options,rejectClose:false});
export async function chooseStudy(a,rank){
 const items=a.items.filter(studyItem);
 check(items.length,"Carry an unpacked unidentified item first.");
 const rows=items.map((i,n)=>'<label>'+esc(i.name)+' (#'+(n+1)+') <input type="number" name="n'+n+'" value="0" min="0" max="'+rank+'" step="1"></label>');
 const selection=await dialog({window:{title:"Identify - "+a.name},
  content:"<p>Allocate up to "+rank+" attempts. Each attempt can reveal one property. A failed reading blocks further attempts on that item until you gain a level.</p>"+rows.join("<br>"),
  ok:{label:"Request reading",callback:(_,btn)=>items.map((i,n)=>({id:i.id,key:i.system.secretId,count:btn.form.elements["n"+n].valueAsNumber})).filter(v=>v.count!==0)}});
 if(!selection)return null;
 check(selection.length&&selection.every(v=>Number.isSafeInteger(v.count)&&v.count>0)&&selection.reduce((s,v)=>s+v.count,0)<=rank,"Choose one to "+rank+" attempts in total.");
 return selection;
}
function current(a,row){
 const i=a.items.get(row.id);
 check(active()&&studyItem(i)&&i.system.secretId===row.key,"Item changed or GM unavailable. Check inventory.");
 return i;
}
function privateBook(){
 const j=book();
 check(j&&Object.values(j.ownership).every(v=>v<=0||v===-1),"Restore the private GM magic journal first.");
 return j;
}
function blockedReading(a,row){
 const last=privateBook().getFlag(ns,"failed"+row.key)??[];
 return last.some(v=>v.caster===a.uuid&&v.level>=a.system.identity.level);
}
export async function prepareStudy(a,rank,rows,scroll){
 check(active(),"Active GM required for Identify.");
 check(Number.isSafeInteger(rank)&&rank>0&&Array.isArray(rows)&&rows.length&&rows.length<=rank,"Invalid Identify request.");
 const seen=new Set();
 let total=0;
 const summary=rows.map(row=>{
  check(row&&typeof row.id==="string"&&Number.isSafeInteger(row.count)&&row.count>0&&(total+=row.count)<=rank&&!seen.has(row.key),"Invalid or duplicate Identify attempts.");
  seen.add(row.key);
  const i=current(a,row);
  check(!blockedReading(a,row),i.name+" - wait until the caster gains a level.");
  const r=secret(i);
  check(r?.name,"Missing private magic record.");
  return "<li>"+esc(i.name)+" ("+esc(r.name)+") x "+row.count+"</li>";
 });
 const chance=await dialog({window:{title:"Identify - GM approval"},
  content:"<p>"+esc(a.name)+" / caster level "+rank+"</p><ul>"+summary.join("")+"</ul><p>"+(scroll?"Confirm handling.":"Confirm eight hours of preparation, handling and components.")+" Resolve Constitution loss and recovery manually. Closing cancels before spending the spell.</p>"+
   '<label>Success chance (%)<input type="number" name="chance" min="0" max="100" step="1" required value="'+Math.min(90,rank*10)+'"></label>',
  ok:{label:"Approve cast",callback:(_,btn)=>btn.form.elements.chance.valueAsNumber}});
 if(chance==null||chance===false)return null;
 check(Number.isInteger(chance)&&chance>=0&&chance<=100,"Invalid Identify chance.");
 for(const row of rows)current(a,row);
 return {rows,chance};
}
async function clue(i,title){
 const key=i.system.secretId,r=secret(i);
 check(active()&&r?.name,"Missing GM record.");
 const details=[r.name,r.hidden?.chargeMax?"Charges "+r.hidden.charges+" / "+r.hidden.chargeMax:"",r.power,r.notes,r.description,r.hidden?.cursed||i.system.cursed?"Cursed":"",i.system.identifyClues].filter(Boolean).map(s=>"<p>"+esc(s)+"</p>").join("");
 const text=await dialog({window:{title},content:"<strong>GM reference only</strong>"+details+
  '<label>New clue visible on the item<textarea name="clue" maxlength="400" placeholder="Describe one property without exact bonuses or charges"></textarea></label>',
  ok:{label:"Share clue",callback:(_,btn)=>btn.form.elements.clue.value.trim()}});
 if(!text)return "";
 check(active()&&i.system.secretId===key&&(!i.actor||i.actor.items.get(i.id)===i)&&text.length<=400,"Item changed. Check the clue.");
 await i.update({"system.identifyClues":[i.system.identifyClues,text].filter(Boolean).join(" / ")});
 return text;
}
export async function resolveStudy(a,study,author){
 const {rows,chance}=study;
 const recipients=[game.user.id];
 const user=game.users.get(author);
 if(user&&user.id!==game.user.id&&a.testUserPermission(user,"OWNER"))recipients.push(user.id);
 for(const row of rows){
  for(let n=1;n<=row.count;n++){
   const i=current(a,row);
   const title="Identify - "+i.name+" ("+n+"/"+row.count+")";
   const roll=await new Roll("1d100").evaluate();
   await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:esc(title+" / "+chance+"%"),whisper:[game.user.id]},{rollMode:"selfroll"});
   current(a,row);
   const failed=roll.total>chance;
   if(failed){
    const j=privateBook(),key="failed"+row.key;
    const others=(j.getFlag(ns,key)??[]).filter(v=>v.caster!==a.uuid);
    await j.setFlag(ns,key,[...others,{caster:a.uuid,level:a.system.identity.level}]);
   }
   const result=failed?"No reading. Try again after gaining a level.":await clue(i,title)||"No information shared.";
   await ChatMessage.create({whisper:recipients,content:esc(title+" - "+result)});
   if(failed)break;
  }
 }
}
async function manualDevice(i){
 const expected=i.system.charges,name=i.name,actor=i.actor;
 check(isDevice(i)&&actor&&expected>0,"Select a charged wand, rod or staff.");
 const result=await dialog({window:{title:"Manual power / "+name},content:
  '<p>Resolve the effect manually. Only the charge cost is applied.</p><label>Power<input name="label" required maxlength="100"></label>'+
  '<label>Charges out of '+expected+'<input type="number" step="1" name="cost" required min="1" max="'+expected+'" value="'+i.system.chargeCost+'"></label>',
  ok:{label:"Spend charges",callback:(_,btn)=>({label:btn.form.elements.label.value.trim(),cost:btn.form.elements.cost.valueAsNumber})}});
 if(!result)return;
 const {label,cost}=result;
 return queue(async()=>{
  check(active()&&isDevice(i)&&i.name===name&&i.actor===actor&&actor.items.get(i.id)===i&&i.system.charges===expected&&!i.system.bag&&!i.system.ground&&i.system.quantity===1,"Device changed. Check the item.");
  check(label&&label.length<=100&&Number.isInteger(cost)&&cost>0&&cost<=expected,"Check the power and charge cost.");
  const left=expected-cost;
  await i.update({"system.charges":left});
  check(i.system.charges===left,"Charge update cancelled.");
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:esc(actor.name+" / "+name+" / "+label+" (manual) - Charges "+left+" / "+i.system.chargeMax+" (spent "+cost+")")});
 });
}
export async function magicAction(i,action){
 check(eligible(i),"Select an item.");
 if(action==="use"){
  const gm=game.users.activeGM;
  check(gm&&i.actor&&i.isOwner,"An active GM and owned item are required.");
  if(spellScroll(i))return chooseScroll(i,api.dispatch);
  const expected=i.system.charges,device=await chooseDevice(i);
  if(!device)return;
  if(active())return spend(i,game.user,expected,device);
  return ChatMessage.create({whisper:[gm.id],content:"Activate "+esc(i.name),flags:{[ns]:{useMagic:{actor:i.actor.uuid,id:i.id,expected,...device}}}});
 }
 check(active(),"Use the active GM for item changes.");
 if(action==="manual-device")return manualDevice(i);
 if(action==="equip-wards")return editWards(i);
 if(action==="equip-bonuses")return editBonuses(i);
 if(action==="setup")return setup(i);
 if(action==="hide"){
  const name=await foundry.applications.api.DialogV2.prompt({window:{title:"Hide identity"},content:'<label>Public name<input name="alias" maxlength="100" required value="Unidentified '+i.type+'"></label><p>Keep the GM records journal in this world. Passive bonuses still apply and may appear in rolls.</p>',rejectClose:false,ok:{label:"Conceal",callback:(_,btn)=>btn.form.elements.alias.value}});
  if(name)return queue(()=>conceal(i,name));
  return;
 }
 return queue(async()=>{
  check(active(),"Active GM only.");
  if(action==="clue")return clue(i,"Reveal one property");
  if(action==="identify")return identifyItem(i);
  if(action==="release")return releaseWearer(i);
  if(action==="lift")return liftPermanently(i);
  if(action==="refill"&&!concealed(i)&&!spellScroll(i)&&i.system.chargeMax>0)return i.update({"system.charges":i.system.chargeMax});
  throw Error("Unknown item action.");
 });
}
let api;
export function registerMagicItems(options={}){
 api=options;
 registerPotions();
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"useMagic");
  if(typeof req?.actor!=="string"||typeof req.id!=="string"||(!req.equip&&!Number.isInteger(req.expected)))return;
  try{
   const a=await fromUuid(req.actor);
   if(a?.documentName!=="Actor"||a.pack||!a.testUserPermission(msg.author,"OWNER"))return;
   const item=a.items.get(req.id);
   if(req.equip===true){
    await queue(async()=>{
     check(active()&&a.testUserPermission(msg.author,"OWNER")&&item&&a.items.get(req.id)===item&&concealed(item)&&item.system.secretId===req.secretId&&!item.system.equipped,"Equipment changed.");
     await api.equip(a,item.id);
    });
    return;
   }
   check(item&&item.system.charges===req.expected,"Item or charges changed.");
   const approved=req.power?await approveDevice(item,req,msg.author):null;
   await spend(item,msg.author,req.expected,req,approved);
  }catch(e){await ChatMessage.create({whisper:[userId,game.user.id],content:esc(e.message)})}
 });
 Hooks.on("preDeleteItem",i=>{if(i.system?.relicId&&!game.user.isGM){ui.notifications.warn("Ask the GM before removing this item.");return false}if(bound(i)){ui.notifications.warn("Lift the curse first.");return false}});
 Hooks.on("preUpdateItem",(i,change,options={})=>{
  if(!eligible(i))return;
  const s={...change.system};
  for(const [k,v] of Object.entries(change))if(k.startsWith("system."))s[k.slice(7)]=v;
  if(!game.user.isGM&&concealed(i)&&"name" in change&&change.name!==i.name)return false;
  if(!game.user.isGM&&"name" in change&&change.name!==i.name&&(spellScroll(i)||spellScroll({type:i.type,system:i.system,name:change.name})))return false;
  if(!game.user.isGM&&["silvered","cursed","equipBonuses","relicId","mindId","secretId","scribeId","inscription","chargeMax","charges","chargeCost","power"].some(k=>k in s))return false;
  if(concealed(i)&&s.equipped===true&&!i.system.equipped&&!active())return false;
  const release=active()&&options.releaseBinding===true&&s.equipped===false&&s.cursed===true;
  if(bound(i)&&((s.equipped===false&&!release)||s.ground||s.bag||s.quantity===0))return false;
  if((i.system.relicId||i.system.chargeMax||i.system.cursed)&&s.quantity!=null&&s.quantity!==1)return false;
 });
}

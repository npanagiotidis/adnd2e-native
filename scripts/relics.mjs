import {magicJournal} from "./magic-items.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native";
const enabled=()=>globalThis.game?.settings?.get?.(ns,"artifactsAndRelics")===true;
const eligible=i=>["armor","weapon","equipment"].includes(i.type);
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const esc=v=>foundry.utils.escapeHTML(String(v));
const check=(v,m)=>{if(!v)throw Error(m)};
const lines=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const prompt=(title,content,label,read)=>foundry.applications.api.DialogV2.prompt({
 window:{title},content,rejectClose:false,ok:{label,callback:(_,btn)=>read(btn.form.elements)}});
export function relicView(i){
 if(!enabled()||!eligible(i)||!game.user.isGM)return null;
 const id=i.system.relicId;
 const record=id?game.journal.find(j=>j.getFlag(ns,"magicVault")===true)?.getFlag(ns,"relic"+id):null;
 return {linked:!!id,record,carried:!!i.actor&&!i.system.ground&&!i.system.bag};
}
async function configure(r={}){
 const area=(key,title)=>'<label>'+title+'<textarea name="'+key+'" required maxlength="3000">'+esc(r[key]??"")+'</textarea></label>';
 return prompt("Artifacts & Relics / GM",
  '<label>Type <select name="kind"><option>Artifact</option><option'+(r.kind==="Relic"?" selected":"")+'>Relic</option></select></label>'+
  area("powers","Powers with effects (one per line, shared individually with owners)")+
  '<label>Side effect chance per invocation (%) <input type="number" name="chance" min="0" max="100" step="1" required value="'+(r.chance??0)+'"></label>'+
  '<label>Side effects (one per line, GM only)<textarea name="side" maxlength="3000">'+esc(r.side??"")+'</textarea></label>'+
  area("condition","Condition for destruction (GM only)"),"Save",f=>({
   kind:f.kind.value,powers:f.powers.value.trim(),chance:f.chance.valueAsNumber,side:f.side.value.trim(),condition:f.condition.value.trim()
  }));
}
export async function relicAction(i,action){
 const view=relicView(i),key=i.system.relicId,a=i.actor,name=i.name;
 const current=()=>check(active()&&enabled()&&eligible(i)&&i.system.relicId===key&&i.actor===a&&i.name===name&&
  (!a||a.items.get(i.id)===i),"Active GM required or item changed. Reopen the sheet.");
 check(view,"GM only.");
 current();
 const r=view.record;
 if(action==="relic-edit"){
  check(i.system.quantity===1,"Select a single item, not a stack.");
  const data=await configure(r??{});
  if(!data)return;
  check(["Artifact","Relic"].includes(data.kind)&&data.powers&&data.condition&&Number.isInteger(data.chance)&&
   data.chance>=0&&data.chance<=100&&(!data.chance||data.side),"Enter powers, a destruction condition and side effects for any nonzero chance.");
  return queue(async()=>{
   current();
   const j=await magicJournal(),id=foundry.utils.randomID();
   await j.setFlag(ns,"relic"+id,data);
   current();
   check(i.system.quantity===1,"Stack changed.");
   await i.update({"system.relicId":id});
   check(i.system.relicId===id,"Profile update cancelled.");
  });
 }
 if(action==="relic-clear"){
  if(!await prompt("Remove profile","<p>Keep this item but remove its artifact powers and protection?</p>","Remove profile",()=>true))return;
  current();
  return i.update({"system.relicId":""});
 }
 check(r,"Missing GM profile.");
 if(action==="relic-destroy"){
  check(a,"Only inventory items can be destroyed here.");
  const answer=await prompt("Permanent destruction / GM","<p>"+esc(r.condition)+"</p>"+
   '<label><input type="checkbox" name="met"> I confirm the condition has been met</label>'+
   '<label>Type the item name to permanently delete it from '+esc(a.name)+': '+esc(name)+'<input name="confirmName" required></label>',
   "Destroy permanently",f=>({met:f.met.checked,name:f.confirmName.value}));
  if(!answer)return;
  current();
  check(answer.met&&answer.name===name,"Confirm the condition and exact item name.");
  check(i.system.quantity===1&&!i.system.equipped&&!a.items.some(x=>x.system.bag===i.id),"Unequip the item and empty it first.");
  await i.delete();
  check(!a.items.get(i.id),"Deletion cancelled.");
  return;
 }
 check(action==="relic-invoke"&&view.carried,"Carry the item outside a container first.");
 const powers=lines(r.powers),effects=lines(r.side);
 const selected=await prompt("Invoke / GM",'<label>Share one power with owners<select name="power">'+
  powers.map((p,n)=>'<option value="'+n+'">'+esc(p)+'</option>').join("")+'</select></label><p>Private side effect chance '+r.chance+'%</p>',
  "Invoke",f=>Number(f.power.value));
 if(selected==null||selected===false)return;
 check(Number.isInteger(selected)&&powers[selected],"Invalid power.");
 const verify=()=>{current();check(relicView(i).carried&&i.system.quantity===1,"Item moved.")};
 verify();
 const roll=r.chance?await new Roll("1d100").evaluate():null;
 const triggered=roll&&roll.total<=r.chance;
 const pick=triggered&&effects.length>1?await new Roll("1d"+effects.length).evaluate():null;
 verify();
 const label=esc(name)+" / "+esc(a.name);
 if(roll)await roll.toMessage({whisper:[game.user.id],flavor:label+" / "+r.chance+"% / "+
  (triggered?"Side effect: "+esc(effects[(pick?.total??1)-1]):"No side effect")},{rollMode:"selfroll"});
 verify();
 return ChatMessage.create({whisper:game.users.filter(u=>u.isGM||a.testUserPermission(u,"OWNER")).map(u=>u.id),
  content:"<strong>"+label+"</strong><p>"+esc(powers[selected])+"</p><small>GM resolves the effect.</small>"});
}
export function registerRelics(){
 game.settings.register(ns,"artifactsAndRelics",{scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true,
  name:"Artifacts & Relics",hint:"GM profiles, private side effects and special destruction conditions. Existing relics retain protection while disabled."});
}

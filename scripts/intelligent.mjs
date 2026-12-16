import {alignments} from "./core.mjs";
import {score} from "./abilities.mjs";
import {magicJournal,concealed} from "./magic-items.mjs";
const ns="adnd2e-native",voices=["Empathy","Speech","Telepathy"];
const enabled=()=>globalThis.game?.settings?.get?.(ns,"intelligentItems")===true;
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const eligible=i=>["weapon","armor","equipment"].includes(i.type);
const held=i=>i.actor?.type==="character"&&i.system.equipped&&!i.system.bag&&!i.system.ground&&i.system.quantity>0;
const esc=v=>foundry.utils.escapeHTML(String(v));
const check=(v,m)=>{if(!v)throw Error(m)};
function profile(i){
 if(!game.user.isGM||!i.system.mindId)return null;
 return game.journal.find(j=>j.getFlag(ns,"magicVault")===true)?.getFlag(ns,"mind"+i.system.mindId);
}
export function mindView(i){
 if(!enabled()||!eligible(i))return null;
 if(game.user.isGM)return {gm:true,record:profile(i),linked:!!i.system.mindId,held:held(i)};
 return held(i)&&!concealed(i)&&i.system.mindId&&i.actor.testUserPermission(game.user,"OWNER")?{held:true}:null;
}
function penalty(a){
 const hp=a.system.resources.hitPoints,level=Math.max(1,a.system.identity.level);
 return Math.floor(Math.max(0,hp.max-hp.value)/Math.max(1,Math.ceil(hp.max/level)));
}
export function personality(a,r){
 const loss=penalty(a),owner=score(a,"intelligence")+score(a,"charisma")+a.system.identity.level-loss;
 const item=r.intel+r.ego;
 return {owner,item,loss,dominates:item>owner};
}
async function conflict(i,reason,manual=false){
 if(!enabled()||!active()||!held(i))return;
 const r=profile(i);
 if(!r)return;
 const a=i.actor,alignment=a.system.identity.alignment;
 const clash=alignment&&alignment!==r.alignment;
 if(!manual&&!clash&&r.ego<19&&alignment)return;
 const state=manual?"Conflict declared":clash?"Alignment conflict":!alignment?"Check unknown alignment":"Only if the owner disagrees";
 const {owner,item,loss,dominates}=personality(a,r);
 return ChatMessage.create({whisper:game.users.filter(u=>u.isGM).map(u=>u.id),content:
  "<strong>Personality conflict / "+esc(reason)+"</strong><p>"+esc(i.name)+" ("+esc(r.alignment)+") "+item+" vs "+esc(a.name)+" ("+esc(alignment||"?")+") "+owner+
  " &middot; HP penalty "+loss+"</p><p>"+state+". "+(dominates?"Item dominates if in conflict.":"Owner retains control.")+"</p><p>"+esc(r.purpose)+"</p>"});
}
const options=(list,v)=>list.map(x=>"<option"+(x===v?" selected":"")+">"+esc(x)+"</option>").join("");
const prompt=(title,content,label,callback)=>foundry.applications.api.DialogV2.prompt({
 window:{title},content,rejectClose:false,ok:{label,callback:(_,btn)=>callback(btn.form.elements)}});
async function configure(i,key){
 const r=profile(i)||{};
 const data=await prompt("Intelligent item - GM",
  '<label>Intelligence <input type="number" name="intel" required min="1" max="25" value="'+(r.intel??12)+'"></label>'+
  '<label>Ego <input type="number" name="ego" required min="0" value="'+(r.ego??1)+'"></label>'+
  '<label>Alignment <select name="alignment">'+options(alignments,r.alignment??"N")+'</select></label>'+
  '<label>Communication <select name="voice">'+options(voices,r.voice)+'</select></label>'+
  '<label>Special purpose <textarea name="purpose" maxlength="500">'+esc(r.purpose??"")+'</textarea></label>'+
  '<label>Powers (one per line, include effect)<textarea name="powers" maxlength="3000">'+esc(r.powers??"")+'</textarea></label>',
  "Save",f=>({intel:f.intel.valueAsNumber,ego:f.ego.valueAsNumber,alignment:f.alignment.value,voice:f.voice.value,purpose:f.purpose.value.trim(),powers:f.powers.value.trim()}));
 if(!data)return;
 check(Number.isInteger(data.intel)&&data.intel>=1&&data.intel<=25&&Number.isSafeInteger(data.ego)&&data.ego>=0&&alignments.includes(data.alignment)&&voices.includes(data.voice),"Invalid personality.");
 const j=await magicJournal(),id=foundry.utils.randomID();
 check(enabled()&&active()&&key===i.system.mindId,"Item changed.");
 await j.setFlag(ns,"mind"+id,data);
 await i.update({"system.mindId":id});
}
export async function mindAction(i,action){
 const view=mindView(i),key=i.system.mindId,a=i.actor;
 check(view&&(!game.user.isGM||active()),"Owner or active GM required.");
 if(view.gm){
  if(action==="mind-edit")return configure(i,key);
  if(action==="mind-clear")return i.update({"system.mindId":""});
  if(action==="mind-check")return conflict(i,"GM",true);
  check(view.record,"Missing GM profile.");
 }
 check(view.held&&game.users.activeGM,"Equip this item with a GM online.");
 const power=action==="mind-power";
 check(power?view.gm:action==="mind-talk","Invalid action.");
 const powers=view.record?.powers.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(power)check(powers.length,"Configure powers first.");
 const message=power?await prompt("Reveal a power to owners",'<select name="choice">'+options(powers)+'</select>',"Invoke",f=>f.choice.value):
  await prompt(view.gm?view.record.voice:"Consult item",'<textarea name="words" maxlength="500" required></textarea>',"Whisper",f=>f.words.value.trim());
 if(!message)return;
 check(mindView(i)?.held&&a===i.actor&&i.system.mindId===key&&game.users.activeGM&&(!view.gm||active()),"Item or permissions changed.");
 const recipients=game.users.filter(u=>u.isGM||a.testUserPermission(u,"OWNER")).map(u=>u.id);
 const label=power?"Power (GM resolves)":view.gm?view.record.voice:"Consult";
 return ChatMessage.create({whisper:recipients,content:"<strong>"+esc(i.name)+" / "+esc(a.name)+" / "+esc(label)+"</strong><p>"+esc(message)+"</p>"});
}

const previous=new WeakMap();
function observe(a,notify){
 if(!enabled()||!active()||a?.type!=="character")return;
 const next={loss:penalty(a),alignment:a.system.identity.alignment},old=previous.get(a);
 previous.set(a,next);
 if(!notify)return;
 const reason=old&&old.alignment!==next.alignment?"Alignment changed":next.loss>(old?.loss??0)?"HP penalty increased":null;
 if(reason)for(const i of a.items)if(i.system.mindId&&held(i))report(i,reason);
}
function report(i,reason){
 conflict(i,reason).catch(e=>ui.notifications.warn(e.message));
}
export function registerIntelligent(){
 game.settings.register(ns,"intelligentItems",{scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true,
  name:"Intelligent Magic Items",hint:"GM personalities, owner whispers and private conflict checks on equip, alignment changes and injury."});
 Hooks.on("ready",()=>{if(enabled()&&active())for(const a of game.actors)observe(a,false)});
 Hooks.on("createActor",a=>observe(a,false));
 Hooks.on("updateActor",(a,d)=>{
  if(d.system?.resources?.hitPoints||d.system?.identity?.alignment!==undefined||d.system?.identity?.level!==undefined||Object.keys(d).some(k=>k.startsWith("system.resources.hitPoints.")||k==="system.identity.alignment"||k==="system.identity.level"))observe(a,true);
 });
 function equip(i){
  if(enabled()&&active()&&i.system.mindId&&held(i)){observe(i.actor,false);report(i,"Equipped")}
 }
 Hooks.on("createItem",equip);
 Hooks.on("updateItem",(i,d)=>{
  if(d.system?.equipped||d["system.equipped"]||d.system?.mindId||d["system.mindId"])equip(i);
 });
}

import {conditions,conditionRows} from "./conditions.mjs";
import {groupCondition} from "./play.mjs";
const esc=s=>foundry.utils.escapeHTML(String(s));
export function uniqueActors(actors){
 return [...new Map(actors.filter(a=>a?.uuid).map(a=>[a.uuid,a])).values()];
}
export async function manageConditions(actors,key){
 if(!game.user.isGM)throw Error("GM only.");
 const group=uniqueActors(actors);
 if(!group.length)throw Error("Select tokens first.");
 const choices=group.map((a,i)=>{
  const list=conditionRows(a).map(r=>esc(r.label+" ("+r.time+")")).join(", ");
  return '<label><input type="checkbox" checked name="member" value="'+i+'"><span><strong>'+esc(a.name)+'</strong><br><small>'+(list||"No active conditions")+'</small></span></label>';
 }).join("");
 const options=Object.entries(conditions).map(([k,[label]])=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+esc(label)+'</option>').join("");
 const data=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Manage conditions"},position:{width:460},
  content:'<div class="native-condition-panel"><div class="members">'+choices+'</div>'+
   '<label>Condition<select name="key">'+options+'</select></label>'+
   '<label>Action<select name="operation"><option value="apply">Apply or refresh</option><option value="timer">Set remaining duration</option><option value="remove">Remove condition</option></select></label>'+
   '<label>Rounds (0 = until removed)<input name="rounds" type="number" value="1" min="0" max="9999" required></label>'+
   '<fieldset><legend>Apply only</legend><label>Saving throw<select name="mode"><option value="auto">Condition default</option><option value="none">No save</option><option value="spell">Spell</option><option value="poison">Poison</option><option value="paralyzation">Paralysis</option><option value="petrification">Petrification</option><option value="breath">Breath</option><option value="rod">Rod</option></select></label>'+
   '<label>Save modifier<input type="number" name="bonus" min="-99" max="99" value="0" required></label>'+
   '<label>Source<select name="source"><option value="natural">Natural</option><option value="magical">Magical</option><option value="alchemical">Alchemical</option></select></label>'+
   '<small>Players roll in chat. NPC saves are automatic. For poison damage use Combat.</small></fieldset>'+
   '<small>Duration and removal affect all matching active effects on checked actors.</small></div>',
  ok:{label:"Confirm",callback:(_,btn)=>new FormData(btn.form)},rejectClose:false});
 if(!data)return;
 const selected=data.getAll("member").map(i=>group[i]);
 if(!selected.length)throw Error("Check at least one actor.");
 for(const actor of selected)if(await fromUuid(actor.uuid)!==actor)throw Error("Actor changed. Reopen conditions.");
 const {operation,key:kind,rounds,bonus,mode,source}=Object.fromEntries(data);
 await groupCondition(selected,{key:kind,operation,rounds:Number(rounds),bonus:Number(bonus),mode,source,fail:"0",success:"0"});
}
export function registerConditions(){
 game.keybindings.register("adnd2e-native","conditions",{
  name:"Manage selected token conditions",editable:[{key:"KeyC",modifiers:["Shift"]}],restricted:true,repeat:false,
  precedence:CONST.KEYBINDING_PRECEDENCE.PRIORITY,
  onDown:()=>{
   if(!game.ready||!game.user.isGM||!canvas.ready||document.activeElement?.matches("input,textarea,select,[contenteditable=true]"))return false;
   manageConditions(canvas.tokens.controlled.map(t=>t.actor)).catch(e=>ui.notifications.warn(e.message));
   return true;
  }
 });
}

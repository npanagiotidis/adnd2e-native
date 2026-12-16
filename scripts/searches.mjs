import {family,classLevel} from "./core.mjs";
import {validElement} from "./damage.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const scene=()=>globalThis.canvas?.scene;
const book=()=>game.journal.find(j=>j.getFlag(ns,"searchRegister")===true);
const all=()=>book()?.getFlag(ns,"locations")??[];
const secrets=()=>all().filter(s=>s.scene===scene()?.id);
const kinds={trap:"Trap",lock:"Lock",secret:"Secret door",concealed:"Concealed door"};
const actions={find:"Find traps",remove:"Remove trap",pick:"Open lock",secret:"Search for secret door",concealed:"Search for concealed door",notice:"Notice concealed door (within 10 ft)"};
const modes={trap:["find","remove","trigger"],lock:["pick"],secret:["secret"],concealed:["concealed","notice"]};
const skill={find:2,remove:2,pick:1};
const noAction="Choose a matching target or use a free roll.";
const saveNames={none:"No save",poison:"Poison",paralyzation:"Death",rod:"Rod",petrification:"Petrification",breath:"Breath",spell:"Spell"};
const types={S:"Slashing",P:"Piercing",B:"Bludgeoning",fire:"Fire",cold:"Cold",acid:"Acid",poison:"Poison",magic:"Magic",lightning:"Lightning"};
const prompt=(title,body,label)=>foundry.applications.api.DialogV2.prompt({window:{title},rejectClose:false,
 content:'<div style="display:grid;gap:8px;max-height:62vh;overflow:auto">'+body+'</div>',
 ok:{label,callback:(_,b)=>Object.fromEntries(new FormData(b.form))}});
const select=(label,name,items,value)=>'<label>'+label+' <select name="'+name+'">'+Object.entries(items).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===String(value)?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></label>';
const confirm=(title,body)=>foundry.applications.api.DialogV2.confirm({window:{title},content:"<p>"+esc(body)+"</p>",defaultYes:false,rejectClose:false});
const roll=async die=>new Roll(die).evaluate();
const whisper=(label,rolls=[])=>ChatMessage.create({whisper:[game.user.id],rolls,...(rolls.length?{flavor:esc(label)}:{content:esc(label)})},{messageMode:"self"});
async function storeEntry(entry,remove=false){
 check(active()&&scene()?.id===entry.scene,"Scene or GM changed.");
 const j=book()??await CONFIG.JournalEntry.documentClass.create({name:"Searches - GM register",ownership:{default:0},flags:{[ns]:{searchRegister:true}}},{renderSheet:false});
 const rows=all().filter(s=>s.id!==entry.id);
 await j.setFlag(ns,"locations",remove?rows:[...rows,entry]);
}
const visibility=()=>globalThis.game?.settings?.get?.(ns,"skillPrivacy")||"normal";
export function privateSkill(i,mode=visibility()){
 return mode==="all"||mode==="search"&&[1,2,3,4,5].includes(i);
}
export function skillOp(i,remove=false){
 return i===1?"pick":i===2?(remove?"remove":"find"):"skill"+i;
}
export function detected(result,level){
 check(Number.isInteger(level)&&level>=0&&level<=100,"Enter the victim's level (0-100).");
 return result>=100-3*level;
}
function outcome(op,total,target,level,hit){
 const status=hit?"Trap triggered":total<=target?"Success":"Failure";
 if(op==="skill0"&&level!=null&&level!=="")return status+(detected(total,Number(level))?" / Noticed":" / Unnoticed");
 if(op==="remove"&&total>=96&&!hit)return status+" / Trap triggered (resolve manually)";
 return status;
}
export async function sheetSkill(a,features,index,remove=false,mod=0,level=""){
 const f=features(a),row=f.skills[index];
 check(row&&a.isOwner,"Select an owned character and a valid skill.");
 const op=skillOp(row.i,remove);
 const {target,die}=chance(a,op,mod,f);
 const name=actions[op]??row.name;
 const hidden=privateSkill(row.i);
 if(hidden&&!active()){
  const gm=game.users.activeGM;
  check(gm,"An active GM is required for private checks.");
  const form=await prompt("Private check / "+name,'<label>Describe the attempt<input name="note" maxlength="160" required></label><small>Only the GM will roll. Suggested modifier '+mod+'.</small>',"Ask GM");
  if(!form)return;
  check(form.note.trim(),"Describe the attempt.");
  return requestCheck(a,gm,op,name,form.note,mod);
 }
 if(op==="skill0"&&level!==""&&level!=null)detected(1,Number(level));
 const r=await roll(die);
 const elapsed=Object.hasOwn(skill,op)?await roll("1d10"):null;
 const label=a.name+" / "+name+" / "+row.goal+"% ("+(mod>=0?"+":"")+mod+") / "+r.total+" vs "+target+" / "+outcome(op,r.total,target,level,false)+(elapsed?" / "+elapsed.total+" rounds / free roll":"");
 const rolls=[r,elapsed].filter(Boolean);
 if(hidden)return whisper(label,rolls);
 return ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),flavor:esc(label),rolls});
}
function requestCheck(a,gm,op,name,note,mod){
 return ChatMessage.create({whisper:[...new Set([gm.id,game.user.id])],content:esc(a.name+" - "+name+" / "+note+" / modifier "+mod),
  flags:{[ns]:{searchRequest:{actor:a.uuid,op,mod}}}});
}
function available(a,api){
 const f=api.features(a);
 return {...actions,...Object.fromEntries(f.skills.filter(s=>![1,2].includes(s.i)).map(s=>["skill"+s.i,s.name]))};
}
export function chance(a,op,modifier,f,entry){
 check(Number.isInteger(modifier)&&Math.abs(modifier)<=100,"Check modifier.");
 if(["secret","concealed","notice"].includes(op)){
  const elf=["Elf","Half-Elf"].includes(family(a.system.identity.race));
  const base=op==="notice"?Number(elf):op==="secret"?(elf?2:1):(elf?3:2);
  check(base,"Passive notice requires an elf or half-elf.");
  return {die:"1d6",target:Math.max(0,Math.min(6,base+modifier))};
 }
 check(Object.hasOwn(skill,op)||/^skill[034567]$/.test(op),"Invalid skill.");
 const i=skill[op]??Number(op.slice(5)),row=f.skills.find(s=>s.i===i);
 check(row?.goal&&f.spent<=f.budget&&f.skills.every(s=>!s.alloc||Number.isSafeInteger(s.points)&&s.points>=0&&s.points<=s.max),"Skill unavailable. Check class, armor and points.");
 const adjusted=Math.max(0,Math.min(row.cap??(f.ranger?99:95),row.goal+modifier));
 return {die:"1d100",target:entry?.magical&&op==="remove"?Math.floor(adjusted/2):adjusted};
}
export function attempt(a,entry,op,result,target){
 check(modes[entry.kind]?.includes(op),noAction);
 const s={...entry,attempts:[...entry.attempts]};
 const ok=result<=target;
 if(op==="trigger"){
  check(["hidden","found"].includes(s.state),"Trap is no longer armed.");
  s.state="triggered";
 }else if(Object.hasOwn(skill,op)){
  check(s.state===(op==="remove"?"found":"hidden"),"Check the current state. Find the trap before disarming.");
  const level=classLevel(a,"Thief");
  check(!s.attempts.some(t=>t.actor===a.uuid&&t.op===op&&t.level>=level),"Already tried at this level.");
  s.attempts.push({actor:a.uuid,op,level});
  if(op==="remove"&&result>=96)s.state="triggered";
  else if(ok)s.state=op==="pick"?"unlocked":op==="remove"?"disarmed":"found";
 }else{
  check(s.state==="hidden","Already discovered.");
  if(ok)s.state="found";
 }
 return s;
}
async function addEntry(){
 const area=scene();
 check(area,"View a scene first.");
 const f=await prompt("New scene secret",
 select("Type","kind",kinds,"trap")+
 '<label>GM label / location<input name="name" maxlength="90" required></label>'+
 '<label>Private description<textarea name="note" maxlength="500"></textarea></label>'+
 select("Optional linked door","wall",{"":"No link",...Object.fromEntries(area.walls.contents.filter(w=>w.door).map(w=>[w.id,(w.door===CONST.WALL_DOOR_TYPES.SECRET?"Secret":"Door")+" "+w.id+" ("+Array.from(w.c).join(", ")+")"]))},"")+
 '<fieldset><legend>Trap only</legend><label><input type="checkbox" name="magical"> Magical or invisible (half disarm chance)</label>'+
 '<label>Damage (0 for GM resolution)<input name="damage" value="0" required maxlength="12"></label>'+
 select("Damage type","type",types,"P")+select("Save","save",saveNames,"breath")+
 '<label><input type="checkbox" name="half"> Half damage on save (otherwise none)</label></fieldset>',"Save privately");
 if(!f)return;
 check(f.name.trim()&&Object.hasOwn(kinds,f.kind),"Enter a name and type.");
 check(f.damage==="0"||validElement(f.damage),"Use damage such as 1d6+1 or 0.");
 if(f.wall){
  const w=area.walls.get(f.wall);
  check(f.kind!=="trap"&&w?.door,"Only doors and locks can be linked.");
  if(f.kind!=="lock")check(w.door===CONST.WALL_DOOR_TYPES.SECRET,"Choose a secret wall door.");
 }
 await queue(()=>storeEntry({...f,name:f.name.trim(),id:foundry.utils.randomID(),scene:area.id,state:"hidden",attempts:[],half:!!f.half,magical:!!f.magical}));
}
function live(s){
 if(!s)return;
 const copy=secrets().find(v=>v.id===s.id);
 check(copy&&JSON.stringify(copy)===JSON.stringify(s),"Entry changed. Reopen Searches.");
}
export async function reveal(s){
 check(active()&&s.wall&&s.scene===scene()?.id,"Check the linked door and GM.");
 const w=scene().walls.get(s.wall);
 check(w?.door,"Door is missing.");
 if(s.kind==="lock"){
  check(s.state==="unlocked"&&w.ds===CONST.WALL_DOOR_STATES.LOCKED,"Pick the lock first or check door state.");
  await w.update({ds:CONST.WALL_DOOR_STATES.CLOSED});
 }else{
  check(s.state==="found"&&w.door===CONST.WALL_DOOR_TYPES.SECRET,"Find a secret door first.");
  await w.update({door:CONST.WALL_DOOR_TYPES.DOOR});
 }
}
async function spring(s,a,api){
 if(s.damage==="0")return whisper(a.name+" - "+s.name+" triggered. Resolve manually. "+s.note);
 const r=await roll(s.damage),damage=Math.max(0,r.total);
 await whisper(a.name+" - "+s.name+" triggered. "+s.note,[r]);
 if(s.save==="none")return api.trapHit(a,damage,s.type);
 const {target,bonus}=api.illnessSave(a,s.save,0);
 check(target>0&&Number.isFinite(bonus),"Missing save. Resolve triggered trap manually.");
 return api.publishSaves(null,"Trap",[{state:"pending",name:a.name,uuid:a.uuid,category:s.save,target,bonus,trap:true,damage,damageType:s.type,half:s.half}]);
}
export async function search(a,op,s,mod,advance,api,level=""){
 const valid=()=>check(active()&&api.members().some(m=>m.actor===a)&&!api.blocked(a),"Check active GM, party and character status.");
 valid();
 check(!advance||!game.combat?.started,"Advance time outside combat only.");
 const trigger=op==="trigger";
 const f=api.features(a);
 check(trigger?s?.kind==="trap":Object.hasOwn(available(a,api),op),noAction);
 if(s)attempt(a,s,op,1,1);
 const {die,target}=trigger?{}:chance(a,op,mod,f,s);
 if(op==="skill0"&&level!=="")detected(1,Number(level));
 const r=trigger?null:await roll(die);
 const elapsed=!trigger&&Object.hasOwn(skill,op)?await roll("1d10"):null;
 const next=s?attempt(a,s,op,r?.total,target):null;
 if(next)await queue(async()=>{valid();live(s);await storeEntry(next)});
 valid();
 const hit=next?.state==="triggered";
 if(!trigger){
  const result=outcome(op,r.total,target,level,hit);
  const label=a.name+" - "+available(a,api)[op]+(s?" / "+s.name:"")+" | "+r.total+" vs "+target+" | "+result+(elapsed?" | "+elapsed.total+" rounds":"")+(s?.note?" | "+s.note:"");
  await whisper(label,[r,elapsed].filter(Boolean));
 }
 if(hit)await spring(next,a,api);
 if(elapsed&&advance&&!game.combat?.started)await game.time.advance(elapsed.total*60);
 return next;
}
export async function manageSearch(api,request){
 check(active(),"Requires the active GM.");
 const members=api.members(),entries=secrets();
 const items=Object.fromEntries(entries.map(s=>[s.id,kinds[s.kind]+" / "+s.name+" ("+s.state+")"]));
 const first=await prompt("Searches - "+(scene()?.name??"No scene"),
 select("Character","pc",Object.fromEntries(members.map(({actor:a})=>[a.uuid,a.name])),request?.actor)+
 select("Scene register","entry",{"":"Free roll / no target",...items},"")+
 select("Action","mode",{roll:"Check / trigger",add:"New trap, lock or hidden door",reveal:"Reveal or unlock linked door",reset:"Reset entry and attempts",delete:"Delete entry"},"roll")+
 '<small>Free rolls leave the register unchanged. Only the GM sees checks. Triggered traps can send players a save.</small>',"Continue");
 if(!first)return;
 if(first.mode==="add")return addEntry();
 const s=entries.find(v=>v.id===first.entry);
 check(!first.entry||s,"Entry missing.");
 if(first.mode!=="roll"){
  check(s,"Select a registered entry first.");
  const text={reveal:"Change the linked Foundry door",reset:"Reset checks only, leaving the map unchanged",delete:"Delete this record only"}[first.mode];
  if(!text||!await confirm(text,s.name+" - "+text+"?"))return;
  return queue(async()=>{
   live(s);
   if(first.mode==="reveal")return reveal(s);
   return storeEntry({...s,attempts:[],state:"hidden"},first.mode==="delete");
  });
 }
 const a=members.find(m=>m.actor.uuid===first.pc)?.actor;
 check(a,"Choose a party character.");
 const options=s?Object.fromEntries(modes[s.kind].map(k=>[k,actions[k]??"Trigger trap now"])):available(a,api);
 const suggested=Number.isInteger(request?.mod)&&Math.abs(request.mod)<=100?request.mod:0;
 const f=await prompt(a.name+" - Private check",
  (s?"<p>"+esc(s.name)+" &middot; "+esc(s.state)+"</p><small>"+esc(s.note)+"</small>":"")+
  select("Check","op",options,request?.op)+
  '<label>Modifier (percentage points or d6 pips)<input name="mod" type="number" min="-100" max="100" step="1" value="'+suggested+'" required></label>'+
  (options.skill0?'<label>Pick pockets only / victim level (optional)<input type="number" min="0" max="100" step="1" name="level"></label>':"")+
  '<label><input type="checkbox" name="time"> Advance world time for locks and traps (1d10 rounds)</label>'+
  '<small>Check distance and access first. Removing a trap on 96-100 triggers it. Map changes require a separate confirmation.</small>',"Resolve privately");
 if(!f)return;
 if(f.op==="trigger"&&!await confirm("Trigger trap",a.name+" will suffer the consequences. Continue?"))return;
 return search(a,f.op,s,Number(f.mod),!!f.time,api,f.level);
}
export async function askForSearch(a,features){
 const gm=game.users.activeGM;
 check(gm&&a.isOwner,"An active GM and character ownership are required.");
 const options=available(a,{features});
 const form=await prompt("Request private check",select("Check","op",options,"find")+
  '<label>What are you examining?<input name="note" maxlength="160" required></label><small>The GM chooses the target and rolls privately.</small>',"Ask GM");
 if(!form)return;
 check(Object.hasOwn(options,form.op)&&form.note.trim(),"Describe the attempt.");
 return requestCheck(a,gm,form.op,options[form.op],form.note,0);
}
export function registerSearch(api){
 game.settings.register(ns,"skillPrivacy",{name:"Thief skills - roll visibility",scope:"world",config:true,type:String,default:"normal",requiresReload:true,
  choices:{normal:"Standard chat rolls",search:"GM only - locks, traps, stealth and detect noise",all:"GM only - all thief skills"},
  hint:"Applies to matching bard and ranger skills too. Players request private rolls from the active GM. Registered searches remain private."});
 Hooks.on("renderChatMessageHTML",(msg,html)=>{
  if(!active())return;
  const req=msg.getFlag(ns,"searchRequest");
  if(!req||typeof req.actor!=="string"||!msg.author)return;
  const a=api.members().find(m=>m.actor.uuid===req.actor)?.actor;
  if(!a||!a.testUserPermission(msg.author,"OWNER"))return;
  const button=document.createElement("button");
  button.type="button";button.textContent="GM - Resolve search";
  button.onclick=async()=>{
   button.disabled=true;
   try{await manageSearch(api,req)}catch(e){ui.notifications.warn(e.message)}
   finally{button.disabled=false}
  };
  (html.querySelector(".message-content")??html).append(button);
 });
}

import {protectedBy} from "./gear-wards.mjs";
import {queue} from "./queue.mjs";
import {immune} from "./conditions.mjs";
import {deal,validElement} from "./damage.mjs";
import {stats} from "./core.mjs";
import {ravenEnabled} from "./ravenloft.mjs";

const ns="adnd2e-native",path="flags."+ns+".affliction";
const kinds={disease:"Disease",poisoned:"Poison",curse:"Curse",ravenCurse:"Ravenloft curse"};
const units={minutes:60,hours:3600,days:86400};
const now=()=>game.time.worldTime;
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const state=e=>e.getFlag(ns,"affliction");
const current=a=>a.effects.filter(e=>state(e));
const journal=()=>game.journal.find(j=>j.getFlag(ns,"afflictionBook")===true);
const read=k=>journal()?.getFlag(ns,k)??[];
async function write(k,rows){
 check(active(),"Only the active GM may update the register.");
 const book=journal()??await CONFIG.JournalEntry.documentClass.create({name:"Afflictions - GM register",ownership:{default:0},flags:{[ns]:{afflictionBook:true}}},{renderSheet:false});
 await book.setFlag(ns,k,rows);
}
const secret=msg=>ChatMessage.create({whisper:[game.user.id],content:esc(msg)},{messageMode:"self"});
const integer=(n,min,max)=>{
 check(Number.isSafeInteger(n)&&n>=min&&n<=max,"Expected a whole number from "+min+" to "+max+".");
 return n;
};
export function validateIllness(d){
 check(Object.hasOwn(kinds,d.kind)&&typeof d.name==="string"&&d.name.trim()&&d.name.length<=70,"Check type and name.");
 check(d.kind!=="ravenCurse"||ravenEnabled(),"Enable Ravenloft campaign rules first.");
 check(d.damage==="0"||validElement(d.damage),"Damage must be 0, a whole amount or dice such as 1d4+1.");
 check(["",...stats].includes(d.ability)&&["natural","magical","alchemical"].includes(d.source),"Check ability and source.");
 integer(d.delay,0,3650*86400);integer(d.interval,60,3650*86400);
 integer(d.cycles,0,9999);integer(d.penalty,0,25);
 check(!d.penalty||d.ability,"Select an ability for the penalty.");
 check(d.kind!=="ravenCurse"||d.trigger?.trim(),"Describe how the Ravenloft curse can be lifted.");
 return d;
}
export function susceptible(a,d){
 if(d.kind==="disease")return !protectedBy(a,"disease")&&!a.system.identity.className.split("/").includes("Paladin");
 return d.kind!=="poisoned"||!immune(a,"poisoned",d.source);
}
function changes(d){
 return d.ability&&d.penalty?[{key:"system.abilities."+d.ability+".temporary",type:"add",value:String(-d.penalty)}]:[];
}
const title=(d,waiting)=>kinds[d.kind]+" - "+d.name+(waiting?" (incubating)":"");
export async function applyIllness(a,d){
 check(active(),"Active GM required.");
 validateIllness(d);
 if(!susceptible(a,d))return secret(a.name+" is immune to "+d.name);
 check(!current(a).some(e=>state(e).kind===d.kind&&state(e).name===d.name),"Already applied.");
 const start=now()+d.delay,waiting=d.delay>0;
 const plan={...d,start,next:start+d.interval,started:!waiting,done:0};
 await a.createEmbeddedDocuments("ActiveEffect",[{name:title(d,waiting),img:d.kind==="poisoned"?"icons/svg/poison.svg":"icons/svg/biohazard.svg",
  transfer:false,system:{changes:waiting?[]:changes(d)},flags:{[ns]:{kind:d.kind,affliction:plan}}}]);
}
// First damage is one full interval after onset. One penalty per effect, even on multi-day jumps.
export function progress(s,time){
 if(time<s.start)return null;
 const n=time<s.next?0:1+Math.floor((time-s.next)/s.interval);
 const count=s.cycles?Math.min(n,s.cycles-s.done):n;
 if(!count&&s.started)return null;
 const done=s.done+count;
 return {count,finished:!!s.cycles&&done>=s.cycles,plan:{...s,done,started:true,next:s.next+count*s.interval}};
}
async function points(formula,count){
 if(!formula.includes("d"))return Number(formula)*count;
 let total=0;
 for(let i=0;i<count;i++)total+=Math.max(0,(await new Roll(formula).evaluate()).total);
 return total;
}
export async function advanceIllness(a,time,api){
 for(const e of current(a)){
  if(!e.active||api.isDead(a))continue;
  const s=state(e);
  if(s.kind==="ravenCurse"&&!ravenEnabled())continue;
  const step=progress(s,time);
  if(!step)continue;
  const {count,plan,finished}=step;
  const amount=await points(s.damage,count);
  // Reserve elapsed intervals before HP updates trigger more document hooks.
  await e.update({[path]:plan,...(!s.started?{name:title(s,false),"system.changes":changes(s)}:{})});
  if(amount){
   if(s.kind==="poisoned")await deal(a,a,amount,"poison",api.adjust);
   else await api.adjust(a,a,-amount);
  }
  if(finished)await a.deleteEmbeddedDocuments("ActiveEffect",[e.id]);
  await secret(a.name+" - "+s.name+" | "+(!s.started?"Symptoms begin. ":"")+count+" interval(s), "+amount+" damage before reductions."+(finished?" Course complete.":""));
 }
}
export async function slowPoison(a,rank){
 let n=0;
 for(const e of current(a)){
  const s=state(e);
  if(s.kind!=="poisoned"||s.started||s.start<=now())continue;
  const extra=3600*rank;
  await e.update({[path]:{...s,start:s.start+extra,next:s.next+extra}});
  n++;
 }
 return n;
}
export function hiddenDisease(a){
 return game.user.isGM&&game.journal&&read("latent").some(r=>r.actor===a.uuid);
}
export async function cureHidden(a){
 if(active()&&hiddenDisease(a))await write("latent",read("latent").filter(r=>r.actor!==a.uuid));
}
export async function tickIllness(api,time){
 if(!active())return;
 const latent=read("latent");
 if(latent.some(r=>!r.notified&&r.due<=time)){
  const updated=[];
  for(const r of latent){
   if(!r.notified&&r.due<=time){
    await secret(r.name+" - "+r.d.name+" incubation complete. Use GM Screen / Afflictions to reveal symptoms.");
    updated.push({...r,notified:true});
   }else updated.push(r);
  }
  await write("latent",updated);
 }
 for(const a of game.actors.contents){
  if(a.type!=="character")continue;
  try{
   if(!ravenEnabled()){
    const ids=current(a).filter(e=>state(e).kind==="ravenCurse").map(e=>e.id);
    if(ids.length)await a.deleteEmbeddedDocuments("ActiveEffect",ids);
   }
   await advanceIllness(a,time,api);
  }catch(err){ui.notifications.error(a.name+" - check affliction and HP. "+err.message)}
 }
}
export function registerIllness(api){
 const sync=(time=now())=>{
  if(active())queue(()=>tickIllness(api,time)).catch(e=>ui.notifications.error(e.message));
 };
 Hooks.once("ready",()=>sync());
 Hooks.on("updateWorldTime",(time,delta)=>{if(delta>0)sync(time)});
 Hooks.on("updateSetting",s=>{if(s.key===ns+".ravenloftChecks")sync()});
 Hooks.on("updateActor",(a,patch)=>{
  if(!active()||patch.flags?.[ns]?.lastRest==null)return;
  const names=current(a).map(e=>state(e).name);
  if(names.length||hiddenDisease(a))secret(a.name+" - Long Rest does not cure afflictions. "+names.join(", ")+(hiddenDisease(a)?" | Hidden disease":""));
 });
}
const prompt=(title,body,label)=>foundry.applications.api.DialogV2.prompt({window:{title},rejectClose:false,
 content:'<div style="display:grid;gap:6px;max-height:62vh;overflow:auto">'+body+'</div>',
 ok:{label,callback:(_,b)=>Object.fromEntries(new FormData(b.form))}});
function select(label,name,items,value){
 return '<label>'+label+' <select name="'+name+'">'+Object.entries(items).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===String(value)?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></label>';
}
const field=(label,name,value,type="number",attrs="")=>'<label>'+label+' <input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
function period(label,key,seconds){
 const unit=seconds&&seconds%86400===0?"days":seconds%3600===0?"hours":"minutes";
 return '<div>'+field(label,key,seconds/units[unit],"number",'min="0" required')+select("",key+"Unit",{minutes:"Minutes",hours:"Hours",days:"Days"},unit)+'</div>';
}
async function configure(a,d={}){
 const types={...kinds};
 if(!ravenEnabled())delete types.ravenCurse;
 const form=await prompt("Affliction - "+a.name,
  select("Type","kind",types,d.kind)+field("Name","name",d.name??"","text",'maxlength="70" required')+
  select("Source","source",{natural:"Natural",magical:"Magical",alchemical:"Alchemical"},d.source)+
  period("Incubation / onset","delay",d.delay??0)+period("Interval","interval",d.interval??86400)+
  field("Intervals (0 until cured)","cycles",d.cycles??0,"number",'min="0" required')+
  field("Damage per interval","damage",d.damage??"0","text",'required')+
  select("Ability","ability",Object.fromEntries(["",...stats].map(k=>[k,k||"None"])),d.ability)+
  field("Penalty (positive amount)","penalty",d.penalty??0,"number",'min="0" max="25" required')+
  (ravenEnabled()?field("Ravenloft lifting condition","trigger",d.trigger??"","text",'maxlength="140"'):"")+
  select("Resolution","mode",{apply:"Apply now",save:"Ask player to save",hidden:"Hidden disease - GM reveal",template:"Save template only"},"apply")+
  select("Save","save",{auto:"Auto (poison or spell)",poison:"Poison",paralyzation:"Death",spell:"Spell"},"auto")+
  field("Save modifier","mod",0,"number",'min="-50" max="50" required')+
  '<small>Penalty starts at onset. Damage begins one interval later. Hidden diseases notify the GM at onset and wait for reveal.</small>'+(ravenEnabled()?"<small>Ravenloft curses require GM removal.</small>":""),"Confirm");
 if(!form)return;
 const data=validateIllness({name:form.name.trim(),kind:form.kind,source:form.source,delay:Number(form.delay)*units[form.delayUnit],
  interval:Number(form.interval)*units[form.intervalUnit],cycles:Number(form.cycles),damage:form.damage.trim(),ability:form.ability,
  penalty:Number(form.penalty),trigger:form.kind==="ravenCurse"?form.trigger.trim():""});
 return {data,mode:form.mode,save:form.save==="auto"?(data.kind==="curse"||data.kind==="ravenCurse"?"spell":"poison"):form.save,mod:integer(Number(form.mod),-50,50)};
}
export async function expose(a,{data:d,mode,save,mod},api){
 check(active()&&api.members().some(m=>m.actor===a),"Active GM and current party member required.");
 validateIllness(d);
 if(mode==="template"){
  const list=read("templates");
  check(!list.some(t=>t.name===d.name&&t.kind===d.kind),"Template already exists.");
  return write("templates",[...list,d]);
 }
 check(susceptible(a,d),a.name+" is immune.");
 if(mode==="hidden"){
  check(d.kind==="disease","Only diseases may be hidden.");
  const list=read("latent");
  check(!list.some(r=>r.actor===a.uuid&&r.d.name===d.name),"Already incubating.");
  return write("latent",[...list,{id:foundry.utils.randomID(),actor:a.uuid,name:a.name,d,due:now()+d.delay,notified:false}]);
 }
 if(mode==="save"){
  const {target,bonus}=api.illnessSave(a,save,mod);
  check(target>0,"Set the character's saving throws first.");
  return api.publishSaves(null,kinds[d.kind]+" - "+d.name,[{name:a.name,uuid:a.uuid,state:"pending",category:save,target,bonus,illness:d,risk:d.name}]);
 }
 check(mode==="apply","Invalid action.");
 return applyIllness(a,d);
}
const eta=t=>Math.max(0,Math.ceil((t-now())/60))+" min";
export async function manageIllness(api){
 check(active(),"Open Afflictions as the active GM.");
 const members=api.members();
 check(members.length,"Assign a character first.");
 const templates=read("templates").filter(t=>t.kind!=="ravenCurse"||ravenEnabled());
 const actions={new:"New custom affliction"};
 templates.forEach((t,i)=>actions["t"+i]="Use "+kinds[t.kind]+" - "+t.name);
 const entries=[],summary=[];
 for(const {actor:a} of members){
  for(const e of current(a)){
   const s=state(e),detail=a.name+" / "+s.name+" - "+(s.started?"next "+eta(s.next):"onset "+eta(s.start))+
    " | "+s.done+"/"+(s.cycles||"unlimited")+" | "+s.damage+" dmg"+(s.penalty?" | "+s.ability+" -"+s.penalty:"")+(s.trigger?" | Lift: "+s.trigger:"");
   summary.push(detail);
   actions["e"+entries.length]="End "+a.name+" / "+s.name;
   entries.push({a,e});
  }
  for(const r of read("latent").filter(r=>r.actor===a.uuid)){
   summary.push(a.name+" / "+r.d.name+" - hidden, "+(r.due>now()?eta(r.due):"ready to reveal"));
   actions["r"+entries.length]="Reveal now - "+a.name+" / "+r.d.name;
   actions["c"+entries.length]="Clear hidden - "+a.name+" / "+r.d.name;
   entries.push({a,r});
  }
 }
 const form=await prompt("Afflictions - GM",summary.map(s=>"<small>"+esc(s)+"</small>").join("")+
  select("New case / template target","pc",Object.fromEntries(members.map(({actor:a},i)=>[i,a.name])),0)+
  select("Action","action",actions,"new"),"Continue");
 if(!form)return;
 const op=form.action[0],index=Number(form.action.slice(1));
 if(op==="n"||op==="t"){
  const a=members[Number(form.pc)].actor,choice=await configure(a,op==="t"?templates[index]:{});
  if(choice)await queue(()=>expose(a,choice,api));
  return;
 }
 const {a,e,r}=entries[index];
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm affliction change"},content:"<p>"+esc(actions[form.action])+"</p>",defaultYes:false,rejectClose:false}))return;
 await queue(async()=>{
  check(active()&&api.members().some(m=>m.actor===a),"Party or GM changed.");
  if(op==="e")return a.deleteEmbeddedDocuments("ActiveEffect",[e.id]);
  const list=read("latent");
  check(list.some(item=>item.id===r.id),"This case is no longer hidden.");
  if(op==="r")await applyIllness(a,{...r.d,delay:0});
  await write("latent",list.filter(item=>item.id!==r.id));
 });
}

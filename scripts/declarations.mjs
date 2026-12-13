import {immobile,afraid} from "./conditions.mjs";
import {tracked,queue} from "./history.mjs";
import {worn} from "./items.mjs";
const ns="adnd2e-native", path="flags."+ns+".plan";
const gm=()=>game.user===game.users?.activeGM;
const state=b=>b?.started&&b.getFlag?.(ns,"roundState");
const check=(v,msg)=>{if(!v)throw Error(msg)};
const warn=e=>ui.notifications.warn(e.message);
const times={"Fear":4,"Magic Missile":1,"Shield":1,"Sleep":1,"Charm Person":1,"Invisibility":2,"Mirror Image":2,"Blur":2,"Haste":3,"Slow":3,"Fireball":3,"Lightning Bolt":3,"Cure Light Wounds":5,"Cure Serious Wounds":7,"Cure Critical Wounds":8,"Heal":9};
const gear=a=>a.system.training.transformed?"natural":[worn(a,"weapon")?.id,worn(a,"ammo")?.id].join("/");
function member(a,b=game.combat){
 if(!state(b))return;
 const rows=b.combatants.filter(c=>c.actor?.uuid===a.uuid);
 check(rows.length<=1,"Use separate actors for duplicate combatants.");
 return rows[0];
}
export function plan(c){
 const raw=c?.getFlag(ns,"plan");
 if(!raw)return;
 const p=JSON.parse(raw);
 if(p.key===state(c.parent)?.key&&p.round===c.parent.round)return p;
}
export async function prepare(a,x,name){
 if(!(x.id||name==="Attack"||name==="Other")||!member(a))return x;
 const s=state(game.combat);
 check(game.users.activeGM,"An active GM is required.");
 if(!s.open)return {...x,turnKey:s.key};
 let time=0,label="";
 if(x.id||name==="Other"){
  const result=await foundry.applications.api.DialogV2.prompt({
   window:{title:"Declare · "+name},
   content:(x.id?"<p>Enter the numeric casting time. For longer spells agree a modifier with the GM.</p>":'<label>Action<input name="description" maxlength="60" required></label>')+
    '<label>'+(x.id?"Casting time":"Modifier")+'<input type="number" name="modifier" min="'+(x.id?0:-99)+'" max="99" required value="'+(x.id?times[name]??"":0)+'"></label>',
   ok:{label:"Declare",callback:(_,btn)=>{const f=btn.form.elements;return [f.modifier.valueAsNumber,f.description?.value.trim()??""]}},rejectClose:false});
  if(!result)return null;
  [time,label]=result;
 }
 return {...x,declare:s.key,time,label};
}
export function route(a,x,tokens,name,author,resolve){
 const c=member(a),b=c?.parent,s=state(b);
 if(x.declare||x.turnKey)check(c&&(x.declare||x.turnKey)===s.key,"Round changed. Choose the action again.");
 if(c&&(x.id||name==="Attack"||name==="Other")){
  check(gm(),"Use the active GM for combat.");
  check(!immobile(a)&&(!afraid(a)||name==="Other"),"Check active conditions.");
  if(s.open)return queue(async()=>{
   check(x.declare===s.key&&state(b)?.open&&state(b).key===s.key&&!c.defeated,"Declaration closed or combatant defeated.");
   check(!plan(c),"Already declared. Ask the GM to clear it first.");
   check(tokens.every(t=>(t.document??t).parent?.id===(b.scene??canvas.scene)?.id),"Target in another scene.");
   const attack=name==="Attack",other=name==="Other";
   check(!attack||tokens.length<=1,"Select at most one target.");
   check(!other||typeof x.label==="string"&&x.label.trim()&&x.label.length<=60,"Enter an action.");
   const speed=attack?Number(a.system.combat.weaponSpeed):x.time;
   check(Number.isInteger(speed)&&speed>=(other?-99:0)&&speed<=99,"Invalid speed or casting time.");
   const mod=speed+Number(a.system.combat.initiativeModifier);
   check(Number.isInteger(mod),"Invalid initiative modifier.");
   const roll=await new Roll("1d10 + ("+mod+")").evaluate();
   const label=attack?(a.system.training.transformed?"Natural attack":worn(a,"weapon")?.name??name):other?x.label:name;
   const data={key:s.key,round:b.round,status:"pending",x,author,label,gear:attack?gear(a):null,
    targets:tokens.map(t=>[t.id,t.actor.uuid]),speed,mod,total:roll.total};
   await c.update({initiative:roll.total,[path]:JSON.stringify(data)},{turnEvents:false});
   return roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML("Initiative · "+label),
    ...(c.hidden?{whisper:[game.user.id]}:{})});
  });
  check(!x.declare&&name!=="Other","Declarations closed.");
  const p=plan(c);
  if(!game.users.get(author)?.isGM)check(c===b.combatant&&(!p||p.status==="done"&&p.x.name==="Attack"&&name==="Attack"),"Wait for your declared turn or ask the GM.");
 }
 check(name!=="Other","Other requires an open declaration phase.");
 return tracked(a,tokens,name,()=>resolve(a,x,tokens,author));
}
let acting;
export async function interrupt(a){
 if(!state(game.combat)||!gm())return;
 const c=game.combat.combatants.find(v=>v.actor?.uuid===a.uuid&&plan(v)?.status==="pending"&&plan(v).x.id);
 if(!c||acting===c)return;
 const p=plan(c),copies=[...a.system.magic.prepared],i=copies.indexOf(p.x.id);
 if(i>=0){copies.splice(i,1);await a.update({"system.magic.prepared":copies})}
 await c.update({[path]:JSON.stringify({...p,status:"interrupted"})});
 await ChatMessage.create({content:foundry.utils.escapeHTML(a.name+" · Interrupted · "+p.label),...(c.hidden?{whisper:[game.user.id]}:{})});
}
export async function execute(b,resolve){
 const c=b.combatant,p=plan(c);
 if(!gm()||b!==game.combat||!state(b)||state(b).open||p?.status!=="pending"||c.defeated||!c.actor)return;
 const a=c.actor,raw=c.getFlag(ns,"plan");
 const targets=p.targets.map(([id,uuid])=>{
  const t=(b.scene??canvas.scene)?.tokens.get(id);
  check(t?.actor?.uuid===uuid,"Declared target changed or vanished.");
  return t.object??t;
 });
 return tracked(a,targets,p.label,async()=>{
  if(c!==b.combatant||state(b)?.key!==p.key||c.getFlag(ns,"plan")!==raw||c.defeated)return;
  const user=game.users.get(p.author);
  check(user&&a.testUserPermission(user,"OWNER"),"Declaration owner changed.");
  check(p.gear===null||gear(a)===p.gear,"Restore declared equipment or clear this action.");
  check(!immobile(a)&&(!afraid(a)||p.x.name==="Other"),"Unable to act. Clear or retry after recovery.");
  acting=c;
  try{
   if(p.x.name==="Other"&&!p.x.id)await ChatMessage.create({content:foundry.utils.escapeHTML(a.name+" · "+p.label),...(c.hidden?{whisper:[game.user.id]}:{})});
   else await resolve(a,p.x,targets,p.author);
   await c.update({[path]:JSON.stringify({...p,status:"done"})});
  }finally{acting=null}
 });
}

const phase="flags."+ns+".roundState";
function openRound(b,data){
 data[phase]={key:foundry.utils.randomID(),open:true};
}
export async function begin(b,resolve){
 await queue(async()=>{
  const s=state(b);
  check(gm()&&s?.open,"Declarations are closed.");
  const updates=b.turns.map(c=>({_id:c.id,initiative:plan(c)?.total??null}));
  check(updates.some(u=>u.initiative!=null),"Declare at least one action first.");
  if(b.turns.some(c=>c.actor&&!c.defeated&&!plan(c))){
   const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Missing declarations"},content:"<p>Place undeclared combatants last for manual actions?</p>",rejectClose:false});
   if(!ok)return;
  }
  check(state(b)?.key===s.key,"Round changed.");
  await b.updateEmbeddedDocuments("Combatant",updates,{turnEvents:false});
  await b.update({turn:0,[phase]:{...s,open:false}});
 });
 return execute(b,resolve);
}
function button(root,title,fn){
 const btn=document.createElement("button");
 btn.type="button";btn.textContent=title;
 btn.onclick=async e=>{
  e.stopPropagation();btn.disabled=true;
  try{await fn()}catch(err){warn(err)}finally{btn.disabled=false}
 };
 root.append(btn);
}
export function register(dispatch,resolve){
 Hooks.on("combatStart",openRound);
 Hooks.on("combatRound",openRound);
 Hooks.on("updateCombat",(b,change)=>{
  if(!gm()||!("round" in change)||!state(b)?.open)return;
  const key=state(b).key;
  queue(async()=>{
   if(state(b)?.key!==key||!state(b).open)return;
   const stale=b.turns.filter(c=>!plan(c)&&c.initiative!=null).map(c=>({_id:c.id,initiative:null}));
   if(stale.length)await b.updateEmbeddedDocuments("Combatant",stale,{turnEvents:false});
  }).catch(warn);
 });
 Hooks.on("combatTurnChange",(b,prev,cur)=>{
  if(prev?.combatantId!==cur?.combatantId)return execute(b,resolve).catch(warn);
 });
 Hooks.on("renderCombatTracker",(app,html)=>{
  html.querySelectorAll(".native-plans").forEach(el=>el.remove());
  const b=app.viewed??game.combat;
  if(!b?.started||b!==game.combat)return;
  const s=state(b);
  function bar(root,label){
   const el=document.createElement("div");el.className="native-plans";el.textContent=label;
   root?.append(el);return el;
  }
  const top=bar(html.querySelector(".combat-tracker-header"),s?(s.open?"Declare · Attack / Cast / Other":"Resolve · "+b.round):"");
  if(gm()){
   if(!s)button(top,"Open declarations",()=>{const data={};openRound(b,data);return b.update(data)});
   else if(s.open)button(top,"Begin turns",()=>begin(b,resolve));
   else button(top,"Retry current",()=>execute(b,resolve));
  }
  if(!s)return;
  for(const row of html.querySelectorAll("li[data-combatant-id]")){
   const c=b.combatants.get(row.dataset.combatantId);
   if(!c?.actor||!c.actor.isOwner||c.defeated)continue;
   const p=plan(c),root=bar(row.querySelector(".token-name"),p?p.label+" · "+p.status+" · "+p.total:"");
   if(p){
    root.title="Speed / time "+p.speed+" · Total modifier "+p.mod+" · "+p.targets.map(([id])=>(b.scene??canvas.scene)?.tokens.get(id)?.name??"?").join(", ");
    if(gm()&&p.status==="pending")button(root,"Clear",()=>queue(async()=>{
     check(plan(c)?.status==="pending"&&state(b)?.key===s.key,"Action changed.");
     await c.update({[path]:null,...(state(b).open?{initiative:null}:{})});
    }));
   }else if(s.open)button(root,"Other",()=>dispatch(c.actor,{name:"Other"}));
  }
 });
}

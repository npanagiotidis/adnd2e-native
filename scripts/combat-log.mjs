import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="privateCombatLog";
const esc=s=>foundry.utils.escapeHTML(String(s??""));
const active=()=>globalThis.game?.user?.isGM&&game.user===game.users?.activeGM;
let enabled=false,current,session,history=[],writes=Promise.resolve();
function store(){
 const snapshot=structuredClone(history);
 writes=writes.then(()=>game.settings.set(ns,key,{rounds:snapshot})).catch(e=>ui.notifications.warn("Combat log: "+e.message));
}
function identify(b){
 return [b.id,b.round,b.getFlag?.(ns,"roundState")?.key||""].join("/");
}
function roundFor(b){
 const id=identify(b);
 let r=history.find(v=>v.id===id);
 if(!r){
  r={id,combat:b.id,round:b.round,events:[],effects:[]};
  history.push(r);
  if(history.length>30)history.shift();
 }
 return r;
}
function relevant(b,a){
 return a&&b.turns.some(c=>c.actor?.uuid===a.uuid);
}
function effects(b){
 return b.turns.flatMap(c=>{
  const a=c.actor;
  if(!a)return [];
  const names=new Set(a.effects.filter(e=>e.active&&!e.duration?.expired).map(e=>e.name).filter(Boolean));
  if(a.statuses?.has("prone"))names.add("Prone");
  return names.size?[{name:c.name,effects:[...names]}]:[];
 });
}
export function beginLog(a,tokens,label){
 const b=globalThis.game?.combat;
 if(!enabled||!active()||!b?.started||![a,...tokens.map(t=>t.actor)].some(v=>relevant(b,v)))return;
 session={id:foundry.utils.randomID(),round:roundFor(b),label,actor:a.name,events:[]};
 return session.id;
}
export function logEvent(a,b,event){
 if(!enabled||!active())return;
 const combat=game.combat;
 const row={actor:a?.name||"Environment",target:b?.name||"",...event};
 if(session){session.events.push(row);return}
 if(!combat?.started||!relevant(combat,a)&&!relevant(combat,b))return;
 roundFor(combat).events.push(row);
 store();
}
export function finishLog(id,changes,actors){
 if(!id||session?.id!==id)return;
 const batch=session;
 session=null;
 for(const change of changes){
  const actor=actors.find(a=>a.uuid===change.uuid);
  const target=actor?.name||change.uuid;
  const hp=change.edits.find(([k])=>k==="resources.hitPoints.value");
  if(hp&&!batch.events.some(e=>e.kind==="hp"&&e.uuid===change.uuid)){
   batch.events.push({kind:"hp",actor:batch.actor,target,delta:hp[2]-hp[1]});
  }
  for(const [,old,next] of change.effects){
   if(Boolean(old)!==Boolean(next))batch.events.push({kind:"effect",actor:batch.actor,target,label:(next?"Added ":"Removed ")+(next||old).name});
  }
 }
 if(!batch.events.length&&changes.length)batch.events.push({kind:"action",actor:batch.actor,label:batch.label});
 if(!batch.events.length)return;
 batch.round.events.push(...batch.events.map(e=>({...e,batch:id,action:batch.label})));
 store();
}
export function totals(r){
 const n={damage:0,healing:0,hits:0,misses:0,criticals:0,fumbles:0,absorbed:0};
 for(const e of r.events){
  if(e.kind==="hp"){
   n.damage+=Math.max(0,-e.delta);n.healing+=Math.max(0,e.delta);n.absorbed+=e.absorbed||0;
  }
  if(e.kind==="attack"){n[e.hit?"hits":"misses"]++;if(e.critical)n.criticals++}
  if(e.kind==="fumble")n.fumbles++;
 }
 return n;
}
function describe(e){
 if(e.kind==="hp")return (e.delta>0?"Healing +"+e.delta:"Damage "+Math.abs(e.delta))+(e.absorbed?" / Aid absorbed "+e.absorbed:"");
 if(e.kind==="attack")return e.label+" / d20 "+e.natural+" / "+(e.critical?"Critical hit":e.hit?"Hit":"Miss")+(e.note?" / "+e.note:"");
 return (e.kind==="fumble"?"Fumble / ":"")+e.label;
}
export function renderRound(r,details=true){
 const n=totals(r);
 const events=r.events.map(e=>'<li><b>'+esc(e.actor)+'</b>'+(e.target&&e.actor!==e.target?' &rarr; '+esc(e.target):'')+' &middot; '+esc(describe(e))+(e.action&&e.action!==e.label?' <small>('+esc(e.action)+')</small>':'')+'</li>').join("");
 const statuses=r.effects.map(s=>'<li><b>'+esc(s.name)+'</b> '+esc(s.effects.join(", "))+'</li>').join("");
 return '<section class="native-round-log"><h3>Round '+Number(r.round)+'</h3><p><strong>'+n.damage+' damage &middot; '+n.healing+' healing</strong>'+(n.absorbed?' &middot; '+n.absorbed+' absorbed':'')+'</p><p>'+n.hits+' hits &middot; '+n.misses+' misses &middot; '+n.criticals+' criticals &middot; '+n.fumbles+' fumbles</p>'+
 (events?'<details '+(details?'open':'')+'><summary>Combat log</summary><ol>'+events+'</ol></details>':'<p>No actions logged.</p>')+
 (statuses?'<strong>Active effects</strong><ul>'+statuses+'</ul>':'')+'</section>';
}
export async function undoLog(id){
 if(!enabled||!id||!active())return;
 const r=history.find(v=>v.events.some(e=>e.batch===id));
 if(!r)return;
 r.events=r.events.filter(e=>e.batch!==id);
 if(game.combat?.started&&identify(game.combat)===r.id)r.effects=effects(game.combat);
 store();
 const msg=r.message&&game.messages?.get(r.message);
 if(msg?.isAuthor&&msg.whisper?.length===1&&msg.whisper[0]===game.user.id)await msg.update({content:renderRound(r,false)});
}
export function showLog(){
 if(!active()||!game.combat?.started)return;
 const b=game.combat;
 roundFor(b).effects=effects(b);
 const rows=history.filter(r=>r.combat===b.id).reverse();
 return foundry.applications.api.DialogV2.wait({window:{title:"Combat Log - GM"},position:{width:560},content:'<div class="native-log-scroll">'+rows.map((r,i)=>renderRound(r,i===0)).join("")+'</div>',buttons:[{action:"close",label:"Close"}],rejectClose:false});
}
function watch(b,deleted=false){
 if(!active()||!enabled||!b||b!==game.combat&&current?.combat!==b.id)return;
 const next=!deleted&&b.started?identify(b):null;
 if(current?.id===next)return;
 if(next&&current?.combat===b.id&&current.round===b.round){
  current.id=next;
  return;
 }
 const previous=current?.combat===b.id?current:null;
 current=next?roundFor(b):null;
 if(!previous)return;
 previous.effects=effects(b);
 queue(async()=>{
  if(!active())return;
  if(!previous.message&&game.settings.get(ns,"roundWhisper")){
   const msg=await ChatMessage.create({whisper:[game.user.id],content:renderRound(previous,false)});
   previous.message=msg?.id;
  }
  store();
 }).catch(e=>ui.notifications.warn(e.message));
}
export function registerCombatLog(){
 game.settings.register(ns,key,{scope:"user",config:false,type:Object,default:{rounds:[]}});
 game.settings.register(ns,"roundWhisper",{name:"Combat Log - Private round summary",hint:"Whisper a summary to the active GM when the round ends.",scope:"user",config:true,type:Boolean,default:true});
 Hooks.once("ready",()=>{
  if(!game.user.isGM)return;
  history=structuredClone(game.settings.get(ns,key)?.rounds??[]).slice(-30);
  enabled=true;
  watch(game.combat);
 });
 Hooks.on("updateCombat",b=>watch(b));
 Hooks.on("deleteCombat",b=>watch(b,true));
}

export function battleSummary(b){
 const rows=history.filter(r=>r.combat===b.id);
 if(!rows.length)return "";
 const n=totals({events:rows.flatMap(r=>r.events)});
 return "<p>"+rows.length+" logged rounds &middot; "+n.damage+" damage &middot; "+n.healing+" healing<br>"+n.hits+" hits / "+n.misses+" misses / "+n.criticals+" criticals / "+n.fumbles+" fumbles</p>";
}

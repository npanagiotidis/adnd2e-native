import {readyPotion} from "./potions.mjs";
import {consumeDeclaredPotion} from "./magic-items.mjs";
import {eraseSpell,readingBlock,scrollSpell} from "./scrolls.mjs";
import {mountId} from "./mounts.mjs";
import {waterInitiative} from "./underwater.mjs";
import {routineAllowed} from "./companions.mjs";
import {elementalDice} from "./damage.mjs";
import {breathPlan} from "./monster-auto.mjs";
import {checkCasting,castingBlock,requirements} from "./casting.mjs";
import {special} from "./maneuvers.mjs";
import {checkAid} from "./dying.mjs";
import {ruleFor} from "./automation.mjs";
import {naturalSpeed,sequence,routineChoice} from "./monster.mjs";
import {immobile,afraid} from "./conditions.mjs";
import {tracked,queue} from "./history.mjs";
import {worn} from "./items.mjs";
const ns="adnd2e-native", path="flags."+ns+".plan";
const gm=()=>game.user===game.users?.activeGM;
const state=b=>b?.started&&b.getFlag?.(ns,"roundState");
const check=(v,msg)=>{if(!v)throw Error(msg)};
const warn=e=>ui.notifications.warn(e.message);
const times={"Dispel Magic":3,"Silence, 15' Radius":5,"Shout":4,"Fire Storm":7,"Power Word, Stun":1,"Glitterdust":2,"Hold Monster":5,"Ice Storm":4,"Burning Hands":1,"Cone of Cold":5,"Flame Strike":8,"Fear":4,"Magic Missile":1,"Shield":1,"Sleep":1,"Charm Person":1,"Invisibility":2,"Mirror Image":2,"Blur":2,"Haste":3,"Slow":3,"Fireball":3,"Lightning Bolt":3,"Cure Light Wounds":5,"Cure Serious Wounds":7,"Cure Critical Wounds":8,"Heal":9};
export function castingTime(id,name){
 const r=ruleFor(id);
 const value=(name==="Remove Curse"?(id.startsWith("wizard.")?4:6):name==="Dispel Magic"&&!id.startsWith("wizard.")?6:times[name])??((r?.first||r?.second)&&!r.time?undefined:r?.time);
 return Number.isInteger(value)&&value>=0&&value<=99?value:undefined;
}
export function gear(a,x){
 if(a.system.training.transformed)return "natural";
 const main=worn(a,"weapon"),ammo=worn(a,"ammo"),off=x.technique==="dual"?a.items.get(x.offhand):null;
 const ids=[main?.id,ammo?.id].join("/");
 const parts=[main,main?.system.ammo?ammo:null,off].map(i=>elementalDice(i).map(d=>[d.key,d.formula]));
 return parts.some(p=>p.length)?ids+JSON.stringify(parts):ids;
}
function member(a,b=game.combat){
 if(!state(b))return;
 const rows=b.combatants.filter(c=>c.actor?.uuid===a.uuid);
 check(rows.length<=1,"Use separate actors for duplicate combatants.");
 return rows[0];
}
import {plan,stance,unable,movement,initiatives,manage,rollSurprise} from "./tactics.mjs";
export {plan};
export function playerAttack(c,p=plan(c)){
 return c?.actor?.type==="character"&&p?.status==="pending"&&p.x.name==="Attack"&&!p.x.routine&&!p.x.breath&&!p.x.pursuit&&p.x.technique!=="parry"&&
  (p.x.moveAttack||c.actor.hasPlayerOwner||game.users?.get?.(p.author)?.isGM===false);
}
export function monsterAttack(c,p=plan(c)){
 return c?.actor?.type==="npc"&&p?.status==="pending"&&p.x.name==="Attack"&&!p.x.id&&!p.x.breath&&!p.x.pursuit&&p.x.technique!=="parry";
}
export function startTurn(b,resolve){
 if(!playerAttack(b.combatant)&&!monsterAttack(b.combatant))return execute(b,resolve);
}
export function attackRequest(a,x){
 if(x.name!=="Attack"||x.id||x.routine||x.breath||x.pursuit)return;
 const c=member(a),p=plan(c);
 if(!playerAttack(c,p))return;
 const s=state(c.parent);
 check(!s.open,"Initiative already rolled for "+p.label+". Wait for the GM to begin turns.");
 check(c===c.parent.combatant,"Wait for your turn to roll "+p.label+".");
 check(p.gear===gear(a,p.x),"Restore the declared weapon and ammunition.");
 check(p.stamp&&game.users.activeGM,"An active GM and a valid declaration are required.");
 return {name:"Attack",turnKey:s.key,rollPlan:p.stamp,locked:p.targets.length>0};
}
export async function prepare(a,x,name){
 if(["Turn undead","Holy water"].includes(name)&&game.combat?.started){
  const c=member(a);
  check(c&&state(game.combat)?.open,"Declare during the declaration phase.");
  return {...x,declare:state(game.combat).key,time:0};
 }
 if(name==="First Aid"&&game.combat?.started){
  const c=member(a);
  check(c&&state(game.combat)?.open,"Declare First Aid during the declaration phase with a combatant.");
  return {name,declare:state(game.combat).key,time:0};
 }
 if(x.quickCast)check(x.id&&state(game.combat)?.open&&state(game.combat).key===x.quickCast&&member(a),"Round changed. Choose Cast again.");
 if(!(x.id||name==="Attack"||name==="Other")||!member(a))return x;
 const s=state(game.combat);
 check(game.users.activeGM,"An active GM is required.");
 if(!s.open)return {...x,turnKey:s.key};
 if(x.potion&&name==="Other"&&!x.id)return {name,potion:x.potion,declare:s.key,time:0};
 if(x.stand&&name==="Other"&&!x.id)return {name,stand:true,declare:s.key,time:0,label:"Stand Up"};
 if(x.retreat&&name==="Other"&&["Flee","Withdraw"].includes(x.retreat))return {...x,declare:s.key,time:0,label:x.retreat};
 if(x.quickCast){
  const time=castingTime(x.id,name);
  check(time!=null,"Casting time changed. Choose Cast again.");
  return {...x,declare:s.key,time,label:""};
 }
 let time=0,label="";
 if(x.id||name==="Other"){
  const result=await foundry.applications.api.DialogV2.prompt({
   window:{title:"Declare · "+name},
   content:(x.id?"<p>Enter the numeric casting time. For longer spells agree a modifier with the GM.</p>":'<label>Action<input name="description" maxlength="60" required></label>')+
    '<label>'+(x.id?"Casting time":"Modifier")+'<input type="number" name="modifier" min="'+(x.id?0:-99)+'" max="99" required value="'+(x.id?castingTime(x.id,name)??"":0)+'"></label>',
   ok:{label:"Declare",callback:(_,btn)=>{const f=btn.form.elements;return [f.modifier.valueAsNumber,f.description?.value.trim()??""]}},rejectClose:false});
  if(!result)return null;
  [time,label]=result;
 }
 return {...x,declare:s.key,time,label};
}
export function route(a,x,tokens,name,author,resolve,attackCount=()=>""){
 const c=member(a),b=c?.parent,s=state(b);
 if(x.rollPlan){
  const p=plan(c);
  check(gm()&&name==="Attack"&&!x.id&&c&&b===game.combat&&c===b.combatant&&!s.open&&s.key===x.turnKey&&playerAttack(c,p)&&p.stamp===x.rollPlan,"Attack already resolved or turn changed.");
  check(!c.defeated&&!unable(c)&&a.testUserPermission(game.users.get(author),"OWNER"),"Cannot roll this attack.");
  check(tokens.length<=1&&tokens.every(t=>(t.document??t).parent?.id===(b.scene??canvas.scene)?.id),"Choose one target in this scene.");
  return execute(b,resolve,tokens);
 }
 if(x.id){
  if(x.scroll){
   scrollSpell(a,x);
   const reason=readingBlock(a)||castingBlock(a,{components:"V"},name);
   check(!reason,reason);
  }else checkCasting(a,name,String(x.id).split(".")[0],x.id);
  if(x.counter)check(name==="Dispel Magic"&&c&&tokens.length===1&&tokens[0].actor.uuid!==a.uuid&&member(tokens[0].actor),"Counterspell needs a different combatant and Dispel Magic.");
 }
 if(x.breath){
  check(name==="Attack"&&gm()&&author===game.user.id&&!x.routine&&!x.technique&&!x.pursuit&&!x.extra&&tokens.length&&tokens.every(t=>t.actor.uuid!==a.uuid),"GM breath attack only.");
  breathPlan(a);
  check(!game.combat?.started||c&&s.open&&x.declare===s.key,"Declare breath before turns.");
 }
 const divine=name==="Turn undead"||name==="Holy water";
 if(divine){
  check(!x.id&&tokens.length&&tokens.every(t=>t.actor.uuid!==a.uuid&&t.actor.system.training.creature==="Undead"),"Choose undead targets only.");
  check(!game.combat?.started||c&&s.open&&x.declare===s.key,"Declare before turns.");
  x={name,row:x.row,command:!!x.command,flask:x.flask,declare:x.declare,time:0};
 }
 const move=special(a,x,tokens);
 if(move&&game.combat?.started&&["shield","parry","dual"].includes(x.technique))check(c&&s.open&&x.declare===s.key,"Declare this maneuver before turns.");
 if(move&&game.combat?.started&&!c)throw Error("Add the actor to this combat first.");
 if(plan(c)?.x?.technique==="parry")throw Error("Parrying this round.");
 if(name==="First Aid"){
  checkAid(a,tokens);
  check(!a.system.training.bedDays&&!immobile(a)&&!afraid(a),"Unable to give First Aid.");
  check(!game.combat?.started||(c&&s.open&&x.declare===s.key),"Declare First Aid before turns.");
  x={name,declare:x.declare,time:0};
 }
 check(!unable(c),"Cannot act while surprised or retreating.");
 if(x.routine){
  check(name==="Attack"&&routineAllowed(a,author)&&tokens.length===1&&tokens[0].actor.uuid!==a.uuid&&!x.extra&&!x.charge&&!x.brace&&!x.pursuit,"GM: select one other token for the full attack.");
  if(x.attackRow!=null)check(gm()&&author===game.user.id,"GM only.");
  routineChoice(a,x);
 }
 if(x.pursuit)check(name==="Attack"&&c&&!s.open&&game.users.get(author)?.isGM,"GM only during resolution.");
 if(x.charge||x.brace)check(name==="Attack"&&c&&s.open&&tokens.length===1&&!x.extra&&!a.system.training.bedDays,"Declare against one target before turns.");
 if(x.retreat)check(name==="Other"&&c&&s.open&&["Flee","Withdraw"].includes(x.retreat)&&!a.system.training.bedDays&&movement(a,x.retreat)>0,"Declare a valid retreat during declarations.");
 if(x.declare||x.turnKey)check(c&&(x.declare||x.turnKey)===s.key,"Round changed. Choose the action again.");
 if(c&&(divine||x.id||name==="First Aid"||name==="Attack"||name==="Other")){
  check(gm(),"Use the active GM for combat.");
  check(!immobile(a)&&(!afraid(a)||name==="Other"),"Check active conditions.");
  if(s.open)return queue(async()=>{
   check(x.declare===s.key&&state(b)?.open&&state(b).key===s.key&&!c.defeated,"Declaration closed or combatant defeated.");
   check(!unable(c),"Unable to act.");
   if(x.quickCast)check(x.id&&x.quickCast===s.key&&x.time===castingTime(x.id,name),"Casting time or round changed.");
   check(!plan(c),"Already declared. Ask the GM to clear it first.");
   check(tokens.every(t=>(t.document??t).parent?.id===(b.scene??canvas.scene)?.id),"Target in another scene.");
   if(name==="First Aid")checkAid(a,tokens);
   if(x.potion){
    const item=a.items.get(x.potion);
    check(name==="Other"&&!x.id&&!x.stand&&!x.retreat&&!tokens.length&&!afraid(a)&&readyPotion(item),"Select an available potion.");
    x={name,potion:item.id,potionName:item.name,expected:item.system.charges,cost:item.system.chargeCost,declare:s.key,time:0,label:"Drink "+item.name};
   }
   if(x.stand){
    check(name==="Other"&&!x.id&&!x.retreat&&a.statuses?.has("prone"),"Already standing or invalid action.");
    x={name,stand:true,declare:s.key,time:0,label:"Stand Up"};
   }
   const attack=name==="Attack",other=name==="Other";
   check(!attack||x.breath||tokens.length<=1,"Select at most one target.");
   check(!other||typeof x.label==="string"&&x.label.trim()&&x.label.length<=60,"Enter an action.");
   if(x.charge||x.brace){
    const w=a.system.training.transformed?null:worn(a,"weapon");
    const foe=tokens[0].actor;
    check(foe&&foe.uuid!==a.uuid&&member(foe)&&!member(foe).defeated,"Choose another active combatant.");
    check(!x.projectile&&!x.enchanted&&!x.pursuit&&!(x.charge&&x.brace)&&x.mode!=="backstab"&&!["Bow","Crossbow","Thrown","Sling"].includes(w?.system.category||x.weapon),"Choose a melee attack.");
    if(x.charge)check(movement(a,"Charge")>0,"Cannot charge without movement.");
    if(x.brace)check(w&&/spear|pike|halberd|glaive|ranseur|partisan|trident|polearm|bardiche|voulge|guisarme|bill-guisarme|spetum|fork/i.test(w.name),"Equip a suitable spear or polearm first.");
   }
   if(x.retreat)x={...x,time:0,label:x.retreat+" · MV "+movement(a,x.retreat)+(x.retreat==="Flee"?" · free rear attacks":"")};
   const speed=move?move.speed:x.routine?routineChoice(a,x).speed:x.breath?naturalSpeed(a):attack?Number(a.system.combat.weaponSpeed):x.time;
   check(Number.isInteger(speed)&&speed>=(other?-99:0)&&speed<=99,"Invalid speed or casting time.");
   const melee=attack&&!x.breath&&(x.routine||!x.projectile&&!x.enchanted&&!["Bow","Crossbow","Thrown","Sling"].includes(worn(a,"weapon")?.system.category||x.weapon));
   if(x.moveAttack)check(melee&&!move&&!x.charge&&!x.brace&&!x.mode&&!x.extra&&!a.statuses?.has("prone")&&!a.system.training.bedDays&&movement(a)>0,"Move & Attack requires a mobile melee attacker.");
   const water=waterInitiative(a,melee);
   const mod=speed+Number(a.system.combat.initiativeModifier)+water;
   check(Number.isInteger(mod),"Invalid initiative modifier.");
   const roll=await new Roll("1d10 + ("+mod+")").evaluate();
   const label=x.scroll?"Scroll - "+name:x.breath?"Breath - "+breathPlan(a).shape:x.counter?"Counterspell":move?move.label:name==="First Aid"?"First Aid - "+tokens[0].actor.name:x.routine?routineChoice(a,x).label:attack?(x.charge?(mountId(a)?"Mounted charge MV ":"Charge MV ")+movement(a,"Charge")+" · ":x.brace?"Set vs charge · ":"")+(x.mode==="backstab"?"Backstab - ":"")+(a.system.training.transformed?"Natural attack":worn(a,"weapon")?.name??name):other?x.label:name;
   const data={stamp:foundry.utils.randomID?.(),mount:x.charge?mountId(a):null,key:s.key,round:b.round,status:"pending",x,author,label:x.moveAttack?"Move & Attack - "+label:label,gear:x.breath?JSON.stringify(breathPlan(a)):x.routine?JSON.stringify(sequence(a)):attack?gear(a,x):null,
    shieldId:move?.shield,targets:tokens.map(t=>[t.id,t.actor.uuid]),speed,mod,total:roll.total};
   await c.update({initiative:roll.total,[path]:JSON.stringify(data)},{turnEvents:false});
   const count=attack&&x.technique!=="parry"&&attackCount(a);
   return roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML("Initiative · "+data.label+(water?" - Underwater +4":"")+(count?" - "+count:"")),
    ...(c.hidden?{whisper:[game.user.id]}:{})});
  });
  check(!x.declare&&name!=="Other","Declarations closed.");
  const p=plan(c);
  check(!p?.x.breath||x.pursuit||x.extra,"Breath used this round.");
  check(!p?.x.routine||x.pursuit||x.extra,"Full attack already declared this round.");
  check(!p?.x.charge||x.pursuit,"Charge already declared this round.");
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
 if(p.x.scroll){
  try{await eraseSpell(a,p.x)}
  catch(e){ui.notifications.warn("Interrupted scroll: GM must check the item. "+e.message)}
 }
 else if(i>=0){copies.splice(i,1);await a.update({"system.magic.prepared":copies})}
 await c.update({[path]:JSON.stringify({...p,status:"interrupted"})});
 await ChatMessage.create({content:foundry.utils.escapeHTML(a.name+" · Interrupted · "+p.label),...(c.hidden?{whisper:[game.user.id]}:{})});
}
export async function execute(b,resolve,fallback=[]){
 const c=b.combatant,p=plan(c);
 if(!gm()||b!==game.combat||!state(b)||state(b).open||unable(c)||p?.status!=="pending"||c.defeated||!c.actor)return;
 const a=c.actor,raw=c.getFlag(ns,"plan");
 const targets=p.targets.map(([id,uuid])=>{
  const t=(b.scene??canvas.scene)?.tokens.get(id);
  check(t?.actor?.uuid===uuid,"Target unavailable. Use Change target in Battle.");
  if((monsterAttack(c,p)||playerAttack(c,p))&&!p.x.charge&&!p.x.brace&&!p.x.technique&&!p.x.mode)
   check(!b.turns.some(v=>v.token?.id===id&&v.defeated)&&!(t.actor.system.resources?.hitPoints?.value<=0),"Target down. Use Change target in Battle.");
  return t.object??t;
 });
 if(!p.targets.length&&playerAttack(c,p))targets.push(...fallback);
 if(p.x.name==="Other"&&p.x.potion)return queue(async()=>{
  if(!gm()||b!==game.combat||c!==b.combatant||state(b)?.key!==p.key||state(b).open||c.getFlag(ns,"plan")!==raw||c.defeated)return;
  const user=game.users.get(p.author);
  check(user&&a.testUserPermission(user,"OWNER")&&!immobile(a)&&!afraid(a)&&!unable(c),"Unable to drink the declared potion.");
  await consumeDeclaredPotion(a.items.get(p.x.potion),user,p.x);
  await c.update({[path]:JSON.stringify({...p,status:"done"})});
 });
 return tracked(a,targets,p.label,async()=>{
  if(b!==game.combat||state(b)?.open||unable(c)||c!==b.combatant||state(b)?.key!==p.key||c.getFlag(ns,"plan")!==raw||c.defeated)return;
  const user=game.users.get(p.author);
  check(user&&a.testUserPermission(user,"OWNER"),"Declaration owner changed.");
  if(p.x.id){
   const reason=p.x.scroll?readingBlock(a)||castingBlock(a,{components:"V"},scrollSpell(a,p.x).name):castingBlock(a,requirements(p.x.counter?"Dispel Magic":p.label,String(p.x.id).split(".")[0],p.x.id),p.label);
   if(reason){await interrupt(a);return ChatMessage.create({content:foundry.utils.escapeHTML(reason)})}
  }
  if(p.x.technique==="shield")check(worn(a,"shield")?.id===p.shieldId,"Restore the declared shield.");
  check(!p.x.routine||routineChoice(a,p.x).speed===p.speed,"Restore declared size or attack speed or clear this action.");
  if(p.x.charge&&p.mount!==undefined)check(p.mount===mountId(a),"Mount changed. Declare charge again.");
  check(p.gear===null||(p.x.breath?JSON.stringify(breathPlan(a)):p.x.routine?JSON.stringify(sequence(a)):gear(a,p.x))===p.gear,"Restore declared equipment or clear this action.");
  check(!immobile(a)&&(!afraid(a)||p.x.name==="Other"),"Unable to act. Clear or retry after recovery.");
  acting=c;
  try{
   if(p.x.brace&&!b.turns.some(t=>stance(t)==="Charge"&&plan(t)?.targets?.[0]?.[1]===a.uuid&&p.targets[0]?.[1]===t.actor?.uuid))await ChatMessage.create({content:foundry.utils.escapeHTML(a.name+" · Set vs charge: no matching charge.")});
   else if(p.x.name==="Other"&&p.x.stand&&!p.x.id){
    if(a.statuses?.has("prone"))await a.toggleStatusEffect("prone",{active:false});
    await ChatMessage.create({content:foundry.utils.escapeHTML(a.name+" - Stand Up"),...(c.hidden?{whisper:[game.user.id]}:{})});
   }
   else if(p.x.name==="Other"&&!p.x.id)await ChatMessage.create({content:foundry.utils.escapeHTML(a.name+" · "+p.label),...(c.hidden?{whisper:[game.user.id]}:{})});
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
  const updates=initiatives(b);
  check(updates.some(u=>u.initiative!=null),"Declare at least one action first.");
  const missing=b.turns.filter(c=>c.actor&&!c.defeated&&!unable(c)&&!plan(c));
  if(missing.length){
   const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Missing declarations"},content:"<p>Place these combatants last for manual actions?</p><ul>"+missing.map(c=>"<li>"+foundry.utils.escapeHTML(c.name)+"</li>").join("")+"</ul>",defaultYes:false,rejectClose:false});
   if(!ok)return;
  }
  check(state(b)?.key===s.key,"Round changed.");
  await b.updateEmbeddedDocuments("Combatant",updates,{turnEvents:false});
  await b.update({turn:0,[phase]:{...s,open:false}});
 });
 return startTurn(b,resolve);
}
// End Turn requests are scoped to one combatant and one declaration.
export function canEndTurn(c,user=game.user){
 const b=c?.parent,s=state(b);
 if(!s?.key||s.open||b!==game.combat||b.combatant!==c||!user?.active||user.isGM||
    c.defeated||c.hidden||c.token?.hidden||c.visible===false||!c.actor?.testUserPermission(user,"OWNER"))return false;
 const p=plan(c);
 return p?.status!=="pending"||playerAttack(c,p);
}
function turnRequest(c,user){
 check(canEndTurn(c,user),"Only the current player can end a resolved turn or pass a manual attack.");
 const b=c.parent,p=plan(c);
 return {combat:b.id,id:c.id,round:b.round,turn:b.turn,key:state(b).key,
  stamp:p?.stamp??null,status:p?.status??null};
}
function matchesTurn(c,user,req){
 const live=turnRequest(c,user);
 return Object.keys(live).every(k=>live[k]===req[k]);
}
export async function endTurn(c){
 const req=turnRequest(c,game.user),host=game.users.activeGM;
 check(host,"An active GM is required.");
 const question=req.status==="pending"?"Skip your declared attack and end your turn?":"End your turn and give up any unused attacks or movement?";
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"End Turn"},
  content:"<p><b>"+foundry.utils.escapeHTML(c.name)+"</b></p><p>"+question+"</p>",defaultYes:false,rejectClose:false});
 if(!ok)return;
 check(host===game.users.activeGM&&matchesTurn(c,game.user,req),"Turn changed. Check the tracker.");
 return ChatMessage.create({whisper:[host.id,game.user.id],content:foundry.utils.escapeHTML(c.name+" - End Turn requested"),
  flags:{[ns]:{endTurn:req}}});
}
export function applyEndTurn(req,user){
 return queue(async()=>{
  const b=game.combat,c=b?.combatant;
  check(gm()&&c&&matchesTurn(c,user,req),"Turn or action changed.");
  const p=plan(c),skip=p?.status==="pending";
  if(skip)await c.update({[path]:JSON.stringify({...p,status:"skipped"})},{turnEvents:false});
  try{
   check(gm()&&game.combat===b&&b.combatant===c&&state(b)?.key===req.key&&!state(b).open&&b.turn===req.turn&&b.round===req.round,"Turn changed.");
   await b.nextTurn();
  }finally{
   // Restore a skipped attack if advancement was cancelled by another module.
   if(skip&&b.combatant===c&&state(b)?.key===req.key&&plan(c)?.status==="skipped"&&plan(c).stamp===p.stamp)
    await c.update({[path]:JSON.stringify(p)},{turnEvents:false});
  }
 });
}
export function listenEndTurn(){
 Hooks.on("createChatMessage",async(msg,opts,id)=>{
  if(!gm()||msg.author?.id!==id)return;
  const req=msg.getFlag(ns,"endTurn");
  if(!req)return;
  try{await applyEndTurn(req,msg.author)}
  catch{await ChatMessage.create({whisper:[id,game.user.id],content:"Could not end turn. Check the active turn and pending action."})}
 });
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
export function register(dispatch,resolve,warriorText=()=>""){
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
  if(prev?.combatantId!==cur?.combatantId)return startTurn(b,resolve)?.catch(warn);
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
  button(top,"Battle (Shift+B)",()=>Hooks.callAll("adnd2eOpenBattle"));
  if(gm()){
   if(!s)button(top,"Open declarations",()=>{const data={};openRound(b,data);return b.update(data)});
   else if(s.open){button(top,"Surprise",()=>rollSurprise(b));button(top,"Begin turns",()=>begin(b,resolve))}
   else if(!monsterAttack(b.combatant))button(top,"Retry current",()=>execute(b,resolve));
  }
  if(!s)return;
  for(const row of html.querySelectorAll("li[data-combatant-id]")){
   const c=b.combatants.get(row.dataset.combatantId);
   if(!c?.actor||!c.actor.isOwner||c.defeated)continue;
   const p=plan(c),root=bar(row.querySelector(".token-name"),p?(p.delayed?"Delay - ":"")+p.label+" · "+p.status+" · "+(s.open?p.total:c.initiative??"-"):"");
   if(stance(c)&&(!p||!p.x.charge&&!p.x.retreat))root.prepend(stance(c)+" · ");
   const count=warriorText(c.actor);
   if(count)bar(root,count);
   if(gm())button(root,"Morale / Status",()=>manage(c));
   if(canEndTurn(c))button(root,"End Turn",()=>endTurn(c));
   if(p){
    if(!s.open&&gm()&&b.combatant===c&&monsterAttack(c,p))button(root,"Roll "+p.label,()=>{
     check(c===b.combatant&&plan(c)?.stamp===p.stamp,"Turn changed.");
     return execute(b,resolve);
    });
    if(!s.open&&b.combatant===c&&playerAttack(c,p))button(root,"Roll "+p.label,()=>dispatch(c.actor,{name:"Attack"}));
    root.title="Speed / time "+p.speed+" · Total modifier "+p.mod+" · "+p.targets.map(([id])=>(b.scene??canvas.scene)?.tokens.get(id)?.name??"?").join(", ");
    if(gm()&&p.status==="pending")button(root,"Clear",()=>queue(async()=>{
     check(plan(c)?.status==="pending"&&state(b)?.key===s.key,"Action changed.");
     await c.update({[path]:null,...(state(b).open?{initiative:null}:{})});
    }));
   }else if(s.open&&!unable(c))button(root,"Other",()=>dispatch(c.actor,{name:"Other"}));
  }
 });
}

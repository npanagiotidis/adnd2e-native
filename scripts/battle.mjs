import {listenRedirect,repeatAttack,changeTarget,canRedirect,spellPicker} from "./combat-assistant.mjs";
import {endRewards} from "./rewards.mjs";
import {showLog} from "./combat-log.mjs";
import {chooseGroup,actions as monsterActions} from "./monster-groups.mjs";
import {conditionRows,conditions} from "./conditions.mjs";
const fallback="icons/svg/mystery-man.svg";
function imagePath(value){
 return typeof value==="string"&&value&&!/^(?:javascript|data|blob):|[<>"*]/i.test(value)&&!/[.](webm|mp4|ogg)([?#]|$)/i.test(value)?value:fallback;
}
function badges(a){
 const icons=new Map();
 for(const r of conditionRows(a))icons.set(r.key,{src:r.img,label:r.label+" - "+r.time});
 for(const id of a.statuses??[]){
  if(icons.has(id)||[...icons.keys()].some(k=>conditions[k]?.[1]===id))continue;
  const effect=globalThis.CONFIG?.statusEffects?.find?.(e=>e.id===id);
  const label=effect?.name?game.i18n.localize(effect.name):id[0].toUpperCase()+id.slice(1);
  icons.set(id,{src:effect?.img||(id==="prone"?"icons/svg/falling.svg":null),label});
 }
 return [...icons.values()].map(({src,label})=>'<span class="bb-badge" title="'+esc(label)+'">'+(src?'<img alt="'+esc(label)+'" src="'+esc(imagePath(src))+'">':esc(label))+'</span>').join("");
}
export function hudIdentity(c){
 const a=c.actor,detail=a&&(game.user.isGM||a.isOwner);
 const portrait=imagePath(detail?a.img||c.img||c.token?.texture?.src:c.img||c.token?.texture?.src);
 let info="";
 if(detail){
  const hp=a.system.resources?.hitPoints;
  if(Number.isFinite(hp?.value)&&Number.isFinite(hp.max)&&hp.max>0){
   const percent=Math.max(0,Math.min(100,Math.round(hp.value/hp.max*100)));
   info='<span class="bb-health '+(percent<=25?"critical":percent<=50?"hurt":"healthy")+'"><progress max="100" value="'+percent+'" aria-label="Hit points"></progress>'+hp.value+' / '+hp.max+'</span>';
  }
  info+='<span class="bb-badges">'+badges(a)+'</span>';
 }
 return '<img class="bb-portrait" alt="" src="'+esc(portrait)+'"><span class="bb-identity"><span>'+esc(c.name)+'</span>'+info+'</span>';
}
export function autoBattle(open){
 const key="autoOpenBattle",seen=new WeakSet();
 game.settings.register(ns,key,{name:"Battle Tracker - Open when combat starts",hint:"Open the Battle Tracker automatically for your account. Shift+B always works.",scope:"user",config:true,type:Boolean,default:true});
 function sync(b){
  if(!b)return;
  if(!b.started){seen.delete(b);return}
  if(b!==game.combat||seen.has(b)||!game.ready)return;
  seen.add(b);
  if(game.settings.get(ns,key))open();
 }
 Hooks.once("ready",()=>sync(game.combat));
 Hooks.on("updateCombat",sync);
 Hooks.on("createCombat",sync);
 Hooks.on("canvasReady",()=>sync(game.combat));
}
import {readyPotion} from "./potions.mjs";
import {dispatch,resolve,playView,warriorText} from "./play.mjs";
import {worn} from "./items.mjs";
import {magicView,spellAction} from "./magic.mjs";
import {movement,plan,unable,stance,manage,initiatives,rollSurprise} from "./tactics.mjs";
import {canEndTurn,endTurn,listenEndTurn,monsterAttack,playerAttack,execute,begin,castingTime} from "./declarations.mjs";
import {phase,visibleTurns,listenDelay,delay,targetToken,toggleTarget,readiness,declaredTargets} from "./battle-actions.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",gm=()=>game.user===game.users.activeGM;
const esc=v=>foundry.utils.escapeHTML(String(v??""));
const button=(k,label,cls="")=>'<button type="button" class="'+cls+'" data-battle-cmd="'+k+'">'+esc(label)+'</button>';
const can=c=>c?.actor?.isOwner&&visibleTurns(game.combat,game.user).includes(c);
function spells(a){
 const m=a.system.magic;
 if(!m?.rested||m.open||!m.prepared?.length)return [];
 const view=magicView(a);
 return view.over?[]:view.books.flatMap(b=>b.levels.flatMap(l=>l.prepared.map(p=>({...p,level:l.level}))));
}
export function quickActions(a){
 const t=a.system.training,w=worn(a,"weapon");
 const melee=w&&!t.transformed&&!["Bow","Crossbow","Thrown","Sling"].includes(w.system.category)&&!(w.system.category==="Other"&&w.system.ranges);
 const move=!t.bedDays&&!a.statuses?.has("prone");
 const options=[];
 if(melee&&move)options.push("Charge");
 if(!t.transformed)options.push("Parry");
 if(melee&&move&&a.system.identity?.className?.split("/").includes("Thief"))options.push("Backstab");
 if(move)options.push("Withdraw","Flee");
 return options;
}
export function quickRequest(a,cmd,targets){
 if(!quickActions(a).includes(cmd))throw Error("Action unavailable. Check your form, stance and weapon.");
 if(cmd==="Withdraw"||cmd==="Flee")return {name:"Other",retreat:cmd};
 if(cmd!=="Parry"&&(targets.size!==1||![...targets][0]?.actor||[...targets][0].actor.uuid===a.uuid))throw Error("Target one opponent.");
 return {name:"Attack",weapon:"Melee",ac:10,bonus:0,side:"auto",height:"auto",screen:"",
  mode:cmd==="Backstab"?"backstab":"",charge:cmd==="Charge",technique:cmd==="Parry"?"parry":""};
}
function controls(c,s,spell,potion,level){
 const a=c.actor,p=plan(c),h=a.system.resources.hitPoints,t=a.system.training;
 const w=worn(a,"weapon"),routine=a.type==="npc"&&a.system.monster?.attacks?.length&&!t.transformed;
 const attack=t.transformed?"Natural attack":w?.name;
 const prone=a.statuses?.has("prone");
 const targets=[...game.user.targets].filter(t=>game.user.isGM||!t.document.hidden&&t.isVisible&&!game.combat.turns.some(v=>v.token===t.document&&(v.hidden||v.visible===false))).map(t=>t.name);
 let html='<div class="bb-focus"><div><strong>'+esc(c.name)+'</strong><span>HP '+h.value+' / '+h.max+' &nbsp; AC '+a.system.combat.armorClass+' &nbsp; THAC0 '+a.system.combat.thac0+'</span></div>'+button("sheet","Sheet")+'</div>';
 html+='<div class="bb-targets"><span>Selected &middot; <b>'+esc(targets.join(", ")||"Use the crosshair or the map")+'</b></span>'+(game.user.targets.size?button("untarget","Clear targets"):"")+'</div>';
 const count=!c.defeated&&warriorText(a);
 if(count)html+='<p class="bb-plan">'+esc(count)+'</p>';
 const locked=declaredTargets(p);
 if(locked.length)html+='<p>Declared targets &middot; <b>'+esc(locked.join(", "))+'</b></p>';
 if(!s||c.defeated||unable(c))return html+'<p>'+esc(stance(c)||"No actions available")+'</p>';
 if(p)html+='<p class="bb-plan">'+esc(p.label)+' &middot; '+esc(p.status)+' &middot; Roll '+p.total+(p.delayed?' &middot; Delayed':'')+'</p>';
 if(p&&Number.isInteger(p.mod)&&Number.isInteger(p.total)){
  html+='<small class="bb-roll">d10 '+(p.total-p.mod)+' &nbsp; '+(p.mod<0?"-":"+")+' '+Math.abs(p.mod)+' modifier &nbsp; = '+p.total+' &middot; Speed / time '+p.speed+'</small>';
 }
 if(canRedirect(c)){
  html+='<div class="bb-actions">'+button("redirect","Change target")+(s.open||!gm()?"":button("discard","Clear pending action"))+'</div>';
 }else if(!s.open&&gm()&&game.combat.combatant===c&&p?.status==="pending")html+=button("discard","Clear pending action");
 if(s.open&&p)return html+'<div class="bb-actions">'+button("delay",p.delayed?"Cancel Delay":"Delay Action","bb-main")+(gm()?button("clear","Clear declaration"):"")+'</div><small>Delay moves this action after normal declarations without a new roll.</small>';
 if(!s.open){
  if(gm()&&monsterAttack(c,p))return html+(game.combat.combatant===c?button("rollMonster","Roll "+p.label,"bb-main"):"<p>Roll manually on this monster’s turn.</p>");
  if(p?.x.moveAttack&&game.combat.combatant===c&&playerAttack(c,p))html+="<p>Move your token up to half MV ("+movement(a)/2+"), check the target, then roll.</p>";
  if(playerAttack(c,p))return html+(game.combat.combatant===c?button("rollPlan","Roll "+p.label,"bb-main"):"<p>Ready to roll on your turn.</p>");
  if(game.combat.combatant===c&&p?.status==="done"&&p.x.name==="Attack"&&p.x.technique!=="parry"&&!p.x.routine&&!p.x.charge&&attack){
   const v=playView(a);
   if(v.maximum>v.used)html+=button("attack",attack+" ("+(v.maximum-v.used)+" left)","bb-main");
  }
  return html;
 }
 const again=repeatAttack(c);
 if(again)html+='<button type="button" class="bb-repeat" data-battle-cmd="repeat" data-stamp="'+esc(again.stamp)+'" data-foe="'+esc(again.token.id)+'"><i class="fa-solid fa-rotate-right"></i> Repeat '+esc(again.label)+' &rarr; '+esc(again.token.name)+' &middot; new initiative</button>';
 html+='<div class="bb-actions">'+(attack?button("attack",attack+"  +"+a.system.combat.weaponSpeed,"bb-main"):"")+
 button("other","General Action")+(prone?button("stand","Stand Up","bb-main"):"")+button("aid","First Aid")+'</div>';
 if(routine){
  const options=monsterActions(a).filter(o=>o.x.routine&&(gm()||o.x.attackRow==null));
  if(options.length)html+='<div class="bb-spell"><select data-routine aria-label="Natural attack and initiative">'+options.map((o,i)=>'<option value="'+i+'">'+esc(o.label)+'</option>').join("")+'</select>'+button("routine","Roll initiative","bb-main")+'</div>';
 }
 if(gm()&&a.type==="npc"&&a.system.monster?.breathEnabled&&!t.transformed)html+=button("breath","Breath weapon / preview area");
 const actions=quickActions(a);
 if(a.type==="character"&&actions.includes("Charge")&&movement(a)>0)html+=button("moveAttack","Move & Attack · MV "+movement(a)/2);
 if(actions.length)html+='<div class="bb-actions bb-tactics">'+actions.map(k=>button(k,k)).join("")+'</div>';
 const bottles=a.items.filter(readyPotion);
 if(bottles.length)html+='<div class="bb-spell"><select data-potion aria-label="Available potion">'+bottles.map(i=>'<option value="'+esc(i.id)+'" '+(potion===i.id?'selected':'')+'>'+esc(i.name)+' ('+Math.floor(i.system.charges/i.system.chargeCost)+')</option>').join("")+'</select>'+button("drink","Use Potion")+'</div>';
 html+=spellPicker(spells(a),spell,level);
 return html+'<small>Declare once. Initiative includes weapon speed or casting time.</small>';
}
export function registerBattle(){
 let panel,timer;
 class Battle extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS={id:"adnd2e-battle",window:{title:"Battle Tracker",icon:"fa-solid fa-dice-d20",resizable:true},position:{width:520,height:"auto"}};
  async _renderHTML(){
   const b=game.combat,s=phase(b);
   if(!b?.started)return "<p>Start combat to use the tracker.</p>";
   const turns=visibleTurns(b,game.user),owned=turns.filter(can);
   if(!s?.open&&this.lastTurn!==b.combatant?.id&&owned.includes(b.combatant)){this.selected=b.combatant.id;this.level=0;this.spell=null}
   this.lastTurn=s?.open?null:b.combatant?.id;
   const c=owned.find(v=>v.id===this.selected)??owned.find(v=>v.actor===game.user.character)??owned.find(v=>!v.defeated&&!plan(v))??owned[0];
   this.selected=c?.id;
   const preview=new Map(s?.open?initiatives(b).map(u=>[u._id,u.initiative]):[]);
   if(s?.open)turns.sort((x,y)=>(preview.get(x.id)??Infinity)-(preview.get(y.id)??Infinity));
   const progress=readiness(turns);
   const waiting=progress.waiting.filter(can);
   this.waiting=waiting.map(v=>v.id);
   const summary=s?.open?'<div class="bb-progress"><span>'+progress.declared+' / '+progress.total+' declared</span><progress max="'+Math.max(1,progress.total)+'" value="'+progress.declared+'"></progress>'+(waiting.some(v=>v!==c)?button("waiting","Next undeclared"):"")+'</div>':"";
   const rows=turns.map(v=>{
    const own=can(v),p=plan(v),token=targetToken(v);
    const selected=token&&game.user.targets.has(token);
    const aim='<button type="button" class="bb-aim" data-aim="'+esc(v.id)+'" aria-label="Target '+esc(v.name)+'" aria-pressed="'+!!selected+'" title="Target / Shift-click to add or remove" '+(token?"":"disabled")+'><i class="fa-solid fa-crosshairs"></i></button>';
    const label=v.defeated?"Defeated":own?stance(v)||(p?(p.delayed?"Delay / ":"")+p.label+" / "+p.status:s?.open?"Waiting":"Manual"):s?.open&&v.actor&&!unable(v)?(p?"Declared":"Waiting"):"";
    const now=s&&!s.open&&v===b.combatant;
    const targetNames=own?declaredTargets(p):[];
    const count=own&&!v.defeated&&warriorText(v.actor);
    const line=targetNames.length?'<span class="bb-foe">&rarr; '+esc(targetNames.slice(0,2).join(", "))+(targetNames.length>2?" +"+(targetNames.length-2):"")+'</span>':"";
    return '<div class="bb-entry"><button type="button" data-row="'+esc(v.id)+'" class="'+(v===c?"chosen ":"")+(now?"current":"")+'" '+(now?'aria-current="step" ':"")+(own?"":"disabled")+'><b>'+esc(s?.open&&own?preview.get(v.id)??"-":v.initiative??"-")+'</b>'+hudIdentity(v)+'<small>'+(now?'<strong class="bb-turn">Active turn</strong>':'')+esc(label)+(count?"<br>"+esc(count):"")+line+'</small></button>'+aim+'</div>';
   }).join("");
   const playerBar=canEndTurn(c)?'<footer>'+button("endTurn","End Turn","bb-main")+'</footer>':"";
   const gmBar=gm()?'<footer>'+button("log","Combat Log")+button("rewards","End & Rewards")+(c?button("status","Morale / Status"):"")+(!s?button("open","Open declarations"):s.open?(!progress.declared?button("surprise","Surprise"):"")+button("monsters","Monster initiative")+button("begin","Begin turns","bb-main"):(plan(b.combatant)?.status==="pending"&&!monsterAttack(b.combatant)?button("retry","Retry current"):"")+button("next",b.turn===b.turns.length-1?"Next round":"Next turn","bb-main"))+'</footer>':"";
   return '<div class="bb-body" data-stamp="'+esc(plan(c)?.stamp)+'" data-combat="'+esc(b.id)+'" data-key="'+esc(s?.key)+'" data-turn="'+esc(b.turn)+'" data-phase="'+(s?.open?"open":"closed")+'"><header>Round '+b.round+'<span>'+(!s?"Waiting for GM":s.open?"Declarations":"Turns")+'</span></header>'+summary+'<div class="bb-list">'+rows+'</div><small>Shift-click a crosshair for multiple targets.</small>'+(c?controls(c,s,this.spell,this.potion,this.level):'<p>Waiting for a character you control.</p>')+playerBar+gmBar+'</div>';
  }
  _replaceHTML(html,content){
   const offset=content.querySelector(".bb-list")?.scrollTop||0;
   const scroll=content.querySelector(".bb-body")?.scrollTop||0;
   const prior=content.querySelector("[data-routine]")?.selectedOptions[0]?.textContent;
   const priorId=content.querySelector(".chosen")?.dataset.row;
   const priorRound=content.querySelector(".bb-body")?.dataset.key;
   content.innerHTML=html;
   const root=content.querySelector(".bb-body");
   if(!root)return;
   const list=root.querySelector(".bb-list");
   list.scrollTop=offset;
   root.scrollTop=scroll;
   const pick=root.querySelector("[data-routine]");
   if(pick&&prior&&priorId===this.selected&&priorRound===root.dataset.key){
    const option=[...pick.options].find(o=>o.textContent===prior);
    if(option)option.selected=true;
   }
   const active=list.querySelector(".current");
   const focus=active?root.dataset.combat+"/"+root.dataset.key+"/"+active.dataset.row:null;
   if(focus&&focus!==this.lastFocus)active.scrollIntoView({block:"nearest",inline:"nearest"});
   this.lastFocus=focus;
   root.addEventListener("error",event=>{
    const img=event.target;
    if(img.matches?.("img")&&img.getAttribute("src")!==fallback)img.src=fallback;
   },true);
   root.onchange=e=>{if(e.target.matches("select:not([data-routine])")){if(e.target.matches("[data-potion]"))this.potion=e.target.value;else if(e.target.matches("[data-spell-level]")){this.level=Number(e.target.value);this.spell=null}else this.spell=e.target.value;refresh()}};
   root.onclick=async e=>{
    const el=e.target.closest("button");
    if(!el||this.busy)return;
    const b=game.combat,s=phase(b),cmd=el.dataset.battleCmd;
    if(!b?.started||b.id!==root.dataset.combat||String(s?.key??"")!==root.dataset.key||String(b.turn??"")!==root.dataset.turn||!!s?.open!==(root.dataset.phase==="open"))return refresh();
    const c=b.combatants.get(el.dataset.row||this.selected);
    this.busy=true;el.disabled=true;
    try{
     if(el.dataset.aim)return toggleTarget(b.combatants.get(el.dataset.aim),e.shiftKey);
     if(cmd==="untarget"){for(const t of [...game.user.targets])t.setTarget(false,{releaseOthers:false});return}
     if(cmd==="waiting"&&s?.open){
      const ids=this.waiting.filter(id=>can(b.combatants.get(id))&&!plan(b.combatants.get(id)));
      if(ids.length){this.selected=ids[(ids.indexOf(this.selected)+1)%ids.length];this.spell=null;this.level=0}
      return;
     }
     if(gm()){
      if(cmd==="open"&&!s)return await b.update({["flags."+ns+".roundState"]:{key:foundry.utils.randomID(),open:true}});
      if(cmd==="rewards")return await endRewards(b);
      if(cmd==="log")return await showLog();
      if(cmd==="surprise"&&s?.open)return await rollSurprise(b);
      if(cmd==="monsters"&&s?.open)return await chooseGroup(b);
      if(cmd==="begin"&&s?.open)return await begin(b,resolve);
      if(cmd==="retry"&&s&&!s.open)return await execute(b,resolve);
      if(cmd==="next"&&s&&!s.open){
       if(plan(b.combatant)?.status==="pending"&&!b.combatant.defeated&&!unable(b.combatant))throw Error("Roll or clear the current action before advancing.");
       return await b.nextTurn();
      }
     }
     if(!can(c))return;
     if(el.dataset.row){this.selected=c.id;this.spell=null;this.level=0;return}
     const a=c.actor;
     if(cmd==="endTurn")return await endTurn(c);
     if(cmd==="rollMonster"&&gm()){
      if(s?.open||b.combatant!==c||!monsterAttack(c)||plan(c).stamp!==root.dataset.stamp)throw Error("Turn changed.");
      return await execute(b,resolve);
     }
     if(cmd==="rollPlan"){
      if(s?.open||b.combatant!==c||!playerAttack(c)||plan(c).stamp!==root.dataset.stamp)throw Error("Turn changed.");
      return await dispatch(a,{name:"Attack"});
     }
     if(cmd==="sheet")return a.sheet.render({force:true});
     if(cmd==="status"&&gm())return await manage(c);
     if(cmd==="delay"){if(plan(c)?.stamp!==root.dataset.stamp)throw Error("Declaration changed.");return await delay(c)}
     if(cmd==="redirect"){
      if(game.user.targets.size!==1)throw Error("Select one combatant using the crosshair.");
      const token=[...game.user.targets][0];
      if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Change attack target"},content:"<p>"+esc(c.name)+" &rarr; "+esc(token.name)+"</p><p>Keep this initiative roll"+(s.open?".":". Check the new declared target before rolling.")+"</p>",defaultYes:false,rejectClose:false}))return;
      if(game.combat!==b||phase(b)?.key!==s.key||phase(b).open!==s.open||!game.user.targets.has(token)||game.user.targets.size!==1)throw Error("Round or target changed.");
      return await changeTarget(c,root.dataset.stamp,token);
     }
     if((cmd==="clear"||cmd==="discard")&&gm()){
      if(cmd==="discard"&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Clear pending action"},content:"<p>Skip the pending action for "+esc(c.name)+"? This does not undo any effects already applied.</p>",defaultYes:false,rejectClose:false}))return;
      return await queue(async()=>{
       const p=plan(c);
       if(!gm()||game.combat!==b||phase(b)?.key!==s.key||p?.status!=="pending"||p.stamp!==root.dataset.stamp||(cmd==="clear"?!phase(b).open:phase(b).open||b.combatant!==c))throw Error("Action changed.");
       await c.update({...(phase(b).open?{initiative:null}:{}),["flags."+ns+".plan"]:null},{turnEvents:false});
      });
     }
     if(!s||c.defeated||unable(c)||s.open&&plan(c)||!s.open&&cmd!=="attack")return;
     if(cmd==="repeat"){
      const again=repeatAttack(c);
      if(!again||again.stamp!==el.dataset.stamp||again.token.id!==el.dataset.foe)throw Error("Attack or target changed. Choose again.");
      return await dispatch(a,again.request,false,again.token);
     }
     if(cmd==="breath"&&gm())return await dispatch(a,{name:"Attack",breath:true});
     if(cmd==="drink"){
      const id=root.querySelector("[data-potion]").value;
      if(!readyPotion(a.items.get(id)))throw Error("Potion no longer available.");
      return await dispatch(a,{name:"Other",potion:id});
     }
     if(["Charge","Parry","Backstab","Withdraw","Flee"].includes(cmd)){
      const request=quickRequest(a,cmd,game.user.targets),target=[...game.user.targets][0];
      if(cmd==="Backstab"&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Backstab"},content:"<p>Confirm the target is unaware and you can strike from behind.</p>",rejectClose:false}))return;
      if(cmd==="Flee"&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Flee"},content:"<p>Fleeing exposes you to free rear attacks. Continue?</p>",rejectClose:false}))return;
      if(phase(b)?.key!==s.key||!phase(b)?.open||game.combat!==b||cmd==="Backstab"&&(game.user.targets.size!==1||!game.user.targets.has(target)))throw Error("Round or target changed. Choose again.");
      return await dispatch(a,request);
     }
     if(["cast","area","quick","counter"].includes(cmd)){
      const id=root.querySelector("[data-prepared]").value;
      const selected=spells(a).find(p=>p.id===id);
      if(!selected)throw Error("Spell unavailable. Check memorization.");
      return await spellAction(a,cmd==="quick"?"cast":cmd,id,0,undefined,false,cmd==="quick"||cmd==="area"&&castingTime(id,selected.name)!=null?s.key:null);
     }
     if(cmd==="other"||cmd==="stand")return await dispatch(a,{name:"Other",stand:cmd==="stand"});
     if(cmd==="aid")return await dispatch(a,{name:"First Aid"});
     if(cmd==="attack"||cmd==="moveAttack"||cmd==="routine"){
      if(game.user.targets.size!==1)throw Error("Target one token in the tracker or on the map.");
      if(cmd==="routine"){
       const select=root.querySelector("[data-routine]");
       const chosen=monsterActions(a).filter(o=>o.x.routine)[select.selectedIndex];
       if(!chosen||chosen.label!==select.selectedOptions[0].textContent)throw Error("Attack changed. Choose again.");
       return await dispatch(a,chosen.x);
      }
      return await dispatch(a,{name:"Attack",routine:false,moveAttack:cmd==="moveAttack",mode:"",weapon:"Melee",ac:10,bonus:0,side:"auto",height:"auto",screen:""});
     }
    }catch(err){ui.notifications.warn(err.message)}
    finally{this.busy=false;refresh()}
   };
  }
 }
 function refresh(){
  clearTimeout(timer);
  timer=setTimeout(()=>{if(panel?.rendered&&!panel.busy)panel.render({force:false})},80);
 }
 function open(){if(!panel?.rendered)panel=new Battle();panel.render({force:true})}
 Hooks.on("adnd2eOpenBattle",open);
 for(const hook of ["combatTurnChange","updateCombat","createCombatant","deleteCombatant","updateCombatant","deleteCombat","updateToken","updateActor","createActiveEffect","updateActiveEffect","deleteActiveEffect","updateItem","createItem","deleteItem","targetToken","canvasReady","sightRefresh","deleteToken"])Hooks.on(hook,refresh);
 autoBattle(open);
 listenEndTurn();
 listenDelay();
 listenRedirect();
 game.keybindings.register(ns,"battle",{name:"Battle Tracker",editable:[{key:"KeyB",modifiers:["Shift"]}],restricted:false,repeat:false,precedence:CONST.KEYBINDING_PRECEDENCE.PRIORITY,onDown:()=>{
  if(!game.ready||document.activeElement?.matches("input,textarea,select,[contenteditable=true]"))return false;
  if(panel?.rendered)panel.close();else open();
  return true;
 }});
}

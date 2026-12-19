import {checkKill,planMeteors} from "./ninth-circle.mjs";
import {wizardSymbols,eighthChoices,prepareEighth,mazeDie,blindGroup,sertenBonus} from "./eighth-circle.mjs";
import {prepareSeventh,prismRay} from "./seventh-circle.mjs";
import {inSilence} from "./casting.mjs";
import {prepareSixth,deathPlan} from "./sixth-circle.mjs";
import {prepareFifth,arrival,cloudBand} from "./fifth-circle.mjs";
import {fourthEffect,confusionAction} from "./fourth-circle.mjs";
import {fireBonus} from "./third-circle.mjs";
import {checkSecond,secondTarget,choices,strengthDie,warded,pulseDice} from "./second-circle.mjs";
import {firstRule,checkFirst,colorResult,needsFirstSave} from "./first-circle.mjs";
import {logEvent} from "./combat-log.mjs";
import {resolveOdor} from "./raven-encounters.mjs";
import {protectedBy} from "./gear-wards.mjs";
import {wearEnabled} from "./durability.mjs";
import {chooseStudy,prepareStudy,resolveStudy,selectCurse,resolveCurse} from "./magic-items.mjs";
import {fireWard} from "./potions.mjs";
import {scrollSpell,readSpell,readingBlock} from "./scrolls.mjs";
import {deviceDamage} from "./devices.mjs";
import {mountAction} from "./mounts.mjs";
import {waterBlock,submerged,conductive} from "./underwater.mjs";
import {checkWaterTarget} from "./battlefield.mjs";
import {eligibleDrain,drainLevel,restorationPlan,restoreLevel} from "./energy.mjs";
import {applyIllness,slowPoison,cureHidden,hiddenDisease} from "./afflictions.mjs";
import {resolveRaven} from "./ravenloft.mjs";
import {environmentAction,environmentRound} from "./environment.mjs";
import {summonKind,planCompanion,createCompanions,routineAllowed} from "./companions.mjs";
import {regeneratingDeath} from "./monster-auto.mjs";
import {trackSummon} from "./history.mjs";
import {resolveTurning,holyWater,flask} from "./turning.mjs";
import {deal} from "./damage.mjs";
import {aimBreath,resolveBreath,breathDamage,monsterRound,morale,strikeEffect,applyStrike} from "./monster-auto.mjs";
import {castingBlock,requirements,checkCasting,breakFocus,startCast,managedGrant,dispel,dispelTarget,pendingCast} from "./casting.mjs";
import {resolveSpecial,dualMods} from "./maneuvers.mjs";
import {treatMagic,setBleeding} from "./treatment.mjs";
import {caption,preview} from "./injuries.mjs";
import {relocate} from "./load.mjs";
import {publishSaves,registerSaves} from "./area-saves.mjs";
import {areaTargets,areaShapes,compileRule,configureRule,ruleFor,stunDice} from "./automation.mjs";
import {sequence,routineChoice} from "./monster.mjs";
import {findMember,unable,movement,plan} from "./tactics.mjs";
import {conditions,conditionRows,visual,matches,immobile,afraid,immune,afflict,validateCondition} from "./conditions.mjs";
import {classLevel} from "./core.mjs";
import {intelligence,wisdom,defense,dexterity,regenerate,score as stat} from "./abilities.mjs";
import {checkAid,firstAid,aidAction,bleedRound,isDead,reconcileHP} from "./dying.mjs";
import {markDeath,revivals,lifeView,lifeAction,planRevival,revive} from "./revival.mjs";
import {castDefense,defenseView,shielded,magicImpact,imageTarget} from "./defenses.mjs";
import {attackRequest,prepare,route,interrupt,register} from "./declarations.mjs";
import {tracked,includeActor,queue} from "./history.mjs";
import {attack} from "./attack.mjs";
import {shockChance} from "./spells.mjs";
import {areas,attackLimit,holdPenalty} from "./spells.mjs";
import {family} from "./core.mjs";
import {immunityReason,resisted,unaffected} from "./resistance.mjs";
import {innate,specialist,features} from "./traits.mjs";
const ns="adnd2e-native";
const esc=s=>foundry.utils.escapeHTML(String(s));
const has=(a,c)=>a.system.identity.className.split("/").includes(c);
const level=a=>a.system.identity.level;

const active=(a,key)=>a.effects.find(e=>e.active&&e.getFlag(ns,"kind")===key);
const say=(a,text,whisper)=>ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:esc(text),...(whisper?{whisper}: {})});
async function dice(a,formula,label){
 const r=await new Roll(formula).evaluate();
 await r.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:esc(label)});
 return r.total;
}
const add=(key,value,type="add")=>({key:"system."+key,type,value:String(value)});
const override=(key,v)=>({key,type:"override",value:String(v)});
function effectTimer(rounds){
 const start=foundry.documents.ActiveEffect.implementation.getEffectStart();
 const duration=rounds?{units:start.combat?"rounds":"seconds",value:start.combat?rounds:rounds*60,expiry:null,expired:false}:{value:null,expiry:null,expired:false};
 return {duration,start};
}
async function grant(a,b,kind,name,changes=[],rounds=0,icon="icons/svg/aura.svg",statuses=[],extra={}){
 const current=active(b,kind);
 const {duration,start}=effectTimer(rounds);
 const data={name,img:icon,transfer:false,origin:a.uuid,flags:{[ns]:{kind,spellCast:null,potion:null,...extra}},system:{changes},start,duration,statuses:statuses.filter(id=>CONFIG.statusEffects.some(s=>s.id===id)),...visual(kind)};
 if(current)return current.update(data);
 return (await b.createEmbeddedDocuments("ActiveEffect",[data]))[0];
}
async function clear(b,kind){
 const ids=b.effects.filter(e=>e.getFlag(ns,"kind")===kind).map(e=>e.id);
 if(ids.length)await b.deleteEmbeddedDocuments("ActiveEffect",ids);
}
function requireThat(ok,msg){if(!ok)throw Error(msg)}
const visibleToken=a=>a.token?.object??canvas.tokens?.controlled.find(t=>t.actor===a)??a.getActiveTokens()[0];
const distance=(a,b)=>a&&b?canvas.grid.measurePath([a.center,b.center]).distance:Infinity;
function affected(a,id){return a.effects.filter(e=>matches(e,id))}
async function remove(b,id){
 const ids=affected(b,id).map(e=>e.id);
 if(ids.length)await b.deleteEmbeddedDocuments("ActiveEffect",ids);
 return ids.length;
}
export function blocked(a){
 return a.type==="npc"&&isDead(a)||unable(findMember(a))||a.system.training.bedDays>0||immobile(a)||afraid(a);
}
const monsterApi=()=>({trim:trimSpells,kill:b=>markDeath(b,grant),save,stats:saveStats,grant,say,dice,adjust,interrupt,isDead,score:stat});
export async function monsterControl(a,cmd){
 requireThat(a.type==="npc"&&game.user===game.users.activeGM,"Active GM only.");
 return tracked(a,[],cmd,()=>cmd==="rally"?a.update({"system.monster.rout":""}):morale(a,monsterApi()));
}
export async function opportunityAttack(a,target,at){
 requireThat(!blocked(a),"Unable to react.");
 const rows=a.system.training.transformed||worn(a,"weapon")?[null]:sequence(a);
 for(const row of rows){
  if(target.actor.system.resources.hitPoints.value<=0)break;
  const x={name:"Attack",extra:true,weapon:"Melee",ac:10,mode:"",bonus:row?.bonus??0,damageRoll:row?.damage,criticalKind:row?.criticalKind,criticalSize:row?.criticalSize};
  await attack(a,x,[target],playView(a),adjust,row?.name??"",injurySave,async()=>{
   await strikeEffect(a,target.actor,row,monsterApi());
  },{label:"Attack of opportunity",at});
 }
}
const environmentApi=()=>({grant,adjust,dice,say,blocked,isDead,markDeath});
export const handleMount=(a,cmd,v)=>mountAction(a,cmd,v,environmentApi());
export const handleEnvironment=(a,cmd,v)=>environmentAction(a,cmd,v,environmentApi());
// An actor carries the phase of fractional attack rates across encounters.
// 12 rounds cover half, third and quarter rates including Slow.
const isWarrior=a=>a?.type==="character"&&a.system.identity?.className&&["Fighter","Paladin","Ranger"].some(k=>has(a,k));
function attackOffset(t,id){
 return ((t.aprOffset||0)+(t.aprCombat===id?0:t.aprRound||0))%12;
}
export function rememberAttackRound(combat,change){
 if(!combat.started||game.user!==game.users?.activeGM||!Number.isInteger(change.round)||change.round<1)return;
 const round=change.round,id=combat.id;
 const actors=new Set(Array.from(combat.combatants,c=>c.actor).filter(isWarrior));
 return queue(async()=>{
  for(const a of actors){
   const t=a.system.training;
   if(t.aprCombat===id&&t.aprRound===round)continue;
   await a.update({"system.training.aprCombat":id,"system.training.aprRound":round,"system.training.aprOffset":attackOffset(t,id)});
  }
 });
}
export function registerBleeding(){
 // External token-bar edits bypass the normal damage and sheet handlers.
 Hooks.on("updateActor",(a,patch)=>{
  if(game.user!==game.users?.activeGM||a.type!=="npc"||a.system.resources.hitPoints.value>0||
    (patch.system?.resources?.hitPoints?.value??patch["system.resources.hitPoints.value"])==null)return;
  return queue(()=>reconcileHP(a,0,grant,markDeath)).catch(e=>ui.notifications.warn(e.message));
 });
 Hooks.on("updateCombat",(b,change)=>rememberAttackRound(b,change)?.catch(e=>ui.notifications.warn(e.message)));
 Hooks.on("createCombatant",c=>{
  const b=c.parent;
  if(b===game.combat&&isWarrior(c.actor))return rememberAttackRound(b,{round:b.round})?.catch(e=>ui.notifications.warn(e.message));
 });
 Hooks.on("updateCombat",(combat,change,options)=>bleedRound(combat,change,options,grant,markDeath).then(()=>tickInjuries(combat,change,options)).then(()=>environmentRound(combat,change,options,environmentApi())).then(()=>monsterRound(combat,change,options,monsterApi())).catch(e=>ui.notifications.warn(e.message)));
}
export function setSheetHP(a,value){
 requireThat(Number.isSafeInteger(value),"Enter whole HP.");
 return tracked(a,[],"Edit HP",async()=>{
  const old=a.system.resources.hitPoints.value;
  requireThat(!isDead(a)||value<=0,"Use revival for a dead character.");
  await a.update({"system.resources.hitPoints.value":value});
  await reconcileHP(a,old,grant,markDeath);
  if(value<old){await interrupt(a);await breakFocus(a,"Concentration broken by damage");await remove(a,"sleep")}
 });
}
export async function adjust(a,b,amount,source=""){
 if(active(b,"Temporal Stasis")||active(b,"Imprisonment"))return say(a,b.name+" - suspended animation, HP unchanged.");
 const returning=source==="regen"&&amount>0&&regeneratingDeath(b);
 if(amount>0&&isDead(b)&&!returning)return say(a,b.name+" - cannot heal the dead");
 const hp=b.system.resources.hitPoints;
 requireThat(hp.max>0,"Set maximum HP on "+b.name);
 let absorbed=0;
 for(const sourceName of ["Tenser's Transformation","Vampiric Touch","Emotion","Aid"]){
  const aid=active(b,sourceName);
  const spent=Math.min(Math.max(0,-amount),aid?.getFlag(ns,"temporary")||0);
  if(spent){
   await aid.setFlag(ns,"temporary",aid.getFlag(ns,"temporary")-spent);
   await say(a,b.name+" - "+sourceName+" absorbed "+spent);
   amount+=spent;
   absorbed+=spent;
  }
 }
 if(amount<0&&active(b,"Tenser's Transformation"))amount*=2;
 const delta=amount>0?Math.max(0,Math.min(hp.max-hp.value,amount)):amount;
 const previous=hp.value;
 const patch={"system.resources.hitPoints.value":previous+delta};
 const m=b.system.monster;
 if(m?.trollRegen&&delta){
  if(previous+delta>=hp.max){
   patch["system.monster.woundedCombat"]="";
   patch["system.monster.woundedRound"]=0;
  }else if(delta<0&&game.combat?.started&&(previous>=hp.max||m.woundedCombat!==game.combat.id)){
   patch["system.monster.woundedCombat"]=game.combat.id;
   patch["system.monster.woundedRound"]=game.combat.round;
  }
 }
 const holy=b.system.monster?.holyLoss||0;
 const loss=b.system.training.exposureLoss||0;
 const excluded=typeof source==="number"?source:0;
 if(excluded&&delta<0)patch["system.training.exposureLoss"]=Math.max(0,Math.min(hp.max-previous-holy,loss))+Math.min(-delta,excluded);
 if(loss&&delta>0&&source!=="regen")patch["system.training.exposureLoss"]=Math.max(0,loss-Math.max(0,delta-holy));
 if(b.system.monster&&source==="holy")patch["system.monster.holyLoss"]=Math.max(0,Math.min(hp.max-previous,holy)-delta);
 if(holy&&delta>0&&source!=="regen")patch["system.monster.holyLoss"]=Math.max(0,holy-delta);
 await b.update(patch);
 if(returning&&b.system.resources.hitPoints.value>0){
  await b.deleteEmbeddedDocuments("ActiveEffect",[returning.id]);
  for(const c of game.combat?.combatants??[]){
   if(c.actor?.uuid===b.uuid&&c.defeated)await c.update({defeated:false},{turnEvents:false});
  }
 }
 const armor=active(b,"Armor");
 if(delta<0&&armor&&Number.isFinite(armor.getFlag(ns,"remaining"))){
  const left=armor.getFlag(ns,"remaining")+delta;
  if(left<0){await clear(b,"Armor");await say(b,"Armor - damage limit exceeded. Spell ended.")}
  else await armor.setFlag(ns,"remaining",left);
 }
 if(absorbed||previous!==b.system.resources.hitPoints.value)logEvent(a,b,{kind:"hp",uuid:b.uuid,delta:b.system.resources.hitPoints.value-previous,absorbed});
 if(delta)await reconcileHP(b,previous,grant,markDeath);
 if(delta<0||absorbed){await interrupt(b);await breakFocus(b,"Concentration broken by damage");await remove(b,"sleep");if(active(b,"Hypnotic Pattern"))await clear(b,"Hypnotic Pattern")}
 await say(a,b.name+" · HP "+(delta>=0?"+":"")+delta);
}
const cures={"Cure Light Wounds":"1d8","Cure Serious Wounds":"2d8+1","Cure Critical Wounds":"3d8+3","Heal":null};
const single=["Energy Drain","Restoration","Slow Poison","Remove Curse","Silence, 15' Radius","Power Word, Stun",...revivals,"Protection From Normal Missiles","Stoneskin","Aid","Deafness","Cure Blindness or Deafness","Charm Person","Charm Monster","Charm Person or Mammal","Cure Disease","Neutralize Poison","Remove Paralysis","Remove Fear","Blindness","Invisibility","Faerie Fire","Know Alignment","Enlarge","Blur" ,"Infravision","Fly","Lay on Hands","Detect evil intent","Animal empathy","Cure disease (weekly)","Awaken"];
const multi=["Dispel Magic","Holy water","Glitterdust","Hold Monster","Fear",...Object.keys(areas),"Haste","Slow","Turn undead","Sleep","Magic Missile","Bless","Prayer","Chant","Hold Person","Inspire attacks","Inspire saves","Inspire morale"];
const self=["Identify","Mirror Image","Shield","Detect Magic","Dancing Lights","Countersong","Protection From Evil"];
const fixed=new Set([...Object.keys(cures),...single,...multi,...self]);
export const automatic=name=>fixed.has(name);
export function spellAim(name){
 if(self.includes(name))return name==="Identify"?"Inventory":"Self";
 if(multi.includes(name))return "Targets";
 return fixed.has(name)?"One target":"";
}
const powerClass={"Lay on Hands":"Paladin","Cure disease (weekly)":"Paladin","Detect evil intent":"Paladin","Animal empathy":"Ranger","Countersong":"Bard","Inspire attacks":"Bard","Inspire saves":"Bard","Inspire morale":"Bard"};
export const sourceSpell=(a,kind)=>kind==="ranger"?Math.max(1,Math.min(9,classLevel(a,"Ranger")-7)):
 kind==="priest"&&has(a,"Paladin")?Math.max(1,Math.min(9,classLevel(a,"Paladin")-8)):
 classLevel(a,kind==="wizard"&&has(a,"Bard")?"Bard":kind);
function hd(b){return b.system.training.hd||level(b)}
function undead(b){return b.system.training.creature==="Undead"}
import {trainingFor} from "./proficiencies.mjs";
import {worn} from "./items.mjs";
export function attackSchedule(a,projectile=false){
 const t=a.system.training;
 const warrior=["Fighter","Paladin","Ranger"].some(k=>has(a,k));
 const base=classLevel(a,"warrior")>=13?4:classLevel(a,"warrior")>=7?3:2;
 const attacks=warrior?base:2;
 const round=game.combat?.round||1;
 const key=game.combat?.id+"."+round;
 const speed=active(a,"Haste")?2:active(a,"Slow")?0.5:1;
 const item=t.transformed?null:worn(a,"weapon"),w=item?.system;
 const training=trainingFor(a,item,projectile);
 const rate=w?.ranges&&(projectile||w.category!=="Melee")?({"1/3":2/3,"1/2":1,"1":2,"2":4,"3":6})[w.ranges.split(" ")[0]]:null;
 const routine=a.type==="npc"&&plan(findMember(a))?.x;
 const strikes=routine?.routine?routineChoice(a,routine).strikes.length:0;
 const half=strikes?2*strikes:t.transformed?2*t.formAttacks:training.rate??rate??attacks;
 const phase=isWarrior(a)&&game.combat?.started?attackOffset(t,game.combat.id):0;
 const maximum=attackLimit(half,round+phase,speed);
 const used=key===t.round?t.strikes:0;
 const remaining=Math.max(0,maximum-used);
 const attackText=maximum+" attack"+(maximum===1?"":"s")+" this round · "+remaining+" left";
 return {maximum,used,key,training,warrior,remaining,attackText};
}
export function warriorText(a){
 if(!isWarrior(a)||!game.combat?.started)return "";
 return attackSchedule(a,!!plan(findMember(a))?.x?.projectile).attackText;
}
export function playView(a,projectile=!!plan(findMember(a))?.x?.projectile){
 const t=a.system.training;
 const weekly=Math.max(0,Math.ceil(classLevel(a,"Paladin")/5)-t.weekly);
 const schedule=attackSchedule(a,projectile);
 const race=family(a.system.identity.race);
 return {chargeMV:movement(a,"Charge"),withdrawMV:movement(a,"Withdraw"),fleeMV:movement(a,"Flee"),life:lifeView(a),...defenseView(a),temporary:["Aid","Vampiric Touch"].reduce((n,k)=>n+(active(a,k)?.getFlag(ns,"temporary")||0),0),weekly,...schedule,combat:game.combat?.started,gm:game.user.isGM,
  form:active(a,"shape")?.name,paladin:has(a,"Paladin"),quiet:["Elf","Halfling"].includes(race),
  canShape:has(a,"Druid")&&classLevel(a,"Druid")>=7,seeMagic:!!active(a,"Detect Magic"),psion:has(a,"Psionicist"),
  countersong:!!active(a,"Countersong"),diseased:!!affected(a,"disease").length,
  sleeping:!!affected(a,"sleep").length,shapeOptions:game.actors.filter(b=>b.type==="npc"&&b.testUserPermission(game.user,"OBSERVER")&&["Bird","Mammal","Reptile"].includes(b.system.training.creature)).map(b=>({id:b.id,name:b.name,group:b.system.training.creature}))};
}
export function conditionAction(a,opts){
 requireThat(game.user.isGM,"GM only.");
 if(opts.remove)return tracked(a,[],"Remove condition",async()=>{
  requireThat(conditionRows(a).some(row=>row.id===opts.remove),"Condition no longer active.");
  await a.deleteEmbeddedDocuments("ActiveEffect",[opts.remove]);
 });
 if(a.hasPlayerOwner&&saveStats&&opts.mode!=="none")return groupCondition([a],{...opts,operation:"apply"});
 return tracked(a,[],conditions[opts.key]?.[0]??"Condition",()=>afflict(a,opts,{saving:save,grant,say,dice,adjust}));
}
export async function actionLocal(a,cmd,arg,root,saving){
 if(["aid","bleed"].includes(cmd))return aidAction(a,cmd,grant,markDeath);
 if(["markDeath","bedDay"].includes(cmd))return lifeAction(a,cmd,grant);
 const data=playView(a),t=a.system.training;
 const get=k=>root.querySelector('[data-play="'+k+'"]')?.value;
 if(cmd==="regenerate"){
  requireThat(game.user.isGM&&!data.life.dead,"Requires a GM and a living actor.");
  const turns=Number(get("regenTurns")),excluded=Number(get("regenSkip"));
  return tracked(a,[],"Regeneration",async()=>{
   const hp=a.system.resources.hitPoints;
   const heal=Math.min(regenerate(a,turns,excluded),hp.max-hp.value-(a.system.monster?.holyLoss||0)-(a.system.training.exposureLoss||0));
   requireThat(heal>0,"No eligible damage.");
   return adjust(a,a,heal,"regen");
  });
 }
 if(cmd==="damage"){
  const amount=Number(get("damage"));
  requireThat(Number.isSafeInteger(amount)&&amount>0,"Enter positive damage.");
  return tracked(a,[],"Apply damage",()=>deal(a,a,amount,get("damageType"),adjust));
 }
 if(cmd==="learnCheck"){
  const chance=intelligence(stat(a,"intelligence")).learn+(specialist(a)?Number(get("schoolBonus")):0);
  const target=Math.max(0,Math.min(100,chance));
  const result=await dice(a,"1d100","Learn spell ≤ "+target);
  return say(a,result<=target?"Can learn · add to spellbook":"Failed to learn");
 }

 if(cmd==="revert")return clear(a,"shape");
 if(cmd==="shape"){
  const animal=game.actors.get(get("form"));
  const type=animal?.system.training.creature;
  requireThat(data.canShape&&data.shapeOptions.some(s=>s.id===animal?.id),"Choose a visible animal NPC with species Bird, Mammal or Reptile.");
  requireThat(!t.used.includes(type),"This form type has already been used today.");
  const hp=a.system.resources.hitPoints;
  requireThat(hp.max>0,"Set maximum HP first.");
  const percent=await dice(a,"1d6 * 10","Shapechange · % of missing HP");
  const heal=Math.floor(Math.max(0,hp.max-hp.value)*percent/100);
  const changes=[add("training.transformed",true,"override"),add("combat.armorClass",animal.system.combat.armorClass,"override"),add("resources.movement",animal.system.resources.movement,"override"),override("token.texture.src",animal.prototypeToken.texture.src||animal.img),override("token.name",animal.name),add("training.formAttacks",animal.system.training.formAttacks,"override"),add("training.formDamage",animal.system.training.formDamage,"override")];
  await grant(a,a,"shape","Shapechange · "+animal.name,changes,0,animal.img);
  await a.update({"system.training.used":[...t.used,type],"system.resources.hitPoints.value":hp.value+heal});
  return say(a,animal.name+" · +"+heal+" HP");
 }
 if(cmd==="formDamage"){
  requireThat(data.form&&/^[1-9]\d?d[1-9]\d?([+-]\d{1,2})?$/.test(t.formDamage),"Enter a damage roll such as 1d6 on the animal.");
  return dice(a,t.formDamage,data.form);
 }
 if(cmd==="disease"){
  requireThat(game.user.isGM,"GM only.");
  if(has(a,"Paladin")||protectedBy(a,"disease"))return say(a,"Disease immunity");
  return grant(a,a,"disease","Disease",[],0,"icons/svg/biohazard.svg");
 }
 if(cmd==="encounter"&&game.user.isGM)return a.update({"system.training.song":""});
 if(cmd==="week"&&game.user.isGM)return a.update({"system.training.weekly":0});
 if(cmd==="recover"){
  const hrs=Number(get("hours")),rate=Number(get("rate"));
  requireThat(data.psion&&Number.isInteger(hrs)&&hrs>0&&[3,6,12].includes(rate),"Select recovery rate and hours.");
  const recovered=Math.min(t.spentPSP,hrs*rate);
  await a.update({"system.training.spentPSP":t.spentPSP-recovered});
  return say(a,"Recovered "+recovered+" PSP");
 }
 if(cmd==="tracking"&&has(a,"Ranger")){
  const n=stat(a,"wisdom")+Math.floor(classLevel(a,"Ranger")/3)+Number(get("terrain"));
  const r=await dice(a,"1d20","Tracking ≤ "+n);
  return say(a,r<=n&&r!==20?"Trail found":"Trail lost");
 }
 if(cmd==="surprise"){
  const penalty=data.quiet?Number(get("approach")):0;
  const foe=Array.from(game.user.targets)[0]?.actor;
  const r=await dice(a,"1d10 - "+penalty+" + ("+(foe?dexterity(stat(foe,"dexterity")).reaction:0)+")","Opponent surprise");
  return say(a,r<=3?"Surprised":"Not surprised");
 }
 if(cmd==="morale"){
  if(a.type==="npc")return monsterControl(a,"morale");
  const roll=await dice(a,"2d10","Morale ≤ "+t.morale);
  return say(a,roll<=t.morale?"Holds":"Fails morale");
 }
 if(cmd==="poison"){
  if(has(a,"Druid")&&classLevel(a,"Druid")>=16&&arg==="natural"||a.system.identity.race==="Duergar"&&arg==="magical")return say(a,"Immune to this poison");
  const opts={key:"poisoned",mode:"auto",source:arg,rounds:0,bonus:0,fail:"0",success:"0"};
  return tracked(a,[],"Poison",()=>afflict(a,opts,{saving,grant,say,dice,adjust}));
 }
}

const running=new Set();
let lookup,save,saveStats,trimSpells;
export const illnessSave=(a,key,mod)=>saveStats(a,key,mod);
export function connect(getPrepared,saving,stats,trim){trimSpells=trim;lookup=getPrepared;save=saving;saveStats=stats}
function identify(a,x){
 if(x.scroll)return scrollSpell(a,x);
 if(x.name==="First Aid"&&!x.id&&!x.innate)return {name:x.name};
 if(x.name==="Other"&&!x.id&&!x.innate)return {name:"Other"};
 if(x.name==="Attack"&&!x.id&&!x.innate)return {name:"Attack"};
 if(x.name==="Holy water"&&!x.id){
  requireThat(flask(a.items.get(x.flask)),"Carry a flask of holy water.");
  return {name:x.name};
 }
 if(x.name==="Turn undead"&&!x.id){
  const rows=features(a).turning;
  requireThat(rows.length&&(x.row==="auto"||rows.some(r=>String(r.index)===String(x.row))),"Unavailable turning category.");
  return {name:x.name,turn:x.row==="auto"?{name:"Automatic"}:rows[x.row],rows};
 }
 if(x.id){
  const spell=lookup(a,x.id);
  requireThat(spell,"Spell is not memorized or preparation is still open.");
  return {...spell,cost:"spell",rank:sourceSpell(a,spell.kind)};
 }
 if(x.innate){
  requireThat(innate(a).includes(x.name),"Innate power unavailable.");
  return {name:x.name,cost:"power:"+x.name,rank:level(a)};
 }
 requireThat(x.name==="Awaken"||Object.hasOwn(powerClass,x.name)&&has(a,powerClass[x.name]),"Class ability unavailable.");
 return {name:x.name,rank:classLevel(a,powerClass[x.name]),cost:x.name==="Lay on Hands"?"hands":null};
}
export async function dispatch(a,x,area=false,attackTarget=null){
 const request=attackRequest(a,x);
 if(request){
  const tokens=request.locked?[]:Array.from(game.user.targets);
  requireThat(tokens.length<=1&&tokens.every(t=>t.actor),"Select at most one target.");
  if(game.user===game.users.activeGM)return route(a,request,tokens,"Attack",game.user.id,resolve);
  return ChatMessage.create({speaker:{...ChatMessage.getSpeaker({actor:a}),scene:canvas.scene.id},content:esc("Roll declared attack - "+a.name),whisper:[game.users.activeGM.id,game.user.id],flags:{[ns]:{play:{...request,targets:tokens.map(t=>t.id)}}}});
 }
 const action=identify(a,x);
 if(x.scroll){
  const reason=readingBlock(a)||castingBlock(a,{components:"V"},action.name);
  requireThat(!reason,reason);
 }else if(x.id)checkCasting(a,action.name,action.kind,x.id);
 if(action.name==="Identify"){
  const study=await chooseStudy(a,action.rank);
  if(!study)return;
  x={...x,study};
 }
 const previewArea=area||conductive(a,action.name);
 if(previewArea&&submerged(a))checkWaterTarget(a,Array.from(game.user.targets)[0]);
 const targets=x.breath?await aimBreath(a):previewArea?await areaTargets(a,action.name,action.rank):attackTarget&&action.name==="Attack"?[attackTarget]:Array.from(game.user.targets);
 if(!targets)return;
 if(action.name==="Cure Blindness or Deafness"){
  const condition=await foundry.applications.api.DialogV2.prompt({
   window:{title:action.name},content:'<select name="condition"><option value="blind">Blindness</option><option value="deaf">Deafness</option></select>',
   ok:{label:"Choose",callback:(_,btn)=>btn.form.elements.condition.value},rejectClose:false});
  if(!condition)return;
  x={...x,condition};
 }
 const personal=ruleFor(x.id)?.scope==="self"||!!(x.id&&summonKind(action.name)&&!ruleFor(x.id))||self.includes(action.name)||x.innate&&["Enlarge","Invisibility","Blur","Change Self","Levitate"].includes(action.name);
 const tokens=personal||action.name==="Other"||x.retreat||x.technique==="parry"?[]:targets;
 const scene=canvas.scene;
 checkFirst(ruleFor(x.id),tokens.length,action.rank);
 const modes=ruleFor(x.id)?.second&&(ruleFor(x.id).wizardSymbol?wizardSymbols:eighthChoices[action.name]??choices[action.name]);
 if(modes){
  const selection=await foundry.applications.api.DialogV2.prompt({
   window:{title:action.name},content:'<select name="variant">'+modes.map(m=>'<option>'+esc(m)+'</option>').join("")+'</select>',
   ok:{label:"Choose",callback:(_,btn)=>btn.form.elements.variant.value},rejectClose:false});
  if(!selection)return;
  x={...x,variant:selection};
 }
 if(action.name==="First Aid")checkAid(a,tokens);
 if(tokens.some(t=>!t.actor))throw Error("Select tokens with actors.");
 if(!personal&&fixed.has(action.name)&&!tokens.length)throw Error("Select a target first.");
 if(!personal&&!multi.includes(action.name)&&fixed.has(action.name)&&tokens.length>1)throw Error("Select exactly one target.");
 x=await prepare(a,x,action.name);
 if(!x)return;
 const needsGM=x.id&&(["Identify","Dispel Magic","Remove Curse","Energy Drain","Restoration",...revivals].includes(action.name)||summonKind(action.name)||Object.hasOwn(areas,action.name)&&!areas[action.name].noSave||["Glitterdust","Hold Monster","Hold Person","Fear","Slow"].includes(action.name));
 const remote=!!x.scroll&&game.user!==game.users.activeGM||!game.user.isGM&&(needsGM||action.name==="Attack"&&wearEnabled()||x.declare||x.turnKey||(game.users.activeGM&&scene&&(x.id||action.name==="Attack"))||action.name==="Holy water"||action.name==="Turn undead"||tokens.some(t=>!t.actor.isOwner)||(!fixed.has(action.name)&&action.name!=="Attack")||["Detect evil intent","Know Alignment"].includes(action.name));
 if(remote){
  requireThat(game.users.activeGM&&scene,"An active GM and scene are required.");
  return ChatMessage.create({speaker:{...ChatMessage.getSpeaker({actor:a}),scene:scene.id},content:esc("Action · "+action.name+" → "+(tokens.map(t=>t.name).join(", ")||a.name)),whisper:[game.users.activeGM.id,game.user.id],flags:{[ns]:{play:{...x,targets:tokens.map(t=>t.id)}}}});
 }
 return route(a,x,tokens,action.name,game.user.id,resolve,warriorText);
}
Hooks.on("createChatMessage",async (msg,options,userId)=>{
 if(game.user!==game.users.activeGM||msg.author?.id!==userId)return;
 const x=msg.getFlag(ns,"play");
 if(!x||!Array.isArray(x.targets)||x.targets.length>100||!msg.author?.active)return;
 const scene=game.scenes.get(msg.speaker.scene);
 const a=ChatMessage.getSpeakerActor(msg.speaker);
 if(!scene||scene.id!==msg.author.viewedScene||!a||!a.testUserPermission(msg.author,"OWNER"))return;
 const targets=[...new Set(x.targets)].map(id=>scene.tokens.get(id));
 if(targets.some(t=>!t?.actor||t.hidden))return;
 try{
  const {name,turn}=identify(a,x);
  if(x.id&&x.innate)throw Error("Invalid spell source.");
  if(self.includes(name)&&targets.length)throw Error("This spell targets its caster.");
  if(name==="Holy water"||name==="First Aid"||name==="Other"||name==="Attack"||x.id&&!(name==="Dispel Magic"&&targets.length>1)&&(summonKind(name)||fixed.has(name)||ruleFor(x.id))&&!["Know Alignment","Detect Magic"].includes(name)){
   return await route(a,x,targets.map(t=>t.object??t),name,msg.author.id,resolve,warriorText);
  }
  const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Resolve action"},content:"<p>"+esc(a.name+" · "+name+(name==="Cure Blindness or Deafness"?" · "+x.condition:"")+(turn?" · "+turn.name:""))+"</p><p>"+esc(targets.map(t=>t.name).join(", ")||a.name)+"</p><p>Apply this action and spend its use?</p>",rejectClose:false});
  requireThat(ok,"Action declined");
  await route(a,x,targets.map(t=>t.object??t),name,msg.author.id,resolve,warriorText);
 }catch(e){await say(a,"Action · "+e.message,[game.user.id,msg.author.id])}
});
register(dispatch,resolve,warriorText);
export async function resolve(a,x,tokens,author=game.user.id){
 requireThat(!running.has(a.uuid),"Action already in progress.");
 running.add(a.uuid);
 try{
 const action=identify(a,x),{name,rank,cost}=action,t=a.system.training;
 requireThat(!blocked(a),"Unable to act.");
 if(name!=="Other")requireThat(!a.effects.some(e=>e.active&&injuryFlag(e)?.noAttack),"Critical injury prevents combat actions.");
 if(name==="First Aid")return await firstAid(a,tokens,grant);
 const declared=plan(findMember(a))?.x?.technique;
 if(declared==="parry"&&x.technique!=="parry")throw Error("Parrying this round.");
 if(name==="Attack"&&declared==="dual"&&x.technique!=="dual")x={...x,bonus:x.bonus+dualMods(a)[0]};
 if(name==="Attack"&&x.technique){
  const schedule=playView(a,x.technique==="called"&&x.projectile);
  return await resolveSpecial(a,x,tokens,schedule,{grant,adjust,dice,say,hit:(input,item,label,location)=>attack(a,input,tokens,schedule,adjust,"",injurySave,null,{item,label,location})});
 }
 if(name==="Attack"&&x.pursuit)requireThat(game.users.get(author)?.isGM,"GM only.");
 if(name==="Attack"&&x.breath){
  requireThat(game.user.id===author&&game.user.isGM&&!x.routine,"GM only.");
  const victims=[...new Map(tokens.map(t=>[t.actor.uuid,t.actor])).values()];
  return await resolveBreath(a,victims,playView(a),monsterApi());
 }
 if(name==="Attack"&&x.routine){
   requireThat(routineAllowed(a,author)&&tokens.length===1&&tokens[0].actor.uuid!==a.uuid,"GM: target one opponent.");
   const strikes=routineChoice(a,x).strikes,schedule=playView(a);
   requireThat(!schedule.combat||!schedule.used,"An attack has already been used this round.");
   const speed=active(a,"Haste")?2:active(a,"Slow")?0.5:1;
   const limit=attackLimit(strikes.length*2,game.combat?.round||1,speed);
   requireThat(limit>0,"No attacks available this round.");
   for(let i=0;i<limit;i++){
    if(isDead(tokens[0].actor))break;
    const row=strikes[i%strikes.length];
    const hit={name:"Attack",weapon:"Melee",ac:10,bonus:row.bonus,mode:"",damageRoll:row.damage,criticalKind:row.criticalKind,criticalSize:row.criticalSize};
    await attack(a,hit,tokens,{...schedule,maximum:limit,used:i},adjust,row.name,injurySave,async()=>{
    await strikeEffect(a,tokens[0].actor,row,monsterApi());
    });
   }
   if(schedule.combat&&schedule.maximum>limit)await a.update({"system.training.strikes":schedule.maximum});
   return;
  }
  if(name==="Attack")return await attack(a,x,tokens,playView(a,x.projectile),adjust,"",injurySave);
 const others=[...new Map(tokens.map(token=>[token.actor.uuid,token.actor])).values()];
 const targets=others.length?others:[a];
 const b=targets[0],h=b.system.resources.hitPoints;
 if(fixed.has(name)&&!self.includes(name)&&!x.innate)requireThat(multi.includes(name)?others.length>0:others.length===1,"Check target count.");
 if(x.counter)requireThat(name==="Dispel Magic"&&cost==="spell"&&!x.scroll&&tokens.length===1,"Counterspell requires one target and a prepared Dispel Magic.");
 if(cost&&cost!=="spell")requireThat(!t.used.includes(cost),"Daily use already spent.");
 if(action.turn)return await resolveTurning(a,others,x,action.rows,{dice,say,grant,isDead,interrupt});
 if(name==="Holy water")return await holyWater(a,others,x.flask,{dice,adjust,say,isDead});
 if(name==="Lay on Hands")requireThat(h.max>h.value&&h.max>0,"Target must have missing HP.");
 if(name==="Cure disease (weekly)")requireThat(playView(a).weekly&&(affected(b,"disease").length||hiddenDisease(b)),"No weekly uses or no Disease effect.");
 if(name==="Animal empathy")requireThat(b.system.combat.saves.rod,"Set the animal's rod save first.");
 if(name==="Magic Missile")requireThat(targets.length<=Math.min(5,Math.ceil(rank/2)),"More targets than missiles.");
 if(name==="Sleep")requireThat(tokens.every(t=>tokens.every(u=>distance(t,u)<=30)),"Sleep targets must be within 30 ft of one another.");
 if(name.startsWith("Inspire"))requireThat(tokens.every(t=>distance(visibleToken(a),t)<=10*rank),"All allies must be within 10 ft per bard level.");
 if(name==="Detect evil intent")requireThat(distance(visibleToken(a),tokens[0])<=60,"Detect evil requires a token within 60 ft.");
 if(name==="Hold Person"||name==="Hold Monster"){
  requireThat(targets.length<=4,name+" allows up to four targets.");
  if(name==="Hold Person")requireThat(!targets.some(undead),"Hold Person cannot affect undead.");
 }
 if(name==="Haste"||name==="Slow")requireThat(targets.length<=rank,"Select at most one creature per caster level.");
 if(name==="Cure Blindness or Deafness")requireThat(["blind","deaf"].includes(x.condition)&&affected(b,x.condition).length,"Choose an existing blindness or deafness effect.");
 const areaRule=Object.hasOwn(areas,name)?areas[name]:null;
 if((x.id||x.innate)&&!areaRule&&!Object.hasOwn(areaShapes,name))for(const token of tokens)checkWaterTarget(a,token);
 if(name==="Restoration")restorationPlan(b,rank);
 if(name==="Energy Drain"){
  eligibleDrain(b);
  requireThat(await foundry.applications.api.DialogV2.confirm({window:{title:"Energy Drain"},content:"<p>Confirm successful touch on "+esc(b.name)+". Drain two levels?</p>",defaultYes:false,rejectClose:false}),"Cancelled.");
 }
 if(name==="Identify"){
  action.study=await prepareStudy(a,rank,x.study,x.scroll);
  if(!action.study)return;
 }
 if(name==="Remove Curse")action.curseChoice=await selectCurse(b,rank);
 const revival=revivals.includes(name)?await planRevival(a,b,name,rank):null;
 const saved=!fixed.has(name)&&ruleFor(x.id);
 checkFirst(saved,others.length,rank);
 if(saved?.first==="Shillelagh"){
  const club=worn(a,"weapon");
  requireThat(club?.id&&!club.system.magicBonus&&["Club","Quarterstaff"].includes(club.system.proficiency||club.name),"Equip an ordinary club or quarterstaff.");
  action.weaponId=club.id;
 }
 if(saved?.first==="Magical Stone"){
  const stones=worn(a,"ammo");
  requireThat(stones?.id&&!stones.system.magicBonus&&stones.name==="Sling stone"&&stones.system.quantity>0,"Equip ordinary sling stones.");
  action.ammoId=stones.id;
  action.count=Math.min(3,stones.system.quantity);
 }
 const kind=x.id&&!saved&&summonKind(name);
 const summon=kind?await planCompanion(a,kind,name,rank,action.kind):null;
 const custom=fixed.has(name)||summon?null:saved?compileRule(saved,rank):await configureRule({...action,id:x.id},rank,true);
 requireThat(summon||fixed.has(name)||custom,"Cancelled.");
 if(custom?.second){
  checkSecond(custom,targets,rank,a);
  custom.count=targets.length;
  const options=custom.wizardSymbol?wizardSymbols:eighthChoices[name]??choices[name];
  if(options){
   requireThat(options.includes(x.variant),"Select a valid spell option.");
   custom.variant=x.variant;
  }
  prepareFifth(custom,targets,rank);
  prepareSixth(custom,targets,rank);
  prepareSeventh(custom,targets,rank,a);
  prepareEighth(custom,targets,rank);
  if(custom.second==="Power Word, Kill")checkKill(targets,custom.variant);
 }
 const underwaterBlock=waterBlock(a,name,"",custom?.mode==="damage"?custom.damageType:areaRule?.element);
 requireThat(!underwaterBlock,underwaterBlock);
 if(name==="Power Word, Stun")requireThat(h.max>0,"Set the target HP first.");
 const meteors=custom?.second==="Meteor Swarm"?await planMeteors(targets,custom,esc):null;
 if(custom?.second==="Bigby's Crushing Hand")requireThat(targets[0].system.resources.hitPoints.max>0,"Set maximum HP first.");
 const susceptible=targets.filter(v=>!unaffected(a,v,action,custom));
 if(custom?.save){
  const key=custom.category==="poison"?"paralyzation":custom.category;
  requireThat(susceptible.every(v=>meteors&&!meteors[targets.indexOf(v)].includes("blast")||v.system.combat.saves[key]>0||custom.second&&!secondTarget(custom,v,targets.length)?.save||custom.first&&!needsFirstSave(custom.first,rank,hd(v),stat(v,"intelligence"),undead(v),affected(v,"blind").length)),"Set each target's "+custom.category+" save first.");
 }
 if(Object.hasOwn(cures,name)||name==="Lay on Hands"||custom?.mode==="heal")requireThat(!targets.some(isDead),"Use revival for a dead target.");
 if(Object.hasOwn(cures,name)||areaRule||name==="Magic Missile"||["damage","heal"].includes(custom?.mode))
  requireThat(susceptible.every(v=>v.system.resources.hitPoints.max>0),"Set maximum HP on all targets.");
 if(name==="Know Alignment"||name==="Glitterdust"||name==="Hold Monster"||name==="Fear"||name==="Charm Person"||name==="Charm Monster"||name==="Charm Person or Mammal"||name==="Hold Person"||name==="Blindness"||name==="Suggestion"||name==="Slow"||name==="Deafness"||(areaRule&&!areaRule.noSave))
  requireThat(susceptible.every(v=>v.system.combat.saves.spell),"Set each spell save first.");
 let deaths;
 if(custom?.second==="Death Spell"){
  deaths=deathPlan(susceptible.filter(v=>!isDead(v)));
  requireThat(deaths.formula,"No eligible targets for Death Spell.");
 }
 if(custom?.second==="Stone to Flesh")requireThat(!isDead(b)&&affected(b,"petrified").length,"Target a petrified creature.");
 if(custom?.second==="Tenser's Transformation")requireThat(a.system.resources.hitPoints.value>0,"Set current HP first.");
 if(custom?.second==="Heroes' Feast")requireThat(targets.every(v=>!isDead(v)&&!undead(v)&&v.system.resources.hitPoints.max>0),"Choose living participants with HP.");
 if(custom?.second==="Prismatic Spray")requireThat(susceptible.every(v=>["rod","petrification","paralyzation"].every(k=>v.system.combat.saves[k]>0)),"Set wand, petrification and poison saves first.");
 if(["Finger of Death","Sunray","Prismatic Spray"].includes(custom?.second))requireThat(susceptible.every(v=>v.system.resources.hitPoints.max>0),"Set maximum HP first.");
 if(custom?.second==="Regenerate")requireThat(!isDead(b)&&!undead(b),"Select a living recipient.");
 const checks={
  "Power Word, Kill":"Confirm lethal targets and immunities.",
  "Mordenkainen's Disjunction":"Remove active spells automatically. Exclude protected targets and resolve anti-magic shells first (1% per level).",
  ...(custom?.wizardSymbol&&custom.variant==="Death"?{Symbol:"Confirm the triggered death rune. Eligible targets die without a save."}:{}),
  "Holy Word":"Confirm enemies and alignment. Below 4 HD the result is death without a save.",
  "Finger of Death":"Failed save causes death without ordinary revival. Successful save deals 2d8+1.",
  "Prismatic Spray":"Check the cone. Green can kill and blue can petrify.",
  "Death Spell":"Exclude lycanthropes, extraplanar creatures and other exceptions. Death prevents ordinary revival.",
  Disintegrate:"A failed save marks this creature dead. GM handles remains.",
  "Stone to Flesh":"Failed System Shock means death.",
  "Heroes' Feast":"Confirm the full uninterrupted hour has passed. Benefits start now.",
  "Chain Lightning":"Confirm nearest-target order, range and grounding. Select again to change the order."
 };
 if(custom?.second&&Object.hasOwn(checks,name)){
  const list=targets.map((v,i)=>esc(v.name)+(name==="Chain Lightning"?" ("+(Math.min(12,rank)-i)+"d6)":"")).join(" &rarr; ");
  requireThat(game.user.isGM&&await foundry.applications.api.DialogV2.confirm({window:{title:name},content:"<p>"+checks[name]+"</p><p>"+list+"</p>",defaultYes:false,rejectClose:false}),name+" cancelled. Spell retained.");
 }
 if(custom?.second==="Cloudkill"){
  const risks=susceptible.filter(v=>!isDead(v)&&cloudBand(v)!=="damage");
  if(risks.length){
   const lines=risks.map(v=>esc(v.name)+" - "+({lethal:"death without save",penalty:"poison save at -4 or death",save:"poison save or death"})[cloudBand(v)]);
   requireThat(game.user.isGM&&await foundry.applications.api.DialogV2.confirm({window:{title:"Cloudkill - confirm lethal exposure"},content:"<p>"+lines.join("<br>")+"</p><p>Confirm HD, immunities and exposure before casting.</p>",defaultYes:false,rejectClose:false}),"Cloudkill cancelled. Spell retained.");
  }
 }
 if(custom?.second==="Melf's Acid Arrow"){
  const hit=await foundry.applications.api.DialogV2.confirm({window:{title:name},content:"<p>Confirm a ranged hit on "+esc(b.name)+"?</p>",defaultYes:false,rejectClose:false});
  requireThat(hit,"Hit not confirmed. Spell retained.");
 }
 if(custom?.scope==="touch"){
  const ok=await foundry.applications.api.DialogV2.confirm({window:{title:name},content:"<p>Confirm successful touch on "+esc(b.name)+"?</p>",defaultYes:false,rejectClose:false});
  requireThat(ok,"Touch cancelled. Spell retained.");
 }
 if(x.scroll){
  const reason=readingBlock(a)||castingBlock(a,{components:"V"},name);
  requireThat(!reason,reason);
  if(!await readSpell(a,x,dice,say))return;
  await breakFocus(a,"Reading a new spell");
  await startCast(a,action,requirements(name,action.kind,x.id).focus);
 }else if(cost==="spell"){
  if(x.counter){
   requireThat(name==="Dispel Magic","Counterspell requires Dispel Magic.");
   if(!pendingCast(a,b))return say(a,"Counterspell - no pending spell. Copy retained.");
  }
  const req=checkCasting(a,name,action.kind,x.id);
  const verbal=affected(a,"deaf").length>0&&req.components.includes("V");
  identify(a,x);
  const copies=[...a.system.magic.prepared];copies.splice(copies.indexOf(x.id),1);
  await a.update({"system.magic.prepared":copies});
  await say(a,name+" · "+copies.filter(id=>id===x.id).length+" remaining");
  await breakFocus(a,"Ended by new spell");
  const holyDeaf=active(a,"deaf")?.getFlag(ns,"holyWord");
  if(holyDeaf&&await dice(a,"1d100","Holy Word - spell failure 50%")<=50)return say(a,"Spell failed");
  if(verbal&&!holyDeaf&&await dice(a,"1d100","Deafness · failure ≤ 20")<=20)return say(a,"Spell failed");
  if(action.kind==="priest"&&!has(a,"Paladin")){
   const fail=wisdom(stat(a,"wisdom")).fail;
   if(fail&&await dice(a,"1d100","Spell failure ≤ "+fail)<=fail)return say(a,"Spell failed");
  }
  if(x.counter){
   const pending=plan(findMember(b)),other=pending.x.scroll?scrollSpell(b,pending.x):lookup(b,pending.x.id);
   if(!other)return say(a,"Counterspell - target spell no longer prepared");
   const need=dispelTarget(rank,pending.x.scroll?other.rank:sourceSpell(b,other.kind));
   const ok=await dice(a,"1d20","Counterspell - need "+need+"+")>=need;
   if(ok)await interrupt(b);
   return say(a,"Counterspell - "+b.name+" - "+other.name+(ok?" interrupted":" continues"));
  }
  await startCast(a,action,req.focus);
 }else if(cost)await a.update({"system.training.used":[...t.used,cost]});
 if(action.study)return resolveStudy(a,action.study,author);
 if(x.innate)await startCast(a,action,false);
 if(summon){
  const group=await createCompanions(a,summon,action.cast?.focus?action.cast.id:"");
  trackSummon(group,a.uuid);
  return say(a,name+" - "+summon.count+" x "+(summon.name||summon.base.name)+(summon.rounds?" - "+summon.rounds+" rounds":""));
 }
 if((x.id||x.innate)&&(["Energy Drain","Restoration","Know Alignment"].includes(name)||revival)&&await resisted(a,b,action,custom,dice,say))return;
 if(name==="Energy Drain")return await drainLevel(a,b,2,monsterApi());
 if(name==="Restoration")return await restoreLevel(a,b,rank,say);
 if(revival)return await revive(a,b,name,revival,dice,grant,say);
 if(name==="Lay on Hands"){await adjust(a,b,rank*2);await treatMagic(a,b,name,rank*2);return}
 if(name==="Know Alignment"){
  if(game.user.isGM&&b.hasPlayerOwner&&saveStats){
   const {target,bonus}=saveStats(b,"spell",0);
   return publishSaves(a,name,[{state:"pending",uuid:b.uuid,name:b.name,category:"spell",target,bonus,reader:author}]);
  }
  if(await save(b,"spell",0)!==false)return say(a,"Know Alignment - aura unreadable.",[...new Set([author,game.user.id])]);
 }
 if(name==="Detect evil intent"||name==="Know Alignment"){
  const alignment=b.system.identity.alignment;
  const result=name==="Know Alignment"?alignment||"Unknown":b.system.training.intent?"Evil intent detected":"No evil intent detected";
  return await say(a,name+" · "+b.name+" · "+result,[...new Set([author,game.user.id])]);
 }
 if(name==="Animal empathy"){
  const ok=await save(b,"rod",-Math.ceil(rank/3),true);
  if(ok===false)await grant(a,b,"empathy","Animal empathy · reaction improved", [add("training.reaction",1)]);
  return;
 }
 if(name==="Awaken"){await remove(b,"sleep");return await say(a,b.name+" · awakened")}
 if(name.startsWith("Inspire")){
  const key=name.endsWith("attacks")?"attack":name.endsWith("saves")?"save":"morale";
  for(const ally of targets)await grant(a,ally,"song",name,[add("training."+key,key==="morale"?2:1)],rank);
  return await say(a,name+" · "+rank+" rounds");
 }
 if(name==="Countersong"){
  const key=game.combat?.started?game.combat.id:"outside";
  requireThat(t.song!==key,"Already attempted this encounter.");
  const ok=await save(a,"spell");
  if(ok!==null)await a.update({"system.training.song":key});
  if(ok)await grant(a,a,"Countersong",name,[],1);
  return;
 }
 if(name==="Cure disease (weekly)"){
  await cureHidden(b);await remove(b,"disease");await a.update({"system.training.weekly":t.weekly+1});
  return await say(a,b.name+" · disease cured");
 }
 if(name==="Sleep"){
  let pool=await dice(a,"2d4","Sleep · Hit Dice");
  for(const v of targets.sort((v,w)=>hd(v)-hd(w))){
   if(immunityReason(a,v,action,custom)){await say(v,v.name+" - Sleep - immune");continue}
   if(undead(v)||hd(v)>4||hd(v)===4&&v.system.training.hdBonus>=3||hd(v)>pool){await say(a,v.name+" · unaffected");continue}
   pool-=hd(v);
   await effect(a,v,action,x,custom);
  }
  return;
 }
 if(custom?.first==="Hypnotism")targets.splice(await dice(a,"1d6","Hypnotism - maximum listeners"));
 if(custom?.first==="Color Spray"){
  const source=a.token?.object??canvas.tokens?.controlled?.find(t=>t.actor===a)??a.getActiveTokens?.()[0];
  const ranges=new Map(tokens.map(t=>[t.actor.uuid,source&&t.center?distance(source,t):Infinity]));
  const limit=await dice(a,"1d6","Color Spray - maximum creatures");
  const sighted=targets.filter(t=>!affected(t,"blind").length&&!t.statuses?.has("blind"));
  sighted.sort((l,r)=>ranges.get(l.uuid)-ranges.get(r.uuid));
  targets.splice(0,targets.length,...sighted.slice(0,limit));
  if(!targets.length)return say(a,"Color Spray - no sighted targets.");
 }
 if(custom?.second==="Power Word, Blind"){
  const {selected,total}=blindGroup(susceptible.filter(v=>!isDead(v)));
  if(!total)return say(a,"Power Word, Blind - no eligible targets.");
  targets.splice(0,targets.length,...selected);
  custom.rounds=total<=25?0:(total<=50?10:1)*await dice(a,"1d4+1",name+" - duration");
  await say(a,name+" - "+total+" HP affected. "+(custom.rounds?custom.rounds+" rounds.":"Permanent until cured."));
 }
 if(custom?.second==="Delayed Blast Fireball"&&custom.delay){
  await managedGrant(grant,action.cast)(a,a,"blast-"+action.cast.id,name,[],custom.delay,"icons/svg/fire.svg",[],{blastTargets:targets.map(v=>v.uuid)});
  return say(a,name+" - detonation in "+custom.delay+" rounds. GM reviews occupants at detonation.");
 }
 if(custom?.second==="Control Undead")targets.splice(await dice(a,"1d6","Control Undead - targets"));
 if(custom?.second==="Time Stop"){
  const roll=await new Roll("1d3").evaluate();
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:"Time Stop - apparent rounds for caster"},{messageMode:"blindroll"});
 }
 if(custom?.second==="Vision"||custom?.second==="Spell Turning"){
  const vision=name==="Vision",roll=await new Roll(vision?"2d6":"1d4+6").evaluate();
  const result=vision?(roll.total<=6?"Service demanded":roll.total<=9?"Minor vision":"Vision granted"):"Spell levels available. GM tracks use.";
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:name+" - "+result},{messageMode:"blindroll"});
  if(vision)return;
 }

 if(deaths){
  const selected=deaths.select(await dice(a,deaths.formula,name+" - capacity"));
  targets.splice(0,targets.length,...selected);
 }
 if(custom?.second==="Blade Barrier")await managedGrant(grant,action.cast)(a,a,name,name,[],custom.rounds);
 if(custom?.second==="Teleport")return say(a,"Teleport - "+custom.variant+" - "+arrival(custom.variant,await dice(a,"1d100","Teleport - arrival"))+" GM moves tokens.");
 if(custom?.second==="Augury"||custom?.second==="Divination"){
  const chance=Math.min(100,(name==="Divination"?60:70)+rank),roll=await new Roll("1d100").evaluate();
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:name+" - "+chance+"% - "+(roll.total<=chance?"Reveal omen":"No meaningful omen")},{messageMode:"gmroll"});
  return;
 }
 if(custom?.second==="Flaming Sphere")await managedGrant(grant,action.cast)(a,a,name,name,[],custom.rounds);
 if(custom?.durationDie)custom.rounds+=(custom.durationScale??1)*await dice(a,custom.durationDie,name+" - duration");
 if(custom?.second==="Sunray"){
  if(targets.some(undead))custom.sunDamage=await dice(a,custom.variant==="Nearby undead"?"3d6":"8d6",name);
  await managedGrant(grant,action.cast)(a,a,name,name,[],custom.rounds);
  await say(a,"Sunray - first beam. GM tracks "+(custom.rounds-1)+" remaining rounds.");
 }
 if(custom?.divide)custom.rounds=Math.max(1,Math.floor(custom.rounds/targets.length));
 if(["Confusion","Chaos","Hold Plant"].includes(custom?.second)){
  const limit=await dice(a,"1d4",name+" - maximum targets")+(name==="Hold Plant"?0:custom.priestConfusion?Math.floor(rank/2):rank);
  if(targets.length>limit)targets.length=limit;
  custom.count=targets.length;
 }
 if(custom?.second==="Hold Undead"){
  const limit=await dice(a,"1d3",name+" - maximum targets");
  if(targets.length>limit)targets.length=limit;
 }
 const sphereDamage=[];
 if(meteors)for(let j=0;j<meteors[0].length;j++){
  if(meteors.some(row=>row[j]))sphereDamage[j]=await dice(a,custom.value,name+" #"+(j+1));
 }
 if(custom?.shared&&!["record","mark","condition"].includes(custom.mode))custom.rolled=await dice(a,custom.value,name);
 if(name==="Glitterdust"){
  action.dust=rank+await dice(a,"1d4","Glitterdust · visible rounds");
  action.blind=await dice(a,"1d4+1","Glitterdust · blindness rounds");
 }
 let area=null;
 if(areaRule)area=await dice(a,areaRule.roll(rank),conductive(a,name)?name+" - underwater burst, 20 ft radius":name);
 if(name==="Hold Person"||name==="Hold Monster"){
  action.penalty=holdPenalty(targets.length,action.kind);
  if(action.kind!=="wizard"&&targets.length>1){
   const cap=await dice(a,"1d4","Hold Person · maximum victims in selection order");
   targets.splice(cap);
  }
 }
 const requests=[];
 try{
 for(const [i,v] of targets.entries()){
  const missiles=Math.min(5,Math.ceil(rank/2));
  const perTarget=meteors?{...custom,impacts:meteors[i],sphereDamage}:custom?.second==="Chain Lightning"?{...custom,rolled:await dice(a,(Math.min(rank,12)-i)+"d6",name+" - "+v.name)}:custom;
  await effect(a,v,action,x,perTarget,area,Math.floor(missiles/targets.length)+(i<missiles%targets.length?1:0),requests);
 }
 }finally{await publishSaves(a,name,requests)}
 }finally{running.delete(a.uuid)}
}

async function effect(a,b,action,x,custom,area,missiles,requests){
 const {name,rank}=action;
 if(submerged(b)&&(areas[name]?.element==="fire"||custom?.mode==="damage"&&custom.damageType==="fire"))return say(b,name+" - no effect underwater.");
 const charm=["Charm Person","Charm Person or Mammal","Charm Monster","Suggestion","Domination","Mass Suggestion","Mass Charm"].includes(name)||custom?.second==="Eyebite"&&custom.variant==="Charm";
 const school=charm||["Hold Person","Hold Monster","Sleep"].includes(name)?"Enchanter":
 ["Haste","Slow","Burning Hands"].includes(name)?"Transmuter":
 Object.hasOwn(areas,name)||name==="Magic Missile"?"Invoker":["Fear","Blindness","Deafness"].includes(name)?"Illusionist":null;
 if(await resisted(a,b,action,custom,dice,say))return;
 const resist=async()=> {
  if(charm||name==="Sleep"){
   const rule=await ADND2E.RuleEngine.checkResistance(b,charm?"spell.charm":"spell.sleep");
   if(rule.applicable){
    await rule.roll.toMessage({speaker:ChatMessage.getSpeaker({actor:b}),flavor:esc(name+" · resistance ≤ "+rule.chance+"%")});
    return rule.resisted;
   }
  }
  return false;
 };
 if(await resist())return say(b,name+" - resisted");
 if(name==="Magic Missile"){
  if(shielded(b,x.rear))return say(b,"Shield blocks Magic Missile");
  let real=0;
  for(let i=0;i<missiles;i++)if(!await imageTarget(b,true,a))real++;
  if(!real)return;
  missiles=real;
  await magicImpact(b,real);
 }else if(area!=null||custom?.mode==="damage")await magicImpact(b,1);
 const ward=area!=null?fireWard(b,areas[name].element,area,areas[name].roll(rank)):null;
 if(ward)area=ward.damage;
 const schoolMod=school&&action.kind==="wizard"?Number(specialist(b)===school)-Number(specialist(a)===school):0;
 const element=area!=null?areas[name].element:custom?.damageType;
 const lightning=element==="lightning"&&fourthEffect(b,"Protection From Lightning");
 const fireSave=element==="fire"?fireBonus(b):lightning&&!lightning.getFlag(ns,"lightningPool")?4:0;
 const shield=fourthEffect(b,"Fire Shield")?.getFlag(ns,"resist");
 const guard=sertenBonus(b,action)+(shield&&shield===element?2:0)+(fireSave?Math.max(fireSave,warded(b,element)?3:0,ward?.bonus??0):(warded(b,element)?3:0)+(ward?.bonus??0))+(school==="Illusionist"?wisdom(stat(b,"wisdom")).mind:0)+(a.system.identity.alignment.endsWith("E")?b.system.training.protection:0)+Number(shielded(b,x.rear));
 if(custom?.first){
  custom={...custom};
  if(["Command","Spook"].includes(name)&&undead(b))return say(b,name+" - undead are unaffected.");
  if(["Spook","Taunt"].includes(name)&&stat(b,"intelligence")<2)return say(b,name+" - unaffected.");
  if(custom.save&&!needsFirstSave(name,rank,hd(b),stat(b,"intelligence"),undead(b),false))custom.save="";
  if(name==="Command")custom.mod+=wisdom(stat(b,"wisdom")).mind;
  if(name==="Spook")custom.mod-=Math.min(6,Math.floor(rank/2));
  if(name==="Color Spray")custom.result=colorResult(rank,hd(b));
  if(name==="Chill Touch"&&undead(b))custom.undead=true;
 }
 if(custom?.second){
  custom=secondTarget(custom,b,custom.count);
  if(custom?.second==="Enervation")custom.mod-=defense(b);
  if(!custom)return say(b,name+" - unaffected.");
 }
 const interactive=requests&&game.user.isGM&&b.hasPlayerOwner&&saveStats&&
  (charm||name==="Blindness"||name==="Deafness"||area!=null||custom?.save||["Silence, 15' Radius","Glitterdust","Hold Monster","Hold Person","Fear","Slow"].includes(name));
 const ask=interactive?async(actor,category,mod,customRule=custom)=>{
  const custom=customRule;
  const {target,bonus}=saveStats(actor,category,mod);
  requireThat(Number.isFinite(bonus)&&target>0,"Invalid saving throw.");
  const sun=custom?.second==="Sunray"&&undead(actor);
  const damage=area??(sun?custom.sunDamage:custom?.mode==="damage"?custom.rolled:null)??null;
  requests.push({state:"pending",uuid:actor.uuid,name:actor.name,category,target,bonus,damage,charm,risk:custom?.first||custom?.second?custom.result?.condition??custom.note:null,half:area!=null||custom?.save==="half"||sun&&custom.variant!=="Nearby undead",
   damageType:area!=null?areas[name].element:custom?.damageType||"magic",cast:action.cast??null,rank,dust:action.dust??null,blind:action.blind??null,custom:custom??null,area:area??null});
  return null;
 }:save;
 if(custom?.second==="Meteor Swarm"){
  const {impacts,sphereDamage,...base}=custom;
  for(const [j,impact] of impacts.entries()){
   if(!impact)continue;
   const hit={...base,rolled:sphereDamage[j],save:impact==="direct"?"":"half",note:"Meteor #"+(j+1)+" - "+impact};
   await say(a,b.name+" - "+hit.note);
   await finishEffect(a,b,action,x,hit,null,0,false,schoolMod,guard,(v,k,m)=>ask(v,k,m,hit),false);
  }
  return;
 }
 if(custom?.second==="Prismatic Spray"){
  if(hd(b)<8&&!immune(b,"blind"))await managedGrant(grant,action.cast)(a,b,"blind",name,[override("token.sight.enabled",false),add("training.attack",-4)],await dice(b,"2d4",name+" - blindness"));
  const first=await dice(a,"1d8",name+" - "+b.name);
  const rays=first===8?[await dice(a,"1d7",name),await dice(a,"1d7",name)]:[first];
  for(const n of rays){
   const ray={...custom,...prismRay(n)};
   if(n===4&&immune(b,"poisoned","magical")||n===5&&immune(b,"petrified","magical")){await say(b,"Immune - "+ray.note);continue}
   await say(a,b.name+" - "+ray.note);
   await finishEffect(a,b,action,x,ray,null,0,false,0,guard,(v,k,m)=>ask(v,k,m,ray),false);
  }
  return;
 }
 return finishEffect(a,b,action,x,custom,area,missiles,charm,schoolMod,guard,ask,false);
}
async function injurySave(a,b,r){
 const name=caption(r)+" - "+r.weapon+" ("+r.damage+" damage)";
 if(b.system.monster?.ignoreInjury)return say(b,name+" - "+b.name+" ignores injuries.");
 if(b.system.monster?.bloodless||b.system.training.creature==="Undead")r.bleed=0;
 const risk=preview(r);
 if(isDead(b)||!risk)return say(b,name+" - "+b.name+(isDead(b)?" already dead.":" - No additional injury."));
 const key="paralyzation";
 if(!(b.system.combat.saves[key]>0))return say(b,name+" - GM: roll save vs death manually. On failure: "+risk);
 if(b.hasPlayerOwner&&saveStats&&game.user.isGM){
  const {target,bonus}=saveStats(b,key,0);
  return publishSaves(a,name,[{state:"pending",uuid:b.uuid,name:b.name,category:"Death",target,bonus,injury:r,risk}]);
 }
 await injuryResult(a,b,name,r,await save(b,key));
}
const injuryFlag=e=>e.getFlag(ns,"injury");
async function injuryResult(a,b,name,r,ok){
 if(r===true)return say(b,name+(ok?" - Save passed.":" - GM: resolve legacy injury."));
 const applied=[],gm=[...r.gm];
 const post=(title,body)=>ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:b}),
  content:"<article><strong>"+esc(b.name+" - "+title)+"</strong><p>"+esc(name)+"</p><p>"+esc(body)+"</p>"+
   (gm.length&&!ok?"<p><b>GM</b> "+esc(gm.join(" / "))+"</p>":"")+"</article>"});
 if(ok)return post("Save passed","No injury. Critical damage stands.");
 if(isDead(b))return say(b,name+" - Already dead.");
 if(r.dead){
  await markDeath(b,grant);
  return post("Save failed",r.details.concat("Dead").join(" / "));
 }
 if(r.zero||r.quarter){
  const hp=b.system.resources.hitPoints,previous=hp.value,cap=r.zero?0:Math.floor(hp.max/4);
  if(hp.value>cap){
   await b.update({"system.resources.hitPoints.value":cap});
   await reconcileHP(b,previous,grant,markDeath);
  }
  applied.push(b.system.resources.hitPoints.value+" HP");
 }
 if(r.fall){
  if(!b.statuses?.has("prone"))await b.toggleStatusEffect("prone",{active:true});
  applied.push("Prone");
 }
 if(r.drop){
  const item=worn(b,"weapon");
  if(item){await relocate(b,item.id,"ground");applied.push("Dropped "+item.name)}
  else gm.push("Check held items");
 }
 if(r.triple)gm.push("Apply one extra set of damage dice for an unarmored target");
 const duration=async(kind,rounds,changes=[])=>{
  if(immune(b,kind)){applied.push("Immune to "+kind);return}
  if(active(b,kind)){gm.push("Compare existing "+kind+" with "+(rounds||"indefinite")+" rounds");return}
  const label=kind+(rounds?" ("+rounds+" rounds)":"");
  await grant(a,b,kind,r.place+" - "+label,changes,rounds);
  applied.push(label);
 };
 if(r.stun)await duration("stunned",r.stun===1?1:await dice(b,"1d"+r.stun,"Critical stun"));
 if(r.blind)await duration("blind",await dice(b,"2d4","Critical blindness"),[override("token.sight.enabled",false),add("training.attack",-4)]);
 if(r.out)await duration("unconscious",await dice(b,r.out[0],"Unconscious duration")*r.out[1]);
 if(r.paralyzed)await duration("paralyzed",0);
 const changes=[];
 if(r.penalty)changes.push(add("training.attack",r.penalty));
 if(r.move!=null)changes.push(add("resources.movement",r.move,"multiply"));
 const bleed=r.bleed;
 const label=preview({...r,gm:[],bleed,fall:false,drop:false,zero:false,quarter:false,blind:false,paralyzed:false,stun:0,out:null,triple:false});
 if(label){
  const injury={bleed,internal:!!r.internal,noAttack:!!r.noAttack,count:0,combatId:game.combat?.id??"",lastRound:game.combat?.round??0};
  await grant(a,b,"injury-"+foundry.utils.randomID(),r.place+" - "+label,changes,0,"icons/svg/blood.svg",[],{injury});
  applied.unshift(label);
 }
 return post("Save failed",applied.join(" / ")||"Check equipment");
}
async function tickInjuries(combat,change,options){
 const round=change.round;
 if(game.user!==game.users.activeGM||!combat.started||!Number.isInteger(round)||round<2||options?.direction===-1)return;
 const due=e=>{const f=e.active&&injuryFlag(e);return f?.bleed&&(f.combatId!==combat.id||round>f.lastRound)};
 const actors=new Set(combat.combatants.map(c=>c.actor).filter(Boolean));
 for(const b of actors){
  if(!b.effects.some(due))continue;
  await tracked(b,[],"Critical bleeding round "+round,async()=>{
   if(game.user!==game.users.activeGM||!combat.started)return;
   for(const e of b.effects.filter(due)){
    const hp=b.system.resources.hitPoints;
    if(isDead(b)||hp.value<=0)break;
    const f={...injuryFlag(e),combatId:combat.id,lastRound:round};
    f.count++;
    const tick=f.bleed!==1||f.count%10===0;
    if(tick){
     const loss=f.bleed===3?Math.floor(hp.max/10)*await dice(b,"1d6","Severe bleeding"):await dice(b,"1d2","Critical bleeding");
     if(loss)await adjust(b,b,-loss);
     if(f.bleed===1&&b.system.resources.hitPoints.value>0&&b.system.combat.saves.paralyzation>0&&await save(b,"paralyzation")){
      f.bleed=0;
      await say(b,b.name+" - Minor bleeding stopped");
     }
    }
    if(f.bleed)await e.setFlag(ns,"injury",f);
    else await setBleeding(e,0);
   }
  });
 }
}
export function trapHit(a,damage,type){
 if(!game.user.isGM)throw Error("GM only.");
 return tracked(a,[],"Trap",()=>deal(a,a,damage,type,adjust));
}
export function registerPlayerSaves(){registerSaves(applyPlayerSave)}
export async function applyPlayerSave(a,b,name,row,ok){
 if(row.cloudStep){
  const e=b.effects.find(v=>v.getFlag(ns,"spellCast")?.id===row.cast?.id&&v.getFlag(ns,"cloudPending")===row.cloudStep);
  if(!e)return;
  await e.setFlag(ns,"cloudPending",0);
  if(ok)await e.setFlag(ns,"cloudSaved",true);
  const points=await deal(a,b,ok?Math.floor(row.damage/2):row.damage,"fire",adjust,!ok);
  await cloudRounds(a,b,e,row.cast);
  return points;
 }
 if(name==="Know Alignment"&&row.reader){
  const result=ok?"Aura unreadable":b.system.identity.alignment||"Unknown";
  await say(a,name+" - "+b.name+" - "+result,[...new Set([row.reader,game.user.id])]);
  return;
 }
 if(row.terror){
  if(ok)return void await say(b,"Terror resisted - GM: check morale at -1.");
  await grant(a,b,"stunned","Motionless with terror (GM clears)");
  return;
 }
 if(row.device&&row.damage!=null)return deviceDamage(a,b,row,ok,adjust);
 if(row.trap)return deal(b,b,ok?(row.half?Math.floor(row.damage/2):0):row.damage,row.damageType,adjust,ok===false);
 if(row.illness){if(!ok)await applyIllness(b,row.illness);return}
 if(row.deathOdor)return resolveOdor(b,ok);
 if(row.raven)return resolveRaven(b,row,ok,grant);
 if(row.monsterBreath)return breathDamage(a,b,row.damage,ok,adjust,row.damageType);
 if(row.monsterStrike){await applyStrike(a,b,row.monsterStrike,ok,monsterApi());return}
 if(row.injury){await injuryResult(a,b,name,row.injury,ok);return}
 if(row.conditionRequest){
  await afflict(b,row.conditionRequest,{saving:async()=>ok,grant,say,dice,adjust});
  return;
 }
 const {rank,blind,dust,area,custom}=row;
 if(row.cast?.focus&&a.system.magic.focus!==row.cast.id){await say(b,name+" - concentration already ended");return}
 const amount=await finishEffect(a,b,{name,rank,blind,dust,cast:row.cast},{},custom,area,0,!!row.charm,0,0,async()=>ok,true);
 // A condition can return a ChatMessage. Only damage belongs on the save card.
 if(Number.isFinite(amount)&&(area!=null||custom?.mode==="damage"||custom?.ray===4||["Finger of Death","Sunray"].includes(custom?.second)))return amount;
}
async function finishEffect(a,b,action,x,custom,area,missiles,charm,schoolMod,guard,save,resuming){
 const {name,rank}=action;
 const magicGrant=managedGrant(grant,action.cast);
 if(name==="Silence, 15' Radius"){
  if(a!==b&&b.system.combat.saves.spell>0&&await save(b,"spell",guard)!==false)return;
  await magicGrant(a,b,name,"Silence - "+a.name,[],2*rank);
  return say(b,"Silence - 15 ft radius for "+(2*rank)+" rounds");
 }
 if(name==="Fear"){
  const cloak=!resuming&&fourthEffect(b,"Cloak of Bravery");
  const saved=await save(b,"spell",schoolMod+guard+(cloak?.getFlag(ns,"bravery")||0));
  if(cloak)await cloak.delete();
  if(saved!==false)return;
  await magicGrant(a,b,"frightened","Fear - "+a.name,[],rank);
  return say(b,"Fear - flee for "+rank+" rounds");
 }
 if(name==="Mirror Image"||name==="Stoneskin")return castDefense(a,b,name,rank,dice,magicGrant);
 if(name==="Protection From Normal Missiles"){
  await magicGrant(a,b,name,name+" · "+a.name,[],10*rank);
  return say(b,name+" · "+10*rank+" rounds");
 }
 const source=name+" · "+a.name;
 const apply=(kind,changes=[],rounds=0,statuses=[])=>magicGrant(a,b,kind,source,changes,rounds,"icons/svg/aura.svg",statuses);
 if(name==="Power Word, Stun"){
  const formula=stunDice(b.system.resources.hitPoints.value);
  if(!formula||immune(b,"stunned"))return say(b,name+" · unaffected");
  const rounds=await dice(a,formula,name);
  await apply("stunned",[],rounds);
  return say(b,"Stunned · "+rounds+" rounds");
 }
 if(name==="Glitterdust"){
  if(resuming&&action.cast?.id&&!b.effects.some(e=>e.active&&e.getFlag(ns,"kind")==="Glitterdust"&&e.getFlag(ns,"spellCast")?.id===action.cast.id))return say(b,"Glitterdust is no longer active.");
  if(!resuming)await apply("Glitterdust",[],action.dust);
  const saved=immune(b,"blind")||await save(b,"spell",guard);
  if(saved==null)return;
  if(saved)return say(b,"Glitterdust · outlined for "+action.dust+" rounds");
  await apply("blind",[override("token.sight.enabled",false),add("training.attack",-4),add("training.save",-4),add("combat.armorClass",4)],action.blind);
  return say(b,"Blinded for "+action.blind+" rounds");
 }
 if(custom?.second)return secondEffect(a,b,action,custom,save,guard,magicGrant);
 if(custom?.first)return firstEffect(a,b,action,custom,save,guard,magicGrant);
 if(custom){
  if(custom.mode==="condition"&&immune(b,custom.condition,"magical"))return say(b,name+" · immune");
  const success=custom.save&&await save(b,custom.category,custom.mod+guard);
  if(custom.save&&success==null)return;
  if(custom.mode==="condition"&&!success){
   const changes=custom.condition==="blind"?[override("token.sight.enabled",false),add("training.attack",-4)]:[];
   await apply(custom.condition,changes,custom.rounds);
   return say(b,name+" · "+custom.condition+" · "+(custom.rounds?custom.rounds+" rounds":"until removed"));
  }
  if(success&&custom.save==="negate")return custom.mode==="damage"?0:undefined;
  const n=["record","mark"].includes(custom.mode)?0:custom.rolled??await dice(a,custom.value,name);
  const amount=success?Math.floor(n/2):n;
  const key={attack:"training.attack",armorClass:"combat.armorClass",movement:"resources.movement",saves:"training.save"}[custom.mode];
  if(key||custom.mode==="mark")await apply(name,key?[add(key,amount)]:[],Number(custom.rounds));
  if(custom.mode==="heal")await adjust(a,b,Math.max(0,amount));
  const applied=custom.mode==="damage"?await deal(a,b,Math.max(0,amount),custom.damageType||"magic",adjust,!!custom.save&&success===false):undefined;
  await say(a,name+" → "+b.name+" · "+(custom.note||custom.mode));
  if(custom.mode==="heal")await treatMagic(a,b,"Magical healing",amount);
  return applied;
 }
 if(Object.hasOwn(cures,name)){
  if(name!=="Heal"&&active(b,"disease")?.getFlag(ns,"mummyRot"))return say(b,"Mummy rot blocks Cure Wounds. Cure the disease first.");
  if(undead(b))return say(b,"Undead · no healing");
  const amount=cures[name]?await dice(a,cures[name],name):Math.max(0,b.system.resources.hitPoints.max-b.system.resources.hitPoints.value-await dice(a,"1d4","Heal · remaining damage"));
  if(name==="Heal")await cureHidden(b);
  if(name==="Heal")for(const id of ["disease","blind","Feeblemind","Insanity"])await remove(b,id);
  await adjust(a,b,amount);
  await treatMagic(a,b,name,amount);
  return;
 }
 if(area!=null){
  const elemental=has(b,"Druid")&&["fire","lightning"].includes(areas[name].element)?2:0;
  const ok=!areas[name].noSave&&await save(b,"spell",schoolMod+guard+elemental-(name==="Lightning Bolt"?defense(b):0));
  if(ok==null)return;
  const shield=fourthEffect(b,"Fire Shield")?.getFlag(ns,"resist");
  const element=areas[name].element;
  let damage=ok?Math.floor(area/2):area;
  if(shield&&shield===element)damage=ok?0:Math.floor(area/2);
  else if(shield&&["fire","cold"].includes(element)&&!ok&&!areas[name].noSave)damage*=2;
  const applied=await deal(a,b,damage,areas[name].element,adjust,!areas[name].noSave&&ok===false);
  if(name==="Shout"&&!ok&&!immune(b,"deaf")&&b.system.resources.hitPoints.value>0){
   const rounds=await dice(a,"2d6","Shout · deafness");
   await apply("deaf",[],rounds);
   await say(b,"Deafened · "+rounds+" rounds");
  }
  return applied;
 }
 if(name==="Magic Missile"){

  return deal(a,b,await dice(a,missiles+"d4 + "+missiles,name),"magic",adjust);
 }
 if(name==="Aid"){
  const temporary=await dice(a,"1d8","Aid · temporary HP");
  await magicGrant(a,b,name,source,[add("training.attack",1),add("training.save",1)],rank+1,"icons/svg/aura.svg",[],{temporary});
  return say(a,b.name+" · Aid +"+temporary+" temporary HP for "+(rank+1)+" rounds");
 }
 if(name==="Haste"||name==="Slow"){
  const fast=name==="Haste",opposite=fast?"Slow":"Haste";
  if(!fast&&await save(b,"spell",schoolMod+guard-4)!==false)return;
  if(active(b,opposite)){
   await clear(b,opposite);
   return say(a,name+" cancels "+opposite+" · "+b.name);
  }
  const changes=fast?[add("combat.initiativeModifier",-2)]:[add("training.attack",-4),add("combat.armorClass",4)];
  changes.push({...add("resources.movement",fast?2:0.5,"multiply"),priority:100});
  await apply(name,changes,rank+3);
  if(fast){
   await b.update({"system.training.magicalYears":b.system.training.magicalYears+1});
   const con=stat(b,"constitution"),chance=shockChance(con);
   const roll=await dice(b,"1d100","Haste · System Shock · CON "+con+" · need ≤ "+chance);
   if(roll>chance){
    await clear(b,name);
    await grant(b,b,"shockDeath","Dead · failed System Shock",[],0,"icons/svg/skull.svg",["dead"],{died:game.time?.worldTime??0});
    return say(b,"System Shock failed · Dead · +1 magical year");
   }
  }
  return say(a,b.name+" · "+name+" · "+(rank+3)+" rounds"+(fast?" · +1 magical year · System Shock survived":""));
 }
 if(name==="Cure Blindness or Deafness"){
  await remove(b,x.condition);
  return say(a,b.name+" · removed "+x.condition);
 }
 if(name==="Deafness"){
  if(await save(b,"spell",schoolMod+guard)!==false)return;
  await apply("deaf",[],0,["deaf"]);
 }
 else if(name==="Sleep")await apply("sleep",[],5*rank,["sleep"]);
 else if(charm||name==="Hold Person"||name==="Hold Monster"){
  const wis=wisdom(stat(b,"wisdom")).mind;
  const bonus=name==="Charm Person"&&Number.isSafeInteger(x.damage)&&x.damage>=0?Math.min(x.damage,9999):0;
  if(await save(b,"spell",wis+bonus+(action.penalty??0)+schoolMod+guard+(has(b,"Psionicist")?2:0))!==false)return;
  if(charm)await apply("charm",[],0,["charmed"]);
  else await apply("paralyzed",[],name==="Hold Monster"?rank:2*rank,["paralysis"]);
 }
 else if(name==="Slow Poison"){
  const delayed=await slowPoison(b,rank);
  return say(b,delayed?"Poison onset delayed by "+rank+" hour(s)":"No poison awaiting onset.");
 }
 else if(name==="Remove Curse"){
  return say(a,await resolveCurse(b,action.curseChoice));
 }
 else if(["Cure Disease","Remove Paralysis","Neutralize Poison","Remove Fear"].includes(name)){
  const kind={"Cure Disease":"disease","Remove Paralysis":"paralyzed","Neutralize Poison":"poisoned","Remove Fear":"frightened"}[name];
  if(name==="Cure Disease")await cureHidden(b);
  await remove(b,kind);
 }
 else if(name==="Shield")await apply(name,[],5*rank);
 else if(name==="Bless")await apply(name,[add("training.attack",1),add("training.morale",1)],6);
 else if(name==="Chant"||name==="Prayer")await apply(name,[add("training.attack",1),add("training.save",1),add("training.damage",1)],name==="Prayer"?rank:0);
 else if(name==="Infravision")await apply(name,[override("token.sight.enabled",true),override("token.sight.visionMode","darkvision"),addTokenRange(60)],60*rank);
 else if(name==="Blindness"){
  if(await save(b,"spell",schoolMod+guard)!==false)return;
  await apply("blind",[override("token.sight.enabled",false),add("training.attack",-4)],0,["blind"]);
 }
 else if(name==="Detect Magic"){
  const token=visibleToken(a);
  const detected=canvas.tokens.placeables.filter(v=>v.visible&&v.actor&&v!==token&&distance(token,v)<=60&&Array.from(v.actor.allApplicableEffects()).some(e=>e.active&&e.origin));
  await apply(name,[],2*rank);
  return say(a,"Magical effects within 60 ft · "+(detected.map(t=>t.name).join(", ")||"None detected"),[game.user.id]);
 }
 else if(name==="Blur")await apply(name,[add("combat.armorClass",-2)],rank+3);
 else if(name==="Invisibility")await apply(name,[],0,["invisible"]);
 else if(name==="Faerie Fire")await apply(name,[add("combat.armorClass",2),override("token.light.dim",5)],4*rank);
 else if(name==="Dancing Lights")await apply(name,[override("token.light.bright",10),override("token.light.dim",20)],2*rank);
 else if(name==="Enlarge")await apply(name,[override("token.texture.scaleX",1+rank/10),override("token.texture.scaleY",1+rank/10)],5*rank);
 else if(name==="Dispel Magic")return dispel(a,b,rank,dice);
 else if(name==="Fly")await apply(name,[add("resources.movement",18,"override")],rank*10);
 else if(name==="Protection From Evil")await apply(name,[add("training.protection",2)],3*rank);
 else await apply(name,[],name==="Detect Magic"?2*rank:0);
 return say(a,name+" → "+b.name);
}
function addTokenRange(feet){return {key:"token.sight.range",type:"upgrade",value:String(feet)}}
export function groupCondition(actors,opts){
 requireThat(game.user.isGM,"GM only.");
 const {key,operation,rounds}=opts;
 requireThat(actors.length&&Object.hasOwn(conditions,key)&&["apply","remove","timer"].includes(operation),"Check selection.");
 requireThat(Number.isInteger(rounds)&&rounds>=0&&rounds<=9999,"Check rounds.");
 const [label]=conditions[key],category=operation==="apply"?validateCondition(opts):null;
 return tracked(actors[0],actors.slice(1).map(actor=>({actor})),operation+" "+label,async()=>{
  const requests=[],immediate=[];
  requireThat(game.user.isGM,"GM only.");
  if(operation==="apply"){
   for(const a of actors){
    if(category==="none"||immune(a,key,opts.source)){immediate.push(a);continue}
    const k=category==="poison"?"paralyzation":category;
    requireThat(a.system.combat.saves[k]>0,"Set "+category+" save on "+a.name+" first.");
    if(!a.hasPlayerOwner||!saveStats){immediate.push(a);continue}
    const {target,bonus}=saveStats(a,category,opts.bonus);
    requireThat(Number.isFinite(bonus)&&Number.isInteger(opts.bonus)&&Math.abs(opts.bonus)<=99,"Check save modifier.");
    requests.push({state:"pending",uuid:a.uuid,name:a.name,category,target,bonus,conditionRequest:opts});
   }
   for(const a of immediate)await afflict(a,opts,{saving:save,grant,say,dice,adjust});
   await publishSaves(null,label,requests);
   return;
  }
  let count=0;
  for(const a of actors){
   const effects=affected(a,key);
   if(!effects.length)continue;
   count+=effects.length;
   if(operation==="remove")await a.deleteEmbeddedDocuments("ActiveEffect",effects.map(e=>e.id));
   else for(const e of effects)await e.update(effectTimer(rounds));
  }
  if(!count)throw Error("No matching active conditions.");
  ui.notifications.info(label+" - "+count+" effects updated");
 });
}

async function firstEffect(a,b,action,r,save,guard,grantSpell){
 const {name,rank}=action;
 const report=async text=>{await say(a,name+" - "+b.name+" - "+text)};
 const mark=(kind,changes,rounds,extra={})=>grantSpell(a,b,kind,name+" - "+a.name,changes,rounds,"icons/svg/aura.svg",[],extra);
 const condition=r.result?.condition??(r.undead||name==="Spook"?"frightened":null);
 if(condition&&immune(b,condition,"magical"))return report("Immune to "+condition);
 if(r.save){
  const success=await save(b,r.category,r.mod+guard);
  if(success==null)return;
  if(success)return report(name==="Entangle"?"Saved. Escape at 10 ft per round.":"Saved. No effect.");
 }
 if(name==="Color Spray"){
  const rounds=typeof r.result.duration==="number"?r.result.duration:await dice(a,r.result.duration,name+" - duration");
  await mark(condition,condition==="blind"?[override("token.sight.enabled",false),add("training.attack",-4)]:[],rounds);
  return report(condition+" for "+rounds+" rounds");
 }
 if(name==="Chill Touch"&&r.undead){
  const rounds=rank+await dice(a,"1d4",name+" - flight");
  await mark("frightened",[],rounds);
  return report("Undead flee for "+rounds+" rounds.");
 }
 if(r.mode==="damage"){
  const points=await deal(a,b,await dice(a,r.value,name),r.damageType,adjust,!!r.save);
  if(name==="Chill Touch"){
   if(b.system.abilities.strength){
    await mark("chill-"+action.cast.id,[add("abilities.strength.temporary",-1)],60);
    await report("STR -1 for one hour. GM handles subsequent touches and recovery overlap.");
   }else await report("GM applies -1 to attacks per two successful touches.");
  }
  return points;
 }
 if(name==="Grease"){
  if(!b.statuses?.has("prone"))await b.toggleStatusEffect("prone",{active:true});
  return report("Prone. Grease lasts "+r.rounds+" rounds. GM checks later movement.");
 }
 if(name==="Armor"){
  if(worn(b,"armor")||b.system.combat.armorClass<=6)return report("Already armored or AC 6 or better.");
  await mark(name,[],0,{remaining:8+rank});
  return report("Base AC 6 until cumulative damage exceeds "+(8+rank)+".");
 }
 if(name==="Shillelagh"||name==="Magical Stone"){
  const extra=name==="Shillelagh"?{weaponId:action.weaponId}:{ammoId:action.ammoId,remaining:action.count};
  await mark(name,[],r.rounds,extra);
  return report(r.rounds+" rounds. "+(action.count?action.count+" stones. ":"")+r.note);
 }
 if(name==="Create Water")return report("Up to "+(4*rank)+" gallons. "+r.note);
 if(name==="Purify Food & Drink")return report("Up to "+rank+" cubic feet. "+r.note);
 if(r.mode==="record")return report(r.note);
 const changes=[];
 if(name==="Entangle")changes.push(add("resources.movement",0,"override"));
 if(name==="Light")changes.push(override("token.light.bright",20),override("token.light.dim",20));
 if(name==="Friends"){
  const bonus=await dice(a,"2d4","Friends - Charisma");
  changes.push(add("abilities.charisma.temporary",bonus));
  await report("CHA +"+bonus);
 }
 await mark(condition??name,changes,r.rounds);
 return report((r.rounds?r.rounds+" rounds. ":"")+r.note);
}

async function secondEffect(a,b,action,r,save,guard,grantSpell){
 const {name,rank}=action;
 const report=async text=>{await say(a,name+" - "+b.name+" - "+text)};
 const mark=(kind,changes,rounds,extra={})=>grantSpell(a,b,kind,name+" - "+a.name,changes,rounds,"icons/svg/aura.svg",[],extra);
 if(r.mode==="condition"&&immune(b,r.condition,"magical"))return report("Immune to "+r.condition);
 if(r.save){
  const success=await save(b,r.category,r.mod+(name==="Detect Lie"?0:guard));
  if(success==null)return;
  if(name==="Weird"){
   if(!success)return report(r.note);
   const loss=await dice(b,"1d4","Weird - Strength loss");
   if(!immune(b,"paralyzed","magical"))await mark("paralyzed",[],1);
   await mark("Weird - weakness",[add("abilities.strength.temporary",-loss)],10);
   return report("Saved. -"+loss+" STR for one turn, paralyzed for one round unless immune.");
  }
  if(name==="Finger of Death"||r.ray===4){
   if(isDead(b))return report("Already dead.");
   if(!success){
    await markDeath(b,grant,false,name);
    return report("Dead.");
   }
   const amount=r.ray===4?20:await dice(b,"2d8+1","Finger of Death - saved");
   return deal(a,b,amount,r.ray===4?"poison":"magic",adjust);
  }
  if(name==="Sunray"){
   if(!success&&r.variant!=="Nearby undead"&&!immune(b,"blind"))await mark("blind",[override("token.sight.enabled",false),add("training.attack",-4)],await dice(b,r.variant==="Direct with infravision"?"2d4":"1d3","Sunray - blindness"));
   if(undead(b))return deal(a,b,success?(r.variant==="Nearby undead"?0:Math.floor(r.sunDamage/2)):r.sunDamage,"magic",adjust);
   return report(success?"Saved.":"GM checks sunlight vulnerability.");
  }
  if(success&&r.save==="negate")return report("Saved. No effect.");
  r.failed=!success;
  if(success&&r.save==="half")r.rolled=Math.floor(r.rolled/2);
 }
 if(r.mode==="damage"){
  const points=await deal(a,b,r.rolled??await dice(a,r.value,name),r.damageType,adjust,!!r.failed);
  if(name==="Melf's Acid Arrow"&&r.rounds>1){
   await mark(name,[],r.rounds,{pulse:0});
   await report((r.rounds-1)+" additional acid damage rounds unless neutralized.");
  }
  return points;
 }
 if(name==="Holy Word"){
  if(a.uuid===b.uuid||isDead(b)||affected(b,"deaf").length||inSilence(b))return report("Unaffected. Check extraplanar banishment separately.");
  const level=hd(b);
  if(level<4){await markDeath(b,grant,false,name);return report("Dead.")}
  const kind=level<8?"paralyzed":level<12?"Slow":"deaf";
  if(immune(b,kind,"magical"))return report("Immune.");
  const duration=(level<8?10:1)*await dice(b,kind==="Slow"?"2d4":"1d4",name);
  await mark(kind,level<8?[]:[add("training.attack",level<12?-4:-2)],duration,{holyWord:true});
  return report(kind+" for "+duration+" rounds. GM checks movement, attack timing and planar banishment.");
 }
 if(name==="Power Word, Kill"||name==="Death Spell"||name==="Disintegrate"){
  if(isDead(b))return report("Already dead.");
  await markDeath(b,grant,false,name);
  return report("Dead. "+r.note);
 }
 if(name==="Stone to Flesh"){
  await remove(b,"petrified");
  const chance=shockChance(stat(b,"constitution"));
  if(await dice(b,"1d100","Stone to Flesh - System Shock "+chance+"%")>chance){
   await markDeath(b,grant,true);
   return report("Failed System Shock. Dead.");
  }
  return report("Restored to flesh.");
 }
 if(name==="Insect Plague"||name==="Cloudkill"||name==="Death Fog"){
  if(isDead(b))return report("Already dead.");
  if(name==="Cloudkill"&&r.band!=="damage"){
   await markDeath(b,grant);
   return report("Dead from poison.");
  }
  await mark(name,[],r.rounds,{pulse:0});
  await exposureDamage(a,b,name);
  return report(r.rounds+" rounds maximum. GM removes this effect immediately on exit.");
 }
 if(name==="Vampiric Touch"){
  const hp=a.system.resources.hitPoints;
  const rolled=await dice(a,Math.max(1,Math.min(6,Math.floor(rank/2)))+"d6",name);
  const previous=b.system.resources.hitPoints.value;
  await deal(a,b,rolled,"magic",adjust);
  const drained=Math.max(0,previous-Math.max(0,b.system.resources.hitPoints.value));
  const heal=Math.min(drained,Math.max(0,hp.max-hp.value)),temporary=drained-heal;
  if(heal)await adjust(a,a,heal);
  if(temporary>(active(a,name)?.getFlag(ns,"temporary")??0))await grantSpell(a,a,name,name,[],60,"icons/svg/aura.svg",[],{temporary});
  return report(heal+" HP restored, "+temporary+" excess HP (only the stronger pool applies).");
 }
 if(name==="Mordenkainen's Disjunction"){
  if(a.uuid!==b.uuid)await dispel(a,b,rank,dice,true);
  return report(r.note);
 }
 if(name==="Create Food & Water")return report("Food and water for "+rank*3+" people or "+rank+" horses. "+r.note);
 if(name==="Forget")return report("Erase the last "+(1+Math.floor(rank/3))+" minute(s) of memory. GM resolves the details.");
 if(name==="Trip"){
  if(!b.statuses?.has("prone"))await b.toggleStatusEffect("prone",{active:true});
  return report("Prone. GM checks surface and stun.");
 }
 if(r.mode==="record")return report(r.note);
 let rounds=r.rounds,note=r.note,kind=name;
 const changes=[],extra={};
 if(name==="Protection From Fire"&&a.uuid===b.uuid){
  extra.firePool=12*rank;
  note="Normal fires ignored. Absorbs "+extra.firePool+" points of magical fire.";
 }
 if(r.ray===5)kind="petrified";
 if(r.ray===6)kind="Insanity";
 if(r.ray===7)return report("GM transfers the target to another plane.");
 if(name==="Foresight"&&a.uuid===b.uuid){
  changes.push(add("combat.armorClass",-2));
  extra.foresight=true;
 }
 if(name==="Bigby's Crushing Hand"){
  await mark(name,[],rounds,{pulse:0});
  await deal(a,b,await dice(a,"1d10",name),"B",adjust);
  return report(note);
 }
 if(name==="Bigby's Clenched Fist"){
  const n=await dice(a,"1d20",name);
  const count=n<13?1:n<17?2:n<20?3:4;
  await deal(a,b,await dice(a,count+"d6",name),"B",adjust);
  if(n>=17&&!immune(b,"stunned","magical"))await mark("stunned",[],n===20?3:1);
  await grantSpell(a,a,name,name,[],rounds);
  return report(note);
 }
 if(name==="Maze"){
  const [formula,scale]=mazeDie(stat(b,"intelligence"));
  rounds=scale*await dice(b,formula,name+" - duration");
 }
 if(name==="Incendiary Cloud"){extra.pulse=0;extra.cloudBonus=guard}
 if(name==="Mass Charm")kind="charm";
 if(name==="Power Word, Blind"){
  kind="blind";
  changes.push(override("token.sight.enabled",false),add("training.attack",-4),add("training.save",-4),add("combat.armorClass",4));
 }
 if(name==="Otto's Irresistible Dance")changes.push(add("combat.armorClass",4));
 if(r.wizardSymbol&&!["Pain","Hopelessness"].includes(r.variant)){
  const v=r.variant;
  if(v==="Death"){
   if(!isDead(b))await markDeath(b,grant,false,"Symbol");
   return report("Death rune triggered.");
  }
  if(v==="Sleep"&&(hd(b)>8||hd(b)===8&&b.system.training.hdBonus>0||undead(b)))return report("Unaffected.");
  kind={Fear:"frightened",Stunning:"stunned",Insanity:"Insanity"}[v]??"Symbol - "+v;
  if(immune(b,v==="Sleep"?"sleep":kind,"magical"))return report("Immune.");
  if(v==="Fear")rounds=rank;
  if(v==="Stunning")rounds=await dice(b,"3d4",name);
  if(v==="Discord")rounds=await dice(b,"5d4",name);
  if(v==="Sleep")rounds=10*await dice(b,"1d12+4",name);
  note=r.note+" GM resolves behavior and dropped items.";
 }else if(name==="Symbol"){
  kind="Symbol - "+r.variant;
  if(r.variant==="Hopelessness"&&active(b,"Heroes' Feast"))return report("Immune.");
  rounds=10*await dice(b,{Pain:"2d10",Hopelessness:"3d4",Persuasion:"1d20"}[r.variant],kind);
  if(r.variant==="Pain")changes.push(add("training.attack",-4),add("abilities.dexterity.temporary",-2));
  note=r.variant+". "+note;
 }
 if(name==="Mass Invisibility")kind="Invisibility";
 if(name==="Sequester")kind="unconscious";
 if(name==="Creeping Doom")note=100*await dice(a,"1d6+4",name)+" insects. "+note;
 if(name==="Spell Immunity"){
  extra.spellName=r.variant;
  note="Protected against "+r.variant+".";
 }
 if(name==="Cloak of Bravery"){
  extra.bravery=5-r.count;
  note="Fear save +"+extra.bravery+". "+note;
 }
 if(name==="Protection From Lightning"&&a.uuid===b.uuid){
  extra.lightningPool=10*rank;
  note="Absorbs "+extra.lightningPool+" points of lightning damage.";
 }
 if(name==="Fire Shield"){
  extra.tested=[];
  extra.resist=r.variant==="Warm"?"cold":"fire";
  note=r.variant+" shield. +2 saves against "+extra.resist+" area spells. "+note;
 }
 if(name==="Heroes' Feast"){
  await cureHidden(b);await remove(b,"disease");
  await adjust(a,b,await dice(b,"1d4+4",name+" - healing"));
  changes.push(add("training.attack",1),add("training.morale",1));
  note="Blessed and immune to fear, panic, hopelessness and poison.";
 }
 if(name==="Tenser's Transformation"){
  extra.temporary=b.system.resources.hitPoints.value;
  changes.push(add("combat.armorClass",-Math.min(4,Math.max(0,b.system.combat.armorClass+10))));
 }
 if(name==="Control Weather")note="Area "+await dice(a,"4d4",name+" - area")+" square miles. Onset in "+await dice(a,"1d4",name+" - onset")+" turns.";
 if(name==="Mass Suggestion")kind="charm";
 if(name==="Eyebite"){
  kind={Charm:"charm",Fear:"frightened",Sleep:"sleep",Sicken:"Eyebite"}[r.variant];
  if(immune(b,kind,"magical"))return report("Immune.");
  if(kind==="frightened")rounds=await dice(b,"1d4",name+" - flight");
  if(kind==="Eyebite"){rounds=10*rank;note+=" GM halves movement and abilities or physical damage."}
 }
 if(name==="Mislead")kind="Improved Invisibility";
 if(kind==="Improved Invisibility")changes.push(add("training.save",4));
 if(name==="Hold Plant")kind="paralyzed";
 if(name==="Fire Charm")kind="charm";
 if(name==="Contagion"){
  if(has(b,"Paladin")||protectedBy(b,"disease"))return report("Disease immunity.");
  kind="disease";
  changes.push(...["strength","dexterity","charisma"].map(k=>add("abilities."+k+".temporary",-2)),add("training.attack",-2));
 }
 if(name==="Enervation")note="Temporary levels lost: "+Math.floor(rank/4)+". "+note;
 if(name==="Domination")kind="charm";
 if(name==="Shadow Door")kind="Invisibility";
 if(name==="Moonbeam")changes.push(override("token.light.bright",5));
 if(name==="Confusion"||name==="Chaos"){
  const n=await dice(b,"1d10",name+" - behavior");
  if(n!==1)extra.pulse=0;
  note=confusionAction(n);
 }
 if(name==="Sticks to Snakes"){
  const count=rank+await dice(a,"1d4",name);
  note="Up to "+count+" snakes. "+note;
 }
 if(name==="Evard's Black Tentacles")note=(rank+await dice(a,"1d4",name))+" tentacles. "+note;
 if(name==="Emotion"){
  const v=r.variant;
  note=v+". "+note;
  if(v==="Hope")changes.push(...["morale","attack","damage","save"].map(k=>add("training."+k,2)));
  if(v==="Happiness")changes.push(add("training.reaction",4));
  if(v==="Courage"){
   changes.push(add("training.attack",1),add("training.damage",3));
   extra.temporary=5;
  }
  if(v==="Fear"){
   if(immune(b,"frightened","magical"))return report("Fear immunity.");
   kind="frightened";
   rounds=await dice(b,"2d4","Emotion - panic");
  }
 }
 if(name==="Magical Vestment"){
  extra.baseAC=Math.max(1,5-Math.max(0,Math.floor((rank-5)/3)));
  note="Base AC "+extra.baseAC+". "+note;
 }
 if(name==="Protection From Evil, 10' Radius")changes.push(add("training.protection",2));
 if(name==="Hold Animal"||name==="Hold Undead")kind="paralyzed";
 if(name==="Suggestion")kind="charm";
 if(name==="Invisibility, 10' Radius")kind="Invisibility";
 if(name==="Barkskin"){
  if(worn(b,"armor")||active(b,"Armor"))return report("Incompatible armor.");
  extra.baseAC=6-Math.floor(rank/4);
  note="Base AC "+extra.baseAC+". GM applies +1 to saves against nonmagical attacks.";
 }
 if(name==="Resist Fire/Resist Cold"){
  extra.element=r.variant.toLowerCase();
  note=r.variant+" resistance. Half damage and +3 against matching spell attacks.";
 }
 if(name==="Continual Light")changes.push(override("token.light.bright",60),override("token.light.dim",60));
 if(name==="Darkness, 15' Radius")changes.push(override("token.light.negative",true),override("token.light.dim",15),override("token.light.bright",15));
 if(name==="Strength"){
  const gain=await dice(a,strengthDie(b),name);
  const old=active(b,name)?.getFlag(ns,"strengthGain")??0;
  const before=stat(b,"strength")-old;
  const boost=Math.max(0,Math.min(18-before,gain));
  extra.strengthGain=boost;
  changes.push(add("abilities.strength.temporary",boost));
  note="STR +"+boost+". GM checks racial limits"+(before+gain>18?" and exceptional Strength.":".");
 }
 if(name==="Ray of Enfeeblement"){
  if(b.type==="character"&&!["L","H","G"].includes(b.system.training.size)){
   changes.push(add("abilities.strength.temporary",Math.min(0,5-stat(b,"strength"))));
  }else changes.push(add("training.attack",-2),add("training.damage",-1));
 }
 if(name==="Web")changes.push(add("resources.movement",0,"override"));
 if(name==="Scare")changes.push(add("training.reaction",-2),add("training.attack",-1),add("training.damage",-1),add("training.save",-1));
 if(name==="Irritation")changes.push(add("combat.armorClass",1),add("training.attack",-2));
 if(name==="Pyrotechnics"){
  kind="blind";
  changes.push(override("token.sight.enabled",false),add("training.attack",-4));
 }
 if(name==="Goodberry"){
  extra.berries=await dice(a,"2d4","Goodberry - berries");
  note=extra.berries+" enchanted berries. GM tracks use, up to 8 HP per day.";
 }
 if(name==="Obscurement"){
  extra.visibility=await dice(a,"2d4","Obscurement - visibility");
  note="Visibility "+extra.visibility+" ft. GM places mist.";
 }
 if(name==="Spiritual Hammer"){
  const bonus=Math.min(3,Math.ceil(rank/6));
  note="GM resolves attacks at +"+bonus+". Damage 1d4+"+(bonus+1)+" or 1d4+"+bonus+" against large targets.";
 }
 if(name==="Snake Charm"){
  const angry=r.variant==="Angry",calm=r.variant==="Calm";
  const roll=await dice(a,angry?"1d4+4":calm?"1d3":"1d4+2",name);
  rounds=angry?roll:roll*10;
  note="Charmed ("+r.variant+").";
 }
 if(name.startsWith("Tasha"))extra.pulse=0;
 if(name==="Heat Metal"){
  if(heatProtected(b))return report("Protected from heat.");
  extra.pulse=0;
  note="Metal warms. Damage in rounds 2 through 6. Remove the effect if contact ends.";
 }
 const status={petrified:"petrified",sleep:"sleep",frightened:"fear","Improved Invisibility":"invisible",paralyzed:"paralysis",charm:"charmed",Invisibility:"invisible"}[kind];
 if(status)await grantSpell(a,b,kind,name+" - "+a.name,changes,rounds,"icons/svg/aura.svg",[status],extra);
 else await mark(kind,changes,rounds,extra);
 return report((rounds?rounds+" rounds. ":"")+note);
}
function heatProtected(b){
 return warded(b,"fire")||fireWard(b,"fire",10,"1d4").bonus>0;
}

async function exposureDamage(a,b,name,step=0){
 if(name==="Death Fog")return deal(a,b,2**Math.min(step,3),"acid",adjust);
 if(name==="Insect Plague")return adjust(a,b,-1);
 if(immune(b,"poisoned","magical")||undead(b))return;
 await deal(a,b,await dice(a,"1d10","Cloudkill - "+b.name),"poison",adjust);
}

// Pause at each unresolved player save, even when the clock jumps several rounds.
async function cloudRounds(a,b,e,cast){
 const combat=game.combat;
 const elapsed=cast.combat&&combat?.started&&combat.id===cast.combat?combat.round-cast.round:Math.floor((game.time.worldTime-cast.time)/60);
 if(e.getFlag(ns,"cloudPending"))return;
 for(let step=e.getFlag(ns,"pulse")+1;step<=Math.min(4,elapsed);step++){
  if(step<2||isDead(b)||submerged(b)){await e.setFlag(ns,"pulse",step);continue}
  const damage=await dice(a,cast.rank+(step===3?"d4":"d2"),"Incendiary Cloud - "+b.name+" - round "+(step+1));
  const mod=e.getFlag(ns,"cloudBonus")??0;
  let ok=!!e.getFlag(ns,"cloudSaved");
  if(!ok&&b.hasPlayerOwner&&saveStats){
   const {target,bonus}=saveStats(b,"spell",mod);
   await publishSaves(a,cast.name,[{state:"pending",uuid:b.uuid,name:b.name,category:"spell",target,bonus,damage,damageType:"fire",half:true,cast,cloudStep:step}]);
   await e.setFlag(ns,"cloudPending",step);
   await e.setFlag(ns,"pulse",step);
   return;
  }
  if(!ok)ok=await save(b,"spell",mod);
  if(ok)await e.setFlag(ns,"cloudSaved",true);
  await deal(a,b,ok?Math.floor(damage/2):damage,"fire",adjust,!ok);
  await e.setFlag(ns,"pulse",step);
 }
}

// A persisted cursor prevents duplicate ticks from simultaneous combat and time hooks.
export async function advanceSpellDamage(b,e,cast){
 if(!game.user?.isGM||game.user!==game.users.activeGM)return;
 const combat=game.combat;
 const inCombat=cast.combat&&combat?.started&&combat.id===cast.combat;
 const elapsed=inCombat?combat.round-cast.round:Math.floor((game.time.worldTime-cast.time)/60);
 const limit=Math.min(elapsed,(cast.endTime-cast.time)/60-1);
 if(!(limit>e.getFlag(ns,"pulse"))||cast.name.startsWith("Tasha")&&e.getFlag(ns,"pulse")>=3)return;
 await tracked(b,[],cast.name+" - ongoing damage",async()=>{
  if(game.user!==game.users.activeGM||!b.effects.some(v=>v.id===e.id&&v.getFlag(ns,"spellCast")?.id===cast.id))return;
  if(cast.name.startsWith("Tasha")){
   const step=Math.min(limit,3);
   if(step<=e.getFlag(ns,"pulse"))return;
   const changes=step<3?[]:b.type==="character"?[add("abilities.strength.temporary",-2)]:[add("training.attack",-2),add("training.damage",-2)];
   await e.update({"flags.adnd2e-native.pulse":step,"system.changes":changes});
   await say(b,cast.name+" - "+(step===1?"Collapsed with laughter.":step===2?"Recovering this round.":"Weakened for the remaining rounds."));
   return;
  }
  const caster=await fromUuid(cast.caster)??b;
  if(cast.name==="Incendiary Cloud")return cloudRounds(caster,b,e,cast);
  for(let step=e.getFlag(ns,"pulse")+1;step<=limit;step++){
   if(cast.name==="Bigby's Crushing Hand"){
    if(isDead(b)){await e.delete();break}
    await deal(caster,b,await dice(caster,step<3?"2d10":"4d10",cast.name),"B",adjust);
    await e.setFlag(ns,"pulse",step);
    continue;
   }
   if(["Insect Plague","Cloudkill","Death Fog"].includes(cast.name)){
    if(isDead(b)){await e.delete();break}
    await exposureDamage(caster,b,cast.name,step);
    await e.setFlag(ns,"pulse",step);
    continue;
   }
   if(cast.name==="Confusion"||cast.name==="Chaos"){
    const n=await dice(b,"1d10",cast.name+" - round "+(step+1));
    await e.setFlag(ns,"pulse",n===1?Number.MAX_SAFE_INTEGER:step);
    await say(b,b.name+" - "+cast.name+" - "+confusionAction(n));
    if(n===1)break;
    continue;
   }
   const heat=cast.name==="Heat Metal",formula=pulseDice(cast.name,step);
   if(heat&&heatProtected(b)){
    await e.delete();
    return say(b,"Fire protection ended Heat Metal.");
   }
   if(formula){
    const value=await dice(caster,formula,cast.name+" - "+b.name+" - round "+(step+1));
    await deal(caster,b,value,heat?"fire":"acid",adjust);
    if(heat&&step===4)await say(b,"Heat Metal - GM checks exposed body parts and the spell save for injury.");
   }
   await e.setFlag(ns,"pulse",step);
  }
 });
}

// Expiry runs in the GM's tracked transaction. Recheck occupancy before rolling.
export async function detonate(a,e,cast){
 const ids=e.getFlag(ns,"blastTargets");
 if(!game.user.isGM||!Array.isArray(ids)||cast.caster!==a.uuid)return;
 const original=(await Promise.all(ids.slice(0,100).map(id=>fromUuid(id)))).filter(v=>v?.documentName==="Actor");
 const pool=[...new Map([...original,...Array.from(game.user.targets??[],t=>t.actor).filter(Boolean)].map(v=>[v.uuid,v])).values()];
 const selected=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Delayed Blast Fireball - detonation"},
  content:"<p>Check occupants within 20 ft. Original targets are checked. GM targets are also listed.</p>"+pool.map((v,i)=>'<label style="display:block"><input type="checkbox" name="victim" value="'+i+'" '+(original.includes(v)?"checked":"")+'> '+esc(v.name)+'</label>').join(""),
  ok:{label:"Detonate",callback:(_,btn)=>Array.from(btn.form.querySelectorAll("input:checked"),el=>pool[el.value])},rejectClose:false
 });
 if(!selected?.length)return say(a,"Delayed Blast Fireball - no targets confirmed. GM resolves manually if needed.");
 const rank=cast.rank,name=cast.name,requests=[],action={name,rank,cast,kind:"wizard",level:7};
 const custom=compileRule(firstRule("wizard.7.delayed-blast-fireball"),rank);
 custom.rolled=await dice(a,custom.value,name);
 try{
  for(const b of selected){
   if(!pool.includes(b)||!(b.system.resources.hitPoints.max>0&&b.system.combat.saves.spell>0)){await say(a,"Check missing HP or save. GM resolves manually.");continue}
   includeActor(b);
   await effect(a,b,action,{},custom,null,0,requests);
  }
 }finally{await publishSaves(a,name,requests)}
}

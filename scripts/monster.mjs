import scenes from "./raven-scenes.mjs";
import {ravenEnabled} from "./ravenloft.mjs";
import {turnOptions} from "./turning.mjs";
import {conditions} from "./conditions.mjs";
const ns="adnd2e-native";
export const isMonster=a=>a?.type==="npc"&&!a.getFlag?.(ns,"partyVault");
const check=(v,m)=>{if(!v)throw Error(m)};
export function hitDice(hd,bonus=0){
 if(!Number.isFinite(hd)||hd<=0||hd>100||!Number.isInteger(hd*4)||!Number.isSafeInteger(bonus))return "";
 const whole=Math.floor(hd),fraction=(hd-whole)*8;
 return [whole?whole+"d8":"",fraction?"1d"+fraction:""].filter(Boolean).join("+")+(bonus>0?"+":"")+(bonus||"");
}
export function xpValue(hd,bonus=0,adjust=0){
 if(!hd)return 0;
 const tier=hd+adjust;
 if(tier<1||tier===1&&bonus< -1)return 7;
 if(tier>=13)return 3000+1000*(Math.floor(tier)-13);
 if(tier>=11)return 2000;
 if(tier>9||tier===9&&bonus>0)return 1400;
 return [7,15,35,65,120,175,270,420,650,975][Math.ceil(tier)+(Number.isInteger(tier)&&bonus>0?1:0)];
}
export const naturalSpeed=a=>({T:0,S:3,M:3,L:6,H:9,G:12})[a.system.training.size]??3;
const effects={...conditions,disease:["Disease"],level:["Level drain (effect)"],energy:["Energy drain (permanent)"],...Object.fromEntries(["strength","dexterity","constitution","intelligence","wisdom","charisma"].map(k=>[k,[k.toUpperCase()+" drain"]]))};
const types=["B","P","S"],sizes=["T","S","M","L","H","G"];
export const profiles=a=>(a.system.monster?.attacks??[]).map(({name,count,damage,bonus,speed="",durationRoll="",durationTurns=false,effect="",rounds=1,saveMod=0,criticalKind="",criticalSize="",poisonDamage="0",allowSave=true,drain=1})=>({...(speed!==""?{speed}:{}),...(durationRoll||durationTurns?{durationRoll,durationTurns}:{}),poisonDamage,allowSave,drain,criticalKind,criticalSize,name,count,damage,bonus,effect,rounds,saveMod}));
export function validDuration(value){
 if(!value)return true;
 const match=/^([1-9]\d?)d([1-9]\d?)(?:\+(\d{1,3}))?$/.exec(value);
 return !!match&&Number(match[1])*Number(match[2])+Number(match[3]||0)<=999;
}
export function sequence(a){
 check(isMonster(a)&&!a.system.training.transformed,"Select an NPC in its normal form.");
 const rows=profiles(a);
 check(rows.length&&rows.length<=12,"Add a natural attack first.");
 const strikes=[];
 for(const r of rows){
  check(r.speed==null||/^[0-9]{1,2}$/.test(r.speed),"Use speed 0-99 or leave blank for size.");
  check((!r.criticalKind||types.includes(r.criticalKind))&&(!r.criticalSize||sizes.includes(r.criticalSize)),"Invalid critical profile.");
  check(validDuration(r.durationRoll),"Use duration dice such as 1d6+2 or clear the field for fixed rounds.");
  check((!r.effect||Object.hasOwn(effects,r.effect))&&Number.isInteger(r.rounds)&&r.rounds>=0&&r.rounds<=9999&&Number.isInteger(r.saveMod)&&Math.abs(r.saveMod)<=99,"Check effect, rounds and save adjustment.");
  check(typeof r.allowSave==="boolean"&&Number.isInteger(r.drain)&&r.drain>=1&&r.drain<=25&&/^(?:\d{1,4}|[1-9]\d?d[1-9]\d{0,2}(?:[+-]\d{1,3})?)$/.test(r.poisonDamage),"Check poison dice or drain amount.");
  check(typeof r.name==="string"&&r.name.trim()&&r.name.length<=48&&Number.isInteger(r.count)&&r.count>0&&r.count<=12&&Number.isInteger(r.bonus)&&Math.abs(r.bonus)<=50&&/^[1-9]\d?d[1-9]\d?([+-]\d{1,2})?$/.test(r.damage),"Check name, count, hit bonus and damage (e.g. 1d6+2).");
  for(let i=0;i<r.count;i++)strikes.push(r);
 }
 check(strikes.length<=24,"Maximum 24 strikes per routine.");
 return strikes;
}
export function monsterView(a){
 if(!isMonster(a))return null;
 const t=a.system.training,m=a.system.monster;
 const xp=xpValue(t.hd,t.hdBonus,m.xpAdjustment);
 const rows=profiles(a).map(r=>({...r,types:types.map(k=>({k,selected:k===r.criticalKind})),sizes:sizes.map(k=>({k,selected:k===r.criticalSize})),poison:r.effect==="poisoned",draining:!!r.effect&&!conditions[r.effect]&&r.effect!=="disease",choices:Object.entries(effects).map(([k,[label]])=>({k,label,selected:r.effect===k}))}));
 const immunities=Object.entries(conditions).map(([k,[label]])=>({k,label,on:!!m.immunities?.[k]}));
 const info=a.flags?.[ns];
 const sourceLink=/^https:\/\/www\.completecompendium\.com\/appendix\/[a-z0-9_-]+\/$/i.test(m.reference)?m.reference:null;
 const artNote={page:"Shared illustration from this source page",family:"Related creature artwork",default:"No matched portrait"}[info?.art];
 const scene=info?.world==="ravenloft"?scenes[info.bestiaryId]:null;
 const checks=scene&&ravenEnabled()&&game.user?.isGM?["Fear","Horror","Madness"]:[];
 if(checks.length&&info.bestiaryId==="zomblord-0-0")checks.push("Death Odor");
 return {scene,checks,odor:checks.includes("Death Odor"),sourceLink,artNote,review:info?.review?.join?.(", "),turnOptions:turnOptions(m),turnImmune:m.turnAs==="immune",routed:!!m.rout&&m.rout===globalThis.game?.combat?.id,shapes:["cone","line","circle"].map(k=>({k,selected:m.breathShape===k})),immunities,formula:hitDice(t.hd,t.hdBonus),xp,award:m.overrideXP?m.xp:xp,speed:naturalSpeed(a),rows,count:rows.reduce((n,r)=>n+r.count,0)};
}
export async function rollMonsterHP(a,silent=false){
 check(game.user.isGM&&isMonster(a),"GM only for NPCs.");
 const t=a.system.training,formula=hitDice(t.hd,t.hdBonus);
 check(formula,"Set HD from 0.25 to 100 in quarter increments.");
 check(!t.hitDiceLog?.trim(),"This NPC uses class HP. Retain the existing hit dice log or edit it in Abilities first.");
 const roll=await new Roll(formula).evaluate(),hp=Math.max(1,roll.total);
 await a.update({"system.resources.hitPoints.value":hp,"system.resources.hitPoints.max":hp});
 if(!silent)await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML(a.name+" · HP "+hp),whisper:[game.user.id]});
 return hp;
}
export function registerMonsterHP(){
 Hooks.on("createToken",async(token,options,userId)=>{
  if(!game.user.isGM||userId!==game.user.id||token.actorLink||!token.parent?.id||token.parent.pack)return;
  const a=token.actor;
  if(!isMonster(a)||!a.isToken||!a.system.monster.rollOnDrop||!a.system.training.hd)return;
  if(token._source?.delta?.system?.resources?.hitPoints?.value!=null)return;
  try{await rollMonsterHP(a,true)}catch(e){ui.notifications.warn(a.name+" · "+e.message)}
 });
}
export async function editMonster(a,cmd,index,field,value){
 check(game.user.isGM&&isMonster(a),"GM only.");
 if(cmd==="undead")return a.update({"system.training.creature":"Undead","system.monster.bloodless":true,"system.monster.immunities.sleep":true,"system.monster.immunities.poisoned":true});
 if(cmd==="roll"){
  if(a.system.resources.hitPoints.max>0&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Roll new HP?"},content:"<p>Replace current and maximum HP for this NPC?</p>",rejectClose:false}))return;
  return rollMonsterHP(a);
 }
 const rows=profiles(a);
 if(cmd==="add"){
  check(rows.length<12,"Maximum 12 attack rows.");
  rows.push({name:"Natural attack",count:1,damage:"1d6",bonus:0,effect:"",rounds:1,saveMod:0});
 }else{
  check(Number.isInteger(index)&&rows[index],"Reopen this NPC.");
  if(cmd==="remove")rows.splice(index,1);
  else{
   check(["durationRoll","durationTurns","name","speed","count","damage","bonus","poisonDamage","allowSave","drain","criticalKind","criticalSize","effect","rounds","saveMod"].includes(field),"Invalid field.");
   rows[index][field]=typeof value==="string"?value.trim():value;
  }
 }
 if(rows.length)sequence({type:"npc",system:{training:{},monster:{attacks:rows}}});
 await a.update({"system.monster.attacks":rows});
}

export function routineChoice(a,x){
 const all=sequence(a);
 const i=x.attackRow;
 if(i==null)return {speed:naturalSpeed(a),strikes:all,label:"Full attack - "+all.length+" strikes"};
 const rows=profiles(a),row=rows[i];
 check(Number.isInteger(i)&&i>=0&&row,"Choose a valid natural attack.");
 const speed=row.speed==null?naturalSpeed(a):Number(row.speed);
 return {speed,strikes:x.fullRoutine?all:Array(row.count).fill(row),label:(x.fullRoutine?"Full attack - initiative by ":"")+row.name+(x.fullRoutine?"":" x"+row.count)};
}

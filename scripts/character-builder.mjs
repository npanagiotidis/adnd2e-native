import {stats,saves,races,alignments,raceIssue,options,ancestry,sightRange,progression,classGroup} from "./core.mjs";
import {exceptional,warrior,constitution} from "./abilities.mjs";
import {advancement} from "./advancement.mjs";
import {paths} from "./careers.mjs";
import {proficiencyView,purchase} from "./proficiencies.mjs";
import {catalog} from "./gear.mjs";

const check=(v,m)=>{if(!v)throw Error(m)};
const ns="adnd2e-native";
const empty=()=>({weapons:[],nonweapon:[],specialty:""});
const funds={warrior:"5d4",priest:"3d6",psion:"3d4",rogue:"2d6",wizard:"1d4+1"};
export const gear=catalog.filter(i=>i.system.kind!=="repair-supplies");
export const cost=i=>i.system.price*(i.system.quantity??1);
export function eligible(a){
 if(a?.type!=="character"||!a.isOwner||a.pack||a.getFlag?.(ns,"partyVault"))return false;
 const s=a.toObject().system,id=s.identity,t=s.training,p=s.proficiencies;
 if(!p||!s.magic||!id||!t)return false;
 return id.level===1&&!id.className&&!id.race&&!id.raceItemId&&!id.paths?.length&&!id.dual&&!id.experience&&
  !t.hitDiceLog&&!t.fixedHP&&!t.energyLoss?.length&&!t.conLoss&&!t.revived&&!s.resources.hitPoints.max&&!s.resources.hitPoints.value&&
  !p.weapons.length&&!p.specialty&&!p.nonweapon.length&&!s.magic.prepared.length&&!s.magic.known.length&&
  !a.items.some(i=>i.type==="race"||i.type==="class");
}
export function draft(a){
 check(eligible(a),"Use a new level 1 character with no race, class, XP, HP or training.");
 const s=a.toObject().system;
 return {revision:a._stats?.modifiedTime,original:JSON.stringify(s),name:a.name,race:"",alignment:s.identity.alignment||"N",className:"",
  scores:stats.map(k=>s.abilities[k].value),method:"Manual",prof:empty(),cart:[],fundsRoll:null,scoreRolls:[],
  existingMoney:Object.values(s.resources.coins).some(n=>n>0),noFunds:false};
}
export function baseScores(d){
 check(d.scores.length===6&&d.scores.every(n=>Number.isInteger(n)&&n>=3&&n<=18),"Enter six whole scores from 3 to 18.");
 return Object.fromEntries(stats.map((k,i)=>[k,{value:d.scores[i],temporary:0}]));
}
export function details(d){
 const base=baseScores(d);
 check(Object.hasOwn(races,d.race),"Choose a race.");
 const issue=raceIssue(base,d.race);
 check(!issue,"Race requirements: "+issue);
 check(alignments.includes(d.alignment),"Choose an alignment.");
 const selected=options(base,d.race,d.alignment).find(c=>c.name===d.className);
 check(selected&&!selected.issue,selected?.issue||"Choose an eligible class.");
 const identity={race:d.race,alignment:d.alignment,className:d.className,level:1,experience:0};
 const abilities=structuredClone(base);
 for(const [k,n] of Object.entries(races[d.race].mods))abilities[k].value+=n;
 const preview={type:"character",system:{identity,abilities,training:{},proficiencies:d.prof}};
 const rows=paths(identity);
 const dice=rows.map(({name})=>advancement({system:{identity:{...identity,className:name}}}).dice);
 const con=constitution(abilities.constitution.value,warrior(preview));
 const money=Object.keys(funds).find(k=>rows.some(p=>classGroup(p.name)===k));
 return {base,preview,rows,dice,con,money:funds[money],exceptional:exceptional(preview),combat:progression(d.className,1),prof:proficiencyView(preview)};
}
export function train(d,cmd,key,detail=""){
 const {preview}=details(d);
 // Removal affects only this uncommitted draft.
 d.prof=purchase(preview,cmd,key,detail,["removeWP","removeNW","unspecialize","decrease"].includes(cmd));
}
export function budget(d){
 const model=details(d),roll=d.fundsRoll;
 const gp=d.existingMoney||d.noFunds?0:roll?.formula?.replaceAll(" ","")===model.money?roll.total*10:null;
 const items=d.cart.map(n=>{check(Number.isInteger(n)&&gear[n],"Unknown equipment.");return gear[n]});
 const spent=items.reduce((sum,i)=>sum+cost(i),0);
 return {gp,items,spent,left:(gp??0)*100-spent};
}
export function startingHP(model,results){
 check(results.length===model.dice.length&&results.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=Number(model.dice[i].slice(2))),"Check starting Hit Dice.");
 return Math.max(1,Math.floor(results.reduce((sum,n)=>sum+Math.max(n,model.con.minimum),0)/results.length)+model.con.hp);
}
export function validate(d){
 check(d.name.trim()&&d.name.trim().length<=100,"Enter a character name (up to 100 characters).");
 const model=details(d),money=budget(d);
 check(!model.prof.invalid,"Check proficiency slots and restrictions.");
 check(money.gp!==null&&Number.isSafeInteger(money.left)&&money.left>=0,"Roll starting funds or skip them. Check the equipment total.");
 check(!money.items.length||!d.existingMoney&&!d.noFunds,"Clear equipment before skipping funds.");
 return model;
}
const active=new Set();
export async function finish(a,d,{visionEffect,rollLineage}){
 const m=validate(d),cash=budget(d),name=d.name.trim();
 const unchanged=()=>check(eligible(a)&&a._stats?.modifiedTime===d.revision&&JSON.stringify(a.toObject().system)===d.original,"Character changed. Reopen the builder.");
 unchanged();
 check(!active.has(a.uuid),"Already creating this character.");
 active.add(a.uuid);
 try{
  const hpRolls=[];
  for(const formula of m.dice)hpRolls.push(await new Roll(formula).evaluate());
  const hp=startingHP(m,hpRolls.map(r=>r.total));
  const strength=m.exceptional?await new Roll("1d100").evaluate():null;
  const range=d.race==="Halfling"?await rollLineage(a):sightRange(d.race);
  const race=ancestry(d.race);
  if(range)race.effects.push(visionEffect(range));
  const delta={name,"system.identity.race":d.race,"system.identity.alignment":d.alignment,"system.identity.className":d.className,
   "system.identity.paths":m.rows.length>1?m.rows:[],"system.combat.thac0":m.combat.thac0,"system.proficiencies":structuredClone(d.prof),
   "system.resources.hitPoints.max":hp,"system.resources.hitPoints.value":hp,"system.training.hitDiceLog":m.rows.length===1?String(hpRolls[0].total):"",
   "system.training.initialCon":m.preview.system.abilities.constitution.value,"system.training.exceptional":strength?.total??0};
  for(const key of saves)delta["system.combat.saves."+key]=m.combat.saves[key];
  for(const key of stats)delta["system.abilities."+key+".value"]=m.base[key].value;
  if(d.race==="Halfling")delta["system.training.stout"]=range;
  if(!d.existingMoney&&!d.noFunds){
   delta["system.resources.coins.gp"]=Math.floor(cash.left/100);
   delta["system.resources.coins.sp"]=Math.floor(cash.left%100/10);
   delta["system.resources.coins.cp"]=cash.left%10;
  }
  unchanged();
  const created=await a.createEmbeddedDocuments("Item",[race,...cash.items.map(i=>structuredClone(i))]);
  const item=created.find(i=>i.type==="race");
  try{
   check(item&&created.length===cash.items.length+1&&a.isOwner&&JSON.stringify(a.toObject().system)===d.original&&a.items.filter(i=>i.type==="race").length===1,"Character or inventory changed during creation.");
   delta["system.identity.raceItemId"]=item.id;
   await a.update(delta);
   check(a.system.identity.raceItemId===item.id,"Character update cancelled.");
  }catch(err){
   if(created.length&&(!item||a.system.identity.raceItemId!==item.id))await a.deleteEmbeddedDocuments("Item",created.map(i=>i.id));
   throw err;
  }
  const summary=[name,d.race,d.className,d.alignment,"HP "+hp,"THAC0 "+m.combat.thac0,d.method+" "+d.scores.join("/"),strength?"STR 18/"+(strength.total===100?"00":String(strength.total).padStart(2,"0")):"",!d.noFunds&&!d.existingMoney?cash.gp+" gp, spent "+cash.spent/100+" gp":""].filter(Boolean).join(" / ");
  try{
   await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:foundry.utils.escapeHTML(summary),rolls:[...d.scoreRolls,...(!d.noFunds&&!d.existingMoney?[d.fundsRoll]:[]),...hpRolls,...(strength?[strength]:[])],whisper:[...new Set([game.user.id,...game.users.filter(u=>u.isGM).map(u=>u.id)])]});
  }catch{ui.notifications.warn("Character created. Could not post the roll summary.")}
  return hp;
 }finally{active.delete(a.uuid)}
}

import {protectedBy} from "./gear-wards.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native";
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=v=>foundry.utils.escapeHTML(String(v));
const now=()=>game.time?.worldTime??0;
const gm=()=>game.user?.isGM&&game.user.id===game.users.activeGM?.id;
const flag=e=>e.getFlag?.(ns,"potion");
const change=(key,value,type="add",priority=20)=>({key:"system."+key,type,value:String(value),priority});
const recipes={
 speed:{kind:"Haste",roll:"5d4",changes:[change("resources.movement",2,"multiply",100)],note:"Double movement and attacks. Permanent aging +1 year."},
 invisibility:{kind:"Invisibility",roll:"1d4+2",turns:true,statuses:["invisible"],note:"Attacking ends invisibility."},
 flying:{kind:"Fly",changes:[change("resources.movement",18,"override",90)],note:"Flight MV 18."},
 "water breathing":{kind:"Water Breathing",roll:"1d10+60",note:"Underwater breath checks suspended."},
 "fire resistance":{kind:"Fire Resistance",rounds:10,note:"Normal fire immunity. Intense fire saves +4 and damage -2 per die."},
 "giant strength":{kind:"Giant Strength",warrior:true},
 invulnerability:{kind:"Invulnerability",warrior:true,roll:"5d4",changes:[change("combat.armorClass",-2),change("training.save",2)],note:"AC and saves improved by 2. Protection from ordinary attacks."},
 levitation:{kind:"Levitate",note:"GM handles vertical movement and the 600 lb limit."},
 esp:{kind:"ESP",roll:"5d8",note:"GM resolves thoughts."},
 clairvoyance:{kind:"Clairvoyance",note:"GM describes the distant view."},
 clairaudience:{kind:"Clairaudience",note:"GM describes distant sounds."}
};
function recipe(i){
 if(i.type!=="equipment")return;
 const key=/^Potion of (.+)$/i.exec(i.name.trim())?.[1].toLowerCase();
 return Object.hasOwn(recipes,key)?recipes[key]:null;
}
export function potionHint(i){
 if(i.type!=="equipment"||i.system.secretId)return "";
 if(/^Potion of (Healing|Extra-healing)$/i.test(i.name))return "Restore "+(/Extra/i.test(i.name)?"3d8+3":"2d4+2")+" HP. Requires a living, injured target.";
 const p=recipe(i);
 if(!p)return "";
 return p.kind+" / "+(p.rounds?p.rounds+" rounds":(p.roll??"1d4+4")+(p.turns||!p.roll?" turns":" rounds"))+". "+(p.note||"Giant type rolled on use.");
}
export function readyPotion(i){
 const s=i?.system;
 return !!(i?.type==="equipment"&&s&&!s.secretId&&!s.ground&&!s.bag&&s.quantity===1&&s.chargeMax>0&&s.chargeCost>=1&&s.charges>=s.chargeCost&&
  (recipe(i)||/^Potion of (Healing|Extra-healing)$/i.test(i.name)));
}
function has(a,kind){
 return a?.effects?.some(e=>e.active&&!e.duration?.expired&&e.getFlag?.(ns,"kind")===kind);
}
export function potionActive(a,kind){
 return !!a?.effects?.some(e=>e.active&&!e.duration?.expired&&flag(e)?.kind===kind);
}
export function fireWard(a,type,damage,formula){
 const ring=type==="fire"&&protectedBy(a,"flame");
 if(type!=="fire"||!ring&&!potionActive(a,"Fire Resistance"))return {damage,bonus:0};
 const dice=Array.from(String(formula).matchAll(/(\d*)d\d+/gi),m=>Number(m[1]||1)).reduce((n,v)=>n+v,0);
 return {damage:Math.max(ring?Math.min(damage,dice):0,damage-2*dice),bonus:4};
}
export function protectedAttack(a,b,natural,weapon,ammo,enchanted){
 if(!potionActive(b,"Invulnerability"))return false;
 if(natural)return (a.system.training.hd||a.system.identity.level||0)<4||!(a.system.monster?.naturalMagic>0);
 return !enchanted&&!weapon?.magicBonus&&!ammo?.magicBonus;
}
function validate(a,p,api){
 check(!api.isDead(a)&&!api.blocked(a),"Unable to drink a potion.");
 check(!has(a,p.kind),"This effect is already active.");
 if(p.warrior)check(a.system.identity.className.split("/").some(c=>["Fighter","Paladin","Ranger"].includes(c)),"Warriors only.");
 if(p.kind==="Giant Strength")check(!a.system.training.transformed&&!has(a,"gear-giant"),"Remove the girdle and return to normal form first.");
 if(p.kind==="Haste")check(!has(a,"Slow"),"Resolve Slow before using Speed.");
}
export async function planPotion(i,api){
 const p=recipe(i);
 if(!p)return null;
 const a=i.actor,rolls=[];
 validate(a,p,api);
 async function dice(formula,label){
  const r=await new Roll(formula).evaluate();
  rolls.push({r,label});
  return r.total;
 }
 const turns=p.turns||!p.roll;
 const rounds=p.rounds??(await dice(p.roll??"1d4+4","duration in "+(turns?"turns":"rounds")))*(turns?10:1);
 let changes=p.changes??[],note=p.note;
 if(p.kind==="Giant Strength"){
  const n=await dice("1d20","giant type"),j=[6,10,14,17,19,20].findIndex(x=>n<=x);
  note=["Hill","Stone","Frost","Fire","Cloud","Storm"][j]+" Giant / STR "+(19+j);
  changes=[change("abilities.strength.value",19+j,"override",130),change("abilities.strength.temporary",0,"override",130)];
 }
 return {p,rounds,changes,note,rolls};
}
export async function drink(i,plan,api,expected,left,content){
 const {p,rounds,changes,note,rolls}=plan,a=i.actor;
 check(gm()&&recipe(i)===p&&i.system.quantity===1&&i.system.chargeCost===expected-left&&i.system.charges===expected&&!i.system.secretId&&!i.system.ground&&!i.system.bag&&a.items.get(i.id)===i,"Potion changed. Try again.");
 validate(a,p,api);
 const start=foundry.documents.ActiveEffect.implementation.getEffectStart();
 const combat=game.combat?.started?game.combat:null;
 const timer={kind:p.kind,end:now()+rounds*60,combat:combat?.id??"",startRound:combat?.round??0,startTime:now()};
 const data={name:i.name,img:i.img||"icons/svg/potion.svg",origin:i.uuid,transfer:false,start,
  duration:{units:"seconds",value:rounds*60,expiry:null,expired:false},statuses:p.statuses??[],
  flags:{[ns]:{kind:p.kind,potion:timer}},system:{changes:structuredClone(changes)}};
 let effect;
 try{
  await i.update({"system.charges":left});
  check(i.system.charges===left,"Charge update cancelled.");
  [effect]=await a.createEmbeddedDocuments("ActiveEffect",[data]);
  check(effect,"Potion effect cancelled.");
  if(p.kind==="Haste"){
   const years=(a.system.training.magicalYears??0)+1;
   await a.update({"system.training.magicalYears":years});
   check(a.system.training.magicalYears===years,"Aging cancelled.");
  }
 }catch(error){
  if(effect)await effect.delete();
  if(i.system.charges===left)await i.update({"system.charges":expected});
  throw error;
 }
 const speaker=ChatMessage.getSpeaker({actor:a});
 await ChatMessage.create({speaker,content:content+"<br>"+rounds+" rounds / "+esc(note)});
 for(const {r,label} of rolls)await r.toMessage({speaker,flavor:esc(i.name+" - "+label)});
}
export async function expirePotions(){
 if(!gm())return;
 const actors=[...(game.actors??[]),...(game.combat?.combatants??[]).map(c=>c.actor),...(globalThis.canvas?.tokens?.placeables??[]).map(t=>t.actor)];
 const combat=game.combat?.started?game.combat:null;
 for(const a of new Map(actors.filter(a=>a?.effects).map(a=>[a.uuid,a])).values()){
  for(const e of [...a.effects]){
   const t=flag(e);
   if(!t?.end)continue;
   // A combat round also advances world time. Count the larger interval once.
   const same=combat&&t.combat===combat.id;
   const byRound=same?Math.max(t.roundTime??0,t.startTime+Math.max(0,combat.round-t.startRound)*60):t.roundTime??0;
   if(Math.max(now(),byRound)>=t.end||e.duration?.expired){
    await e.delete();
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:esc(a.name+" - "+e.name+" ended")});
   }else if(same&&byRound>now()&&byRound!==(t.roundTime??0)){
    await e.setFlag(ns,"potion",{...t,roundTime:byRound});
   }else if(!same&&(combat||t.combat)){
    await e.setFlag(ns,"potion",{...t,end:t.end-Math.max(0,byRound-now()),roundTime:0,combat:combat?.id??"",startRound:combat?.round??0,startTime:now()});
   }
  }
 }
}
export function registerPotions(){
 for(const event of ["ready","canvasReady","userConnected","updateWorldTime","combatStart","updateCombat","deleteCombat"])
  Hooks.on(event,()=>{if(gm())queue(expirePotions).catch(e=>ui.notifications.warn(e.message))});
}

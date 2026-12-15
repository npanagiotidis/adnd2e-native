import {bound} from "./magic-items.mjs";
import {deal} from "./damage.mjs";
import {battlefield,provokeAction} from "./battlefield.mjs";
import {score,physical,dexterity,defense} from "./abilities.mjs";
import {parryBonus,worn,effectiveSpeed,equipmentAC,validDamage} from "./items.mjs";
import {relocate} from "./load.mjs";
import {trainingFor} from "./proficiencies.mjs";
import {findMember,plan} from "./tactics.mjs";
import {intercept,shielded} from "./defenses.mjs";
import {resolveFumble} from "./criticals.mjs";
import {anatomy} from "./injuries.mjs";
const ns="adnd2e-native",size=v=>Math.max(0,["T","S","M","L","H","G"].indexOf(v||"M"));
const titles={called:"Called Shot",disarm:"Disarm",trip:"Trip",shield:"Shield Punch",parry:"Parry",dual:"Two-Weapon Fighting",grapple:"Grapple",lock:"Wrestling lock",escape:"Escape",release:"Release"};
const regions=["Head","Torso","Abdomen","Right arm","Left arm","Right leg","Left leg","Tail"];
const check=(v,m)=>{if(!v)throw Error(m)};
const grip=a=>a.effects.find(e=>e.active&&e.getFlag(ns,"grip"));
const info=a=>grip(a)?.getFlag(ns,"grip");
const sizeGap=(a,b)=>size(a.system.training.size)-size(b.system.training.size);
const one=i=>i?.type==="weapon"&&!i.system.twoHands&&!i.system.ammo&&!["Bow","Crossbow","Thrown","Sling"].includes(i.system.category)&&validDamage(i.system.damageRoll);
export function offhands(a){
 const main=worn(a,"weapon");
 if(!one(main)||worn(a,"shield"))return [];
 return a.items.filter(i=>i.id!==main.id&&one(i)&&!i.system.ground&&!i.system.bag&&i.system.quantity!==0&&
 (size(i.system.size)<size(main.system.size)||/dagger|knife|dirk/i.test(i.system.proficiency||i.name))).map(i=>({id:i.id,name:i.name}));
}
export function maneuverView(a){
 const g=info(a);
 return {regions,offhands:offhands(a),hold:g?(g.holder?"Holding ":"Held by ")+g.name+(g.lock?" (locked)":""):""};
}
export function calledLocation(b,region){
 const body=anatomy(b),n=regions.indexOf(region);
 const loc=(body==="Humanoid"?[10,6,5,8,9,1,3,0]:[10,8,6,1,2,3,4,5])[n];
 check(loc&&!(body.includes("serpentine")&&n>=3&&n<=6),"Select a valid location for this anatomy.");
 return loc;
}
export function dualMods(a){
 const light=worn(a,"armor")?.system.category??"None";
 if(a.system.identity.className.split("/").includes("Ranger")&&["None","Leather","Padded / studded","Elven chain"].includes(light))return [0,0];
 const bonus=Math.max(0,dexterity(score(a,"dexterity")).reaction);
 return [-2,-4].map(v=>Math.min(0,v+bonus));
}
export function special(a,x,tokens){
 const k=x.technique;
 if(!k)return;
 check(x.name==="Attack"&&!x.id&&!x.routine&&!x.extra&&!x.charge&&!x.brace&&!x.pursuit&&!x.mode&&!a.system.training.transformed&&Object.hasOwn(titles,k),"Choose one maneuver with normal attack mode.");
 const b=tokens[0]?.actor,w=worn(a,"weapon"),shield=worn(a,"shield");
 check(Number.isSafeInteger(x.bonus)&&Math.abs(x.bonus)<=90,"Invalid attack modifier.");
 check(k==="parry"?!tokens.length:tokens.length===1&&b&&b.uuid!==a.uuid,"Target one opponent.");
 const label=titles[k]+(k==="called"?" - "+x.region:k==="parry"?" - AC -"+parryBonus(a):"");
 let speed=Number(a.system.combat.weaponSpeed)||0;
 if(k==="parry"){check(game.combat?.started&&findMember(a)&&game.combat.getFlag(ns,"roundState"),"Parry needs a combat declaration.");speed=0}
 if(k==="called"){check(!a.statuses?.has("prone"),"Stand before a called shot.");check(w,"Equip a weapon.");calledLocation(b,x.region);speed++}
 if(k==="shield"){check(shield&&!w?.system.twoHands,"Equip a shield and free the shield hand.");speed=shield.system.speed||4}
 if(k==="dual"){
  check(offhands(a).some(i=>i.id===x.offhand),"Select a smaller, carried off-hand weapon and remove your shield.");
  speed=Math.max(speed,effectiveSpeed(a.items.get(x.offhand)));
 }
 if(k==="disarm"){
  const foe=worn(b,"weapon");
  check(w&&foe&&!w.system.ammo&&size(foe.system.size)-size(w.system.size)<2,"Disarm requires suitable equipped weapons.");
  speed++;
 }
 if(k==="trip")check(w&&/bill|bola|bow|flail|harpoon|javelin|khopesh|lasso|mancatcher|net|pick|polearm|quarterstaff|scourge|spear|staff sling|whip|halberd|glaive|ranseur|partisan|trident|bardiche|voulge|guisarme|spetum|fork|pike|fauchard|corbin|lucern/i.test(w.system.proficiency||w.name),"Equip a tripping weapon.");
 if(["grapple","lock","release","escape"].includes(k)){
  speed=0;
  if(k==="grapple")check(!w&&!shield&&!grip(a)&&!grip(b),"Free both hands and end any existing hold.");
  else check(info(a)?.other===b.uuid&&info(b)?.other===a.uuid&&info(a).holder===(k!=="escape")&&(k!=="lock"||!info(a).lock),"Target your wrestling partner and select a valid action.");
 }
 return {label,speed,shield:shield?.id};
}
export function opposed(left,right,ability=false){
 if(!left.ok&&!right.ok)return "miss";
 if(left.ok!==right.ok)return left.ok?"win":"lose";
 if(left.n===right.n)return "tie";
 return (ability?left.n>right.n:left.n<right.n)?"win":"lose";
}
async function contestRoll(a,label,limit,ability=false){
 const r=await new Roll("1d20").evaluate(),n=r.total;
 const ok=ability?n!==20&&n<=limit:n===20||n!==1&&n>=limit;
 await r.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML(label+" - "+a.name+" needs "+limit+(ability?" or less":"+")+(ok?" - success":" - failed"))});
 return {n,ok,critical:ok&&n>=18&&n-limit>=5};
}
function need(a,ac,w,bonus=0){
 return a.system.combat.thac0-ac-physical(a,"Melee").hit-a.system.training.attack-(a.system.combat.loadHit||0)-bonus-
 (w?(w.system.attackBonus||0)+(w.system.magicBonus||0)+trainingFor(a,w,false).hit:0);
}
const wrestleAC=b=>10+defense(b)+(b.system.combat.loadAC||0)-(shielded(b,false)?1:0);
async function prone(a){if(!a.statuses?.has("prone"))await a.toggleStatusEffect("prone",{active:true})}
async function unbind(a,b){for(const actor of [a,b])await grip(actor)?.delete()}
async function bind(a,b,lock,grant){
 for(const [actor,other] of [[a,b],[b,a]]){
  const holder=actor===a;
  await grant(a,actor,"Wrestling",(holder?"Holding ":"Held by ")+other.name+(lock?" - locked":""),[{key:"system.resources.movement",type:"override",value:"0",priority:150}],0,"icons/svg/net.svg",[],{grip:{holder,other:other.uuid,name:other.name,lock}});
 }
}
export async function resolveSpecial(a,x,tokens,schedule,{grant,adjust,dice,say,hit}){
 const k=x.technique,{label}=special(a,x,tokens),b=tokens[0]?.actor,w=worn(a,"weapon");
 const tell=text=>say(a,label+" - "+a.name+(b?" vs "+b.name:"")+" - "+text);
 if(k==="release"){await unbind(a,b);return tell("Hold released")}
 if(schedule.combat)check(schedule.used<schedule.maximum,"No attacks remaining.");
 if(k==="parry"){
  await a.update({"system.training.round":schedule.key,"system.training.strikes":schedule.maximum});
  return tell("AC -"+parryBonus(a)+" for the round. No movement, attacks or casting.");
 }
 const normal={...x,projectile:false,enchanted:false,mode:"",weapon:"Melee"};
 if(k==="called")return hit({...x,bonus:x.bonus-4},null,label,calledLocation(b,x.region));
 if(k==="dual"){
  check(!schedule.combat||!schedule.used,"Declare two weapons on your first attack.");
  const off=a.items.get(x.offhand),[main,second]=dualMods(a);
  await hit({...normal,bonus:x.bonus+main},w,"Main hand "+main);
  if(b.system.resources.hitPoints.value<=0||a.statuses?.has("prone"))return tell("Off-hand attack cancelled");
  return hit({...normal,bonus:x.bonus+second,extra:true},off,"Off hand "+second);
 }
 if(k==="shield"){
  const shield=worn(a,"shield"),damageRoll="1d3";
  return hit(normal,{name:shield.name,system:{category:"Melee",kind:"B",size:"S",damageRoll,damageBonus:0}},label);
 }
 const field=battlefield(a,tokens[0],x,k==="grapple"?null:w,null,false);
 if(k==="grapple")await provokeAction(a,tokens[0],"Grapple");
 if(schedule.combat)await a.update({"system.training.round":schedule.key,"system.training.strikes":schedule.used+1});
 for(const e of a.effects.filter(e=>e.active&&e.getFlag(ns,"kind")==="Invisibility"))await e.delete();
 if(k==="disarm"){
  const foe=worn(b,"weapon");
  const l=await contestRoll(a,label,need(a,w.system.twoHands?4:0,w,x.bonus+field.hit));
  if(l.n===1)await resolveFumble(a,w,false);
  const r=await contestRoll(b,"Resist disarm",need(b,foe.system.twoHands?8:4,foe));
  if(opposed(l,r)!=="win")return tell("Weapon retained");
  if(bound(foe))return tell("Weapon stays bound");
  await relocate(b,foe.id,"ground");
  return tell(foe.name+" dropped to Ground");
 }
 if(k==="trip"){
  const l=await contestRoll(a,label,need(a,equipmentAC(b,true,field),w,x.bonus+field.hit));
  if(l.n===1)await resolveFumble(a,w,false);
  if(!l.ok||await intercept(b,true,{},a))return tell("No trip");
  const mod=4*sizeGap(a,b)+(x.stationary?-6:0)+(x.quadruped?-2:0)+(x.unaware?3:0);
  const left=await contestRoll(a,"Trip STR",score(a,"strength")+mod,true);
  const right=await contestRoll(b,"Resist trip",Math.max(score(b,"strength"),score(b,"dexterity")),true);
  const outcome=opposed(left,right,true);
  if(outcome==="tie")await prone(a);
  if(["win","tie"].includes(outcome))await prone(b);
  return tell(outcome==="tie"?"Both prone":outcome==="win"?b.name+" prone":"Target stays upright");
 }
 let success=false;
 if(k==="grapple"){
  const entry=await contestRoll(a,label,need(a,wrestleAC(b),null,x.bonus+field.hit));
  if(entry.n===1)await resolveFumble(a,null,true);
  if(!entry.ok||await intercept(b,true,{},a))return tell("No hold");
  success=entry.critical;
 }
 if(!success){
  const left=await contestRoll(a,label,need(a,wrestleAC(b),null,4*sizeGap(a,b)));
  const right=await contestRoll(b,"Resist",need(b,wrestleAC(a)));
  const outcome=opposed(left,right);
  if(k==="lock"&&outcome==="lose"){
   await unbind(a,b);
   await deal(b,a,Math.max(1,await dice(b,"1d2","Counter")+physical(b,"Melee").damage),"B",adjust);
   return tell("Defender breaks free");
  }
  if(outcome!=="win")return tell(k==="grapple"?"No hold":"Hold unchanged");
 }
 if(k==="escape"){
  if(info(a).lock){await bind(b,a,false,grant);return tell("Lock reduced to hold")}
  await unbind(a,b);return tell("Free");
 }
 const amount=Math.max(1,await dice(a,"1d2",label)+physical(a,"Melee").damage);
 await deal(a,b,amount,"B",adjust);
 if(b.system.resources.hitPoints.value<=0){await unbind(a,b);return tell("Target down. Hold ended.")}
 await bind(a,b,k==="lock",grant);
 return tell((k==="lock"?"Locked. GM resolves special lock effects.":"Held.")+" Both at MV 0.");
}

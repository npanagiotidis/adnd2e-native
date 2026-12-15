import {outdoorWeather} from "./weather.mjs";
import {sightCheck,waterView} from "./underwater.mjs";
import {worn} from "./items.mjs";
import {plan,findMember,unable} from "./tactics.mjs";
import {immobile,afraid} from "./conditions.mjs";
import {includeActor,tracked} from "./history.mjs";
const ns="adnd2e-native";
const enabled=key=>globalThis.game?.settings?.get?.(ns,key)===true;
const doc=t=>t?.document??t;
const feetPerUnit=()=>({ft:1,"ft.":1,feet:1,foot:1,yd:3,yard:3,yards:3,m:1/0.3048,meters:1/0.3048,metres:1/0.3048})[String(canvas.scene?.grid?.units??"").trim().toLowerCase()];
const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)};
const esc=v=>foundry.utils.escapeHTML(String(v));
export function battlefieldView(){
 return {enabled:enabled("battlefield"),facing:enabled("tokenFacing"),friendly:enabled("meleeFire")};
}
export function reachOf(item,a){
 if(item?.system.reach>0)return item.system.reach;
 if(!item)return a?.system.training.naturalReach||5;
 const name=item.system.proficiency||item.name;
 return /pike/i.test(name)?15:/lance|halberd|glaive|ranseur|partisan|bardiche|voulge|guisarme|spetum|fauchard|long spear|whip/i.test(name)?10:5;
}
export function rangeBand(item,ammo,feet,scale){
 let ranges=item?.system.ranges?.trim().split(/\s+/).at(-1);
 if(/sheaf arrow/i.test(ammo?.name??""))ranges=/composite/i.test(item.name)?"4/8/17":"5/10/17";
 if(/sling bullet/i.test(ammo?.name??""))ranges="5/10/20";
 if(!ranges)return null;
 const limits=ranges.split("/").map(v=>Number(v)*scale);
 if(limits.length!==3||!limits.every((v,i)=>Number.isFinite(v)&&v>0&&(!i||v>=limits[i-1])))return null;
 const i=limits.findIndex(limit=>feet<=limit+0.001);
 requireThat(i>=0,"Beyond long range ("+limits[2]+" ft).");
 return {label:["Short","Medium","Long"][i],mod:[0,-2,-5][i]};
}
export function facing(origin,defender){
 const dx=origin.x-defender.x,dy=origin.y-defender.y;
 if(!dx&&!dy)return "front";
 const angle=(Math.atan2(-dx,dy)*180/Math.PI-defender.rotation+540)%360-180;
 return Math.abs(angle)<67.5?"front":Math.abs(angle)>=112.5?"rear":angle>0?"right":"left";
}
function point(t){
 const d=doc(t),size=canvas.grid?.size??canvas.scene.grid.size;
 return {x:d.x+d.width*size/2,y:d.y+d.height*size/2,rotation:d.rotation??0,z:d.elevation??0,w:d.width,h:d.height};
}
export function distanceFeet(p,q,scale){
 const step=canvas.scene.grid.distance,pixels=canvas.grid.size??canvas.scene.grid.size;
 const sx=Math.max(0,(p.w+q.w-2)/2)*pixels,sy=Math.max(0,(p.h+q.h-2)/2)*pixels;
 const dx=Math.abs(p.x-q.x),dy=Math.abs(p.y-q.y);
 const end={x:q.x+Math.sign(p.x-q.x)*Math.min(sx,dx),y:q.y+Math.sign(p.y-q.y)*Math.min(sy,dy)};
 const length=canvas.grid.measurePath([{x:p.x,y:p.y},end]).distance;
 if(!Number.isFinite(length)||!step)return null;
 return Math.hypot(length,q.z-p.z)*scale;
}
function sourceToken(a){
 if(a.token?.parent?.id===canvas.scene?.id&&a.token)return a.token;
 const c=findMember(a);
 if(c?.token&&c.token.parent?.id===canvas.scene?.id)return c.token;
 const all=a.getActiveTokens?.()??[];
 return all.length===1?all[0]:null;
}
const melee=w=>w&&!w.system.ammo&&!["Bow","Crossbow","Thrown","Sling"].includes(w.system.category);
function threatening(a){
 const w=worn(a,"weapon");
 return !(a.system.resources.hitPoints.max>0&&a.system.resources.hitPoints.value<=0)&&!a.system.training.bedDays&&!immobile(a)&&!afraid(a)&&!unable(findMember(a))&&!a.effects.some(e=>e.active&&(e.getFlag(ns,"grip")||e.getFlag(ns,"injury")?.noAttack))&&plan(findMember(a))?.x?.technique!=="parry"&&
 (a.system.training.transformed||melee(w)||!w&&a.type==="npc"&&a.system.monster?.attacks?.length);
}
function within(a,p,q){
 const scale=feetPerUnit();
 if(!scale)return false;
 const d=distanceFeet(p,q,scale);
 return d!=null&&d<=reachOf(a.system.training.transformed?null:worn(a,"weapon"),a)+0.01;
}
const opponents=(a,b)=>a.actor?.uuid!==b.actor?.uuid&&a.disposition*b.disposition<0;
const tokens=()=>Array.from(canvas.scene.tokens??[]).filter(t=>t.actor&&!t.hidden&&!findMember(t.actor)?.defeated&&!immobile(t.actor));
export function meleeGroup(initial,list,linked){
 const group=[initial],seen=new Set([initial.id]);
 for(const v of group)for(const t of list){
  if(seen.has(t.id)||!linked(v,t))continue;
  group.push(t);seen.add(t.id);
 }
 return group;
}
const weight=t=>({T:1,S:1,M:2,L:4,H:8,G:12})[t.actor.system.training.size]??2;
export function pickTarget(group,roll){
 for(const t of group){roll-=weight(t);if(roll<=0)return t}
 throw Error("Invalid target roll.");
}
export async function missileTarget(a,t,x){
 if(!enabled("battlefield")||!enabled("meleeFire")||!t||x.technique==="called"||!canvas.ready||!feetPerUnit())return t;
 const target=doc(t);
 if(!game.user.isGM)throw Error("An active GM is required for firing into melee.");
 if(target.hidden||!target.id||target.parent?.id!==canvas.scene.id)return t;
 const group=meleeGroup(target,tokens().filter(v=>v.actor.uuid!==a.uuid),(u,v)=>opponents(u,v)&&
  (threatening(u.actor)&&within(u.actor,point(u),point(v))||threatening(v.actor)&&within(v.actor,point(v),point(u))));
 if(group.length<2)return t;
 const roll=await new Roll("1d"+group.reduce((n,v)=>n+weight(v),0)).evaluate();
 const actual=pickTarget(group,roll.total);
 includeActor(actual.actor);
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:esc("Firing into melee - aimed at "+target.name+" / actual target "+actual.name)});
 return actual.object??actual;
}
export function checkWaterTarget(a,t){
 const w=waterView(a);
 if(!w||!t||t.actor===a)return;
 const source=globalThis.canvas?.ready&&sourceToken(a),scale=source&&feetPerUnit();
 sightCheck(w,scale?distanceFeet(point(source),point(t),scale):null);
}
export function battlefield(a,t,x,gear,ammo,projectile,at,water=null){
 let hit=0,rear=!!x.rear,ignoreShield=!!x.ignoreShield;
 const parts=[];
 const add=(name,n)=>{parts.push(name+(n?" "+(n>0?"+":"")+n:""));hit+=n};
 const tactical=enabled("battlefield");
 const weather=outdoorWeather(projectile,water);
 if(weather&&(weather.hit||weather.visibility))add(weather.type+" / "+weather.wind+" wind",weather.hit);
 const partial=()=>({hit,label:parts.length?parts.join(" / ")+" - ":"",rear,ignoreShield,denyDex:x.denyDex});
 if(!t?.actor||(!tactical&&!water&&!weather?.visibility)){
  if(weather?.visibility)parts.push("Check visibility manually ("+weather.visibility+" ft)");
  return partial();
 }
 const source=globalThis.canvas?.ready&&sourceToken(a),scale=source&&feetPerUnit();
 const p=at?.p??(source&&point(source)),q=at?.q??(source&&point(t));
 const d=scale&&p&&q?distanceFeet(p,q,scale):null;
 sightCheck(water,d);
 if(weather?.visibility){
  if(Number.isFinite(d))requireThat(d<=weather.visibility+0.001,weather.type+" limits visibility to "+weather.visibility+" ft.");
  else parts.push("Check visibility manually ("+weather.visibility+" ft)");
 }
 if(!tactical){
  if(water?.halfRange&&Number.isFinite(d)){
   const band=rangeBand(gear,ammo,d,(game.settings.get(ns,"rangeScale")==="indoor"?10:30)*0.5);
   if(band)add(band.label,band.mod);
  }
  return partial();
 }
 if(d!=null&&Number.isFinite(d)){
  parts.push(Math.round(d*10)/10+" ft");
  if(projectile){
   const band=rangeBand(gear,ammo,d,(game.settings.get(ns,"rangeScale")==="indoor"?10:30)*(water?.halfRange?0.5:1));
   if(band)add(band.label,band.mod);else parts.push("Check range manually");
  }else if(!at){
   const reach=reachOf(gear,a);
   requireThat(d<=reach+0.01,"Out of reach ("+reach+" ft).");
  }
 }else parts.push("Check distance manually");
 const side=rear?"rear":["front","left","right","rear"].includes(x.side)?x.side:
  enabled("tokenFacing")&&p&&q?facing(p,q):"front";
 if(!projectile){
  if(side==="rear"){
   rear=true;
   if(!x.pursuit&&x.mode!=="backstab")add("Rear",2);
  }else if(side==="left"||side==="right"){
   add(side==="right"?"Right flank":"Left flank",1);
   if(side==="right")ignoreShield=true;
  }
 }
 if(x.height==="higher"||x.height!=="level"&&scale&&p&&q&&(p.z-q.z)*scale>=4.99)add("High ground",1);
 if(projectile){
  const cover=String(x.screen??"");
  requireThat(cover!=="full","Full cover blocks the shot.");
  const mod=({c25:-2,c50:-4,c75:-7,c90:-10,h25:-1,h50:-2,h75:-3,h90:-4})[cover];
  if(Number.isInteger(mod))add((cover[0]==="c"?"Cover ":"Concealment ")+cover.slice(1)+"%",mod);
 }
 return {hit,rear,ignoreShield:ignoreShield||rear,denyDex:rear||x.denyDex,label:parts.join(" / ")+" - "};
}
const previous=new Map();
const key=b=>b.id+"."+b.round;
const warn=e=>ui.notifications.warn(e.message);
const gm=()=>game.user===game.users.activeGM;
function activeScene(){
 return enabled("battlefield")&&enabled("opportunities")&&gm()&&canvas.ready&&game.combat?.started&&game.combat.scene?.id===canvas.scene?.id&&feetPerUnit();
}
export function allowance(a){
 const level=a.system.training.hd||a.system.identity.level||1;
 const warrior=a.type==="npc"||a.system.identity.className.split("/").some(c=>["Fighter","Paladin","Ranger"].includes(c));
 return (warrior?3:1)+Math.floor(level/5);
}
const used=a=>a.system.training.reactionRound===key(game.combat)?a.system.training.reactions:0;
function eligible(t,target){
 return t&&target&&t.actor&&target.actor&&opponents(t,target)&&!t.hidden&&!target.hidden&&findMember(t.actor)&&findMember(target.actor)&&!findMember(t.actor).defeated&&!findMember(target.actor).defeated&&threatening(t.actor)&&used(t.actor)<allowance(t.actor);
}
async function offer(t,target,p,q,why){
 const data={round:key(game.combat),scene:canvas.scene.id,source:t.id,target:target.id,from:t.actor.uuid,to:target.actor.uuid,p,q};
 await ChatMessage.create({whisper:[game.user.id],content:"<b>Attack of opportunity</b><p>"+esc(t.name+" vs "+target.name+" - "+why)+"</p>",flags:{[ns]:{opportunity:data}}});
}
function remember(){
 previous.clear();
 if(canvas.ready)for(const d of canvas.scene.tokens)previous.set(d.id,point(d));
}
export function provoked(before,after,turned,withdraw){
 return !withdraw&&before&&(!after||turned);
}
// Sample a straight segment between consecutive token updates, keeping the last threatened position.
function crossing(a,p,old,now){
 const unit=canvas.grid.size??canvas.scene.grid.size;
 const count=Math.min(128,Math.ceil(2*Math.hypot(now.x-old.x,now.y-old.y)/unit));
 for(let i=count-1;i>0;i--){
  const q={...old,x:old.x+(now.x-old.x)*i/count,y:old.y+(now.y-old.y)*i/count,z:old.z+(now.z-old.z)*i/count};
  if(within(a,p,q))return q;
 }
}
async function moved(d,change,options){
 if(!canvas.ready||d.parent?.id!==canvas.scene.id||!["x","y","elevation","rotation"].some(k=>k in change))return;
 const old=previous.get(d.id),now=point(d);
 previous.set(d.id,now);
 if(!old||!activeScene()||options?.mountSync||options?.teleport||!d.actor||!findMember(d.actor))return;
 const withdraw=plan(findMember(d.actor))?.x?.retreat==="Withdraw";
 for(const t of tokens()){
  if(!eligible(t,d))continue;
  const p=point(t);
  const turned=enabled("tokenFacing")&&old.rotation!==now.rotation&&facing(p,old)!=="rear"&&facing(p,now)==="rear";
  const before=within(t.actor,p,old),after=within(t.actor,p,now);
  if(provoked(before,after,turned,withdraw))await offer(t,d,p,old,turned?"Turned away":"Left reach");
  else if(!withdraw&&!before&&!after){
   const q=crossing(t.actor,p,old,now);
   if(q)await offer(t,d,p,q,"Crossed reach");
  }
 }
}
export async function provokeAction(a,target,reason){
 if(!activeScene())return;
 const d=doc(sourceToken(a));
 if(!d)return;
 for(const t of tokens()){
  if(!eligible(t,d)||!within(t.actor,point(t),point(d)))continue;
  if(reason==="Missile attack"&&target?.actor?.uuid===t.actor.uuid)continue;
  await offer(t,d,point(t),point(d),reason);
 }
}
export async function react(msg,resolve){
 const ref=msg.getFlag(ns,"opportunity");
 requireThat(ref&&msg.author?.isGM&&activeScene()&&ref.scene===canvas.scene.id&&ref.round===key(game.combat),"Opportunity expired.");
 const t=canvas.scene.tokens.get(ref.source),v=canvas.scene.tokens.get(ref.target);
 requireThat(eligible(t,v)&&t.actor.uuid===ref.from&&v.actor.uuid===ref.to,"Combatants or reactions unavailable.");
 const a=t.actor;
 return tracked(a,[v],"Attack of opportunity",async()=>{
  requireThat(activeScene()&&ref.round===key(game.combat)&&!msg.getFlag(ns,"opportunity").spent&&eligible(t,v)&&within(a,ref.p,ref.q),"Opportunity expired or already used.");
  await msg.setFlag(ns,"opportunity",{...ref,spent:true});
  await a.update({"system.training.reactionRound":ref.round,"system.training.reactions":used(a)+1});
  await resolve(a,v.object??v,ref);
 });
}
export function registerBattlefield(resolve){
 const option=(id,name,hint,value=false)=>game.settings.register(ns,id,{name,hint,config:true,scope:"world",type:Boolean,default:value});
 option("battlefield","Advanced battlefield","Measure weapon reach, range and elevation. Enable to use the other battlefield options.");
 option("tokenFacing","Battlefield - Token facing","Use token rotation (0 faces down) for flank and rear bonuses. Shield on left.");
 option("meleeFire","Battlefield - Friendly fire","Randomize shots into engaged groups by size. Set opposite token dispositions. Called shots keep their target.");
 option("opportunities","Battlefield - Attacks of opportunity","Prompt the active GM for reactions to movement, missile fire and grapples.",true);
 game.settings.register(ns,"rangeScale",{name:"Battlefield - Range units",scope:"world",config:true,type:String,default:"outdoor",choices:{outdoor:"Outdoors (10 yards)",indoor:"Indoors (10 feet)"}});
 Hooks.on("canvasReady",remember);
 Hooks.on("combatStart",remember);
 Hooks.on("createToken",d=>{if(canvas.ready&&d.parent?.id===canvas.scene.id)previous.set(d.id,point(d))});
 Hooks.on("deleteToken",d=>{if(d.parent?.id===canvas.scene?.id)previous.delete(d.id)});
 Hooks.on("updateToken",(d,c,o)=>moved(d,c,o).catch(warn));
 Hooks.on("renderChatMessageHTML",(msg,html)=>{
  const ref=msg.getFlag(ns,"opportunity");
  if(!ref||!msg.author?.isGM||!gm())return;
  const btn=document.createElement("button");
  btn.type="button";btn.disabled=!!ref.spent||!game.combat||key(game.combat)!==ref.round;
  btn.textContent=ref.spent?"Used":"Roll opportunity attack";
  btn.onclick=async()=>{btn.disabled=true;try{await react(msg,resolve)}catch(e){warn(e)}};
  (html.querySelector(".message-content")??html).append(btn);
 });
}

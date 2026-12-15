import {queue} from "./queue.mjs";
import {score} from "./abilities.mjs";
import {checkResult} from "./proficiencies.mjs";

const ns="adnd2e-native";
const scene=()=>globalThis.canvas?.scene;
const pairs=s=>s?.getFlag?.(ns,"mounts")??[];
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const live=d=>d?.actor?.system.resources.hitPoints.value>0&&!d.actor.statuses?.has("dead");
const contains=(p,id)=>p.rider===id||p.mount===id;
const check=(v,m)=>{if(!v)throw Error(m)};
function token(a){
 const s=scene();
 if(!a||!s?.tokens?.contents)return;
 const matches=s.tokens.contents.filter(d=>d.actor===a);
 if(matches.length===1)return matches[0];
 const selected=matches.filter(d=>d.object?.controlled);
 if(selected.length===1)return selected[0];
}
function link(d){
 const s=d?.parent;
 const p=pairs(s).find(v=>v.rider===d.id);
 if(!p)return;
 const horse=s.tokens.get(p.mount);
 if(horse?.actor)return {p,horse,ready:live(d)&&live(horse)};
}
const riding=d=>{
 const l=link(d);
 return l?.ready?l:null;
};
export const mountedSpeed=a=>riding(token(a))?.horse.actor.system.resources.movement;
export const mountId=a=>riding(token(a))?.horse.uuid??null;
export function mountedAttack(a,target,projectile){
 const own=riding(token(a)),other=riding(target?.document??target);
 const sizes="TSMLHG";
 const size=d=>sizes.indexOf(d?.actor?.system.training.size??"?");
 let hit=own&&!own.p.trained?-2:0;
 if(!projectile){
  if(other&&!own)hit--;
  if(own&&!other&&size(target)>=0&&size(target)<size(own.horse))hit++;
 }
 return {hit,label:own||hit?"Mounted "+(hit>=0?"+":"")+hit+" / ":""};
}
function skills(a){
 return (a.system.proficiencies?.nonweapon??[]).flatMap((v,index)=>{
  if(!["Riding, Land-based","Riding, Airborne"].includes(v.name))return [];
  const limit=score(a,"wisdom")+(v.name.endsWith("Airborne")?-2:3)+v.rank;
  return [{index,limit,label:v.name+" "+(v.detail||"")+" ("+limit+")"}];
 });
}
export function mountView(a){
 const d=token(a),l=link(d);
 return {gm:active(),skills:skills(a),linked:!!l,down:l&&!l.ready,
  name:l?.horse.name,mv:mountedSpeed(a),trained:l?.p.trained};
}
export function mountAction(a,cmd,v,api){
 return queue(async()=>{
  check(active()||(cmd==="check"&&a.isOwner),"The active GM manages mounts.");
  const s=scene(),d=token(a);
  check(d,"Select one rider token on this scene.");
  const l=link(d);
  if(cmd==="mount"){
   const targets=[...game.user.targets],h=targets[0]?.document;
   check(targets.length===1&&h?.parent===s&&h.actor&&a!==h.actor,"Target one separate mount on this scene.");
   check(live(d)&&live(h)&&!a.statuses?.has("prone"),"Both must be up and the rider standing.");
   const dx=h.x-d.x,dy=h.y-d.y;
   check(d.elevation===h.elevation&&dx<=d.width*s.grid.size&&-dx<=h.width*s.grid.size&&dy<=d.height*s.grid.size&&-dy<=h.height*s.grid.size,"Place the tokens together or adjacent at the same elevation.");
   check(!pairs(s).some(p=>contains(p,d.id)||contains(p,h.id)),"One token is already paired.");
   return s.setFlag(ns,"mounts",[...pairs(s),{rider:d.id,mount:h.id,dx,dy,trained:!!v.trained}]);
  }
  check(l,"No mount on this token.");
  const detach=()=>s.setFlag(ns,"mounts",pairs(s).filter(p=>p.rider!==d.id));
  if(cmd==="dismount")return detach();
  check(["check","land","fall"].includes(cmd)&&live(d),"Choose a conscious rider.");
  if(cmd!=="fall"){
   const skill=skills(a).find(o=>o.index===Number(v.skill));
   check(skill,"Choose the applicable Riding proficiency.");
   const mod=v.mod??0,limit=checkResult(skill.limit,1,mod).limit;
   const die=await api.dice(a,"1d20",skill.label+" / target "+limit);
   const ok=checkResult(skill.limit,die,mod).success;
   await api.say(a,ok?"Riding succeeded":"Riding failed");
   if(cmd==="check")return;
   if(ok){await detach();return api.say(a,"Landed safely on foot.")}
  }
  check(a.system.resources.hitPoints.max>0,"Set maximum HP first.");
  const damage=await api.dice(a,"1d3","Fall from mount");
  await detach();
  await a.toggleStatusEffect("prone",{active:true});
  await api.adjust(a,a,-damage);
  return api.say(a,"Prone. Skip remaining actions this round and spend the next round getting up.");
 });
}
export function follow(d,change,options={}){
 if(!active()||options.mountSync||!["x","y","elevation"].some(k=>k in change))return;
 const s=d.parent,p=pairs(s).find(v=>contains(v,d.id));
 if(!p)return;
 return queue(async()=>{
  const sign=d.id===p.rider?1:-1;
  const other=s.tokens.get(sign===1?p.mount:p.rider);
  if(!pairs(s).some(v=>v.mount===p.mount&&v.rider===p.rider)||!live(d)||!live(other))return;
  const pos={x:d.x+sign*p.dx,y:d.y+sign*p.dy,elevation:d.elevation};
  if(Object.keys(pos).some(k=>pos[k]!==other[k]))await other.update(pos,{mountSync:true,animate:false});
 });
}
export function registerMounts(){
 const warn=e=>ui.notifications.warn(e.message);
 Hooks.on("updateToken",(d,c,o)=>{follow(d,c,o)?.catch(warn)});
 Hooks.on("moveToken",d=>{follow(d,{x:d.x})?.catch(warn)});
 Hooks.on("deleteToken",d=>{
  const s=d.parent;
  if(active()&&pairs(s).some(p=>contains(p,d.id)))queue(()=>s.setFlag(ns,"mounts",pairs(s).filter(p=>!contains(p,d.id)))).catch(warn);
 });
 Hooks.on("updateScene",(s,c)=>{
  if(s===scene()&&c.flags?.[ns]?.mounts){
   for(const a of new Set(s.tokens.contents.map(t=>t.actor)))if(a?.sheet?.rendered)a.sheet.render(false);
  }
 });
 Hooks.on("updateActor",a=>{
  const s=scene();
  for(const p of pairs(s)){
   const h=s.tokens.get(p.mount),r=s.tokens.get(p.rider);
   if(h?.actor!==a||!r?.actor)continue;
   if(r.actor.sheet?.rendered)r.actor.sheet.render(false);
   if(active()&&!live(h))ui.notifications.warn("Mount down. Resolve landing in "+r.name+" / Combat / Mounted Combat.");
  }
 });
}

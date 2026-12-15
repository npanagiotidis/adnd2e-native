import {classGroup,progression} from "./core.mjs";
import {advancement,minimumXP} from "./advancement.mjs";
import {constitution,score} from "./abilities.mjs";
import {paths,careerPatch} from "./careers.mjs";

const check=(v,m)=>{if(!v)throw Error(m)};
const time=()=>game.time?.worldTime??0;
const log=a=>a.system.training.energyLoss??[];
const hp=a=>a.system.resources.hitPoints;
const prefix="system.identity.";
const stats=(name,level)=>{
 const t=level?progression(name,level):null;
 return {"system.combat.thac0":t?.thac0??20,"system.combat.saves":t?.saves??{paralyzation:16,rod:18,petrification:17,breath:20,spell:19}};
};
function identity(rows,dual,carry){
 if(rows.length>1)return careerPatch(rows,dual,carry);
 const p=rows[0]??{name:"",level:0,xp:0};
 return {[prefix+"level"]:p.level,[prefix+"experience"]:p.xp,[prefix+"paths"]:[],[prefix+"className"]:p.name,
  [prefix+"dual"]:false,[prefix+"rankApproval"]:0,...stats(p.name,p.level)};
}
export function drainTarget(id){
 const list=paths(id);
 check(list.every(p=>classGroup(p.name)&&p.level>0&&p.level<=20),"Check class and level before energy drain.");
 return list.sort((a,b)=>b.level-a.level||minimumXP(b.name,b.level)-minimumXP(a.name,a.level))[0];
}
function carry(id,rows){
 return id.dual||rows.length<2?0:id.experience-rows.reduce((n,p)=>n+p.xp,0);
}
export function eligibleDrain(a){
 check(game.user.isGM,"GM required.");
 check(a.type==="character"&&hp(a).max>0&&hp(a).value>0,"Energy drain requires a living character with HP.");
 check(a.system.training.creature!=="Undead","Undead are not living targets.");
 check(a.system.identity.level===0||drainTarget(a.system.identity),"Choose a class first.");
}
function fingerprint(rows){
 return rows.map(p=>p.name+" "+p.level).join("/");
}
function hpPatch(a,delta,raw,fixed){
 const h=hp(a);
 return {"system.resources.hitPoints.max":Math.max(1,h.max+delta),
  "system.resources.hitPoints.value":Math.min(Math.max(1,h.max+delta),h.value+delta),
  "system.training.hitDiceLog":raw,"system.training.fixedHP":fixed};
}
export async function drainLevel(source,a,count,api){
 eligibleDrain(a);
 check(Number.isInteger(count)&&count>0&&count<=25,"Check drain amount.");
 for(let i=0;i<count;i++){
  const id=a.system.identity,t=a.system.training;
  if(id.level===0){
   await api.kill(a);
   await api.say(a,"Energy drain below level zero - dead. GM resolves any undead return.");
   return;
  }
  const before=paths(id),rows=paths(id),target=drainTarget(id);
  const p=rows.find(v=>v.name===target.name),level=p.level,group=classGroup(p.name);
  const v=advancement({system:{identity:{...id,className:p.name,level:level-1,experience:0}}});
  const die=v.dice?await api.dice(a,v.dice,"Energy drain - "+p.name+" Hit Die"):0;
  const con=constitution(score(a,"constitution"),rows.some(r=>classGroup(r.name)==="warrior"));
  const share=id.dual?1:rows.length;
  const amount=Math.max(1,Math.floor((v.dice?Math.max(con.minimum,die)+con.hp:v.flat)/share));
  const loss=Math.min(amount,hp(a).max-1);
  const raw=t.hitDiceLog?.trim()??"",fixed=t.fixedHP??0;
  let nextRaw=raw,nextFixed=fixed;
  if(raw){
   const rolls=raw.split(/[ ,]+/).map(Number);
   if(rows.length===1&&v.dice&&rolls.length===level){
    const removed=rolls.pop();
    nextRaw=rolls.join(", ");
    nextFixed+=Math.max(1,Math.max(con.minimum,removed)+con.hp)-loss;
   }else nextFixed-=loss;
  }
  const floor=minimumXP(p.name,level);
  if(level===1)rows.splice(rows.indexOf(p),1);
  else{
   p.level--;p.approval=0;
   const lower=minimumXP(p.name,p.level);
   p.xp=floor>=lower?Math.floor((lower+floor)/2):lower;
  }
  const remainder=carry(id,before);
  const entry={before,dual:!!id.dual,remainder,after:fingerprint(rows),name:target.name,level,floor,
   loss,raw,fixed,when:time(),source:source.name};
  const patch={...identity(rows,!!id.dual,remainder),...hpPatch(a,-loss,nextRaw,nextFixed),
   "system.training.energyLoss":[...log(a),entry]};
  const trimmed=api.trim?.(a,patch);
  if(trimmed)Object.assign(patch,trimmed);
  const fatal=hp(a).value<=amount;
  if(fatal)patch["system.resources.hitPoints.value"]=0;
  await a.update(patch);
  await api.say(a,"Energy drain - "+target.name+" "+level+" to "+(level-1)+", max HP -"+loss+
   (trimmed?". Check spellbook and prepared spells.":"")+(rows.length?"":" Level zero - Restoration required."));
  if(fatal){
   await api.kill(a);
   return;
  }
 }
}
export function restorationPlan(a,rank){
 check(game.user.isGM,"GM required.");
 const entry=log(a).at(-1);
 check(entry&&hp(a).value>0,"No restorable level on this living character.");
 check(rank>0&&time()>=entry.when&&time()-entry.when<=rank*86400,"Restoration window expired or world time precedes drain.");
 check(fingerprint(paths(a.system.identity))===entry.after,"Class levels changed. GM must review the level history.");
 return entry;
}
export async function restoreLevel(caster,a,rank,say){
 const entry=restorationPlan(a,rank),current=paths(a.system.identity);
 const rows=entry.before.map(p=>{
  const xp=current.find(c=>c.name===p.name)?.xp??0;
  return {...p,xp:p.name===entry.name?Math.max(entry.floor,xp):xp};
 });
 const patch={...identity(rows,entry.dual,entry.remainder),...hpPatch(a,entry.loss,entry.raw,entry.fixed),
  "system.training.energyLoss":log(a).slice(0,-1),
  "system.training.magicalYears":a.system.training.magicalYears+(a===caster?4:2)};
 await a.update(patch);
 if(caster!==a)await caster.update({"system.training.magicalYears":caster.system.training.magicalYears+2});
 await say(a,"Restoration - "+entry.name+" level "+entry.level+", HP +"+entry.loss+". Caster and recipient age two years each. Relearn lost spells.");
}

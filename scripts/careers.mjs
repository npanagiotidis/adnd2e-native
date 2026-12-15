import {classGroup,options,progression,saves} from "./core.mjs";
import {advancement} from "./advancement.mjs";
import {constitution,score,hpMaximum} from "./abilities.mjs";

const primes={Fighter:["strength"],Paladin:["strength","charisma"],Ranger:["strength","dexterity","wisdom"],
 Cleric:["wisdom"],Druid:["wisdom","charisma"],Thief:["dexterity"],Bard:["dexterity","charisma"],
 Psionicist:["constitution","wisdom"]};
const prime=c=>classGroup(c)==="wizard"?["intelligence"]:primes[c]??[];
const blank=(name,level=1,xp=0)=>({name,level,xp,approval:0});
export function paths(id){
 if(id.paths?.length)return id.paths.map(({name,level,xp,approval})=>({name,level,xp,approval:approval||0}));
 const names=id.className.split("/").filter(Boolean);
 return names.map(n=>blank(n,id.level,Math.floor(id.experience/names.length)));
}
const peak=rows=>Math.max(0,...rows.map(p=>p.level));
const restricted=rows=>rows.at(-1).level<=peak(rows.slice(0,-1));
const sum=rows=>rows.reduce((n,p)=>n+p.xp,0);
export function dualChoices(a){
 const id=a.system.identity,rows=paths(id);
 if(id.race!=="Human"||!rows.length||(!id.dual&&rows.length>1)||rows.at(-1).level<2)return [];
 const base=a.toObject().system.abilities;
 const qualifies=(name,min)=>prime(name).every(k=>base[k]?.value>=min);
 if(!qualifies(rows[0].name,15))return [];
 return options(base,"Human",id.alignment).filter(o=>!o.issue&&qualifies(o.name,17)&&
  !rows.some(r=>classGroup(r.name)===classGroup(o.name))).map(o=>o.name);
}
function rowView(id,p){
 return advancement({system:{identity:{race:id.race,className:p.name,level:p.level,experience:p.xp,rankApproval:p.approval}}});
}
export function career(a){
 const id=a.system.identity,rows=paths(id),dual=!!id.dual;
 const split=rows.length>1,held=dual&&restricted(rows);
 const choices=dualChoices(a);
 const initial=split&&!dual&&peak(rows)===1&&!a.system.training.hitDiceLog&&a.system.resources.hitPoints.max===0;
 return {split,dual,held,choices,initial,legacy:split&&!id.paths?.length,
  remainder:split&&!dual?id.experience-sum(rows):0,
  label:split?rows.map(r=>r.name+" "+r.level).join(dual?" → ":" / "):"",
  rows:rows.map((r,index)=>{
   const frozen=dual&&index!==rows.length-1;
   const v=rowView(id,r);
   const noHP=dual&&v.next<=peak(rows.slice(0,-1));
   return {...v,index,name:r.name,total:r.xp,frozen,inactive:frozen&&held,
    ready:v.ready&&!frozen&&!initial,benefit:noHP?"Retain HP":dual?v.benefit:"Share ÷ "+rows.length+" · "+v.benefit};
  })};
}
export {sync as careerPatch};
function sync(rows,dual,carry=0){
 const active=dual&&restricted(rows)?rows.slice(-1):rows;
 const tables=active.map(p=>progression(p.name,p.level));
 const xp=dual?rows.at(-1).xp:sum(rows)+carry;
 if(!Number.isSafeInteger(xp)||xp<0)throw Error("Check XP total.");
 const patch={"system.identity.paths":rows,"system.identity.dual":dual,"system.identity.experience":xp,
  "system.identity.className":active.map(p=>p.name).join("/"),"system.identity.level":peak(active),
  "system.combat.thac0":Math.min(...tables.map(t=>t.thac0))};
 for(const k of saves)patch["system.combat.saves."+k]=Math.min(...tables.map(t=>t.saves[k]));
 return patch;
}
export function beginDual(a,name){
 if(!dualChoices(a).includes(name))throw Error("Check race, level, prime requisites and alignment.");
 const id=a.system.identity,rows=paths(id);
 rows.push(blank(name));
 const patch=sync(rows,true);
 // Preserve previous HP before changing the class that determines Constitution bonuses.
 if(a.system.training.hitDiceLog.trim()){
  patch["system.identity.priorDice"]=a.system.training.hitDiceLog;
  patch["system.identity.priorFixed"]=a.system.training.fixedHP;
  patch["system.resources.hitPoints.max"]=hpMaximum(a.system);
  patch["system.training.hitDiceLog"]="";
  patch["system.training.fixedHP"]=0;
 }
 return {...patch,"system.magic.prepared":[],"system.magic.rested":false,"system.magic.open":false};
}
export function grantXP(a,amount){
 if(a.system.identity.level===0&&a.system.training.energyLoss?.length)throw Error("Restore a class level before awarding XP.");
 const id=a.system.identity,rows=paths(id);
 if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(id.experience+amount))throw Error("Enter a positive whole XP award.");
 if(rows.length<2)return {"system.identity.experience":id.experience+amount};
 if(id.dual)rows.at(-1).xp+=amount;
 else{
  const each=Math.floor((amount+id.experience-sum(rows))/rows.length);
  for(const p of rows)p.xp+=each;
 }
 return {"system.identity.paths":rows,"system.identity.experience":id.experience+amount};
}
export function correctPath(a,index,level,xp,approve=false){
 const id=a.system.identity,rows=paths(id),p=rows[index];
 if(!p||rows.length<2||!Number.isSafeInteger(level)||level<1||level>20||!Number.isSafeInteger(xp)||xp<0)throw Error("Check level and XP.");
 const carry=id.dual?0:id.experience-sum(rows);
 Object.assign(p,{level,xp,approval:approve?level+1:0});
 return sync(rows,!!id.dual,carry);
}
function hpStats(a,rows){
 return constitution(score(a,"constitution"),rows.some(p=>classGroup(p.name)==="warrior"));
}
export function pathPatch(a,index,die){
 const id=a.system.identity,rows=paths(id),p=rows[index];
 const view=career(a),v=view.rows[index];
 if(!view.split||!v?.ready)throw Error("Class is not ready to advance.");
 const carry=id.dual?0:id.experience-sum(rows);
 p.level++;p.approval=0;
 const patch=sync(rows,!!id.dual,carry);
 if(id.dual&&restricted(rows))return {patch,gain:0};
 const con=hpStats(a,id.dual?[p]:rows);
 const divisor=id.dual?1:rows.length;
 if(v.dice&&(!Number.isInteger(die)||die<1||die>v.faces))throw Error("Check Hit Die.");
 const share=(id.hpCarry||0)+(v.dice?con.hp:v.flat);
 const whole=Math.trunc(share/divisor);
 const gain=v.dice?Math.max(1,Math.max(1,Math.floor(Math.max(con.minimum,die)/divisor))+whole):whole;
 patch["system.identity.hpCarry"]=share-whole*divisor;
 const hp=a.toObject().system.resources.hitPoints;
 if(a.system.training.hitDiceLog.trim()){
  patch["system.training.fixedHP"]=a.system.training.fixedHP+gain;
  patch["system.resources.hitPoints.max"]=hpMaximum(a.system)+gain;
 }else patch["system.resources.hitPoints.max"]=hp.max+gain;
 if(hp.value>0)patch["system.resources.hitPoints.value"]=hp.value+gain;
 return {patch,gain};
}
const pending=new Set();
export async function rollPath(a,index,expected,name){
 if(!a.isOwner||pending.has(a.uuid))throw Error("Check ownership or wait for the pending roll.");
 const v=career(a),id=a.system.identity,rows=paths(id),p=v.rows[index];
 const initial=index===-1;
 if(!v.split||(initial?!v.initial:!p?.ready||p.level!==expected||name!==p.name))throw Error("Check current class, XP and level.");
 const rev=a._stats?.modifiedTime;
 pending.add(a.uuid);
 try{
  const formulas=initial?v.rows.map(r=>r.dice):id.dual&&p.next<=peak(rows.slice(0,-1))?[]:[p.dice].filter(Boolean);
  const rolls=[];
  for(const f of formulas)rolls.push(await new Roll(f).evaluate());
  if(rev!==a._stats?.modifiedTime)throw Error("Character changed during the roll.");
  let patch,gain;
  if(initial){
   const con=hpStats(a,rows);
   gain=Math.max(1,Math.floor(rolls.reduce((n,r)=>n+Math.max(con.minimum,r.total),0)/rows.length)+con.hp);
   patch={"system.resources.hitPoints.max":gain,"system.resources.hitPoints.value":gain};
  }else ({patch,gain}=pathPatch(a,index,rolls[0]?.total));
  await a.update(patch);
  const speaker=ChatMessage.getSpeaker({actor:a});
  const label=initial?"Starting HP":p.name+" "+p.level+" → "+p.next;
  const content=foundry.utils.escapeHTML(a.name+" · "+label+" · +"+gain+" HP");
  await ChatMessage.create({speaker,content,...(rolls.length?{rolls}:{})});
 }finally{pending.delete(a.uuid)}
}

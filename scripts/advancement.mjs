import {classGroup,levelGuide,progression} from "./core.mjs";
import {constitution,hpMaximum,score} from "./abilities.mjs";

// Minimum XP for levels 1–20. PHB 14, 20, 23, 25 and Complete Psionics Handbook 2.
const tables={
 Fighter:[0,2000,4000,8000,16000,32000,64000,125000,250000,500000,750000,1000000,1250000,1500000,1750000,2000000,2250000,2500000,2750000,3000000],
 warrior:[0,2250,4500,9000,18000,36000,75000,150000,300000,600000,900000,1200000,1500000,1800000,2100000,2400000,2700000,3000000,3300000,3600000],
 wizard:[0,2500,5000,10000,20000,40000,60000,90000,135000,250000,375000,750000,1125000,1500000,1875000,2250000,2625000,3000000,3375000,3750000],
 priest:[0,1500,3000,6000,13000,27500,55000,110000,225000,450000,675000,900000,1125000,1350000,1575000,1800000,2025000,2250000,2475000,2700000],
 Druid:[0,2000,4000,7500,12500,20000,35000,60000,90000,125000,200000,300000,750000,1500000,3000000,3500000,500000,1000000,1500000,2000000],
 rogue:[0,1250,2500,5000,10000,20000,40000,70000,110000,160000,220000,440000,660000,880000,1100000,1320000,1540000,1760000,1980000,2200000],
 psion:[0,2200,4400,8800,16500,30000,55000,100000,200000,400000,600000,800000,1000000,1200000,1500000,1800000,2100000,2400000,2700000,3000000]
};
export function minimumXP(name,level){
 if(level<1)return 0;
 if(name==="Druid"&&level===16)return 1;
 return (tables[name]??tables[classGroup(name)])[level-1];
}
const hd={warrior:[10,9,3],wizard:[4,10,1],rogue:[6,10,2],priest:[8,9,2],psion:[6,9,2]};
const fmt=n=>n.toLocaleString("en-US");
export function advancement(a){
 const {className:name,level,experience:xp,race,rankApproval}=a.system.identity;
 const group=classGroup(name),next=level+1;
 const state={xp:fmt(xp),next,level,ready:false};
 if(!group)return {...state,reason:name?"Multiclass · manual progression":"Choose a class"};
 if(level>=20)return {...state,reason:"Level 20 · table complete"};
 const druid=name==="Druid";
 if(druid&&level===16&&xp>=3500000)return {...state,reason:"Grand Druid · GM sets XP to 1 after succession"};
 const table=tables[name]??tables[group];
 const floor=druid&&level===16?1:table[level-1],threshold=table[level];
 const [faces,cap,flat]=hd[group];
 const dice=next<=cap?"1d"+faces:"";
 const left=Math.max(0,threshold-xp);
 const approval=druid&&next>=12&&next<=16;
 const locked=approval&&rankApproval!==next;
 const warning=levelGuide(race,name,next);
 return {...state,group,threshold,goal:fmt(threshold),left,remaining:fmt(left),dice,flat,faces,approval,locked,
  above:warning.includes("above standard limit")?warning:"",
  percent:Math.max(0,Math.min(100,Math.floor(100*(xp-floor)/(threshold-floor)))),
  ready:!left&&!locked,benefit:dice?dice+" + CON":"+"+flat+" HP"};
}
export function levelPatch(a,view,die){
 const s=a.system,t=s.training,base=a.toObject().system;
 const current=advancement(a);
 if(!current.ready||view.level!==current.level||view.group!==current.group||view.threshold!==current.threshold)throw Error("Level eligibility changed. Reopen the sheet.");
 const {next,dice,flat,faces,group}=current;
 const raw=t.hitDiceLog.trim();
 const con=constitution(score(a,"constitution"),group==="warrior");
 if(dice&&(!Number.isInteger(die)||die<1||die>faces))throw Error("Invalid Hit Die.");
 const gain=dice?Math.max(1,Math.max(die,con.minimum)+con.hp):flat;
 const stats=progression(s.identity.className,next);
 const changes={"system.identity.level":next,"system.identity.rankApproval":0,"system.combat.thac0":stats.thac0};
 for(const [k,v] of Object.entries(stats.saves))changes["system.combat.saves."+k]=v;
 const hp=base.resources.hitPoints;
 if(raw){
  const before=hpMaximum(s);
  const training={hitDiceLog:dice?raw+", "+die:raw,fixedHP:t.fixedHP+(dice?0:flat)};
  const after=hpMaximum({identity:s.identity,abilities:s.abilities,training});
  if(after-before!==gain)throw Error("Check Hit Dice and Fixed HP before leveling.");
  changes["system.training.hitDiceLog"]=training.hitDiceLog;
  changes["system.training.fixedHP"]=training.fixedHP;
  changes["system.resources.hitPoints.max"]=after;
 }else{
  // Preserve manually maintained HP, including imported characters with no dice history.
  changes["system.resources.hitPoints.max"]=hp.max+gain;
 }
 if(hp.value>0)changes["system.resources.hitPoints.value"]=hp.value+gain;
 return {changes,gain,stats};
}
const busy=new Set();
export async function levelUp(a,expectedLevel){
 if(busy.has(a.uuid))throw Error("Level up already in progress.");
 const view=advancement(a);
 if(!a.isOwner||!view.ready||expectedLevel!==view.level)throw Error("Check current level and XP.");
 if(a.system.training.hitDiceLog.trim())hpMaximum(a.system);
 const revision=a._stats?.modifiedTime;
 busy.add(a.uuid);
 try{
  const roll=view.dice?await new Roll(view.dice).evaluate():null;
  if(revision!==a._stats?.modifiedTime)throw Error("Character changed. Check the sheet before trying again.");
  const {changes,gain,stats}=levelPatch(a,view,roll?.total);
  await a.update(changes);
  const label=[a.name,a.system.identity.className+" "+view.level+" → "+view.next,
   roll?"Hit Die "+roll.total:"Fixed HP","+"+gain+" HP","THAC0 "+stats.thac0].join(" · ");
  const speaker=ChatMessage.getSpeaker({actor:a});
  const message=foundry.utils.escapeHTML(label);
  if(roll)await roll.toMessage({speaker,flavor:message});
  else await ChatMessage.create({speaker,content:message});
 }finally{busy.delete(a.uuid)}
}

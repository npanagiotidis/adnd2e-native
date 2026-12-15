import {ravenEnabled} from "./ravenloft.mjs";
const turnNames=["Skeleton / 1 HD","Zombie","Ghoul / 2 HD","Shadow / 3-4 HD","Wight / 5 HD","Ghast","Wraith / 6 HD","Mummy / 7 HD","Spectre / 8 HD","Vampire / 9 HD","Ghost / 10 HD","Lich / 11+ HD","Special"];
const turnTable=[
 "10 7 4 T T D D D* D* D* D* D*","13 10 7 4 T T D D D* D* D* D*","16 13 10 7 4 T T D D D* D* D*",
 "19 16 13 10 7 4 T T D D D* D*","20 19 16 13 10 7 4 T T D D D*","- 20 19 16 13 10 7 4 T T D D",
 "- - 20 19 16 13 10 7 4 T T D","- - - 20 19 16 13 10 7 4 T T","- - - - 20 19 16 13 10 7 4 T",
 "- - - - - 20 19 16 13 10 7 4","- - - - - - 20 19 16 13 10 7","- - - - - - - 20 19 16 13 10","- - - - - - - - 20 19 16 13"
];
const ns="adnd2e-native";
export function registerTurning(){
 const add=(key,name,type,initial,choices,hint)=>game.settings.register(ns,key,{name,hint,scope:"world",restricted:true,config:true,type,default:initial,...(choices?{choices}:{}),onChange:()=>{
  for(const a of game.actors)for(const app of Object.values(a.apps??{}))if(app.rendered)app.render({force:true});
 }});
 add("turnWorld","Turn Undead - World",String,"general",{general:"General",ravenloft:"Ravenloft"},"Ravenloft requires Enable campaign rules. Otherwise the standard table is used.");
 add("turnSink","Ravenloft - Sinkhole of Evil",Number,0,{0:"None",1:"-1",2:"-2",3:"-3",4:"-4"},"Current area penalty. Ignored in General.");
 add("turnLord","Ravenloft - Darklord nearby",Boolean,false,null,"Apply -2 to turning when the lord is within 300 ft of the affected minions. Stacks with the area penalty. Reset after the encounter.");
}
export function turningRules(){
 const get=k=>globalThis.game?.settings?.get?.(ns,k);
 const raven=ravenEnabled()&&get("turnWorld")==="ravenloft";
 const sink=Number(raven&&get("turnSink"));
 const penalty=raven?([1,2,3,4].includes(sink)?sink:0)+(get("turnLord")===true?2:0):0;
 return {raven,penalty,world:raven?"Ravenloft":"General"};
}
export function turnRows(level,rules=turningRules()){
 if(!(level>0))return [];
 const col=level>=14?11:level>=12?10:level>=10?9:level-1;
 return turnNames.map((name,i)=>{
  const d=col-i;
  const need=rules.raven?(d>=6?"1*":d>=4?"1":d< -3?"-":["20","19","16","13","10","7","4"][d+3]):turnTable[i].split(" ")[col];
  return {name,need,index:i,...rules};
 });
}
export const turnOptions=m=>turnNames.map((name,i)=>({name,value:String(i),selected:m.turnAs===String(i)}));
export function category(b,selected){
 const m=b.system.monster,override=m?.turnAs;
 if(override==="immune")return -1;
 if(override!==undefined&&override!==""&&turnNames[Number(override)])return Number(override);
 if(selected!=="auto")return Number(selected);
 const hd=Math.ceil(b.system.training.hd||b.system.identity.level||1);
 return hd<=1?0:hd===2?2:hd<=4?3:hd===5?4:Math.min(11,hd);
}
const requireThat=(v,msg)=>{if(!v)throw Error(msg)};
const esc=v=>foundry.utils.escapeHTML(String(v));
export function commandMode(a,requested,rules){
 const alignment=a.system.identity.alignment;
 return alignment.endsWith("E")||!!(requested&&rules.raven&&!alignment.endsWith("G")&&a.system.identity.className.split("/").includes("Cleric"));
}
export async function resolveTurning(a,targets,x,rows,{dice,say,grant,isDead,interrupt}){
 requireThat(rows.length&&targets.length&&targets.every(b=>b!==a&&b.system.training.creature==="Undead"&&!isDead(b)),"Choose active undead targets only.");
 const rules=rows[0],command=commandMode(a,x.command,rules);
 const title=rules.world+" - "+(command?"Command":"Turn undead");
 const candidates=[];
 for(const b of targets){
  const row=rows[category(b,x.row)];
  if(!row||row.need==="-"){await say(a,b.name+" - cannot be turned");continue}
  candidates.push({b,row,hd:b.system.training.hd||b.system.identity.level||1});
 }
 if(!candidates.length)return;
 candidates.sort((v,w)=>v.hd-w.hd||v.row.index-w.row.index);
 const roll=candidates.some(v=>parseInt(v.row.need,10))?await dice(a,"1d20",title+(rules.penalty?" - penalty "+rules.penalty:"")):0;
 const passed=[];
 for(const v of candidates){
  const need=parseInt(v.row.need,10);
  if(need&&roll-rules.penalty<need)await say(a,v.b.name+" - "+(roll-rules.penalty)+" vs "+need+" - failed");
  else passed.push(v);
 }
 if(!passed.length)return;
 const count=await dice(a,"2d6",title+" - number affected");
 const extra=!command&&passed.some(v=>v.row.need==="D*")?await dice(a,"2d4","Additional undead turned"):0;
 let more=extra;
 for(const [index,{b,row}] of passed.entries()){
  if(index>=count&&(row.need!=="D*"||!more)){await say(a,b.name+" - outside turning limit");continue}
  if(index>=count)more--;
  let destroy=!command&&row.need.startsWith("D")&&index<count;
  if(!command&&row.need==="1*"){
   destroy=await foundry.applications.api.DialogV2.confirm({window:{title:"Ravenloft - escape check"},content:"<p>"+esc(b.name)+" must flee at full speed or escape the priest's sight. Confirm destruction only if escape is impossible.</p>",yes:{label:"Destroy"},no:{label:"Turn only"},defaultYes:false,rejectClose:false});
  }
  const state=destroy?"dead":command?"commanded":"turned";
  for(const effect of [...b.effects])if(["turned","commanded"].includes(effect.getFlag(ns,"kind")))await effect.delete();
  await grant(a,b,state,state+" - "+a.name,[],0,"icons/svg/skull.svg",destroy?["dead"]:[]);
  if(!command)await interrupt(b);
  await say(a,title+" - "+b.name+" / "+row.name+" ("+row.need+") - "+state);
 }
}
export const flask=i=>i?.type==="equipment"&&i.system.kind==="holy-water"&&i.system.quantity>0&&!i.system.bag&&!i.system.ground;
export async function holyWater(a,targets,id,{dice,adjust,say,isDead}){
 const item=a.items.get(id);
 requireThat(game.user.isGM&&flask(item),"Select a carried holy water flask.");
 requireThat(targets.length&&targets.every(b=>b!==a&&b.system.training.creature==="Undead"&&b.system.resources.hitPoints.max>0&&!isDead(b)),"Target active undead with maximum HP.");
 const result=await foundry.applications.api.DialogV2.prompt({window:{title:"Holy water - adjudicate throw"},content:"<p>Resolve the attack and scatter manually. Select one direct hit at most and check any splash victims. A miss still spends the flask.</p>"+targets.map((b,n)=>'<label>'+esc(b.name)+'<select name="t'+n+'"><option value="">Miss</option><option value="hit">Direct hit (1d6+1)</option><option value="splash">Splash (2)</option></select></label>').join(""),rejectClose:false,ok:{label:"Spend flask",callback:(_,btn)=>targets.map((_,n)=>btn.form.elements["t"+n].value)}});
 if(!result)throw Error("Holy water cancelled. No flask spent.");
 requireThat(result.filter(v=>v==="hit").length<=1&&flask(item),"Check the flask and select at most one direct hit.");
 const left=item.system.quantity-1;
 await item.update({"system.quantity":left,"system.equipped":false});
 requireThat(item.system.quantity===left,"Flask update failed.");
 await say(a,"Holy water - "+left+" remaining");
 for(const [n,b] of targets.entries()){
  if(!result[n])continue;
  if(b.system.monster?.holyImmune){await say(a,b.name+" - immune to holy water");continue}
  const amount=result[n]==="hit"?await dice(a,"1d6+1","Holy water - direct hit"):2;
  await adjust(a,b,-amount,"holy");
 }
}

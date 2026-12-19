import {mountedSpeed} from "./mounts.mjs";
import {score,dexterity} from "./abilities.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",prefix="flags."+ns+".";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const data=b=>b?.getFlag?.(ns,"roundState");
const flag=(c,k)=>c?.getFlag?.(ns,k);
export function plan(c){
 const raw=flag(c,"plan");
 if(!raw)return;
 const p=JSON.parse(raw);
 if(c.parent?.started&&p.key===data(c.parent)?.key&&p.round===c.parent.round)return p;
}
export function findMember(a){
 if(!a||!game.combat?.started)return;
 const rows=game.combat.combatants?.filter(c=>c.actor?.uuid===a.uuid)??[];
 if(rows.length===1)return rows[0];
}
export function stance(c){
 if(!c?.parent?.started)return "";
 const p=plan(c),s=flag(c,"tactics");
 if(c.actor?.system?.monster?.rout&&c.actor.system.monster.rout===c.parent.id)return "Flee";
 if(s?.key===data(c.parent)?.key&&s?.round===c.parent.round)return s.kind;
 if(flag(c,"routed"))return "Flee";
 if(p?.x?.charge&&p.x.name==="Attack")return "Charge";
 if(p?.status==="done"&&p.x?.name==="Other")return p.x.retreat||"";
 return "";
}
export const unable=c=>["Surprised","Flee","Withdraw"].includes(stance(c));
export const movement=(a,kind)=>Math.round((mountedSpeed(a)??a.system.resources.movement??0)*({Charge:1.5,Withdraw:1/3,Flee:1}[kind]??1)*100)/100;
export function bonuses(source,target,x,projectile){
 const state=stance(target);
 if(x.charge){
  check(source&&target&&source!==target&&!projectile&&!x.extra&&x.mode!=="backstab"&&!x.brace,"Charge requires an opposing melee target and a normal attack.");
  check(movement(source.actor,"Charge")>0,"Cannot charge without movement.");
 }
 if(x.brace)check(!projectile&&state==="Charge"&&plan(target)?.targets?.some(([,id])=>id===source?.actor.uuid),"Set only against a declared charge targeting you.");
 if(x.pursuit)check(!projectile&&state==="Flee"&&source&&source!==target&&!x.charge&&!x.brace,"Select a fleeing melee opponent.");
 return {hit:x.charge||x.pursuit?2:0,ac:state==="Charge"?1:0,deny:["Charge","Surprised"].includes(state)||!!x.pursuit,rear:!!x.pursuit};
}
export function initiatives(b){
 const charged=new Set(b.turns.filter(c=>!c.defeated&&stance(c)==="Charge").map(c=>plan(c)?.targets?.[0]?.[1]));
 const order=b.turns.map(c=>{
  const p=plan(c);
  return {_id:c.id,initiative:!p||unable(c)||c.defeated?null:p.total-(charged.has(c.actor?.uuid)?2:0)};
 });
 const held=order.filter((u,i)=>u.initiative!=null&&plan(b.turns[i])?.delayed).sort((a,b)=>a.initiative-b.initiative);
 let last=Math.max(...order.filter(u=>u.initiative!=null).map(u=>u.initiative));
 for(const u of held)u.initiative=++last;
 return order;
}
export function surpriseResults(groups,rolls){
 const results=groups.map(({c,side,mod})=>{
  const total=rolls[side]+mod+dexterity(score(c.actor,"dexterity")).reaction;
  return {c,side,total,surprised:total<=3&&!c.actor?.effects?.some(e=>e.active&&e.getFlag?.("adnd2e-native","foresight"))};
 });
 if(new Set(results.map(r=>r.side)).size>1&&results.every(r=>r.surprised))for(const r of results)r.surprised=false;
 return results;
}
const whisper=content=>ChatMessage.create({whisper:game.users.filter(u=>u.isGM).map(u=>u.id),content});
const prompt=(title,content,callback)=>foundry.applications.api.DialogV2.prompt({
 window:{title},content,ok:{label:"Apply",callback:(_,btn)=>callback(btn.form)},rejectClose:false
});
function guard(b,key){
 check(game.user===game.users.activeGM&&game.combat===b&&b.started&&data(b)?.key===key,"Round or GM changed.");
}
const setState=(b,kind)=>({kind,key:data(b).key,round:b.round});
const modInput=i=>`<input type="number" name="mod${i}" value="0" min="-20" max="20" required style="width:65px">`;
const terrain={night:["Dungeon / night / clear sight",""],fog:["Smoke / heavy fog","6d6"],jungle:["Jungle / dense forest","1d10 * 10"],forest:["Light forest","2d6 * 10"],brush:["Scrub / brush","2d12 * 10"],grass:["Grassland / little cover","5d10 * 10"]};
export const distanceOptions=Object.entries(terrain).map(([k,[label]])=>'<option value="'+k+'">'+label+'</option>').join("");
export function distanceFormula(key,sides){
 check(Object.hasOwn(terrain,key)&&[0,1,2].includes(sides),"Check terrain and surprise.");
 return sides===2?"3d6":sides===1?"4d6":terrain[key][1];
}
export async function rollDistance(key,sides){
 check(game.user===game.users.activeGM,"Active GM only.");
 const formula=distanceFormula(key,sides);
 if(!formula)return whisper("<b>Encounter distance</b> - limit of sight. Check lighting and line of sight.");
 const roll=await new Roll(formula).evaluate();
 return roll.toMessage({whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flavor:esc("Encounter distance - "+(sides===2?"both sides surprised":sides===1?"one side surprised":terrain[key][0])+" - "+roll.total+" ft")});
}
export async function rollSurprise(b,terrainKey="night"){
 const key=data(b)?.key;
 const members=b.turns.filter(c=>!c.defeated&&c.actor);
 check(data(b)?.open&&!members.some(plan),"Roll surprise before declaring actions.");
 const groups=await prompt("Surprise · one d10 per side",`<p>Assign sides. DEX reaction is automatic. Enter other modifiers below. A total of 3 or less means surprise.</p><div style="max-height:45vh;overflow:auto">${members.map((c,i)=>`<div style="display:flex;align-items:center;gap:8px;margin:4px"><span style="flex:1">${esc(c.name)}</span><select style="width:90px" name="side${i}"><option value="A">Side A</option><option value="B" ${c.actor.type==="npc"?"selected":""}>Side B</option><option value="skip">Ignore</option></select>${modInput(i)}</div>`).join("")}</div>`,
  form=>members.map((c,i)=>({c,side:form.elements["side"+i].value,mod:form.elements["mod"+i].valueAsNumber})).filter(v=>v.side!=="skip"));
 if(!groups)return;
 return queue(async()=>{
  guard(b,key);
  check(data(b).open&&!b.turns.some(plan)&&members.every(c=>b.combatants.get(c.id)===c),"Combatants or declarations changed.");
  check(groups.length&&groups.every(g=>Number.isInteger(g.mod)&&Math.abs(g.mod)<=20),"Check sides and modifiers.");
  const rolls={};
  for(const s of new Set(groups.map(g=>g.side)))rolls[s]=(await new Roll("1d10").evaluate()).total;
  const results=surpriseResults(groups,rolls);
  const sides=new Set(results.filter(r=>r.total<=3).map(r=>r.side)).size;
  guard(b,key);
  const patches=members.filter(c=>stance(c)==="Surprised"||results.some(r=>r.c===c&&r.surprised)).map(c=>({_id:c.id,[prefix+"tactics"]:results.some(r=>r.c===c&&r.surprised)?setState(b,"Surprised"):null}));
  if(patches.length)await b.updateEmbeddedDocuments("Combatant",patches,{turnEvents:false});
  await rollDistance(terrainKey,sides);
  await whisper("<b>Surprise</b><br>"+results.map(r=>esc(r.c.name+" · "+r.side+" d10 "+rolls[r.side]+" → "+r.total+" · "+(r.surprised?"Surprised":"Ready"))).join("<br>"));
 });
}
export async function manage(c){
 const b=c.parent,key=data(b)?.key,base=c.actor.system.training.morale;
 const choice=await prompt("Tactics · "+c.name,`<p>Morale ${Number(base)} · 2d10 vs morale + modifier</p><label>Modifier ${modInput(0)}</label>
 <select name="action"><option value="test">Check morale</option><option value="Flee">Rout until rallied</option><option value="Withdraw">Withdraw this round</option><option value="Surprised">Surprised this round</option><option value="clear">Rally / clear GM status</option></select>`,
 f=>({kind:f.elements.namedItem("action").value,mod:f.elements.mod0.valueAsNumber}));
 if(!choice)return;
 let {kind,mod}=choice;
 guard(b,key);
 if(kind==="test"){
  check(Number.isInteger(mod)&&Math.abs(mod)<=20,"Check morale modifier.");
  const roll=await new Roll("2d10").evaluate(),target=base+mod;
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:c.actor}),flavor:esc(c.name+" · Morale "+target+" · "+(roll.total<=target?"Holds":"Failed")),whisper:game.users.filter(u=>u.isGM).map(u=>u.id)});
  if(roll.total<=target)return;
  kind=await prompt("Failed morale · "+c.name,'<select name="response"><option value="Flee">Rout until rallied</option><option value="Withdraw">Withdraw this round</option><option value="manual">Resolve manually</option></select>',f=>f.elements.response.value);
  if(!kind||kind==="manual")return;
 }
 return queue(async()=>{
  guard(b,key);
  check(b.combatants.get(c.id)===c,"Combatant changed.");
  if(b.id&&c.actor?.system?.monster?.rout===b.id&&kind==="clear")await c.actor.update({"system.monster.rout":""});
  const patch={[prefix+"routed"]:kind==="Flee",[prefix+"tactics"]:["Withdraw","Surprised"].includes(kind)?setState(b,kind):null};
  if((kind!=="clear"&&plan(c)?.status==="pending")||(kind==="clear"&&plan(c)?.x?.retreat))Object.assign(patch,{[prefix+"plan"]:null,...(data(b).open?{initiative:null}:{})});
  await c.update(patch,{turnEvents:false});
  await whisper(esc(c.name+" · "+(kind==="clear"?"Rallied":kind)));
 });
}

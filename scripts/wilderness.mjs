import {weatherAt} from "./weather.mjs";
import {score} from "./abilities.mjs";
import {checkResult,proficiencyView} from "./proficiencies.mjs";
import {vault,chest,water} from "./loot.mjs";
import {queue} from "./queue.mjs";

const ns="adnd2e-native",day=()=>Math.floor(game.time.worldTime/86400);
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const whole=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const route=()=>vault()?.getFlag(ns,"route")??{};
const risk={Clear:10,Hills:20,Forest:30,"Wooded hills":40,Swamp:60,Mountains:50,"Open sea":20,"Thick forest":70,Jungle:80};
const weather={Clear:0,Overcast:30,Fog:30,Rain:10,Snow:0,Sleet:0};
const surfaces={"Normal":0,"Soft or muddy":4,"Thick brush":3,"Dust":2,"Rock or shallow water":-10};
const actions={food:"Forage for food",water:"Find water",fish:"Fishing",hunt:"Hunting",claim:"Resolve hunt",track:"Tracking",navigate:"Check course",restore:"Regain bearings"};
const skill={food:"Survival",water:"Survival",fish:"Fishing",hunt:"Hunting",track:"Tracking",navigate:"Navigation"};
const wet=w=>["Rain","Snow","Sleet"].includes(w);
export function lostChance(v,success=false){
 check(Object.hasOwn(risk,v.terrain)&&Object.hasOwn(weather,v.weather)&&whole(v.mod,-100,100),"Check route settings.");
 if(v.road)return 0;
 const n=risk[v.terrain]+weather[v.weather]+v.mod+(v.dark?70:0)+(v.featureless?50:0)-(v.landmark?15:0)-(v.trail?10:0)-(v.navigator?30:0)-(success&&v.terrain==="Open sea"?20:0);
 return Math.max(0,Math.min(100,n));
}
export function trackMod(v){
 check(Object.hasOwn(surfaces,v.surface)&&whole(v.count,1,1000)&&whole(v.age,0,9999)&&whole(v.wet,0,9999),"Check the trail inputs.");
 return surfaces[v.surface]+Math.floor(v.count/2)-Math.floor(v.age/12)-5*v.wet-(v.dark?6:0)-(v.concealed?5:0);
}
const known=a=>proficiencyView(a).known;
const entry=(a,action,index)=>known(a).find(p=>p.name===skill[action]&&(!["food","water"].includes(action)||p.index===index));
async function supply(data,quantity,id){
 check(whole(quantity,1,999),"Invalid yield.");
 const b=await chest();
 if(id&&b.items.some(i=>i.getFlag(ns,"hunt")===id))return;
 const item=structuredClone(data);
 item.system.quantity=quantity;
 if(id)item.flags={[ns]:{hunt:id}};
 check((await b.createEmbeddedDocuments("Item",[item])).length===1,"Inventory addition cancelled.");
}
const gm=()=>check(game.user.isGM&&game.user.id===game.users.activeGM?.id&&!game.combat?.started,"Requires the active GM outside combat.");
export async function wilderness(a,v,food){
 gm();
 const op=v.action,notes=[],rolls=[];
 check(Object.hasOwn(actions,op),"Unknown activity.");
 async function roll(formula){
  const r=await new Roll(formula).evaluate();
  rolls.push(r);return r.total;
 }
 const result=async()=>{
  const text=[actions[op],...notes].join(" / ");
  await ChatMessage.create({whisper:[game.user.id],...(rolls.length?{rolls,flavor:esc(text)}:{content:esc(text)})},{messageMode:"self"});
  return text;
 };
 if(op==="restore"){
  check(route().lost,"The party is already on course.");
  await vault().setFlag(ns,"route",{day:day(),lost:false});
  notes.push("Back on course");return result();
 }
 check(a?.type==="character"&&game.actors.get(a.id)===a,"Choose a current party member.");
 notes.push(a.name);
 const hunt=a.getFlag(ns,"hunt");
 if(op==="claim"){
  check(hunt?.id&&whole(v.quantity,0,999),"Select a pending hunt and enter 0-999 rations.");
  if(v.quantity)await supply(food,v.quantity,hunt.id);
  await a.unsetFlag(ns,"hunt");
  notes.push(v.quantity+" Day Rations");return result();
 }
 check(a.system.resources.hitPoints.value>0&&!a.system.training.bedDays&&!["bed","rest"].includes(a.getFlag(ns,"recovery")?.mode)&&!["dead","unconscious","stunned","paralyzed"].some(k=>a.statuses?.has(k)),"Choose a conscious, available character.");
 check(whole(v.mod,-100,100)&&Object.hasOwn(weather,v.weather),"Check modifier and weather.");
 const p=entry(a,op,v.index);
 if(op==="navigate"){
  const prev=route();
  check(!prev.lost,"Already lost. Regain bearings first.");
  check(prev.day!==day(),"Already checked this game day.");
  let success=false;
  lostChance(v);
  if(!v.road&&p&&v.terrain==="Open sea"){
   const die=await roll("1d20");
   success=checkResult(p.target,die,0).success;
   notes.push("Navigation "+die+" vs "+p.target+(success?" (-20%)":" (failed)"));
  }
  const chance=lostChance(v,success),die=chance?await roll("1d100"):null;
  const lost=die!==null&&die<=chance;
  const b=await chest();
  await b.setFlag(ns,"route",{day:day(),lost});
  notes.push(v.terrain,v.weather,(die??"Safe")+" vs "+chance+"%",lost?"Lost until the GM restores bearings":"On course");
  return result();
 }
 check(p,"Requires "+skill[op]+" proficiency.");
 let mod=v.mod;
 const forage=op==="food"||op==="water";
 if(forage){
  check(a.getFlag(ns,"survivalFailure")!==day(),"Survival failed today. Try again tomorrow.");
  check(v.match,"Confirm the Survival specialty fits this environment.");
  check(whole(v.quantity,1,999),"Enter the yield on success.");
 }else if(op==="hunt"){
  check(!hunt?.id,"Resolve the previous hunt first.");
  check(whole(v.helpers,0,100),"Check the number of untrained hunters.");
  mod-=v.helpers;
 }else if(op==="track")mod+=trackMod(v);
 else if(op==="fish")check(whole(v.ratio,1,100),"Set fish per ration.");
 const target=p.target+mod;
 check(Number.isFinite(target),"Invalid proficiency target.");
 const die=await roll("1d20"),ok=die!==20&&die<=target;
 notes.push(p.name+" "+(p.detail||"")+" "+die+" vs "+target,ok?"Success":"Failure");
 if(!ok&&forage)await a.setFlag(ns,"survivalFailure",day());
 if(ok&&op==="hunt"){
  const distance=100+await roll("1d100");
  await a.setFlag(ns,"hunt",{id:foundry.utils.randomID(),distance});
  notes.push("Game sighted at "+distance+" yd. Resolve the hunt before awarding food.");
 }
 if(ok&&(forage||op==="fish")){
  let quantity=v.quantity;
  if(op==="fish"){
   const fish=Math.max(0,score(a,"wisdom")-die)*(v.net?3:1);
   quantity=Math.floor(fish/v.ratio);
   notes.push(fish+" fish");
  }
  const template=op==="water"?water:food;
  if(quantity)await supply(template,quantity);
  notes.push("Party Inventory +"+quantity+" "+template.name);
 }
 return result();
}
const options=obj=>Object.keys(obj).map(k=>'<option value="'+esc(k)+'">'+esc(obj===actions?obj[k]:k)+'</option>').join("");
const num=(k,label,value,min,max)=>'<label>'+label+'<input type="number" data-wild="'+k+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>';
const box=(k,label)=>'<label><input type="checkbox" data-wild="'+k+'"> '+label+'</label>';
export function wildHTML(members){
 return `<details class="wilderness"><summary><strong>Wilderness &amp; Survival</strong> &middot; GM only</summary>
 <div class="party-actions">
 <label>Character<select data-wild="actor">${members.map(({actor:a},i)=>'<option value="'+i+'">'+esc(a.name)+'</option>').join("")}</select></label>
 <label>Activity<select data-wild="action">${options(actions)}</select></label>
 <label>Weather<select data-wild="weather">${options(weather)}</select></label>
 ${num("mod","Modifier",0,-100,100)}</div>
 <div data-for="food water"><label>Survival specialty <select data-wild="index"></select></label>${box("match","Specialty matches the area")}</div>
 <div data-for="food water claim">${num("quantity","Day units on success (0 to close an unsuccessful hunt)",1,0,999)}</div>
 <div data-for="fish">${box("net","Net (x3)")}${num("ratio","Fish per ration",1,1,100)}<small>Only where fish are present. One check per hour.</small></div>
 <div data-for="hunt">${num("helpers","Untrained hunters",0,0,100)}<small>A successful check locates game. Use Resolve hunt after the encounter.</small></div>
 <div data-for="track" class="party-actions"><label>Surface<select data-wild="surface">${options(surfaces)}</select></label>
 ${num("count","Creatures",1,1,1000)}${num("age","Trail age (h)",0,0,9999)}${num("wet","Rain, snow or sleet (h)",0,0,9999)}${box("concealed","Trail hidden")}</div>
 <div data-for="navigate" class="party-actions"><label>Route<select data-wild="terrain">${options(risk)}</select></label>
 ${box("road","Clear route")}${box("featureless","Featureless")}${box("landmark","Landmark")}${box("trail","Poor trail")}${box("navigator","Navigator present (-30%)")}
 <small>Once per day. Positive modifier increases risk. Navigation can reduce open sea risk by another 20 points.</small></div>
 <div data-for="navigate track">${box("dark","Darkness / poor lighting")}</div>
 <div data-for="hunt fish food water track">${box("time","Advance world time by 1 hour (everyone)")}</div>
 <div data-wild-preview></div><button type="button" data-wild-go>Resolve privately</button>
 <div data-wild-result aria-live="polite"></div></details>`;
}
export function bindWild(panel,view,roster,food){
 const root=view.querySelector(".wilderness"),get=k=>root.querySelector('[data-wild="'+k+'"]');
 const actor=()=>panel.members[Number(get("actor").value)]?.actor;
 const read=()=>Object.fromEntries([...root.querySelectorAll("[data-wild]")].map(el=>[el.dataset.wild,el.type==="number"?el.valueAsNumber:el.type==="checkbox"?el.checked:el.value]));
 get("time").checked=true;
 let weatherKey;
 function refresh(){
  const current=weatherAt(),key=current&&current.day+"/"+current.type;
  get("weather").disabled=!!current;
  if(current){
   get("weather").value=current.type;
   if(key!==weatherKey)get("wet").value=wet(current.type)?1:0;
  }
  weatherKey=key;
  const a=actor(),op=get("action").value,output=root.querySelector("[data-wild-preview]");
  for(const el of root.querySelectorAll("[data-for]"))el.hidden=!el.dataset.for.split(" ").includes(op);
  const old=get("index").value;
  const list=a?known(a).filter(p=>p.name==="Survival"):[];
  get("index").innerHTML=list.map(p=>'<option value="'+p.index+'">'+esc(p.detail||"Unspecified")+'</option>').join("")||"<option>None</option>";
  if(list.some(p=>String(p.index)===old))get("index").value=old;
  const v=read(),p=a&&entry(a,op,Number(v.index)),h=a?.getFlag(ns,"hunt"),r=route();
  const status=r.lost?"Party lost":r.day===day()?"Course checked today":"Course unchecked today";
  try{
   const detail=op==="navigate"?v.terrain+" / base risk after modifiers "+lostChance(v)+"%":op==="restore"?"GM confirms familiar ground":op==="claim"||op==="hunt"&&h?.id?h?.id?"Pending hunt at "+h.distance+" yd":"No pending hunt":
    !p?"Requires "+skill[op]:p.name+" / target "+(p.target+v.mod+(op==="track"?trackMod(v):op==="hunt"?-v.helpers:0))+(a.getFlag(ns,"survivalFailure")===day()&&p.name==="Survival"?" / Failed today":"");
   output.textContent=status+" | "+detail;
  }catch(e){output.textContent=e.message}
 }
 panel.refreshWild=refresh;
 root.oninput=e=>{if(e.target.type==='number')refresh()};
 root.onchange=e=>{
  if(e.target===get("weather"))get("wet").value=wet(e.target.value)?1:0;
  if([get("actor"),get("action"),get("index")].includes(e.target))get("match").checked=false;
  if(e.target===get("action")){get("mod").value=0;get("quantity").value=e.target.value==="claim"?0:1}
  refresh();
 };
 root.querySelector("[data-wild-go]").onclick=async()=>{
  if(panel.busy)return;
  const a=actor(),v=read(),output=root.querySelector("[data-wild-result]");
  v.index=Number(v.index);
  panel.busy=true;panel.refreshClock();
  try{
   const text=await queue(()=>{
    check(v.action==="restore"||roster().includes(a),"Party changed. Reopen Party.");
    return wilderness(a,v,food);
   });
   output.textContent=text;
   if(v.time&&["hunt","fish","food","water","track"].includes(v.action)){
    try{await game.time.advance(3600);await queue(()=>{});output.textContent+=" / +1 h"}
    catch{output.textContent+=" / Check the clock manually. Do not repeat the roll."}
   }
  }catch(e){output.textContent=e.message}
  finally{panel.busy=false;panel.refreshClock()}
 };
}

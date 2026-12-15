import {skyHTML,bindSky} from "./sky.mjs";
import {travelWeather,weatherAt,describe} from "./weather.mjs";
import {wildHTML,bindWild} from "./wilderness.mjs";
import {score} from "./abilities.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="flags."+ns+".march";
const esc=s=>foundry.utils.escapeHTML(String(s));
const state=a=>({hours:0,fatigue:0,streak:0,forced:false,blocked:false,...a.getFlag?.(ns,"march")});
export const marchPenalty=a=>-state(a).fatigue;
const mv=a=>Number(a.system.resources.movement);
const awake=a=>a.system.resources.hitPoints.value>0&&!a.effects?.some(e=>e.active&&(e.statuses?.has("dead")||e.statuses?.has("unconscious")));
const die=async sides=>(await new Roll("1d"+sides).evaluate()).total;
const terrain={Clear:1,Forest:2,Hills:2,Swamp:4,Mountains:4};
export function distance(actors,hours,forced,cost){
 return Math.min(...actors.map(mv))*hours*(forced?0.25:0.2)/cost;
}
function validate({actors,mode,hours,forced,cost,guards,chance,table}){
 if(!game.user.isGM||game.user.id!==game.users.activeGM?.id||game.combat?.started)throw Error("Requires the active GM outside combat.");
 if(!Number.isInteger(chance)||chance<0||chance>100||table&&!game.tables.get(table))throw Error("Check encounter settings.");
 if(mode==="check")return;
 if(!actors.length||new Set(actors).size!==actors.length)throw Error("Select travelers.");
 if(mode==="camp"){
  if(![8,12].includes(hours)||guards.length!==4||guards.some(g=>g&&(!actors.includes(g)||!awake(g)||g.system.training.bedDays)))throw Error("Assign watches to eligible selected characters.");
  return;
 }
 if(mode!=="march"||!Number.isInteger(hours)||hours<1||hours>10||!(cost>=0.5&&cost<=10))throw Error("Select 1-10 hours and terrain cost 0.5-10.");
 for(const a of actors){
  const s=state(a);
  if(!awake(a)||!(mv(a)>0)||a.system.training.bedDays||["bed","rest"].includes(a.getFlag(ns,"recovery")?.mode))throw Error(a.name+" cannot travel. Check health, movement and Recovery.");
  if(s.hours+hours>10)throw Error(a.name+" has "+(10-s.hours)+" h left before camp.");
  if(forced&&s.blocked)throw Error(a.name+" must recover before another forced march.");
 }
}
async function finishDay(a,s,notes){
 if(s.forced){
  const target=score(a,"constitution")-s.streak,roll=await die(20);
  s.streak++;
  s.blocked=roll>target;
  notes.push(a.name+" CON "+roll+" vs "+target+(s.blocked?" failed, normal pace only":" passed"));
  s.forced=false;
 }else if(s.hours)s.streak=0;
}
export async function journey(options,restPatch){
 validate(options);
 const {actors,mode,hours,forced,cost,guards,chance,table}=options;
 const camp=mode==="camp",manual=mode==="check",notes=[],checks=[];
 let hit=false,elapsed=0;
 // Resolve before advancing so the calendar never rolls past an encounter.
 for(let h=1;h<=(manual?1:hours);h++){
  if(!manual)elapsed=h;
  if(!chance&&!manual)continue;
  const roll=await die(100);
  checks.push(roll);
  if(roll<=chance){hit=true;break}
 }
 const leg=mode==="march"?travelWeather(elapsed):null;
 const miles=leg?distance(actors,leg.hours,forced,cost):0;
 if(leg)notes.push(...leg.notes);
 if(!manual){
  validate(options);
  await game.time.advance(elapsed*3600);
  await queue(()=>{});
  if(camp&&hit)notes.push("Camp interrupted. No Long Rest.");
  else for(const a of actors){
   const s=state(a),patch={};
   if(camp){
    const sleep=hours-guards.filter(g=>g===a).length*hours/4;
    if(sleep>=6&&awake(a)){
     if(s.hours<10)await finishDay(a,s,notes);
     Object.assign(patch,restPatch(a));
     s.hours=0;
     if(sleep>=12){
      s.fatigue=Math.max(0,s.fatigue-1);
      s.streak=0;
      if(!s.fatigue)s.blocked=false;
     }
     notes.push(a.name+" rested ("+sleep+" h)");
    }else notes.push(a.name+" missed Long Rest");
   }else{
    if(forced&&!s.forced){s.forced=true;s.fatigue++}
    s.hours+=elapsed;
    if(s.hours===10)await finishDay(a,s,notes);
   }
   await a.update({...patch,[key]:s});
  }
 }
 if(hit){
  notes.push("Encounter"+(camp?" - watch "+Math.ceil(elapsed*4/hours)+" ("+(guards[Math.ceil(elapsed*4/hours)-1]?.name||"unguarded")+")":""));
  if(table)try{
   const draw=await game.tables.get(table).roll();
   notes.push(draw.results.map(r=>r.name||r.description||r.text).join(", ")||"No table result");
  }catch{notes.push("Roll the table manually.")}
 }
 const title=manual?"Encounter check":(camp?"Camp":(forced?"Forced march":"March")+" "+miles.toFixed(2)+" mi")+" - "+elapsed+" h";
 if(checks.length)notes.push("d100 ("+chance+"%) "+checks.join(", "));
 const summary=[title,...notes].join(" | ");
 await ChatMessage.create({whisper:game.users.contents.filter(u=>u.isGM).map(u=>u.id),content:esc(summary)});
 return summary;
}
export function travelHTML(members){
 const options=members.map(({actor:a},i)=>'<option value="'+i+'">'+esc(a.name)+'</option>').join("");
 return `<div class="party-travel" hidden>
 <div data-forecast hidden></div>
 ${skyHTML}
 ${wildHTML(members)}
 <div class="party-list"><table><thead><tr><th>Travelers</th><th>MV</th><th>Food / Water</th><th>Hours</th><th>Attack</th><th>Pace</th></tr></thead><tbody>
 ${members.map(({actor:a},i)=>`<tr><td><label><input type="checkbox" data-traveler="${i}" checked> ${esc(a.name)}</label></td><td></td><td></td><td></td><td></td><td></td></tr>`).join("")}</tbody></table></div>
 <div class="party-actions">
 <label>Hours <input data-hours type="number" min="1" max="10" value="10"></label>
 <label>Terrain <select data-terrain>${Object.keys(terrain).map(t=>"<option>"+t+"</option>").join("")}</select></label>
 <label>Cost <input data-cost type="number" min="0.5" max="10" step="0.5" value="1"></label>
 <label><input type="checkbox" data-forced> Forced march</label>
 <button type="button" data-trip="march">March</button></div>
 <strong data-distance></strong>
 <small>Slowest MV sets the pace. Any forced leg costs 1 attack point per day. CON check at 10 h or completed camp. Recover 1 point with 12 h off watch.</small>
 <div class="party-actions"><label>Camp <select data-duration><option value="8">8 hours</option><option value="12">12 hours</option></select></label>
 ${[1,2,3,4].map(n=>`<label>Watch ${n}<select data-watch><option value="">Unguarded</option>${options}</select></label>`).join("")}
 <button type="button" data-trip="camp">Camp</button></div>
 <small>Four equal watches. Long Rest requires 6 h of sleep. HP uses Recovery. World time advances for everyone, including Auto food and water.</small>
 <div class="party-actions">
 <label>Encounter % per hour <input data-chance type="number" value="5" min="0" max="100"></label>
 <label>World table <select data-table><option value="">GM decides</option>${(game.tables?.contents??[]).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select></label>
 <button type="button" data-trip="check">Check now</button></div>
 <small>0% disables encounters. First encounter stops travel or cancels camp. Checks are whispered to GMs.</small>
 <div data-report></div></div>`;
}
export function bindTravel(panel,root,restPatch,roster,supplies,countWater,food){
 const view=root.querySelector(".party-travel"),get=k=>view.querySelector("[data-"+k+"]");
 bindSky(panel,view);
 bindWild(panel,view,roster,food);
 const boxes=[...view.querySelectorAll("[data-traveler]")],members=panel.members.map(m=>m.actor);
 const selected=()=>members.filter((a,i)=>boxes[i].checked);
 const number=k=>get(k).valueAsNumber;
 panel.refreshTravel=()=>{
  if(view.hidden)return;
  panel.refreshWild();
  members.forEach((a,i)=>{
   const s=state(a),cells=boxes[i].closest("tr").cells;
   [mv(a),supplies(a)+" / "+countWater(a),s.hours+"/10",-s.fatigue,s.blocked?"Normal only":"Any"].forEach((v,j)=>cells[j+1].textContent=v);
  });
  const current=weatherAt(),forecast=get("forecast"),leg=travelWeather(number("hours"));
  forecast.hidden=!current;
  forecast.textContent=describe(current);
  const group=selected(),miles=distance(group,leg.hours,get("forced").checked,number("cost"));
  get("distance").textContent=Number.isFinite(miles)&&miles>=0?miles.toFixed(2)+" miles planned"+(leg.notes.length>1?" / "+leg.notes.join(" then "):""):"Check party and pace";
  for(const b of view.querySelectorAll("button"))b.disabled=!!panel.busy||!!game.combat?.started;
  panel.refreshSky();
 };
 view.oninput=panel.refreshTravel;
 get("terrain").onchange=()=>{get("cost").value=terrain[get("terrain").value];panel.refreshTravel()};
 for(const b of view.querySelectorAll("[data-trip]"))b.onclick=async()=>{
  if(panel.busy)return;
  const mode=b.dataset.trip,actors=selected();
  panel.busy=true;panel.refreshClock();
  try{
   if(actors.some(a=>!roster().includes(a)))throw Error("Party changed. Reopen Party.");
   get("report").textContent=await journey({actors,mode,hours:mode==="camp"?+get("duration").value:number("hours"),cost:number("cost"),forced:get("forced").checked,
    guards:[...view.querySelectorAll("[data-watch]")].map(w=>w.value===""?null:members[+w.value]),chance:number("chance"),table:get("table").value},restPatch);
  }catch(e){get("report").textContent=e.message}
  finally{panel.busy=false;panel.refreshClock()}
 };
}

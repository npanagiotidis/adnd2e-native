import {manageSearch} from "./searches.mjs";
import {sightRange} from "./core.mjs";
import {lightView,supply,requestLight,fuelMinutes} from "./lights.mjs";
import {rollSurprise,rollDistance,distanceOptions} from "./tactics.mjs";
const ns="adnd2e-native";
const esc=s=>foundry.utils.escapeHTML(String(s));
const gm=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
export function registerExploration(){
 game.settings.register(ns,"explorationStart",{scope:"world",config:false,type:Number,default:-1});
}
export const explorationHTML=`<section class="party-exploration" hidden>
<div class="party-actions"><button type="button" data-start>Start turn counter</button><button type="button" data-searches>Traps, locks &amp; secret doors</button><strong data-elapsed></strong></div>
<small>Use the clock above to advance time. One exploration turn is ten minutes. Ending the counter never resets world time.</small>
<div class="party-list"><table><thead><tr><th>Party member</th><th>Infravision</th><th>Oil</th><th>Carried lights</th><th>Active lights</th></tr></thead><tbody data-lights></tbody></table></div>
<h3>Encounter distance</h3>
<div class="party-actions"><select aria-label="Terrain" data-terrain>${distanceOptions}</select>
<select aria-label="Surprise" data-sides><option value="0">No surprise</option><option value="1">One side surprised</option><option value="2">Both sides surprised</option></select>
<button type="button" data-distance>Distance only</button>
<button type="button" data-surprise>Combat surprise + distance</button></div>
<small>Roll combat surprise before declarations. For night or dungeon encounters use the visible range unless a side is surprised. Results go to the GM.</small>
</section>`;
export function bindExploration(panel,root,api){
 const view=root.querySelector(".party-exploration"),get=k=>view.querySelector("[data-"+k+"]");
 const start=()=>game.settings.get(ns,"explorationStart");
 const refresh=()=>{
  if(view.hidden)return;
  const running=start()>=0,elapsed=Math.max(0,game.time.worldTime-start());
  get("start").textContent=running?"End turn counter":"Start turn counter";
  get("elapsed").textContent=running?Math.floor(elapsed/600)+" turns + "+Math.floor(elapsed%600/60)+" min":"Counter stopped";
  get("lights").innerHTML=panel.members.map(({actor:a},index)=>{
   const {oil,sources}=supply(a),infra=sightRange(a.system.identity.race,a.system.training.stout);
   const buttons=sources.map(i=>'<button type="button" data-index="'+index+'" data-light="'+esc(i.id)+'">'+esc(i.name)+' ('+(fuelMinutes(i)?fuelMinutes(i)+" min":i.system.quantity)+')</button>').join("");
   const lit=lightView(a).map(v=>'<button type="button" data-index="'+index+'" data-token="'+esc(v.token)+'" data-scene="'+esc(v.scene)+'">Extinguish '+esc(v.label)+' ('+v.minutes+' min)</button>').join("");
   return '<tr><td>'+esc(a.name)+'</td><td>'+(infra?infra+" ft":"None")+'</td><td>'+oil+'</td><td>'+ (buttons||"-")+'</td><td>'+(lit||"-")+'</td></tr>';
  }).join("");
 };
 panel.refreshExploration=refresh;
 view.onclick=async e=>{
  const btn=e.target.closest("button");if(!btn||panel.busy)return;
  panel.busy=true;
  try{
   if(!gm())throw Error("Use the active GM.");
   const d=btn.dataset;
   if("searches" in d)await manageSearch(api);
   else if("start" in d)await game.settings.set(ns,"explorationStart",start()>=0?-1:game.time.worldTime);
   else if("distance" in d)await rollDistance(get("terrain").value,Number(get("sides").value));
   else if("surprise" in d){
    if(!game.combat?.started)throw Error("Start combat and open declarations first.");
    await rollSurprise(game.combat,get("terrain").value);
   }else if(d.index!==undefined)await requestLight(panel.members[Number(d.index)].actor,d.light,d.scene,d.token);
  }catch(e){ui.notifications.warn(e.message)}
  finally{panel.busy=false;refresh()}
 };
}

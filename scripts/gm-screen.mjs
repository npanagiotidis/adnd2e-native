import {waterView} from "./underwater.mjs";
import {manageSearch} from "./searches.mjs";
import {manageIllness} from "./afflictions.mjs";
import {ravenEnabled,requestRaven} from "./ravenloft.mjs";
import {saves} from "./core.mjs";
import {turningRules} from "./turning.mjs";
import {marchPenalty} from "./travel.mjs";


const esc=v=>foundry.utils.escapeHTML(String(v??"-"));
const gm=()=>{if(!game.user.isGM)throw Error("GM only.")};
const dice=[4,6,8,10,12,20,100];
export const screenHTML=`<section class="gm-screen" hidden>
 <div data-gm-context></div>
 <div data-gm-raven class="gm-toolbar" hidden></div>
 <div class="gm-toolbar"><strong>Party overview</strong>
 <button type="button" data-gm-search>Searches</button>
 <button type="button" data-gm-illness>Afflictions</button>
 <label><input type="checkbox" data-gm-alerts> Alerts only</label>
 <button type="button" data-gm-refresh>Refresh</button></div>
 <div class="party-list"><table><thead><tr><th>Character</th><th>HP</th><th>AC</th><th>THAC0</th><th>MV</th>
 <th title="Paralysis / Rod / Petrification / Breath / Spell">Saves</th><th>Food / Water</th><th>Effects &amp; alerts</th></tr></thead>
 <tbody data-gm-party></tbody></table></div>
 <small>Click a name to open the sheet or HP to correct current HP. Saves in order: paralysis, rod, petrification, breath, spell. Situational modifiers excluded.</small>
 <div data-gm-combat></div>
 <div class="gm-toolbar"><strong>GM roll</strong>${dice.map(d=>`<button type="button" data-gm-die="${d}">d${d}</button>`).join("")}</div>
 <small data-gm-result aria-live="polite">Results are whispered to GMs.</small>
 </section>`;

export function overview({actor:a,players},{isDead,woundView,equipmentAC,supplies,countWater}){
 const {resources:r,combat:c,identity:i,training:t}=a.system,hp=r.hitPoints;
 const food=supplies(a),water=countWater(a),penalty=marchPenalty(a);
 const effects=a.effects.filter(e=>e.active&&!e.duration?.expired).map(e=>e.name+(e.duration?.label?" ("+e.duration.label+")":""));
 const flags=[],wound=woundView(a);
 if(isDead(a))flags.push("Dead");
 else if(wound)flags.push(wound.stable?"Stable":"Dying");
 else if(hp.max<=0)flags.push("Set max HP");
 else if(hp.value*4<=hp.max)flags.push("Low HP");
 if(!food)flags.push("No food");
 if(!water)flags.push("No water");
 if(penalty)flags.push("March "+penalty+" hit");
 const diving=waterView(a);
 if(diving)effects.push("Underwater: "+diving.vision+" ft sight"+(diving.air?"":" (holding breath)"));
 if(t.energyLoss?.length)flags.push("Drained "+t.energyLoss.length+" | "+t.energyLoss.at(-1).name);
 if(t.bedDays)flags.push("Bed rest "+t.bedDays+"d");
 if(!r.movement)flags.push("No movement");
 const levels=i.paths?.length?i.paths.map(p=>p.name+" "+p.level).join(" / "):i.className+" "+i.level;
 return {actor:a,players:players.join(", "),levels,flags,effects,food,water,ac:equipmentAC(a),mv:r.movement,
  thac0:c.thac0,saves:saves.map(k=>c.saves[k]??"-").join(" / "),
  hp:hp.value+"/"+hp.max+(hp.temporary>0?" +"+hp.temporary:"")};
}
function row(v){
 const id=esc(v.actor.id);
 return `<tr><td><button type="button" data-gm-sheet="${id}">${esc(v.actor.name)}</button><small>${esc(v.levels)}</small><small>${esc(v.players)}</small></td>
 <td><button type="button" data-gm-hp="${id}" title="Correct current HP">${esc(v.hp)}</button></td>
 <td>${esc(v.ac)}</td><td>${esc(v.thac0)}</td><td>${esc(v.mv)}</td><td>${esc(v.saves)}</td>
 <td>${esc(v.food)} / ${esc(v.water)}</td><td>${v.flags.map(f=>'<strong class="gm-warning">'+esc(f)+'</strong>').join(" ")}
 <small>${esc(v.effects.join(", "))}</small></td></tr>`;
}
export function combatHTML(combat){
 if(!combat?.started)return "<small>No active combat</small>";
 const buttons=combat.turns.map(c=>`<button type="button" data-gm-turn="${esc(c.id)}" ${c.actor?"":"disabled"} ${combat.combatant?.id===c.id?'aria-current="true"':""}>
 ${esc(c.initiative??"-")} &middot; ${esc(c.name)}${c.defeated?" (down)":""}</button>`).join("");
 return `<strong>Round ${esc(combat.round)} &middot; ${esc(combat.combatant?.name??"Waiting")}</strong><div class="gm-order">${buttons}</div>`;
}
export async function rollGM(d){
 gm();
 if(!dice.includes(d))throw Error("Unknown die.");
 const roll=await new Roll("1d"+d).evaluate();
 const label="GM d"+d+" = "+roll.total;
 await ChatMessage.create({whisper:game.users.contents.filter(u=>u.isGM).map(u=>u.id),content:esc(label),rolls:[roll]});
 return label;
}
export async function correctHP(a,value,previous,api){
 gm();
 if(!api.members().some(m=>m.actor===a)||game.actors.get(a.id)!==a)throw Error("Party changed. Refresh first.");
 const hp=a.system.resources.hitPoints;
 if(previous!==hp.value)throw Error("HP changed. Check the new value and retry.");
 if(!Number.isSafeInteger(value)||value>hp.max||hp.max<=0)throw Error("Check HP and maximum.");
 if(value!==previous)await api.setSheetHP(a,value);
}
async function promptHP(a,api){
 const {value,max}=a.system.resources.hitPoints;
 const next=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Correct HP - "+a.name},rejectClose:false,
  content:`<label>Current HP (max ${esc(max)})<input type="number" step="1" name="hp" value="${esc(value)}" max="${esc(max)}" required></label><p>Use this for direct corrections. Damage reduction is skipped.</p>`,
  ok:{label:"Set HP",callback:(_,button)=>({hp:button.form.elements.hp.valueAsNumber})}
 });
 if(next)await correctHP(a,next.hp,value,api);
}
export function bindScreen(panel,root,api){
 const view=root.querySelector(".gm-screen"),get=k=>view.querySelector("[data-gm-"+k+"]");
 panel.refreshScreen=()=>{
  if(view.hidden)return;
  if(!game.user.isGM){view.hidden=true;return}
  const raven=get("raven");
  raven.hidden=!ravenEnabled();
  raven.innerHTML=raven.hidden?"":'<strong>Ravenloft</strong>'+["Fear","Horror","Madness","Powers","Corruption"].map(k=>'<button type="button" data-gm-check="'+k+'">'+k+(k==="Powers"?" (GM)":"")+'</button>').join("");
  const rules=turningRules(),scene=globalThis.canvas?.scene?.name??"No scene";
  const rows=api.members().map(m=>overview(m,api));
  const alerts=rows.filter(v=>v.flags.length);
  get("context").textContent=scene+" | Turning: "+rules.world+(rules.penalty?" (-"+rules.penalty+")":"")+" | "+rows.length+" characters | "+alerts.length+" with alerts";
  get("party").innerHTML=(get("alerts").checked?alerts:rows).map(row).join("")||
   '<tr><td colspan="8">'+(rows.length?"No alerts":"Assign a character to a player first.")+'</td></tr>';
  get("combat").innerHTML=combatHTML(game.combat);
 };
 get("alerts").onchange=panel.refreshScreen;
 get("refresh").onclick=panel.refreshScreen;
 view.onclick=async event=>{
  const button=event.target.closest("button");
  if(!button||panel.busy||!game.user.isGM)return;
  const {gmSheet,gmHp,gmDie,gmTurn,gmCheck,gmIllness,gmSearch}=button.dataset;
  if(!gmSheet&&!gmHp&&!gmDie&&!gmTurn&&!gmCheck&&gmIllness===undefined&&gmSearch===undefined)return;
  panel.busy=true;
  try{
   if(gmSearch!==undefined)await manageSearch(api);
   else if(gmIllness!==undefined)await manageIllness(api);
   else if(gmCheck)await requestRaven(gmCheck,api);
   else if(gmDie)get("result").textContent=await rollGM(Number(gmDie));
   else{
    const a=gmTurn?game.combat?.combatants.get(gmTurn)?.actor:api.members().find(m=>m.actor.id===(gmSheet||gmHp))?.actor;
    if(!a)throw Error("Actor no longer available.");
    if(gmHp)await promptHP(a,api);
    else await a.sheet.render({force:true});
   }
  }catch(e){ui.notifications.error(e.message)}
  finally{panel.busy=false;panel.refreshClock()}
 };
}

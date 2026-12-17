import {gearArt} from "./core-art.mjs";
import {bindLibrary} from "./magic-library.mjs";
import {treasureHTML,bindTreasure} from "./treasure.mjs";
import {domainHTML,bindDomains} from "./domains.mjs";
import {registerSearch} from "./searches.mjs";
import {registerRavenloft} from "./ravenloft.mjs";
import {screenHTML,bindScreen} from "./gm-screen.mjs";
import {travelHTML,bindTravel} from "./travel.mjs";
import {explorationHTML,bindExploration} from "./exploration.mjs";
import {registerEncounters,encounterHTML,bindEncounters} from "./encounters.mjs";
import {lootHTML,bindLoot,countWater,drinks} from "./loot.mjs";
import {recoveryHTML,bindRecovery} from "./recovery.mjs";
import {clockHTML,bindClock,registerClock,restRecord,mealReset} from "./calendar.mjs";
import {queue} from "./queue.mjs";
import {grantXP} from "./careers.mjs";
import {onGround} from "./load.mjs";

export const dayRations={img:gearArt["Day Rations"],name:"Day Rations",type:"equipment",system:{quantity:1,kind:"day-ration",weight:1,price:0}};
export const restPatch=a=>({...restRecord(a),"system.training.used":[],"system.training.song":"","system.magic.open":true,"system.magic.rested":true});
export function roster(actors,users){
 const members=new Map();
 for(const user of users){
  const a=user.character;
  if(user.isGM||a?.type!=="character")continue;
  const entry=members.get(a.id)??{actor:a,players:[]};
  entry.players.push(user.name);
  members.set(a.id,entry);
 }
 for(const a of actors)if(a.type==="character"&&a.hasPlayerOwner&&!members.has(a.id))
  members.set(a.id,{actor:a,players:[]});
 return [...members.values()].sort((a,b)=>b.players.length-a.players.length||a.actor.name.localeCompare(b.actor.name));
}
function stacks(a){
 return a.items.filter(i=>i.type==="equipment"&&!i.system.capacity&&i.system.quantity>0&&!onGround(a,i)&&
  (i.system.kind==="day-ration"||i.system.kind!=="day-water"&&/^(?:(?:one |1 )?day[ -]?|daily |iron |standard )?rations?$/i.test(i.name.trim())));
}
export const supplies=a=>stacks(a).reduce((n,i)=>n+i.system.quantity,0);
export async function applyParty(a,action,amount){
 if(!game.user.isGM||a.type!=="character")throw Error("GM only for player characters.");
 if(action==="xp"){
  const patch=grantXP(a,amount);
  await a.update(patch);
  return "+"+amount+" XP (total "+patch["system.identity.experience"]+")";
 }
 if(action==="rest"){
  await a.update(restPatch(a));
  return "Rested";
 }
 if(action==="drink"){
  const [item]=drinks(a);
  if(!item)throw Error("No carried Day Water");
  const remaining=countWater(a)-1;
  if(Number.isFinite(a.getFlag?.("adnd2e-native","waterSince")))await a.update({"flags.adnd2e-native.waterSince":game.time.worldTime});
  await item.update({"system.quantity":item.system.quantity-1});
  return "1 water consumed ("+remaining+" left)";
 }
 if(action==="eat"){
  const [item]=stacks(a);
  if(!item)throw Error("No carried Day Rations");
  const remaining=supplies(a)-1;
  const reset=mealReset(a);
  if(Object.keys(reset).length)await a.update(reset);
  await item.update({"system.quantity":item.system.quantity-1});
  return "1 ration consumed ("+remaining+" left)";
 }
 throw Error("Unknown party action");
}

const esc=v=>foundry.utils.escapeHTML(String(v));
const labels={xp:"Award XP",rest:"Long Rest",eat:"Consume Provisions",drink:"Drink Water"};
export function registerParty(api={}){
 let panel;
 registerRavenloft(()=>{if(panel?.rendered)panel.refreshScreen?.()});
 const members=()=>roster(game.actors.contents,game.users.contents);
 registerSearch({...api,members});
 for(const hook of ["updateUser","createUser","deleteUser","createActor","deleteActor","createCombatant","updateCombatant","deleteCombatant","canvasReady","updateScene","updateSetting","updateToken"])
  Hooks.on(hook,()=>{if(panel?.rendered){panel.refreshScreen?.();if(["updateSetting","canvasReady","updateScene"].includes(hook))panel.refreshTravel?.()}});
 for(const event of ["updateToken","createToken","deleteToken"])Hooks.on(event,()=>{if(panel?.rendered)panel.refreshExploration?.()});
 registerEncounters(()=>{if(panel?.rendered)panel.refreshEncounters?.()});
 registerClock(()=>roster(game.actors.contents,game.users.contents),()=>{if(panel?.rendered){panel.refreshClock?.();panel.refreshDomains?.()}},stacks);
 class Party extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS={id:"adnd2e-party",window:{title:"Party",icon:"fa-solid fa-users",resizable:true},position:{width:980,height:"auto"}};
  async _renderHTML(){
   this.members=roster(game.actors.contents,game.users.contents);
   const assigned=this.members.some(m=>m.players.length);
   const rows=this.members.map(({actor:a,players},i)=>`
    <tr data-member="${i}">
     <td><input type="checkbox" aria-label="Select ${esc(a.name)}" ${players.length||!assigned?"checked":""}></td>
     <td><strong>${esc(a.name)}</strong><small>${esc(players.join(", ")||"Player-owned")}</small><small data-rest></small><small data-timers></small></td>
     <td data-total>${a.system.identity.experience}</td>
     <td><input type="number" aria-label="XP for ${esc(a.name)}" min="0" step="1" placeholder="0"></td>
     <td data-stock>${supplies(a)}</td><td data-water>${countWater(a)}</td>
     <td><input type="checkbox" data-auto="foodSince" aria-label="Auto food for ${esc(a.name)}"></td>
     <td><input type="checkbox" data-auto="waterSince" aria-label="Auto water for ${esc(a.name)}"></td>
     <td><input type="checkbox" data-auto="bedSince" aria-label="Bed rest for ${esc(a.name)}"> <span data-bed></span></td>
    </tr>`).join("");
   return `<section class="party-body">${clockHTML()}
    <div class="party-tabs"><button type="button" data-view="party" aria-pressed="true">Party</button><button type="button" data-view="screen" aria-pressed="false">GM Screen</button><button type="button" data-view="exploration" aria-pressed="false">Exploration</button><button type="button" data-view="travel" aria-pressed="false">Travel</button><button type="button" data-view="recovery" aria-pressed="false">Recovery</button><button type="button" data-view="loot" aria-pressed="false">Loot</button><button type="button" data-view="domains" aria-pressed="false">Strongholds</button><button type="button" data-view="encounters" aria-pressed="false">Encounters</button></div>
    <div class="party-main">
    <div class="party-list"><table><thead><tr><th><input type="checkbox" data-all aria-label="Select all"></th><th>Character / Player</th><th>XP</th><th>Add XP</th><th>Rations</th><th>Water</th><th>Auto food</th><th>Auto water</th><th>Revival rest</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    ${rows?`<div class="party-actions"><button type="button" data-do="xp"><i class="fa-solid fa-star"></i>Award XP</button>
    <button type="button" data-do="rest"><i class="fa-solid fa-moon"></i>Long Rest</button>
    <button type="button" data-do="eat"><i class="fa-solid fa-utensils"></i>Consume Provisions</button><button type="button" data-do="drink"><i class="fa-solid fa-droplet"></i>Drink Water</button></div>
    <small>Auto food and water each use one carried unit per 24 hours. Long Rest restores daily powers without moving time. Revival rest counts required days after revival. For HP healing, use Recovery. Hover over the last rest to see recent dates.</small>`:"<p>Assign a Character to a player or grant player ownership first.</p>"}
    </div>${recoveryHTML(this.members)}${lootHTML(this.members,treasureHTML)}${domainHTML}${encounterHTML}${explorationHTML}${travelHTML(this.members)}${screenHTML}<div role="status"></div></section>`;
  }
  _replaceHTML(html,content){
   content.innerHTML=html;
   const rows=[...content.querySelectorAll("[data-member]")];
   const all=content.querySelector("[data-all]");
   const check=r=>r.querySelector("input[type=checkbox]");
   const xp=r=>r.querySelector("input[type=number]");
   const sync=()=>{
    const n=rows.filter(r=>check(r).checked).length;
    all.checked=!!n&&n===rows.length;
    all.indeterminate=n>0&&n<rows.length;
   };
   all.onchange=()=>{for(const r of rows)check(r).checked=all.checked;sync()};
   for(const r of rows)check(r).onchange=sync;
   sync();
   bindScreen(this,content,{...api,members,supplies,countWater});
   bindExploration(this,content,{...api,members});
   bindTravel(this,content,restPatch,()=>roster(game.actors.contents,game.users.contents).map(m=>m.actor),supplies,countWater,dayRations);
   bindClock(this,content,supplies);
   bindRecovery(this,content);
   bindLoot(this,content,dayRations,supplies);
   bindTreasure(this,content);
   bindLibrary(this,content);
   bindDomains(this,content);
   bindEncounters(this,content,()=>roster(game.actors.contents,game.users.contents));
   if(this.showScreen){this.showScreen=false;content.querySelector('[data-view="screen"]').click()}
   const status=content.querySelector("[role=status]");
   const controls=[...content.querySelectorAll("button,input")];
   for(const button of content.querySelectorAll("[data-do]"))button.onclick=async()=>{
    if(this.busy||!game.user.isGM)return;
    const action=button.dataset.do;
    const selected=rows.filter(r=>check(r).checked);
    if(!selected.length)return ui.notifications.warn("Select party members first.");
    if(action==="xp"){
     const bad=selected.find(r=>!xp(r).checkValidity()||!Number.isSafeInteger(Number(xp(r).value)));
     if(bad){xp(bad).focus();return ui.notifications.warn("Enter whole, non-negative XP.");}
     if(!selected.some(r=>xp(r).valueAsNumber>0))return ui.notifications.warn("Enter XP for at least one selected character.");
    }
    this.busy=true;
    controls.forEach(c=>c.disabled=true);
    const results=[],success=[];
    try{
     const allowed=new Set(roster(game.actors.contents,game.users.contents).map(m=>m.actor.id));
     for(const row of selected){
      const a=this.members[Number(row.dataset.member)].actor;
      const amount=xp(row).valueAsNumber;
      if(action==="xp"&&!(amount>0))continue;
      try{
       if(!allowed.has(a.id)||game.actors.get(a.id)!==a)throw Error("Roster changed. Reopen Party.");
       const result=await queue(()=>applyParty(a,action,amount));
       if(action==="xp")xp(row).value="";
       row.querySelector("[data-total]").textContent=a.system.identity.experience;
       row.querySelector("[data-stock]").textContent=supplies(a);
       success.push(a.name+" — "+result);
       results.push(a.name+" — "+result);
      }catch(e){results.push(a.name+" — "+e.message)}
     }
     status.textContent=results.join("\n");
     if(success.length)await ChatMessage.create({content:"<b>"+labels[action]+"</b><br>"+success.map(esc).join("<br>")});
    }catch(e){ui.notifications.error(e.message)}
    finally{this.busy=false;controls.forEach(c=>c.disabled=false);this.refreshClock()}
   };
  }
 }
 game.keybindings.register("adnd2e-native","gmScreen",{
  name:"GM Screen",editable:[{key:"KeyP",modifiers:["Shift"]}],restricted:true,repeat:false,precedence:CONST.KEYBINDING_PRECEDENCE.PRIORITY,
  onDown:()=>{
   if(!game.ready||!game.user.isGM||document.activeElement?.matches("input,textarea,select,[contenteditable=true]"))return false;
   if(panel?.busy)return true;
   if(panel?.rendered){
    const tab=panel.element.querySelector('[data-view="screen"]');
    if(tab.getAttribute("aria-pressed")==="true")panel.close();
    else tab.click();
   }else{
    panel=new Party();
    panel.showScreen=true;
    panel.render({force:true});
   }
   return true;
  }
 });
 game.keybindings.register("adnd2e-native","party",{
  name:"Party",editable:[{key:"KeyP"}],restricted:true,repeat:false,precedence:CONST.KEYBINDING_PRECEDENCE.PRIORITY,
  onDown:()=>{
   if(!game.ready||!game.user.isGM||document.activeElement?.matches("input,textarea,select,[contenteditable=true]"))return false;
   if(panel?.busy)return true;
   if(panel?.rendered)panel.close();
   else {panel=new Party();panel.render({force:true});}
   return true;
  }
 });
}

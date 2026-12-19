import {worn} from "./items.mjs";
import {plan,findMember} from "./tactics.mjs";
import {playerAttack} from "./declarations.mjs";
const ns="adnd2e-native",type="ADNDWeaponAttack";
let drag;
export function readAttack(root){
 const number=k=>Number(root.querySelector('[data-input="'+k+'"]').value)||0;
 const value=k=>root.querySelector('[data-input="'+k+'"]')?.value;
     const maneuver=value("maneuver"),checked=k=>!!root.querySelector("[data-input="+k+"]")?.checked;
     return {name:"Attack",side:value("side"),height:value("height"),screen:value("screen"),technique:value("technique"),region:value("region"),offhand:value("offhand"),stationary:checked("stationary"),quadruped:checked("quadruped"),unaware:checked("unaware"),charge:maneuver==="charge",brace:maneuver==="brace",pursuit:maneuver==="pursuit",mode:value("mode"),ac:number("ac"),bonus:number("bonus"),
      pointBlank:value("pointBlank"),ignoreShield:!!root.querySelector("[data-ignore-shield]")?.checked,denyDex:!!root.querySelector("[data-deny-dex]")?.checked,strBow:!!root.querySelector("[data-str-bow]")?.checked,rear:!!root.querySelector("[data-rear]")?.checked,projectile:!!root.querySelector("[data-projectile]")?.checked,enchanted:!!root.querySelector("[data-enchanted]")?.checked,
      weapon:value("weapon"),damageType:value("damageType")||"",kind:value("kind"),damageRoll:value("damageRoll")||"",extra:!!root.querySelector("[data-extra]")?.checked};
}
function favorite(a,root){
 const w=worn(a,"weapon");
 if(!a.isOwner||!w||a.system.training.transformed)throw Error("Equip a weapon first.");
 const x=readAttack(root);
 if(x.pursuit||x.extra)throw Error("Clear Extra attack and pursuit before saving.");
 const label=[w.name,x.technique,x.mode,x.charge?"Charge":x.brace?"Brace":"",x.bonus?String(x.bonus):""].filter(Boolean).join(" / ");
 return {actor:a.uuid,weapon:w.id,x,label,img:w.img};
}
export async function saveFavorite(f,slot){
 const a=await fromUuid(f.actor);
 if(!a?.isOwner||worn(a,"weapon")?.id!==f.weapon)throw Error("Equipped weapon changed.");
 const same=game.macros.find(m=>m.isOwner&&m.type==="chat"&&JSON.stringify(m.getFlag(ns,"favoriteAttack"))===JSON.stringify(f)&&m.command.startsWith("/adndattack "));
 const macro=same??await Macro.create({type:"chat",name:a.name+" - "+f.label,img:f.img,command:"/adndattack "+foundry.utils.randomID(),flags:{[ns]:{favoriteAttack:f}}});
 if(!macro)throw Error("Could not create macro. Ask the GM for Create Macro permission.");
 await game.user.assignHotbarMacro(macro,slot);
 ui.notifications.info("Added "+f.label+" to the hotbar.");
}
export async function useFavorite(command,dispatch){
 const f=game.macros.find(m=>m.isOwner&&m.type==="chat"&&m.command===command)?.getFlag(ns,"favoriteAttack");
 if(!f)throw Error("Attack shortcut unavailable.");
 const a=await fromUuid(f.actor);
 if(!a?.isOwner||a.type!=="character"||a.pack)throw Error("Character unavailable or not owned.");
 if(a.system.training.transformed||worn(a,"weapon")?.id!==f.weapon)throw Error("Equip "+f.label+" on "+a.name+" first.");
 if(f.x?.name!=="Attack"||f.x.id||f.x.extra||f.x.pursuit)throw Error("Invalid attack shortcut.");
 return dispatch(a,structuredClone(f.x));
}
export function registerShortcuts(dispatch){
 Hooks.on("hotbarDrop",(_,data,slot)=>{
  if(data.type!==type)return;
  if(drag&&data.key===drag.key){
   const f=drag.favorite;drag=null;
   saveFavorite(f,Number(slot)).catch(e=>ui.notifications.warn(e.message));
  }
  return false;
 });
 Hooks.on("chatMessage",(_,text)=>{
  if(!text.startsWith("/adndattack "))return;
  useFavorite(text,dispatch).catch(e=>ui.notifications.warn(e.message));
  return false;
 });
 const refresh=()=>document.querySelectorAll("[data-quick-strike]").forEach(el=>el.dispatchEvent(new Event("attackState")));
 for(const event of ["updateCombat","updateCombatant","deleteCombat","targetToken"])Hooks.on(event,refresh);
}
export function bindAttack(root,a){
 const box=root.querySelector("[data-quick-strike]");
 if(!box)return;
 const star=box.querySelector("[data-favorite]");
 if(star){
  star.ondragstart=e=>{
   try{
    drag={key:foundry.utils.randomID(),favorite:favorite(a,root)};
    e.dataTransfer.setData("text/plain",JSON.stringify({type,key:drag.key}));
    e.stopPropagation();
   }catch(err){e.preventDefault();ui.notifications.warn(err.message)}
  };
  star.ondragend=()=>{drag=null};
  star.onclick=async e=>{
   e.stopPropagation();
   star.disabled=true;
   try{await saveFavorite(favorite(a,root))}catch(err){ui.notifications.warn(err.message)}finally{star.disabled=false}
  };
 }
 const sync=()=>{
  const c=findMember(a),p=plan(c),s=c?.parent.getFlag(ns,"roundState"),btn=box.querySelector("[data-cmd=attack]");
  const technique=root.querySelector("[data-input=technique]"),label=technique?.value?technique.selectedOptions[0].textContent:worn(a,"weapon")?.name||"Attack";
  const waiting=playerAttack(c,p),current=c&&c.parent.combatant===c;
  btn.textContent=waiting?(s.open?"Declared - ":current?"Roll ":"Waiting - ")+p.label:(s?.open?"Declare ":"Roll ")+label;
  const targets=Array.from(game.user.targets??[]).map(t=>t.name).join(", ");
  box.querySelector("[data-strike-info]").textContent=waiting?(s.open?"Waiting for Begin turns":current?"Your turn":"Waiting for your turn")+" / Initiative "+p.total+(p.targets.length?" / Change target in Battle (Shift+B)":" / "+(targets||"No target")):"Target - "+(targets||"None selected");
 };
 box.addEventListener("attackState",sync);
 root.querySelector("[data-input=technique]")?.addEventListener("change",sync);
 sync();
}

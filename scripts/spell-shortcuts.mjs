import {preparedSpell,spellAction,spellById} from "./magic.mjs";
import {castingTime} from "./declarations.mjs";
import {blocked} from "./play.mjs";
import {findMember,plan} from "./tactics.mjs";
import data from "./spell-data.mjs";

const ns="adnd2e-native",type="ADNDSpellFavorite",prefix="/adndspell ";
const warn=e=>ui.notifications.warn(e.message);
let drag;

async function current(f){
 const a=await fromUuid(f.actor);
 if(!a?.isOwner||a.type!=="character"||a.pack)throw Error("Character unavailable or not owned.");
 if(a.system.magic.open)throw Error("Finish preparing spells in Magic first.");
 const spell=preparedSpell(a,f.id);
 if(!spell)throw Error(a.name+" has no ready copy of "+(spellById(a,f.id)?.name??"this spell")+". Check Magic.");
 if(!(f.mode==="cast"||f.mode==="area"&&spell.area||f.mode==="counter"&&spell.counter))throw Error("Spell shortcut mode unavailable.");
 return {a,spell};
}

async function save(f,slot){
 const {a,spell}=await current(f);
 const label=spell.name+(f.mode==="area"?" (Area)":f.mode==="counter"?" (Counterspell)":"");
 const kind=spell.kind==="ranger"?"priest":spell.kind;
 const img=data[[kind,spell.level,spell.position].join(".")]?.art||"icons/svg/book.svg";
 const same=game.macros.find(m=>{
  if(!m.isOwner||m.type!=="chat"||!m.command.startsWith(prefix))return false;
  const old=m.getFlag(ns,"favoriteSpell");
  return old?.actor===f.actor&&old.id===f.id&&old.mode===f.mode;
 });
 const macro=same??await Macro.create({type:"chat",name:a.name+" - "+label,img,command:prefix+foundry.utils.randomID(),flags:{[ns]:{favoriteSpell:f}}});
 if(!macro)throw Error("Could not save this spell. Ask the GM for Create Macro permission.");
 await game.user.assignHotbarMacro(macro,slot);
 ui.notifications.info("Added "+label+" to the hotbar.");
}

export async function useSpellFavorite(command){
 const f=game.macros.find(m=>m.isOwner&&m.type==="chat"&&m.command===command)?.getFlag(ns,"favoriteSpell");
 if(!f)throw Error("Spell shortcut unavailable.");
 const {a,spell}=await current(f);
 const c=findMember(a),s=c?.parent.getFlag(ns,"roundState");
 if(c?.defeated||blocked(a))throw Error("Unable to cast. Check the character's conditions.");
 if(s&&plan(c))throw Error("Action already declared. Check Battle.");
 if(s&&!s.open)throw Error("Declarations are closed.");
 const key=s?.open&&castingTime(spell.id,spell.name)!=null?s.key:null;
 return spellAction(a,f.mode,spell.id,0,undefined,false,key);
}

export function registerSpellShortcuts(){
 Hooks.on("hotbarDrop",(_,payload,slot)=>{
  if(payload?.type!==type)return;
  if(drag&&payload.key===drag.key){
   const f=drag.f;drag=null;
   save(f,Number(slot)).catch(warn);
  }
  return false;
 });
 Hooks.on("chatMessage",(_,text)=>{
  if(!text.startsWith(prefix))return;
  useSpellFavorite(text).catch(warn);
  return false;
 });
}

export function bindSpellShortcuts(root,a){
 if(!a.isOwner||a.type!=="character"||a.pack||a.system.magic.open)return;
 for(const btn of root.querySelectorAll('[data-spell-star], [data-fast-spell], [data-page="Magic"] [data-magic="cast"], [data-page="Magic"] [data-magic="area"], [data-page="Magic"] [data-magic="counter"]')){
  const star=btn.hasAttribute("data-spell-star");
  const f={actor:a.uuid,id:btn.dataset.id,mode:star?"cast":btn.dataset.magic};
  btn.draggable=true;
  if(!star)btn.title=(btn.title?btn.title+". ":"")+"Drag to the hotbar to save this action";
  btn.ondragstart=e=>{
   drag={key:foundry.utils.randomID(),f};
   e.dataTransfer.setData("text/plain",JSON.stringify({type,key:drag.key}));
   e.stopPropagation();
  };
  btn.ondragend=()=>{drag=null};
  if(star)btn.onclick=async e=>{
   e.stopPropagation();btn.disabled=true;
   try{await save(f)}catch(err){warn(err)}finally{btn.disabled=false}
  };
 }
}

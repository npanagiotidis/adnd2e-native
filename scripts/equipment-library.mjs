import {catalog as gear} from "./gear.mjs";
import {containers} from "./load.mjs";
import {dayRations} from "./party.mjs";
import {water} from "./loot.mjs";
import {ingredients,brewingEnabled} from "./brewing.mjs";
import {supplies as inks,scribingEnabled} from "./scribing.mjs";
import {supplies as materials,creationEnabled} from "./creation.mjs";
import {wearEnabled} from "./durability.mjs";

const ns="adnd2e-native",key="equipmentLibrary094",name="adnd2e-equipment";
const packId="world."+name;
export const equipmentCatalog=[...gear,...containers,dayRations,water,...ingredients,...inks,...materials];
const idFor=i=>i.type+"."+i.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"");
const byKey=new Map(equipmentCatalog.map(i=>[idFor(i),i]));
const active=()=>game.user?.isGM&&game.user.id===game.users.activeGM?.id;
function check(){if(!active())throw Error("Active GM changed. The import will resume on login.")}
const polearms=/pike|bardiche|bec de corbin|guisarme|fauchard|glaive|halberd|lucern|military fork|partisan|ranseur|spetum|voulge|lance|spear|trident|mancatcher/i;
export function equipmentFolder(i){
 const s=i.system;
 if(i.type==="weapon"){
  if(s.category==="Thrown")return "Weapons/Thrown";
  if(s.ammo||s.category==="Other")return "Weapons/Ranged";
  if(/sword|khopesh|scimitar|knife|dagger/i.test(i.name))return "Weapons/Swords & Blades";
  if(polearms.test(i.name))return "Weapons/Polearms & Lances";
  return "Weapons/Other Melee";
 }
 if(i.type==="armor")return s.shield?"Armor/Shields":"Armor/Body Armor";
 if(s.ammo)return "Weapons/Ammunition";
 if(s.capacity)return "Adventuring Gear/Containers";
 if(s.kind?.startsWith("day-"))return "Adventuring Gear/Provisions";
 if(s.kind?.startsWith("alchemy-"))return "Crafting/Alchemy";
 if(s.kind?.startsWith("scribe-"))return "Crafting/Scribing";
 if(s.kind?.startsWith("enchant-"))return "Crafting/Enchanting";
 if(["torch","hooded","bullseye","beacon","lamp-oil"].includes(s.kind))return "Adventuring Gear/Lighting";
 if(["Great helm","Basinet"].includes(i.name))return "Armor/Helmets";
 return "Adventuring Gear/Supplies";
}
export function equipmentAllowed(i){
 if(ingredients.includes(i))return game.user.isGM&&brewingEnabled();
 if(inks.includes(i))return game.user.isGM&&scribingEnabled();
 if(materials.includes(i))return game.user.isGM&&creationEnabled();
 if(i.system.kind==="repair-supplies")return wearEnabled();
 return true;
}
export function equipmentDropAllowed(item){
 const source=byKey.get(item.flags?.[ns]?.equipmentId);
 return !source||equipmentAllowed(source);
}
export function openEquipment(){
 const pack=game.packs.get(packId);
 if(!pack||pack.visible===false)throw Error("Equipment compendium unavailable. Ask the GM to check the pack.");
 pack.render(true);
}

export async function setupEquipment(){
 if(!active()||game.settings.get(ns,key)==="complete")return;
 let pack=game.packs.get(packId);
 if(!pack){
  await game.settings.set(ns,key,"creating");
  check();
  pack=await foundry.documents.collections.CompendiumCollection.createCompendium({
   name,label:"AD&D 2E - Equipment",type:"Item",
   ownership:{PLAYER:"OBSERVER",TRUSTED:"OBSERVER",ASSISTANT:"OWNER",GAMEMASTER:"OWNER"}
  });
 }else if(game.settings.get(ns,key)!=="creating")throw Error("Existing pack with this ID was left untouched.");
 if(pack.locked||pack.documentName!=="Item")throw Error("Unlock the Equipment Item pack and reload.");
 const opts={pack:pack.collection,renderSheet:false,render:false};
 const folders=[...(pack.folders?.contents??pack.folders??[])];
 const paths=new Map();
 async function ensureFolder(path){
  if(paths.has(path))return paths.get(path);
  const parts=path.split("/"),title=parts.pop();
  const parent=parts.length?await ensureFolder(parts.join("/")):null;
  let folder=folders.find(f=>f.type==="Item"&&f.name===title&&(f.folder?.id??f._source?.folder??f.folder??null)===parent);
  if(!folder){
   check();
   [folder]=await CONFIG.Folder.documentClass.createDocuments([{name:title,type:"Item",folder:parent,sorting:"a"}],opts);
   if(!folder)throw Error("Folder creation interrupted. Reload to resume.");
   folders.push(folder);
  }
  paths.set(path,folder.id);
  return folder.id;
 }
 for(const path of [...new Set(equipmentCatalog.map(equipmentFolder))].sort())await ensureFolder(path);
 const index=await pack.getIndex({fields:["flags."+ns+".equipmentId"]});
 const existing=new Set(Array.from(index,i=>i.flags?.[ns]?.equipmentId));
 const todo=equipmentCatalog.filter(i=>!existing.has(idFor(i))).sort((a,b)=>a.name.localeCompare(b.name,"en"));
 for(let n=0;n<todo.length;n+=40){
  check();
  const batch=todo.slice(n,n+40).map(i=>({...structuredClone(i),folder:paths.get(equipmentFolder(i)),flags:{[ns]:{equipmentId:idFor(i)}}}));
  const docs=await CONFIG.Item.documentClass.createDocuments(batch,opts);
  if(docs.length!==batch.length)throw Error("Import interrupted. Reload to resume.");
 }
 check();
 await game.settings.set(ns,key,"complete");
 pack.render(false);
 ui.notifications.info("Equipment ready in Compendium Packs.");
}
export function registerEquipment(){
 game.settings.register(ns,key,{scope:"world",config:false,type:String,default:""});
 Hooks.once("ready",()=>setupEquipment().catch(e=>ui.notifications.warn("Equipment: "+e.message)));
}

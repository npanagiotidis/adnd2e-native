import {legacySpells,gearArt} from "./core-art.mjs";
import {currentArt,itemArt,legacyItemArt,legacyPreview,previewArt} from "./magic-art.mjs";
import {librarySpells} from "./magic.mjs";
import {spellItem} from "./spell-library.mjs";
import {catalog} from "./gear.mjs";

const ns="adnd2e-native",key="coreArtwork091",old="systems/"+ns+"/artwork/spells/";
const active=()=>game.user?.isGM&&game.user.id===game.users.activeGM?.id;
const defaults=new Set(["","icons/svg/item-bag.svg","icons/svg/item.svg","icons/svg/mystery-man.svg","icons/svg/mystery-man-black.svg"]);
const types=new Map(catalog.map(x=>[x.name,x.type]));
let spells;
export function replacement(i){
 if(i.system?.secretId)return;
 const img=i.img??"",flags=i.flags?.[ns]??{};
 if(i.type==="spell"&&img.startsWith(old)){
  const file=img.slice(old.length);
  if(!Object.hasOwn(legacySpells,file))return;
  spells??=new Map(librarySpells().map(e=>[e.id,spellItem(e).img]));
  return spells.get(flags.spellId)??legacySpells[file];
 }
 if(!["equipment","weapon","armor"].includes(i.type))return;
 if(flags.libraryKey&&img===legacyPreview(flags.libraryKey))return previewArt(flags.libraryKey);
 if(img&&img===legacyItemArt(i.name))return currentArt(img);
 if(defaults.has(img)&&Object.hasOwn(gearArt,i.name)&&(types.get(i.name)??"equipment")===i.type)return gearArt[i.name];
 if(i.type==="equipment"&&((img==="icons/svg/potion.svg"&&i.system?.power===i.name)||
  (img==="icons/svg/scroll.svg"&&i.system?.scribeId)))return itemArt(i.name);
}
async function migrate(items,write){
 const changes=[];
 for(const item of items){
  const img=replacement(item);
  if(img&&img!==item.img)changes.push({_id:item.id,img});
 }
 for(let n=0;n<changes.length;n+=40){
  if(!active())throw Error("Active GM changed.");
  const batch=changes.slice(n,n+40);
  if((await write(batch)).length!==batch.length)throw Error("Image update incomplete.");
 }
}
export async function upgradeArt(){
 if(!active()||game.settings.get(ns,key))return;
 const Item=CONFIG.Item.documentClass;
 const locked=[];
 for(const id of ["world.adnd2e-spells","world.adnd2e-magic-items"]){
  const pack=game.packs.get(id);
  if(!pack||pack.documentName!=="Item")continue;
  if(pack.locked){locked.push(id);continue}
  await migrate(await pack.getDocuments(),rows=>Item.updateDocuments(rows,{pack:id,render:false}));
 }
 await migrate(game.items,rows=>Item.updateDocuments(rows,{render:false}));
 const actors=new Set(game.actors);
 for(const scene of game.scenes)for(const token of scene.tokens){
  if(!token.actorLink&&token.actor)actors.add(token.actor);
 }
 for(const actor of actors)await migrate(actor.items,rows=>actor.updateEmbeddedDocuments("Item",rows,{render:false}));
 if(locked.length)throw Error("Unlock "+locked.join(", ")+" and reload to finish the artwork update.");
 if(active())await game.settings.set(ns,key,true);
}
export function registerArtUpgrade(){
 game.settings.register(ns,key,{scope:"world",config:false,type:Boolean,default:false});
 Hooks.once("ready",()=>upgradeArt().catch(error=>ui.notifications.warn("Core artwork: "+error.message)));
}

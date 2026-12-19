import {patchFor} from "./raven-bestiary.mjs";
import {actorData,settings} from "./bestiary-actor.mjs";
const ns="adnd2e-native",key="bestiary080",name="adnd2e-monsters";
const active=()=>game.user?.isGM&&game.user.id===game.users.activeGM?.id;
const check=()=>{if(!active())throw Error("Active GM changed. Import will resume on the next GM login.")};
const letter=r=>r.name[0].toUpperCase();
async function ensureFolders(pack,rows){
 const Folder=CONFIG.Folder.documentClass;
 const folders=[...(pack.folders?.contents??pack.folders??[])];
 const parents=new Map(),children=new Map();
 const create=async data=>{
  if(!data.length)return;
  check();
  const added=await Folder.createDocuments(data,{pack:pack.collection,renderSheet:false});
  folders.push(...added);
  if(added.length!==data.length)throw Error("Folder creation interrupted.");
 };
 const parent=f=>f.folder?.id??f._source?.folder??f.folder;
 const top=title=>folders.find(f=>f.type==="Actor"&&!parent(f)&&f.name===title);
 await create(Object.values(settings).filter(title=>!top(title)).map(name=>({name,type:"Actor",sorting:"a"})));
 for(const [world,title] of Object.entries(settings))parents.set(world,top(title).id);
 const child=(world,l)=>folders.find(f=>f.type==="Actor"&&parent(f)===parents.get(world)&&f.name===l);
 const keys=[...new Set(rows.map(r=>r.world+"/"+letter(r)))].sort();
 const missing=[];
 for(const k of keys){
  const [world,l]=k.split("/");
  if(!child(world,l))missing.push({name:l,type:"Actor",folder:parents.get(world),sorting:"a"});
 }
 await create(missing);
 for(const k of keys)children.set(k,child(...k.split("/")).id);
 return r=>children.get(r.world+"/"+letter(r));
}
let running;
export function setupBestiary(){
 if(!active()||game.settings.get(ns,key)==="complete096")return;
 return running??=install().finally(()=>{running=null});
}
async function install(){
 const {default:entries}=await import("./bestiary-data.mjs");
 check();
 let pack=game.packs.get("world."+name);
 const state=game.settings.get(ns,key),upgrade=["complete","complete081"].includes(state);
 if(upgrade&&!pack)return;
 if(!pack){
  await game.settings.set(ns,key,"creating");
  check();
  pack=await foundry.documents.collections.CompendiumCollection.createCompendium({
   name,label:"AD&D 2E - Monsters",type:"Actor",ownership:{PLAYER:"NONE",TRUSTED:"NONE",ASSISTANT:"OWNER",GAMEMASTER:"OWNER"}
  });
 }else if(!upgrade&&game.settings.get(ns,key)!=="creating"){
  throw Error("An unrelated pack already uses the Monsters ID. It was left unchanged.");
 }
 if(pack.locked||pack.documentName!=="Actor")throw Error("The Monsters pack must be an unlocked Actor pack.");
 const rows=entries.slice().sort((a,b)=>a.name.localeCompare(b.name,"en"));

 const index=await pack.getIndex({fields:["flags."+ns+".bestiaryId"]});
 if(upgrade||game.settings.get(ns,key)==="creating"&&index.size){
  const legacy=state==="complete081"?"081":true;
  const targets=new Map(rows.filter(r=>{
   const before=actorData(r,legacy).system,after=actorData(r).system;
   return JSON.stringify(before.monster)!==JSON.stringify(after.monster)||JSON.stringify(before.training)!==JSON.stringify(after.training);
  }).map(r=>[r.id,r]));
  const ids=Array.from(index).filter(i=>targets.has(i.flags?.[ns]?.bestiaryId)).map(i=>i._id??i.id);
  for(let i=0;i<ids.length;i+=40){
   check();
   const docs=await pack.getDocuments({_id:{$in:ids.slice(i,i+40)}});
   if(docs.length!==ids.slice(i,i+40).length)throw Error("Incomplete monster batch. Retry on next GM login.");
   const updates=docs.map(d=>patchFor(d,targets.get(d.flags[ns].bestiaryId),actorData,legacy)).filter(Boolean);
   check();
   if(updates.length)await CONFIG.Actor.documentClass.updateDocuments(updates,{pack:pack.collection,render:false});
  }
  if(upgrade){
   check();
   await game.settings.set(ns,key,"complete096");
   pack.render?.(false);
   return;
  }
 }
 const folder=await ensureFolders(pack,rows);
 const existing=new Set(Array.from(index,i=>i.flags?.[ns]?.bestiaryId).filter(Boolean));
 const pending=rows.filter(r=>!existing.has(r.id));
 const batch=40;
 for(let i=0;i<pending.length;i+=batch){
  check();
  const docs=pending.slice(i,i+batch).map(r=>({...actorData(r),folder:folder(r)}));
  const results=await CONFIG.Actor.documentClass.createDocuments(docs,{pack:pack.collection,renderSheet:false,render:false});
  if(results.length!==docs.length)throw Error("Import interrupted. The next GM login will retry missing entries.");
 }
 check();
 await game.settings.set(ns,key,"complete096");
 pack.render?.(false);
 ui.notifications.info("Monsters ready: "+rows.length+" entries in three settings.");
}
export function registerBestiary(){
 game.settings.register(ns,key,{scope:"world",config:false,type:String,default:""});
 Hooks.once("ready",()=>setupBestiary()?.catch(e=>ui.notifications.warn("Monster Compendium: "+e.message)));
}

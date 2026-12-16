import {previewArt,itemArt} from "./magic-art.mjs";
import {groups,rows,buildMagic} from "./magic-tables.mjs";
import {generatedCopy} from "./magic-items.mjs";
import {chest} from "./loot.mjs";
import {queue} from "./queue.mjs";

const mime="application/x-adnd2e-magic";
const esc=s=>foundry.utils.escapeHTML(String(s));
const roll=async f=>(await new Roll(f).evaluate()).total;
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
function gm(){if(!active())throw Error("Active GM only.")}
function title(id,name){
 if(id===89&&!/^(Oil|Philter|Elixir) of /.test(name))return "Potion of "+name;
 if(id===90){
  if(name.startsWith("#"))return "Spell scroll / "+name.slice(1).replace(":"," spells, levels ");
  if(!["Map","Cursed Scroll"].includes(name))return "Scroll of Protection from "+name;
 }
 if(id>=91&&id<=94)return ["Ring","Rod","Staff","Wand"][id-91]+" of "+name;
 return name.replace(":"," / ");
}
export const library=[];
const byKey=new Map();
for(const [key,list] of Object.entries(rows)){
 const table=parseInt(key),id=table===107?105:table===110?108:table;
 const label=groups.find(g=>g[1]===id)[2];
 for(const raw of new Set(list)){
  if(raw==="DM choice"||raw==="Special")continue;
  const name=raw.replace(/^!/,""),row={key,name,cursed:raw.startsWith("!")};
  const entry={id,label,key:key+"-"+list.indexOf(raw),row,special:table!==id,title:title(id,name)};
  byKey.set(entry.key,entry);
  library.push(entry);
 }
}
library.sort((a,b)=>a.title.localeCompare(b.title));
export function searchLibrary(query="",group=""){
 const terms=query.trim().toLowerCase().split(/\s+/);
 return library.filter(e=>(!group||String(e.id)===group)&&terms.every(t=>
  (e.title+" "+e.label+" "+e.row.key+(e.row.cursed?" cursed":"")).toLowerCase().includes(t)));
}
export async function makeEntry(key,die=roll){
 gm();
 const e=byKey.get(key);
 if(!e)throw Error("Unknown magic entry.");
 const result=await buildMagic(e.id,e.label,e.special?{name:"Special"}:e.row,die,null,e.special?e.row:null);
 result.item.img=previewArt(e.key);
 return result;
}
export async function grantMagic(actor,{key,hidden},die=roll){
 gm();
 if(typeof hidden!=="boolean")throw Error("Select an identification mode.");
 const entry=await makeEntry(key,die);
 return queue(async()=>{
  gm();
  const a=actor??await chest();
  if(!["character","npc"].includes(a?.type)||!a.isOwner)throw Error("Choose an editable character or inventory.");
  const data=await generatedCopy(hidden?entry:{item:entry.item});
  gm();
  const [created]=await a.createEmbeddedDocuments("Item",[data]);
  if(!created)throw Error("Item creation cancelled.");
  return created;
 });
}
function deliver(a,payload,panel){
 grantMagic(a,payload).then(i=>{
  panel?.refreshLoot?.();
  ui.notifications.info(i.name+" / "+(a?.name??"Party Inventory"));
 }).catch(e=>ui.notifications.warn(e.message));
}
const bound=new WeakSet();
export function bindMagicDrop(root,actor,panel){
 if(!active()||!root||bound.has(root))return;
 bound.add(root);
 for(const type of ["dragover","drop"])root.addEventListener(type,event=>{
  const dt=event.dataTransfer;
  if(!dt?.types.includes(mime))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(type==="dragover"){dt.dropEffect="copy";return}
  try{deliver(actor,JSON.parse(dt.getData(mime)),panel)}
  catch{ui.notifications.warn("Invalid magic item.")}
 },true);
}

const packId="world.adnd2e-magic-items";
const magicPack=()=>game.packs.get(packId);
async function categoryFolders(pack,fresh=false){
 gm();
 if(pack.locked)throw Error("Unlock the Magic Items pack before organizing it.");
 const Folder=CONFIG.Folder.documentClass;
 const existing=fresh?[]:pack.folders?.contents??(pack.folders?[...pack.folders]:await Folder.getDocuments({},{pack:pack.collection}));
 const ids=new Map();
 for(const f of existing)if(!f.folder&&f.type==="Item")ids.set(f.name,f.id);
 const missing=groups.filter(([,id,label])=>!ids.has(label)).map(([,id,name])=>({name,type:"Item",sorting:"a"}));
 if(missing.length){
  gm();
  const created=await Folder.createDocuments(missing,{pack:pack.collection,renderSheet:false});
  for(const f of created)ids.set(f.name,f.id);
 }
 if(groups.some(([,id,label])=>!ids.get(label)))throw Error("Some category folders could not be created.");
 return ids;
}
// The original generator writes the DMG table number into the private pack's item notes.
function originalCategory(item){
 const notes=item.system.notes??"";
 const match=/^DMG (\d+)[a-z]? \/ /.exec(notes)??/^DMG (10[679]|110)\. GM resolves conditional powers\./.exec(notes);
 if(!match)return;
 const table=Number(match[1]);
 const id=table===106||table===107?105:table===109||table===110?108:table;
 const label=groups.find(g=>g[1]===id)?.[2];
 if(!label||!(id===105||id===108||notes.includes(" / "+label+". GM resolves powers.")))return;
 return label;
}
export async function applyArtwork(){
 gm();
 const pack=magicPack();
 if(!pack||pack.documentName!=="Item")throw Error("Magic Items pack unavailable.");
 if(pack.locked)throw Error("Unlock the Magic Items pack before applying artwork.");
 const updates=[];
 for(const item of await pack.getDocuments()){
  if(!originalCategory(item)||item.system.secretId)continue;
  const img=itemArt(item.name);
  if(!img||item.img===img)continue;
  if(item.img&&!["icons/svg/item-bag.svg","icons/svg/mystery-man.svg","icons/svg/item.svg","icons/svg/mystery-man-black.svg"].includes(item.img))continue;
  updates.push({_id:item.id,img});
 }
 gm();
 if(!updates.length)return 0;
 const changed=await CONFIG.Item.documentClass.updateDocuments(updates,{pack:pack.collection});
 if(changed.length!==updates.length)throw Error("Some images were not applied. Review the pack and retry.");
 return changed.length;
}
export async function organizePack(){
 gm();
 const pack=magicPack();
 if(!pack||pack.documentName!=="Item")throw Error("Magic Items pack unavailable.");
 const folders=await categoryFolders(pack);
 const updates=[];
 for(const item of await pack.getDocuments()){
  if(item.folder||item._source?.folder)continue;
  const folder=folders.get(originalCategory(item));
  if(folder)updates.push({_id:item.id,folder});
 }
 gm();
 if(!updates.length)return 0;
 const changed=await CONFIG.Item.documentClass.updateDocuments(updates,{pack:pack.collection});
 if(changed.length!==updates.length)throw Error("Some items were not moved. Review the pack and retry.");
 return changed.length;
}

// A world pack stores fixed identified copies. The browser rolls fresh copies on demand.
const ns="adnd2e-native",setupKey="magicLibrarySetup";
async function populate(pack,fresh){
 gm();
 const folders=await categoryFolders(pack,fresh);
 const existing=fresh?[]:await pack.getDocuments();
 const done=new Set(existing.map(i=>i.flags?.[ns]?.libraryKey).filter(Boolean));
 const data=[];
 for(const entry of library){
  if(done.has(entry.key))continue;
  const {item}=await makeEntry(entry.key);
  item.folder=folders.get(entry.label);
  item.flags={...item.flags,[ns]:{...item.flags?.[ns],libraryKey:entry.key}};
  data.push(item);
 }
 gm();
 if(!data.length)return 0;
 const created=await CONFIG.Item.documentClass.createDocuments(data,{pack:pack.collection,renderSheet:false});
 if(created.length!==data.length)throw Error("Incomplete Magic Items pack. Setup will resume on the next GM login.");
 return created.length;
}
export async function createPack(){
 gm();
 if(magicPack())throw Error("Magic Items pack already exists. Existing entries were left unchanged.");
 const collection=foundry.documents.collections.CompendiumCollection;
 const pack=await collection.createCompendium({name:"adnd2e-magic-items",label:"AD&D 2E - Magic Items",type:"Item",
  ownership:{PLAYER:"NONE",TRUSTED:"NONE",ASSISTANT:"OWNER",GAMEMASTER:"OWNER"}});
 return populate(pack,true);
}

// Only a pack whose initial import was interrupted may have missing entries filled in.
export function setupMagicLibrary(){
 return queue(async()=>{
  if(!active())return;
  const state=game.settings.get(ns,setupKey);
  if(state==="complete")return;
  const pack=magicPack();
  if(!pack){
   await game.settings.set(ns,setupKey,"creating");
   await createPack();
  }else{
   if(pack.locked||pack.documentName!=="Item")return;
   if(state==="creating")await populate(pack,false);
   else{
    await organizePack();
    await applyArtwork();
   }
  }
  gm();
  await game.settings.set(ns,setupKey,"complete");
 });
}
export function registerMagicLibrary(){
 game.settings.register(ns,setupKey,{scope:"world",config:false,type:String,default:""});
 Hooks.once("ready",()=>setupMagicLibrary().catch(e=>ui.notifications.warn("Magic Items: "+e.message)));
}
let browser;
export function bindLibrary(panel,content){
 const button=content.querySelector("[data-magic-library]");
 if(!button)return;
 bindMagicDrop(content.querySelector(".party-loot"),null,panel);
 button.onclick=()=>{
  if(!active())return ui.notifications.warn("Active GM only.");
  if(browser?.rendered)return browser.bringToFront();
  class Library extends foundry.applications.api.ApplicationV2 {
   static DEFAULT_OPTIONS={id:"adnd2e-magic-library",window:{title:"Magic Item Compendium",resizable:true},position:{width:550,height:590}};
   async _renderHTML(){
    return '<div style="display:grid;grid-template-rows:auto auto auto auto 1fr;gap:8px;height:100%;min-height:0">'+
     '<input type="search" aria-label="Search magic items" placeholder="Search by name, category, table or cursed">'+
     '<select aria-label="Category"><option value="">All categories</option>'+groups.map(([,id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join("")+'</select>'+
     '<label><input type="checkbox" checked> Give unidentified &middot; Drag to a sheet or Party Loot. Variants roll on delivery.</label>'+
     '<div style="display:flex;align-items:center;gap:8px"><span role="status" style="flex:1"></span><button type="button" data-art>Apply artwork</button><button type="button" data-pack>Create Foundry pack</button></div>'+
     '<div data-results style="overflow:auto;min-height:0"></div></div>';
   }
   _replaceHTML(html,root){
    root.innerHTML=html;
    const get=s=>root.querySelector(s),q=get("input[type=search]"),category=get("select"),results=get("[data-results]");
    const payload=key=>({key,hidden:get("input[type=checkbox]").checked});
    const render=()=>{
     const entries=searchLibrary(q.value,category.value);
     get("[role=status]").textContent=entries.length+" / "+library.length+" entries";
     results.innerHTML=entries.map(e=>'<div draggable="true" data-entry="'+e.key+'" style="display:flex;align-items:center;gap:8px;cursor:grab;padding:7px;border-bottom:1px solid #8885">'+
      '<img draggable="false" loading="lazy" alt="" width="42" height="42" style="object-fit:contain;flex:none" src="'+previewArt(e.key)+'"><div style="flex:1"><strong>'+esc(e.title)+'</strong><br><small>'+esc(e.label)+' / '+e.row.key+(e.row.cursed?" / Cursed":"")+'</small></div>'+
      '<button type="button" style="width:auto">+ Party</button></div>').join("")||"<p>No matches. Try another category or name.</p>";
     results.scrollTop=0;
    };
    q.oninput=category.onchange=render;
    results.ondragstart=event=>{
     const row=event.target.closest("[data-entry]");
     if(!row||!active())return event.preventDefault();
     event.dataTransfer.effectAllowed="copy";
     event.dataTransfer.setData(mime,JSON.stringify(payload(row.dataset.entry)));
    };
    results.onclick=event=>{
     const row=event.target.closest("button")?.closest("[data-entry]");
     if(row)deliver(null,payload(row.dataset.entry),panel);
    };
    const packLabel=()=>get("[data-pack]").textContent=magicPack()?"Organize folders":"Create Foundry pack";
    const art=get("[data-art]");
    art.hidden=!magicPack();
    art.onclick=async()=>{
     art.disabled=true;
     try{
      const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Apply magic artwork"},rejectClose:false,
       content:"<p>Add bundled images to Magic Items with default icons? Custom images, folders and rolls will stay unchanged.</p>"});
      if(ok)ui.notifications.info("Applied artwork to "+await queue(applyArtwork)+" items.");
     }catch(e){ui.notifications.warn(e.message)}
     finally{art.disabled=false}
    };
    packLabel();
    get("[data-pack]").onclick=async event=>{
     const btn=event.currentTarget;
     btn.disabled=true;
     try{
      if(magicPack()){
       const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Organize Magic Items"},rejectClose:false,content:"<p>Create missing category folders and move recognized, unfiled items into them? Existing folders, charges and item properties stay unchanged.</p>"});
       if(ok)ui.notifications.info("Organized "+await queue(organizePack)+" magic items.");
       return;
      }
      const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Create world compendium"},rejectClose:false,
       content:"<p>Create "+library.length+" identified items in "+groups.length+" category folders in a new GM pack? Variants and charges roll once. Use the browser for unidentified loot.</p>"});
      if(ok)ui.notifications.info("Created "+await queue(createPack)+" magic items.");
     }catch(e){ui.notifications.warn(e.message)}
     finally{btn.disabled=false;packLabel();art.hidden=!magicPack()}
    };
    render();
   }
  }
  browser=new Library();
  browser.render({force:true});
 };
}

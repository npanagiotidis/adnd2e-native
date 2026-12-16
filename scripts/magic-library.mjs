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
 return buildMagic(e.id,e.label,e.special?{name:"Special"}:e.row,die,null,e.special?e.row:null);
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

// A world pack stores fixed identified copies. The browser rolls fresh copies on demand.
export async function createPack(){
 gm();
 const name="adnd2e-magic-items",label="AD&D 2E - Magic Items";
 if(game.packs.get("world."+name))throw Error("Magic Items pack already exists. Existing entries were left unchanged.");
 const data=[];
 for(const entry of library)data.push((await makeEntry(entry.key)).item);
 gm();
 const collection=foundry.documents.collections.CompendiumCollection;
 const pack=await collection.createCompendium({name,label,type:"Item",ownership:{PLAYER:"NONE",TRUSTED:"NONE",ASSISTANT:"OWNER",GAMEMASTER:"OWNER"}});
 const created=await CONFIG.Item.documentClass.createDocuments(data,{pack:pack.collection,renderSheet:false});
 if(created.length!==data.length)throw Error("Incomplete pack. Review Magic Items before retrying.");
 return created.length;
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
     '<div style="display:flex;align-items:center;gap:8px"><span role="status" style="flex:1"></span><button type="button" data-pack>Create Foundry pack</button></div>'+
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
      '<div style="flex:1"><strong>'+esc(e.title)+'</strong><br><small>'+esc(e.label)+' / '+e.row.key+(e.row.cursed?" / Cursed":"")+'</small></div>'+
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
    get("[data-pack]").onclick=async event=>{
     const btn=event.currentTarget;
     btn.disabled=true;
     try{
      const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Create world compendium"},rejectClose:false,
       content:"<p>Create "+library.length+" identified items in a new GM pack? Variants and charges roll once. Use the browser for unidentified loot.</p>"});
      if(ok)ui.notifications.info("Created "+await createPack()+" magic items.");
     }catch(e){ui.notifications.warn(e.message)}
     finally{btn.disabled=false}
    };
    render();
   }
  }
  browser=new Library();
  browser.render({force:true});
 };
}

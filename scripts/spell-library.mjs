import {ruleFor} from "./automation.mjs";
import {librarySpells,magicView,spellAction} from "./magic.mjs";
import {requirements} from "./casting.mjs";
import {castHint} from "./spells.mjs";
import data from "./spell-data.mjs";
const ns="adnd2e-native",name="adnd2e-spells",key="spellLibrary090";
const active=()=>game.user?.isGM&&game.user.id===game.users.activeGM?.id;
const check=()=>{if(!active())throw Error("Active GM changed. Import paused.")};
const book=e=>e.kind==="wizard"?"Wizard":"Priest";
const art=e=>data[[e.kind,e.level,e.position].join(".")];
const idOf=i=>i.flags?.[ns]?.spellId;
const index=p=>p.getIndex({fields:["flags."+ns+".spellId"]});
export function spellItem(e){
 return {name:e.name,type:"spell",img:art(e).art,
  flags:{[ns]:{spellId:e.id}},system:{notes:""}};
}
export function cardFor(item){
 const e=librarySpells().find(x=>x.id===idOf(item));
 if(!e)return null;
 const stats=art(e),req=requirements(e.name,e.kind,e.id);
 const rows=Object.entries({School:stats.school,Sphere:stats.sphere,Components:req.components,
  Concentration:req.focus?"Required":null,"Casting time":stats.time,Range:stats.range,
  Duration:stats.duration,"Saving throw":stats.save,"PHB scan":stats.page?"PDF p. "+stats.page:null})
  .filter(([,v])=>v).map(([label,value])=>({label,value}));
 return {...e,book:book(e),rows,hint:ruleFor(e.id)?.note||[stats.hint,castHint(e.name,e.kind)].filter(Boolean).join(" ")};
}
export async function setupSpells(){
 if(!active()||game.settings.get(ns,key)==="complete")return;
 let pack=game.packs.get("world."+name);
 if(!pack){
  await game.settings.set(ns,key,"creating");
  check();
  pack=await foundry.documents.collections.CompendiumCollection.createCompendium({
   name,label:"AD&D 2E - Spells",type:"Item",ownership:{PLAYER:"OBSERVER",TRUSTED:"OBSERVER",ASSISTANT:"OWNER",GAMEMASTER:"OWNER"}
  });
 }else if(game.settings.get(ns,key)!=="creating")throw Error("Existing pack with this ID was left untouched.");
 if(pack.locked||pack.documentName!=="Item")throw Error("The Spells pack must be an unlocked Item pack.");
 const opts={pack:pack.collection,renderSheet:false,render:false};
 const folders=[...(pack.folders?.contents??pack.folders??[])];
 async function folder(title,parent=null){
  const found=folders.find(f=>f.type==="Item"&&f.name===title&&(f.folder?.id??f._source?.folder??f.folder??null)===parent);
  if(found)return found.id;
  check();
  const [f]=await CONFIG.Folder.documentClass.createDocuments([{name:title,type:"Item",folder:parent,sorting:"a"}],opts);
  folders.push(f);
  return f.id;
 }
 const rows=librarySpells(),dest=new Map();
 for(const kind of ["Wizard","Priest"]){
  const root=await folder(kind);
  for(const level of new Set(rows.filter(e=>book(e)===kind).map(e=>e.level)))
   dest.set(kind+level,await folder("Level "+level,root));
 }
 const existing=new Set(Array.from(await index(pack),idOf));
 const pending=rows.filter(e=>!existing.has(e.id)).sort((a,b)=>a.name.localeCompare(b.name,"en"));
 for(let i=0;i<pending.length;i+=40){
  check();
  const batch=pending.slice(i,i+40).map(e=>({...spellItem(e),folder:dest.get(book(e)+e.level)}));
  const created=await CONFIG.Item.documentClass.createDocuments(batch,opts);
  if(created.length!==batch.length)throw Error("Import interrupted. The next GM login will retry missing spells.");
 }
 check();
 await game.settings.set(ns,key,"complete");
 pack.render?.(false);
 ui.notifications.info("Spell library ready in Compendium Packs.");
}
export function registerSpellLibrary(){
 game.settings.register(ns,key,{scope:"world",config:false,type:String,default:""});
 Hooks.once("ready",()=>setupSpells().catch(err=>ui.notifications.warn("Spells: "+err.message)));
}
const canonical=id=>id.replace(/^ranger\./,"priest.");
export async function openSpell(id){
 const p=game.packs.get("world."+name);
 const row=p&&Array.from(await index(p)).find(x=>idOf(x)===canonical(id));
 if(!row)throw Error("Spell unavailable. Ask the GM to check the Spells compendium.");
 const item=await p.getDocument(row._id??row.id);
 return item.sheet.render({force:true});
}
export function optionsFor(view,id){
 const actions=[];
 for(const b of view.books)for(const l of b.levels){
  const match=s=>canonical(s.id)===id;
  const learn=l.learn.find(match),known=l.known.find(match),ready=l.prepared.find(match);
  const add=(e,cmd,title)=>actions.push({id:e.id,cmd,title:b.label+" - "+title});
  if(learn)add(learn,"rollLearn","Roll to learn");
  if(!view.rested)continue;
  if(view.open&&known&&!l.full&&!known.blocked)add(known,"memorize","Memorize");
  if(!view.open&&!view.over&&ready){
   add(ready,"cast",ready.auto?"Cast":"Resolve with GM");
   if(ready.area)add(ready,"area","Cast in area");
  }
 }
 return actions;
}
export async function useSpell(item){
 const tokens=globalThis.canvas?.tokens?.controlled??[];
 if(!item.actor&&tokens.length>1)throw Error("Select just one caster.");
 const a=item.actor??(tokens.length?tokens[0].actor:game.user.character);
 if(!a?.isOwner||a.type!=="character")throw Error("Select one character you control.");
 const view=magicView(a),actions=optionsFor(view,idOf(item));
 if(!actions.length)throw Error("No action available. Check class, spell level, Long Rest, and prepared slots.");
 const esc=s=>foundry.utils.escapeHTML(String(s));
 const schools=view.spec&&actions.some(x=>x.cmd==="rollLearn")?
  '<label>School for learning<select name="school">'+view.choices.filter(c=>!c.barred).map(c=>'<option value="'+c.i+'">'+esc(c.name)+'</option>').join("")+'</select></label>':"";
 const result=await foundry.applications.api.DialogV2.prompt({
  window:{title:item.name},rejectClose:false,
  content:'<p>'+esc(a.name)+'</p><label>Action<select name="action">'+actions.map((x,i)=>'<option value="'+i+'">'+esc(x.title)+'</option>').join("")+'</select></label>'+schools,
  ok:{label:"Confirm",callback:(_,btn)=>({choice:btn.form.elements.action.value,school:btn.form.elements.school?.value})}
 });
 if(!result)return;
 const x=actions[result.choice];
 return spellAction(a,x.cmd,x.id,0,result.school);
}

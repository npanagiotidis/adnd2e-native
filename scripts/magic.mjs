import {summonKind} from "./companions.mjs";
import {requirements,configureCasting} from "./casting.mjs";
import {areaShapes,compileRule,configureRule,ruleFor,ruleHint} from "./automation.mjs";
import {restPatch} from "./party.mjs";
import {classLevel,classGroup} from "./core.mjs";
import {castHint} from "./spells.mjs";
import {automatic,dispatch,sourceSpell} from "./play.mjs";
import {specialist,innate} from "./traits.mjs";
const classes=a=>a.system.identity.className.split("/");
const progression={
 Bard:["","1","2","21","31","32","321","331","332","3321","3331","3332","33321","33331","33332","433321","443331","444332","444432","444443"],
 Paladin:["","","","","","","","","1","2","21","22","221","321","3211","3321","3331","3331","3332","3333"],
 Ranger:["","","","","","","","1","2","21","22","221","321","322","332","333"]
};
// PHB Appendix 1, one-based entries by level. A spell may have several spheres.
const access={
 Ranger:[[1,12,14,19,24],[3,5,12,16,22,23,25,26],[11,16,22,24,27,28]],
 Paladin:[[6,8,9,10,11,17,18,20,23,24],[2,3,4,6,9,15,19,23,24,27],[7,12,13,15,17,18,20,21,23],[6,7,8,9,15,18,19,20,21,23,25]],
 Druid:[[1,2,3,5,6,7,8,9,10,12,13,14,17,19,21,24],[2,3,5,6,7,9,10,11,12,13,15,16,17,18,21,22,23,25,26],[2,9,11,12,14,16,19,22,23,24,26,27,28,29,30],[2,5,6,10,11,12,14,15,16,17,19,21,22,24],[1,2,3,4,5,8,9,15,18,20,21,23],[2,4,7,9,11,13,14,16,17,18,19,20,21],[1,3,4,6,7,8,9,11,21,22]]
};
const schools=["Abjuration","Conjuration","Greater Divination","Enchantment","Illusion","Invocation","Necromancy","Alteration","Lesser Divination"];
const specs={Abjurer:[0,7,4],Conjurer:[1,2,5],Diviner:[2,1],Enchanter:[3,5,6],Illusionist:[4,6,5,0],Invoker:[5,3,1],Necromancer:[6,4,3],Transmuter:[7,0,6]};
function schoolChoices(a){
 const [primary,...barred]=specs[specialist(a)]??[];
 return primary===undefined?[]:schools.map((name,i)=>({name,i,barred:barred.includes(i),primary:primary===i}));
}
import {catalog} from "./catalog.mjs";

// PHB Tables 21, 24. Each digit represents one spell level.
const rows={
 wizard:"1 2 21 32 421 422 4321 4332 43321 44322 44433 444441 555442 5554421 5555521 55555321 55555332 555553321 555553331 555554332".split(" "),
 priest:"1 2 21 32 331 332 3321 3332 44321 44332 544321 655322 666422 6665321 6666421 7776431 7777532 8888642 9988642 9998752".split(" ")
};
import {tracked} from "./history.mjs";
import {intelligence,wisdom} from "./abilities.mjs";
function capacity(a,kind){
 const {abilities,identity}=a.system;
 const get=k=>abilities[k].value+abilities[k].temporary;
 const path=kind==="wizard"?"Bard":kind==="ranger"?"Ranger":"Paladin";
 const n=classLevel(a,classes(a).includes(path)?path:kind);
 if(classes(a).includes(path)){
  const track=progression[path];
  const result=Array.from(track[Math.min(track.length,n)-1],Number);
  return path==="Bard"?result.slice(0,intelligence(get("intelligence")).level):result;
 }
 const slots=Array.from(rows[kind][Math.min(classes(a).includes("Druid")&&kind==="priest"?15:20,n)-1]??"",Number);
 if(kind==="wizard")return slots.slice(0,intelligence(get("intelligence")).level);
 if(classes(a).includes("Druid")&&n>=15)slots.fill(6);
 const w=get("wisdom");
 const unlocked=slots.slice(0,w>=18?7:w>=17?6:5);
 for(const n of wisdom(w).bonus)if(unlocked[n-1])unlocked[n-1]++;
 return unlocked;
}
const entries=Object.entries(catalog).flatMap(([kind,levels])=>levels.flatMap((names,i)=>
 names.map((raw,index)=>{
 const name=raw.replace(/^!/,"");
 return {position:index+1,cleric:!raw.startsWith("!"),
   id:kind+"."+ (i+1)+"."+name.toLowerCase().replace(/[^a-z0-9]+/g,"-"),
   kind,level:i+1,name
 }})));
for(const e of [...entries])if(e.kind==="priest"&&access.Ranger[e.level-1]?.includes(e.position)){
 entries.push({...e,kind:"ranger",id:e.id.replace("priest.","ranger.")});
}
export function librarySpells(){
 return entries.filter(e=>e.kind!=="ranger").map(e=>({...e,
  classes:e.kind==="wizard"?"Mage, Specialist, Bard":[...(e.cleric?["Cleric"]:[]),...Object.keys(access).filter(c=>access[c][e.level-1]?.includes(e.position))].join(", ")
 }));
}
const byId=new Map(entries.map(e=>[e.id,e]));
const custom=a=>(a.system.magic?.research??[]).filter(v=>v.complete);
export const spellById=(a,id)=>byId.get(id)??custom(a).find(e=>e.id===id);
export function spellNameTaken(name){
 const k=name.toLowerCase().replace(/\s+/g," ");
 return ["attack","other","first aid"].includes(k)||name in Object.prototype||automatic(name)||!!summonKind(name)||entries.some(e=>e.name.toLowerCase()===k)||k in Object.prototype;
}
const traditions=a=>{
 const c=a.system.identity.className.split("/");
 return [(c.includes("Mage")||specialist(a)||c.includes("Bard"))&&"wizard",
  c.some(n=>["Cleric","Druid","Paladin"].includes(n))&&"priest",c.includes("Ranger")&&"ranger"].filter(Boolean);
};
const count=(ids,id)=>ids.filter(v=>v===id).length;
export function magicView(a){
 const m=a.system.magic;
 const choices=schoolChoices(a);
 const spec=choices.find(v=>v.primary);
 const priest=classes(a).find(c=>["Paladin","Druid","Cleric"].includes(c));
 const books=traditions(a).map(kind=>{
  const wizard=kind==="wizard";
  const levels=capacity(a,kind).map((max,i)=>{
   const available=entries.filter(e=>e.kind===kind&&e.level===i+1&&
     (kind!=="priest"||(priest==="Cleric"?e.cleric:access[priest]?.[i]?.includes(e.position))));
   available.push(...custom(a).filter(e=>e.kind===kind&&e.level===i+1));
   const bonus=wizard&&!!spec;
   const own=e=>bonus&&m.schools.includes(e.id+"="+spec.i);
   if(bonus)max++;
   const known=available.filter(e=>!wizard||m.known.includes(e.id)&&(!bonus||choices.some(c=>!c.barred&&m.schools.includes(e.id+"="+c.i))));
   const prepared=known.filter(e=>m.prepared.includes(e.id)).map(e=>{
    const builtin=automatic(e.name),rule=!builtin&&ruleFor(e.id);
    return {...e,canScribe:["wizard","priest"].includes(kind)&&classes(a).some(c=>classGroup(c)===kind)&&classLevel(a,kind)>=(wizard?9:7),...requirements(e.name,e.kind,e.id),counter:e.name==="Dispel Magic",auto:builtin||!!rule||!!summonKind(e.name),configurable:!builtin&&game.user.isGM,area:Object.hasOwn(areaShapes,e.name),
     hint:rule?ruleHint(compileRule(rule,sourceSpell(a,e.kind))):summonKind(e.name)?"GM selects a creature from Actors. A summoner token is required.":e.description||castHint(e.name,e.kind),qty:count(m.prepared,e.id)};
   });
   const used=prepared.reduce((sum,e)=>sum+e.qty,0);
   const reserved=bonus&&!prepared.some(own);
   return {kind,level:i+1,key:kind+(i+1),max,used,free:max-used,full:used>=max,
    known:known.map(e=>({...e,own:own(e),blocked:reserved&&used>=max-1&&!own(e)})),prepared,
    learn:wizard?available.filter(e=>!known.includes(e)):[]};
  });
  return {wizard,label:wizard?(specialist(a)??(classes(a).includes("Bard")?"Bard":"Mage"))+" / Spellbook":(kind==="ranger"?"Ranger":priest)+" / Prayers",levels};
 });
 if(priest==="Druid"&&classLevel(a,"Druid")===15){
  const pool=books.find(b=>b.label.startsWith("Druid")).levels;
  const left=6-pool.reduce((n,l)=>n+Math.max(0,l.used-l.max)*l.level,0);
  for(const l of pool){
   l.max=Math.max(l.max,l.used)+Math.floor(left/l.level);
   l.free=l.max-l.used;l.full=l.free<=0;
  }
 }
 const levels=books.flatMap(b=>b.levels);
 return {books,choices,spec:spec?.name,open:m.open,rested:m.rested,ready:levels.reduce((n,l)=>n+l.used,0),
  limit:levels.reduce((n,l)=>n+l.max,0),over:levels.some(l=>l.free<0),
  wizard:books.some(b=>b.wizard),capped:a.system.identity.level>20};
}
export function preparedSpell(a,id){
 const m=a.system.magic;
 if(m.open||!m.rested||!m.prepared.includes(id))return;
 const view=magicView(a);
 if(view.over)return;
 return view.books.flatMap(b=>b.levels).flatMap(l=>l.prepared).find(s=>s.id===id);
}
const busy=new Set();
export async function spellAction(a,cmd,id,damage,school,rear=false,quickCast=null){
 if(!a.isOwner||busy.has(a.uuid))return;
 busy.add(a.uuid);
 try{
  const m=a.system.magic, view=magicView(a);
  const levels=view.books.flatMap(b=>b.levels);
  const update=patch=>a.update(Object.fromEntries(Object.entries(patch).map(([k,v])=>["system.magic."+k,v])));
  if(cmd==="learn"||cmd==="rollLearn"){
   if(!levels.some(l=>l.learn.some(e=>e.id===id)))throw Error("Choose a new wizard spell.");
   const cap=intelligence(a.system.abilities.intelligence.value+a.system.abilities.intelligence.temporary).limit;
   if(game.settings.get("adnd2e-native","intLimit")&&cap!==null&&!m.known.includes(id)&&m.known.filter(k=>spellById(a,k)?.level===spellById(a,id)?.level).length>=cap)throw Error("INT limit reached at this spell level.");
   const known=Array.from(new Set([...m.known,id]));
   const choice=view.choices.find(c=>!c.barred&&String(c.i)===school);
   if(view.spec&&!choice)throw Error("Choose an allowed school.");
   if(cmd==="rollLearn"){
    const chance=intelligence(a.system.abilities.intelligence.value+a.system.abilities.intelligence.temporary).learn;
    const target=Math.min(100,Math.max(0,chance+(view.spec?(choice.primary?15:-15):0)));
    const roll=await new Roll("1d100").evaluate();
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML(spellById(a,id).name+" · Learn ≤ "+target+"% · "+(roll.total<=target?"Learned":"Failed"))});
    if(roll.total>target)return;
   }
   return await tracked(a,[],"Learn spell",()=>update(view.spec?{known,schools:[...m.schools.filter(x=>!x.startsWith(id+"=")),id+"="+school]}:{known}));
  }
  if(cmd==="forget"){
   if(!m.known.includes(id)||m.prepared.includes(id))throw Error("Remove memorized copies before removing this spell.");
   return await update({known:m.known.filter(v=>v!==id),schools:m.schools.filter(x=>!x.startsWith(id+"="))});
  }
  if(!m.rested)throw Error("The GM must grant a Long Rest first.");
  if(cmd==="finish"){
   if(!m.open||view.over)throw Error("Check spell capacity.");
   const keep=levels.flatMap(l=>l.prepared.map(e=>e.id));
   return await update({open:false,prepared:m.prepared.filter(v=>keep.includes(v))});
  }
  const spell=spellById(a,id);
  const level=levels.find(l=>l.known.some(e=>e.id===id));
  if(!level||!spell)throw Error("Select an available spell.");
  const prepared=Array.from(m.prepared);
  if(cmd==="memorize"){
   if(level.known.find(e=>e.id===id)?.blocked)throw Error("The last slot requires a specialty spell.");
   if(!m.open||level.full)throw Error("No free slot at this level.");
   return await update({prepared:[...prepared,id]});
  }
  const index=prepared.indexOf(id);
  if(index<0)throw Error("No prepared copy.");
  prepared.splice(index,1);
  if(cmd==="casting")return await configureCasting(spell);
  if(cmd==="configure"&&game.user.isGM&&!automatic(spell.name))return await configureRule(spell,sourceSpell(a,spell.kind));
  if(cmd==="unprepare"&&m.open)return await update({prepared});
  if(!["cast","area","counter"].includes(cmd)||m.open||view.over)throw Error("Finish preparation before casting.");
  return await dispatch(a,{id,damage,rear,counter:cmd==="counter",...(quickCast?{quickCast}:{})},cmd==="area");
 }finally{busy.delete(a.uuid)}
}

async function longRest(){
 if(!game.user.isGM)return;
 const selected=canvas.tokens.controlled;
 const actors=selected.length?selected.map(t=>t.document.baseActor??t.actor):game.actors.contents;
 const party=[...new Map(actors.filter(a=>a?.type==="character"&&(traditions(a).length||innate(a).length)).map(a=>[a.uuid,a])).values()];
 if(!party.length)return ui.notifications.warn("No casters or daily powers in this selection.");
 const options=party.map((a,i)=>'<label style="display:block"><input type="checkbox" name="party" value="'+i+'" '+(selected.length||a.hasPlayerOwner?"checked":"")+'>'+foundry.utils.escapeHTML(a.name)+'</label>').join("");
 const ids=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Long Rest · Spell preparation"},
  content:"<p>Refresh daily abilities and open memorization. Uncast spells stay prepared. HP and world time are unchanged.</p><div style='max-height:300px;overflow:auto'>"+options+"</div>",
  ok:{label:"Long Rest",callback:(_event,button)=>Array.from(button.form.querySelectorAll('input[name=party]:checked'),el=>Number(el.value))},
  rejectClose:false
 });
 if(!ids?.length||!game.user.isGM)return;
 const completed=[];
 for(const i of ids){
  const a=party[i];
  try{
   await a.update(restPatch(a));
   completed.push(a.name);
  }catch(error){ui.notifications.error(a.name+" — "+error.message)}
 }
 if(completed.length)await ChatMessage.create({content:"<b>Long Rest</b> · "+foundry.utils.escapeHTML(completed.join(", "))+"<br>Daily abilities refreshed. Casters can prepare spells in Magic."});
}
Hooks.on("getSceneControlButtons",controls=>{
 if(!game.user.isGM||!controls.tokens)return;
 controls.tokens.tools.adndRest={name:"adndRest",title:"Long Rest · Prepare spells",icon:"fa-solid fa-moon",button:true,order:100,onChange:longRest};
});

// New PCs share the world actor's spell memory with their tokens.
Hooks.on("preCreateActor",(actor,data)=>{
 if(actor.type==="character"&&data.prototypeToken?.actorLink===undefined)
  actor.updateSource({"prototypeToken.actorLink":true});
});

// Recompute slots from the post-drain class paths before committing the level loss.
export function trimDrainedSpells(a,patch){
 const before=a.system.identity,id={...before};
 for(const [key,value] of Object.entries(patch))if(key.startsWith("system.identity."))id[key.slice(16)]=value;
 const actor={system:{identity:id,abilities:a.system.abilities}},magic=a.system.magic;
 if(!magic||(!magic.prepared.length&&!magic.known.length))return;
 const limits=new Map();
 for(const kind of traditions(actor)){
  const bonus=kind==="wizard"&&!!specialist(actor);
  capacity(actor,kind).forEach((n,i)=>limits.set(kind+"."+(i+1),n+Number(bonus)));
 }
 const slot=e=>e.kind+"."+e.level;
 const known=magic.known.filter(key=>{
  const e=spellById(a,key);
  return !e||e.kind!=="wizard"||limits.has(slot(e));
 });
 const prepared=magic.prepared.filter(key=>{
  const e=spellById(a,key);
  if(!e)return true;
  const k=slot(e),n=limits.get(k)??0;
  if(!n)return false;
  limits.set(k,n-1);
  return true;
 });
 if(known.length!==magic.known.length||prepared.length!==magic.prepared.length)
  return {"system.magic.known":known,"system.magic.prepared":prepared};
}

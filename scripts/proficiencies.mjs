import {classLevel} from "./core.mjs";
import {intelligence,score} from "./abilities.mjs";
import {catalog} from "./gear.mjs";
import {classGroup} from "./core.mjs";

// PHB 34, 37, 38. Group codes: general, warrior, priest, rogue, wizard.
const budgets={warrior:[4,3,2,3,3],wizard:[1,6,5,4,3],priest:[2,4,3,4,3],rogue:[2,4,3,3,4]};
const access={Fighter:"W",Paladin:"WP",Ranger:"WZ",Cleric:"P",Druid:"PW",Thief:"R",Bard:"RWZ"};
const stats={I:"intelligence",S:"strength",C:"constitution",D:"dexterity",W:"wisdom",H:"charisma"};
export const skills=`G 1 I 0 Agriculture
G 1 W -1 Animal Handling
G 1 W 0 Animal Training
G 1 W 0 Artistic Ability
G 1 S 0 Blacksmithing
G 1 I 0 Brewing
G 1 S 0 Carpentry
G 1 D 0 Cobbling
G 1 I 0 Cooking
G 1 D 0 Dancing
G 1 W 1 Direction Sense
G 1 H 0 Etiquette
G 1 W -1 Fire-building
G 1 W -1 Fishing
G 1 I 0 Heraldry
G 1 I 0 Languages, Modern
G 1 I 0 Leatherworking
G 2 W -3 Mining
G 1 D -2 Pottery
G 2 W -2 Riding, Airborne
G 1 W 3 Riding, Land-based
G 1 D 0 Rope Use
G 1 D 1 Seamanship
G 1 D -1 Seamstress/Tailor
G 1 H 0 Singing
G 1 S -2 Stonemasonry
G 1 S 0 Swimming
G 1 W -1 Weather Sense
G 1 I -1 Weaving
PRZ 1 I -1 Ancient History
PZ 2 I 0 Astrology
PZ 2 I -3 Engineering
P 2 W -2 Healing
PZ 2 I -2 Herbalism
PZ 1 I 0 Languages, Ancient
PR 1 H 0 Local History
PR 1 D -1 Musical Instrument
PWZ 1 I -2 Navigation
PZ 1 I 1 Reading/Writing
PZ 1 W 0 Religion
PZ 1 I -2 Spellcraft
R 1 I 0 Appraising
RW 2 - 0 Blind-fighting
R 1 H -1 Disguise
R 1 D -1 Forgery
RW 1 H 0 Gaming
RZ 2 D -2 Gem Cutting
R 1 D -1 Juggling
R 1 S 0 Jumping
R 2 I -2 Reading Lips
RW 1 D -1 Set Snares
R 1 D 0 Tightrope Walking
R 1 D 0 Tumbling
R 1 I -2 Ventriloquism
W 1 I 0 Animal Lore
W 2 I -2 Armorer
W 1 D -1 Bowyer/Fletcher
W 1 D 2 Charioteering
W 2 C 0 Endurance
W 1 W -1 Hunting
W 1 - 0 Mountaineering
W 1 C -6 Running
W 2 I 0 Survival
W 2 W 0 Tracking
W 3 I -3 Weaponsmithing`.split("\n").map(line=>{
 const [groups,slots,stat,mod,...words]=line.split(" ");
 return {name:words.join(" "),groups,slots:+slots,ability:stats[stat],mod:+mod};
}).sort((a,b)=>a.name.localeCompare(b.name));

const baseName=name=>name?.replace(/ \((one hand|two hands)\)$/,"");
const weapons=new Map(catalog.filter(i=>i.type==="weapon").map(i=>[baseName(i.name),i.system]));
const wizard=["Dagger or dirk","Quarterstaff","Dart","Knife","Sling"];
const allowed={Thief:[...wizard,"Club","Hand crossbow","Lasso","Short bow","Broad sword","Long sword","Short sword"],
 Druid:["Club","Sickle","Dart","Spear","Dagger or dirk","Scimitar","Sling","Quarterstaff"],
 Cleric:["Club","Footman's flail","Horseman's flail","Footman's mace","Horseman's mace","Morning star","Quarterstaff","Sling","Staff sling","Warhammer"]};
const related=[
 ["Hand or throwing axe","Battle axe"],["Short bow","Long bow","Composite short bow","Composite long bow"],
 ["Heavy crossbow","Light crossbow"],["Dagger or dirk","Knife"],
 ["Glaive","Halberd","Bardiche","Voulge","Guisarme","Glaive-guisarme","Guisarme-voulge"],
 ["Harpoon","Spear","Trident","Javelin"],
 ["Footman's mace","Horseman's mace","Morning star","Footman's flail","Horseman's flail","Warhammer","Club"],
 ["Military fork","Ranseur","Partisan"],["Scimitar","Bastard sword","Long sword","Broad sword"],["Sling","Staff sling"]
];
export const weaponNames=[...weapons.keys(),"Lasso"].sort();
export const weaponKey=item=>baseName(item?.system.proficiency||item?.name?.replace(/\s*\+\d+$/,"").trim());
function legal(classes,name){
 if(!weaponNames.includes(name))return false;
 if(classes.includes("Cleric"))return allowed.Cleric.includes(name);
 return classes.some(c=>classGroup(c)==="wizard"?wizard.includes(name):allowed[c]?allowed[c].includes(name):classGroup(c)==="warrior"||c==="Bard");
}
function limits(a){
 const {className,level}=a.system.identity,classes=className.split("/");
 const rows=classes.map(c=>budgets[classGroup(c)]).filter(Boolean);
 const max=i=>Math.max(0,...rows.map(r=>r[i]))+Math.max(0,...classes.map(c=>{
  const r=budgets[classGroup(c)];
  return r?Math.floor(classLevel(a,c)/r[i+1]):0;
 }));
 const groups="G"+classes.map(c=>access[c]??(classGroup(c)==="wizard"?"Z":"")).join("");
 return {classes,groups,level,enabled:!!rows.length,wp:max(0),nw:max(3),penalty:Math.min(...rows.map(r=>r[2]),6),
  bonus:rows.length?intelligence(score(a,"intelligence")).languages:0};
}
const extraCost=name=>weapons.get(name)?.category==="Bow"?2:1;
// Keep the first specialty in the original field for existing actors.
const specialties=p=>[...new Set([p.specialty,...(p.additionalSpecialties??[])].filter(Boolean))];
function entries(a,data){
 const b=limits(a),ranger=b.classes.includes("Ranger");
 const options=skills.map(s=>{
  const cross=![...s.groups].some(g=>b.groups.includes(g));
  const free=ranger&&s.name==="Tracking";
  const mod=s.mod+(s.name==="Tracking"?(ranger?Math.floor(classLevel(a,"Ranger")/3):-6):0);
  return {...s,free,cross,cost:free?0:s.slots+Number(cross),mod};
 });
 const list=data.nonweapon.map((v,index)=>({...v,index}));
 if(ranger&&!list.some(v=>v.name==="Tracking"))list.unshift({name:"Tracking",index:-1,detail:"",rank:0});
 const known=list.map(v=>{
  const s=options.find(o=>o.name===v.name);
  if(!s)return null;
  return {...s,...v,spent:s.cost+v.rank,target:s.ability?score(a,s.ability)+s.mod+v.rank:null};
 }).filter(Boolean);
 const selected=specialties(data);
 const wpUsed=data.weapons.length+selected.reduce((sum,n)=>sum+extraCost(n),0);
 const nwUsed=known.reduce((n,v)=>n+v.spent,0);
 const left=b.bonus-Math.max(0,wpUsed-b.wp)-Math.max(0,nwUsed-b.nw);
 const trained=data.weapons.map(name=>({name,legal:legal(b.classes,name),special:selected.includes(name),
  canSpecialize:a.system.identity.className==="Fighter"&&!selected.includes(name),extra:extraCost(name)}));
 const choices=weaponNames.filter(n=>legal(b.classes,n)&&!data.weapons.includes(n));
 return {...b,trained,choices,known,options,wpUsed,nwUsed,left,wpLeft:Math.max(0,b.wp-wpUsed)+left,nwLeft:Math.max(0,b.nw-nwUsed)+left,
  invalid:left<0||trained.some(v=>!v.legal)||selected.some(n=>!data.weapons.includes(n))||selected.length>0&&!a.system.identity.dual&&a.system.identity.className!=="Fighter"};
}
export const proficiencyView=a=>entries(a,a.system.proficiencies);
export function purchase(a,action,key,detail="",gm=false){
 const p=a.system.proficiencies;
 const data={weapons:[...p.weapons],specialty:p.specialty,additionalSpecialties:specialties(p).slice(1),nonweapon:p.nonweapon.map(({name,detail,rank})=>({name,detail,rank}))};
 const view=entries(a,data);
 const correction=gm&&["removeWP","removeNW","unspecialize","decrease"].includes(action);
 const v=view.known.find(x=>x.index===Number(key));
 detail=detail.trim().slice(0,60);
 if(gm&&["removeWP","unspecialize"].includes(action)){
  if(action==="removeWP")data.weapons=data.weapons.filter(n=>n!==key);
  else if(!specialties(data).includes(key))throw Error("Choose a specialized weapon.");
  const [first="",...rest]=specialties(data).filter(n=>n!==key);
  data.specialty=first;data.additionalSpecialties=rest;
 }else if(action==="removeNW"&&gm&&v&&v.index>=0)data.nonweapon.splice(v.index,1);
 else if(action==="decrease"&&gm&&v?.rank>0)data.nonweapon[v.index].rank--;
 else if(action==="train"&&view.choices.includes(key))data.weapons.push(key);
 else if(action==="specialize"&&view.trained.some(t=>t.name===key&&t.canSpecialize)){
  if(data.specialty)data.additionalSpecialties.push(key);else data.specialty=key;
 }
 else if(action==="learn"&&view.options.some(o=>o.name===key&&!o.free)){
  if(detail&&!/^(Languages,|Riding,|Animal Training|Artistic Ability|Ancient History|Local History|Musical Instrument|Religion|Survival|Reading\/Writing)/.test(key))detail="";
  if(view.known.some(o=>o.name===key&&o.detail.toLowerCase()===detail.toLowerCase()))throw Error("Already learned. Use +1 to improve.");
  data.nonweapon.push({name:key,detail,rank:0});
 }else if(action==="improve"&&v?.ability){
  if(v.index===-1)data.nonweapon.push({name:v.name,detail:"",rank:1});
  else data.nonweapon[v.index].rank++;
 }else throw Error("Invalid proficiency choice.");
 if(!correction&&(!view.enabled||entries(a,data).invalid))throw Error("Check available slots and class restrictions.");
 return data;
}
export function checkResult(target,die,adjustment){
 if(!Number.isInteger(adjustment)||Math.abs(adjustment)>100)throw Error("Check the situational modifier.");
 return {limit:target+adjustment,success:die!==20&&die<=target+adjustment};
}
export async function rollSkill(a,index,adjustment){
 const v=proficiencyView(a).known.find(o=>o.index===Number(index));
 if(!v?.ability)throw Error("This proficiency has no standard check.");
 const roll=await new Roll("1d20").evaluate();
 const {limit,success}=checkResult(v.target,roll.total,adjustment);
 const label=[v.name,v.detail,v.ability,"≤ "+limit,success?"Success":"Failure"].filter(Boolean).join(" · ");
 return roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML(label)});
}
// Half-attacks per round use the existing alternating-round scheduler.
export function trainingFor(a,item,projectile=false,pointBlank=false){
 const neutral={hit:0,damage:0,rate:null,label:""};
 const data=a.system.proficiencies;
 if(!data||!item||a.system.training.transformed||a.type==="npc"&&!data.weapons.length)return neutral;
 const b=limits(a),name=weaponKey(item);
 if(!b.enabled||!name)return neutral;
 const trained=data.weapons.filter(n=>legal(b.classes,n));
 if(!trained.includes(name)){
  const similar=related.some(set=>set.includes(name)&&trained.some(n=>set.includes(n)));
  return {...neutral,label:similar?"Related":"Untrained",hit:-(similar?Math.ceil(b.penalty/2):b.penalty)};
 }
 if(!specialties(data).includes(name)||!b.classes.includes("Fighter"))return {...neutral,label:"Proficient"};
 const tier=classLevel(a,"Fighter")>=13?2:classLevel(a,"Fighter")>=7?1:0;
 const category=weapons.get(name)?.category??item.system.category;
 const melee=!projectile&&["Melee","Long sword","Short sword"].includes(category);
 const bow=category==="Bow",cross=category==="Crossbow";
 const rate=bow?null:name==="Light crossbow"?2+tier:name==="Heavy crossbow"?1+tier:
  name==="Dart"?8+tier*2:name==="Dagger or dirk"&&!melee?6+tier*2:3+tier;
 return {label:"Specialist",hit:melee?1:(bow||cross)&&pointBlank?2:0,damage:melee?2:0,rate};
}

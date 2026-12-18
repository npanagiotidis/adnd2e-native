import {fourthEffect} from "./fourth-circle.mjs";
export const types={S:"Slashing",P:"Piercing",B:"Bludgeoning",fire:"Fire",cold:"Cold",lightning:"Lightning",acid:"Acid",poison:"Poison",magic:"Magic",sound:"Sound"};
const labels={flame:"Normal fire immunity, intense fire save +4 and damage -2 per die (minimum 1 per die)",free:"Free Action underwater, immunity to Hold and Slow",water:"Water breathing",disease:"Disease immunity",mind:"Immune to ESP, Detect Lie and Know Alignment",feather:"Feather falling (5 ft or more)",poisoned:"Poisoned",paralyzed:"Paralysis",frightened:"Fear",stunned:"Stun",sleep:"Sleep",blind:"Blindness",deaf:"Deafness",petrified:"Petrification"};
const defaults=new Map([
 ["ring of fire resistance","flame"],["ring of free action","free"],["ring of feather falling","feather"],
 ["ring of mind shielding","mind"],["periapt of health","disease"],["necklace of adaptation","water"],
 ["helm of underwater action","water"],["pearl of the sirines","water"]
]);
function values(i){
 try{return JSON.parse(i.system.equipBonuses||"{}")||{}}catch{return {}}
}
export function wards(i){
 if(!i?.system||i.system.secretId||!["armor","weapon","equipment"].includes(i.type)||i.type==="equipment"&&i.system.ammo)return [];
 const result=[],v=values(i);
 const builtin=i.type==="equipment"&&defaults.get(i.name?.trim().toLowerCase());
 if(!builtin&&!i.system.equipBonuses)return result;
 for(const [key,label] of Object.entries(labels)){
  if(key===builtin||v["ward_"+key]===1)result.push({key,label:key===builtin||["free","water","disease","mind","feather","flame"].includes(key)?label:"Immune to "+label});
 }
 for(const [type,label] of Object.entries(types)){
  const percent=v["rate_"+type];
  if([0,25,50].includes(percent))result.push({type,percent,label:label+" "+(percent?percent+"% damage":"immunity")});
 }
 return result;
}
export function protections(a){
 const result={rates:{},traits:new Set()};
 if(a?.system?.training?.transformed||!a?.items?.[Symbol.iterator])return result;
 for(const i of a.items){
  const s=i?.system;
  if(!s?.equipped||!(s.quantity>0)||s.bag||s.ground||s.secretId)continue;
  for(const w of wards(i)){
   if(w.type)result.rates[w.type]=Math.min(result.rates[w.type]??100,w.percent);
   else result.traits.add(w.key);
  }
 }
 return result;
}
export const protectedBy=(a,key)=>protections(a).traits.has(key)||key==="free"&&!!fourthEffect(a,"Free Action");
export async function editWards(i){
 const allowed=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id&&!i.system.secretId;
 if(!allowed())throw Error("Active GM and identified item required.");
 const original=i.system.equipBonuses,v=values(i);
 const fields=Object.keys(types),traits=Object.keys(labels);
 const result=await foundry.applications.api.DialogV2.prompt({
  window:{title:"While equipped / protections"},rejectClose:false,
  content:'<div style="max-height:62vh;overflow:auto"><p>Damage taken. The strongest resistance applies. A successful save still reduces damage separately.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">'+
   fields.map(k=>'<label>'+types[k]+'<select name="rate_'+k+'">'+[100,50,25,0].map(n=>'<option value="'+n+'"'+(v["rate_"+k]===n?" selected":"")+'>'+({100:"Default",50:"Half",25:"Quarter",0:"Immune"})[n]+'</option>').join("")+'</select></label>').join("")+
   '</div><p>Additional protections and condition immunities. Built-in properties always apply.</p>'+
   traits.map(k=>'<label style="display:block"><input type="checkbox" name="ward_'+k+'" '+(v["ward_"+k]===1?"checked":"")+'> '+labels[k]+'</label>').join("")+'</div>',
  ok:{label:"Save protections",callback:(_,btn)=>{
   const f=btn.form.elements,next={...v};
   for(const k of fields){
    const n=Number(f["rate_"+k].value);
    if([0,25,50].includes(n))next["rate_"+k]=n;else delete next["rate_"+k];
   }
   for(const k of traits){
    if(f["ward_"+k].checked)next["ward_"+k]=1;else delete next["ward_"+k];
   }
   return next;
  }}
 });
 if(!result)return;
 if(!allowed()||i.system.equipBonuses!==original)throw Error("Item changed. Reopen the sheet.");
 await i.update({"system.equipBonuses":Object.keys(result).length?JSON.stringify(result):""});
}
export function preserveWards(raw,clean){
 for(const [k,v] of Object.entries(values({system:{equipBonuses:raw}})))if(k.startsWith("ward_")||k.startsWith("rate_"))clean[k]=v;
}

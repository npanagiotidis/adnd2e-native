import {wards,preserveWards} from "./gear-wards.mjs";
// Positive defense and initiative bonuses lower the corresponding AD&D values.
const fields=[
 ["ac","AC bonus","combat.armorClass",-1],["saves","Saving throws","training.save"],
 ["attack","Attack","training.attack"],["damage","Damage","training.damage"],
 ["initiative","Initiative bonus","combat.initiativeModifier",-1],
 ...["strength","dexterity","constitution","intelligence","wisdom","charisma"].map(k=>[k,k.toUpperCase(),"abilities."+k+".temporary"])
];
export function modifiers(raw){
 let values;
 try{values=JSON.parse(raw||"{}")}catch{return []}
 return fields.flatMap(([id,label,key,sign=1])=>{
  const n=values?.[id];
  return Number.isInteger(n)&&n!==0&&Math.abs(n)<=25?[{id,label,n,key,value:n*sign}]:[];
 });
}
export function bonusSummary(i){
 if(i.system.secretId)return "";
 const labels=modifiers(i.system.equipBonuses).map(({label,n})=>label+" "+(n>0?"+":"")+n);
 if(i.type==="equipment"){
  const ring=/^Ring of Protection(?: \+([12346]))?(?: \(5 ft radius\))?$/i.exec(i.name.trim());
  if(ring){
   const n=Number(ring[1]??1);
   labels.push("AC -"+n+" without magical armor, saves +"+(n===6?1:n===4?2:n)+(/radius/i.test(i.name)?" (GM handles nearby allies)":""));
  }
  if(/^Cloak of Protection(?: \+[1-5])?$/i.test(i.name.trim()))labels.push("AC and saves with eligible armor and no shield");
  if(/^Boots of Speed$/i.test(i.name.trim()))labels.push("AC -2 while mobile");
  if(/^Gauntlets of Ogre Power$/i.test(i.name.trim()))labels.push("STR 18/00 for melee and thrown attacks if STR below 19");
  if(/^Gauntlets of Dexterity$/i.test(i.name.trim()))labels.unshift("DEX +1 to +4, Pick pockets and Open locks");
  if(/^Gauntlets of Swimming and Climbing$/i.test(i.name.trim()))labels.unshift("Climb walls 95% (Thief 99%), swim 15 underwater / 18 surface");
 }
 labels.push(...wards(i).map(w=>w.label));
 return labels.join(" / ");
}
export async function editBonuses(i){
 const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id&&!i.system.secretId;
 if(!active())throw Error("Active GM and identified item required.");
 const original=i.system.equipBonuses;
 const current=Object.fromEntries(modifiers(original).map(m=>[m.id,m.n]));
 const data=await foundry.applications.api.DialogV2.prompt({
  window:{title:"While equipped"},rejectClose:false,
  content:'<p>Extra modifiers apply alongside built-in effects. Positive AC and initiative bonuses lower the score. Use zero to remove a modifier. Identical item names do not stack.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">'+
   fields.map(([id,label])=>'<label>'+label+'<input type="number" step="1" min="-25" max="25" required name="'+id+'" value="'+(current[id]??0)+'"></label>').join("")+'</div>',
  ok:{label:"Save bonuses",callback:(_,btn)=>Object.fromEntries(fields.map(([id])=>[id,btn.form.elements[id].valueAsNumber]))}
 });
 if(!data)return;
 if(!active()||original!==i.system.equipBonuses)throw Error("Item changed. Reopen the sheet.");
 if(Object.values(data).some(n=>!Number.isInteger(n)||Math.abs(n)>25))throw Error("Enter whole numbers between -25 and 25.");
 const clean=Object.fromEntries(Object.entries(data).filter(([,n])=>n!==0));
 preserveWards(original,clean);
 return i.update({"system.equipBonuses":Object.keys(clean).length?JSON.stringify(clean):""});
}

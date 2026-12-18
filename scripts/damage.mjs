import {fourthEffect} from "./fourth-circle.mjs";
import {fireProtection,fireBonus} from "./third-circle.mjs";
import {warded} from "./second-circle.mjs";
import {types,protections} from "./gear-wards.mjs";
import {offerItemSave} from "./item-saves.mjs";
export {types};
const rates={0:"Immune",25:"Quarter",50:"Half",100:"Normal",150:"Extra",200:"Double"};
function rate(m,key){
 if(["B","P","S"].includes(key)&&m?.["immune"+key])return 0;
 const value=m?.damageRates?.[key];
 return Number.isInteger(value)&&Object.hasOwn(rates,value)?value:100;
}
export function rateRows(m){
 return Object.entries(types).map(([key,label])=>({key,label,options:Object.entries(rates).map(([value,name])=>({value,label:name+" ("+value+"%)",selected:rate(m,key)===Number(value)}))}));
}
export function ratePatch(key,value){
 if(!Object.hasOwn(types,key)||!Object.hasOwn(rates,value))throw Error("Invalid damage setting.");
 const patch={["system.monster.damageRates."+key]:Number(value)};
 if(["B","P","S"].includes(key))patch["system.monster.immune"+key]=Number(value)===0;
 return patch;
}
export function weaponType(weapon,ammo){
 for(const kind of [ammo?.kind,weapon?.kind]){
  const keys=String(kind||"").toUpperCase().split("/").map(k=>k.trim()).filter(k=>["B","P","S"].includes(k));
  if(keys.length)return keys.join("/");
 }
 return "";
}
export function damageResult(b,amount,kind,bluntMagic=false){
 const m=b?.type==="npc"&&!b.getFlag?.("adnd2e-native","partyVault")?b.system.monster:null;
 const keys=String(kind||"").split("/").filter(k=>Object.hasOwn(types,k));
 // Alternative weapon types use the most effective one, never cumulative multipliers.
 const {rates:gear}=protections(b);
 const lightning=fourthEffect(b,"Protection From Lightning");
 const effective=k=>Math.min(bluntMagic&&k==='B'&&!m?.immuneB?100:rate(m,k),gear[k]??Infinity,warded(b,k)||k==="fire"&&fireBonus(b)||k==="lightning"&&lightning&&!lightning.getFlag("adnd2e-native","lightningPool")?50:Infinity);
 const key=keys.reduce((best,k)=>!best||effective(k)>effective(best)?k:best,"");
 const percent=effective(key);
 return {label:types[key]||"Untyped",percent,points:Math.floor(Math.max(0,amount)*percent/100)};
}
export async function deal(a,b,amount,kind,adjust,failedSave=false){
 let {label,percent,points}=damageResult(b,amount,kind);
 if(percent!==100)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:foundry.utils.escapeHTML(b.name+" - "+label+" "+amount+" x "+percent+"% = "+points+" damage")});
 if(["fire","lightning"].includes(kind)&&points){
  const ward=kind==="fire"?fireProtection(b):fourthEffect(b,"Protection From Lightning");
  const pool=ward?.getFlag("adnd2e-native",kind+"Pool");
  if(pool){
   const spent=Math.min(pool,points);
   if(spent===pool)await ward.delete();
   else await ward.setFlag("adnd2e-native",kind+"Pool",pool-spent);
   points-=spent;
   await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:foundry.utils.escapeHTML(b.name+" - Protection From "+label+" absorbed "+spent+", "+(pool-spent)+" remaining.")});
  }
 }
 if(points)await adjust(a,b,-points,["fire","acid"].includes(kind)?points:0);
 if(failedSave&&points)try{await offerItemSave(b,kind)}catch(err){globalThis.ui?.notifications?.warn(err.message)}
 return points;
}

export const elements=Object.keys(types).filter(k=>k.length>1);
export const validElement=v=>typeof v==="string"&&/^(?:[1-9]\d?d[1-9]\d?(?:[+-]\d{1,2})?|[1-9]\d{0,2})$/.test(v);
export function elementalDice(...items){
 const dice=[];
 for(const item of items){
  if(!item||item.system.elementsActive===false)continue;
  for(const key of elements){
   const formula=item.system.elements?.[key];
   if(!formula)continue;
   if(!validElement(formula))throw Error("Check "+types[key]+" damage on "+item.name);
   dice.push({key,formula,name:item.name});
  }
 }
 return dice;
}
export async function rollElements(a,dice,maximize=false){
 const totals={};
 for(const {key,formula,name} of dice){
  const r=await new Roll(formula).evaluate({maximize});
  await r.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML(name+" - "+types[key]+" damage")});
  totals[key]=(totals[key]??0)+Math.max(0,r.total);
 }
 return totals;
}
export async function dealWeapon(a,b,base,kind,extras,adjust,bluntMagic=false){
 if(!bluntMagic&&!Object.keys(extras).length){const points=await deal(a,b,base,kind,adjust);return {physical:points,total:points}}
 const rows=[[kind,base],...Object.entries(extras)].map(([key,value])=>({value,...damageResult(b,value,key,bluntMagic)}));
 const total=rows.reduce((n,r)=>n+r.points,0);
 const esc=v=>foundry.utils.escapeHTML(String(v));
 const content="<strong>"+esc(b.name)+"</strong><br>"+rows.map(r=>esc(r.label+" "+r.value+" x "+r.percent+"% = "+r.points)).join("<br>")+"<br><strong>Total damage "+total+"</strong>";
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content});
 if(total)await adjust(a,b,-total,rows.filter(r=>["Fire","Acid"].includes(r.label)).reduce((n,r)=>n+r.points,0));
 return {physical:rows[0].points,total};
}

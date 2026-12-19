import {fourthEffect} from "./fourth-circle.mjs";
import {protectedBy} from "./gear-wards.mjs";
import {innateMR,classLevel} from "./core.mjs";
import {wisdom,intelligence,score} from "./abilities.mjs";
import {immune} from "./conditions.mjs";
import {catalog} from "./catalog.mjs";
const key=s=>String(s).trim().replace(/\s+/g," ").replace(/[’‘]/g,"'").toLowerCase();
const byName=new Map();
for(const [kind,levels] of Object.entries(catalog)){
 levels.forEach((names,j)=>{
  for(const name of names){
   const k=key(name.replace(/^!/,""));
   if(!byName.has(k))byName.set(k,{});
   byName.get(k)[kind]=j+1;
  }
 });
}
export function spellLevel(spell){
 if(Number.isInteger(spell.level)&&spell.level>0)return spell.level;
 const levels=byName.get(key(spell.name));
 return levels?.[spell.kind==="ranger"?"priest":spell.kind]??levels?.wizard??levels?.priest??0;
}
const mental=new Set(["weird","charm person","charm person or mammal","charm monster","mass charm","charm plants","suggestion","mass suggestion","command","confusion","chaos","emotion","fear","scare","spook","feeblemind","phantasmal killer","domination","magic jar","trap the soul","demand","geas","quest","esp","know alignment","detect lie","clairaudience","clairvoyance","hypnotism","hypnotic pattern","forget","otto's irresistible dance"]);
export function immunityReason(a,b,spell,custom){
 const t=b.system.training??{},name=key(spell.name),level=spellLevel(spell);
 const matches=names=>names.includes(name)||!!spell.alias&&names.includes(key(spell.alias));
 if(fourthEffect(b,"Mind Blank")&&(mental.has(name)||name==="symbol"&&["Discord","Fear","Hopelessness","Insanity","Persuasion"].includes(custom?.variant)))return "Mind Blank";
 if(name==="maze"&&/minotaur/i.test([b.name,b.system.identity.race,t.creature].join(" ")))return "Minotaur";
 const immunity=fourthEffect(b,"Spell Immunity")?.getFlag("adnd2e-native","spellName");
 if(immunity&&level>0&&level<=4&&matches([key(immunity)]))return "Spell Immunity";
 if(level>0&&fourthEffect(b,"Anti-Magic Shell"))return "Anti-Magic Shell";
 if(level>0&&level<=4&&a!==b&&name!=="dispel magic"&&fourthEffect(b,"Globe of Invulnerability"))return "Globe of Invulnerability";
 if(name==="mass suggestion"&&t.creature==="Undead")return "undead";
 if(name==="death fog"&&t.creature==="Undead")return "undead";
 if(name==="emotion"&&["Fear","Hopelessness"].includes(custom?.variant)&&fourthEffect(b,"Heroes' Feast"))return "Heroes' Feast";
 if(level>0&&level<=3&&a!==b&&name!=="dispel magic"&&fourthEffect(b,"Minor Globe of Invulnerability"))return "Minor Globe of Invulnerability";
 if(name==="cloudkill"&&(t.creature==="Undead"||immune(b,"poisoned","magical")||b.system.monster?.damageRates?.poison===0))return "poison immunity";
 if(matches(["hold person","hold monster","hold animal","hold plant","hold undead","slow"])&&protectedBy(b,"free"))return "Free Action";
 if(matches(["esp","detect lie","know alignment"])&&protectedBy(b,"mind"))return "Mind Shielding";
 const names=String(t.spellImmunities??"").split(/[;\r\n]+/).map(key);
 if(names.includes(name)||spell.alias&&names.includes(key(spell.alias)))return "named spell immunity";
 if(level&&t.immuneThrough>=level)return "immune through spell level "+t.immuneThrough;
 const condition=spell.condition??(custom?.mode==="condition"?custom.condition:null)??({
  sleep:"sleep",blindness:"blind",deafness:"deaf",fear:"frightened",
  "hold person":"paralyzed","hold monster":"paralyzed"
 })[name];
 if(condition&&immune(b,condition,"magical"))return "condition immunity";
 const illusion=["fear","blindness","deafness"].includes(name);
 const id=b.system.identity;
 if(illusion&&id.race==="Duergar")return "racial immunity";
 if(["charm person","charm person or mammal","charm monster","suggestion"].includes(name)&&
  id.className.split("/").includes("Druid")&&classLevel(b,"Druid")>=7&&a.system.training?.creature==="Woodland")return "druid immunity";
 if(b.system.abilities){
  if(wisdom(score(b,"wisdom")).immune.some(n=>key(n)===name))return "Wisdom immunity";
  if(illusion&&intelligence(score(b,"intelligence")).illusion>=(level||2))return "Intelligence immunity";
 }
 return "";
}
function chanceFor(a,b){
 return a===b||(a.uuid&&a.uuid===b.uuid)||b.system.training?.lowerMR?0:innateMR(b);
}
export function unaffected(a,b,spell,custom){
 return !!immunityReason(a,b,spell,custom)||chanceFor(a,b)===100;
}
export async function resisted(a,b,spell,custom,dice,say){
 const reason=immunityReason(a,b,spell,custom);
 const label=b.name+" - "+spell.name;
 if(reason){await say(b,label+" - immune ("+reason+")");return true}
 const chance=chanceFor(a,b);
 if(!chance)return false;
 const n=await dice(b,"1d100",label+" / Magic resistance "+chance+"%");
 const ok=n<=chance;
 await say(b,label+" / MR "+n+" vs "+chance+"% - "+(ok?"resisted":"not resisted"));
 return ok;
}
export function deviceSpell(p){
 return {name:p.name==="Forked Lightning Bolt"?"Lightning Bolt":p.name,alias:p.name,
  condition:p.condition||(p.terror?"frightened":null)};
}

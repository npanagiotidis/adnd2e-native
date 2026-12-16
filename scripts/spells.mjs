// PHB spell entries. The GM selects the creatures in the affected area.
const blast=rank=>Math.min(rank,10)+"d6";
export const areas={
 "Shout":{roll:()=>"2d6",element:"sound"},
 "Fire Storm":{roll:rank=>"2d8+"+rank,element:"fire"},
 "Fireball":{roll:blast,element:"fire"},
 "Lightning Bolt":{roll:blast,element:"lightning"},
 "Burning Hands":{roll:rank=>"1d3+"+Math.min(20,2*rank),element:"fire"},
 "Cone of Cold":{roll:rank=>rank+"d4+"+rank,element:"cold"},
 "Flame Strike":{roll:()=>"6d8",element:"fire"},
 "Ice Storm":{roll:()=>"3d10",element:"cold",noSave:true}
};
export function castHint(name,kind){
 if(name==="Identify")return "Unpacked inventory items - one attempt per caster level, GM approval";
 if(name==="Raise Dead"||name==="Resurrection")return "One dead target · GM verifies time since death";
 if(name==="Mirror Image")return "Self · up to 8 images";
 if(name==="Stoneskin")return "One target · 1d4 + half caster level";
 if(name==="Protection From Normal Missiles")return "One target · 1 turn per level";
 if(name==="Shield")return "Self · frontal protection";
 if(name==="Power Word, Stun")return "One living target · duration by current HP · no save";
 if(name==="Glitterdust")return "20 ft cube · dust and save vs blindness";
 if(name==="Hold Monster")return "1–4 creatures · spell save · 1 round per level";
 if(name==="Shout")return "30 ft cone · save for half and avoid deafness";
 if(name==="Fire Storm")return "Select victims manually, including the 10 ft fringe · save for half";
 if(name==="Ice Storm")return "Hail only · 3d10 · no save";
 if(Object.hasOwn(areas,name))return "Select victims · save for half";
 if(name==="Hold Person")return "Up to 4 · single save "+(kind==="wizard"?"−3":"−2");
 if(name==="Haste"||name==="Slow")return "1 target per caster level";
 if(name==="Aid")return "One ally · 1d8 temporary HP";
 if(name==="Cure Blindness or Deafness")return "One target · choose condition";
 return "";
}
// Units of half-attacks per round. Preserve fractional rates over four rounds.
export function attackLimit(halfAttacks,round,speed){
 const rate=halfAttacks*speed/2;
 return Math.floor(round*rate)-Math.floor((round-1)*rate);
}
export function holdPenalty(count,kind){
 return count===1?(kind==="wizard"?-3:-2):count===2?-1:0;
}
export function initiativeConfig(){
 CONFIG.Combat.initiative.formula="1d10 + @combat.initiativeModifier + @combat.weaponSpeed";
 CONFIG.Combat.documentClass=class NativeCombat extends CONFIG.Combat.documentClass{
  _sortCombatants(a,b){
   const ia=a.initiative??Infinity,ib=b.initiative??Infinity;
   return ia-ib||a.id.localeCompare(b.id);
  }
 };
}
export {shockChance} from "./abilities.mjs";

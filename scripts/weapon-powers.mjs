import {classGroup} from "./core.mjs";

// The higher enchantment replaces the base for this strike only.
const rules=new Map([
 ["Dagger +1, +2 vs. Tiny or Small",[2,"Tiny or Small",(_,t)=>["T","S"].includes(t.size)]],
 ["Dagger +2, +3 vs. larger than man-sized",[3,"Large or bigger",(_,t)=>["L","H","G"].includes(t.size)]],
 ["Sword +1, +4 vs. reptiles",[4,"reptiles",(_,t)=>t.creature==="Reptile"]],
 ["Sword +1, +3 vs. regenerating creatures",[3,"regenerating monsters",s=>s.monster?.regen>0]],
 ["Sword +1, +3 vs. lycanthropes and shape-changers",[3,"lycanthropes or transformed targets",(s,t,b)=>t.creature==="Lycanthrope"||t.transformed||t.creature==="Other"&&b.flags?.["adnd2e-native"]?.bestiaryId?.startsWith("lyca")]],
 ["Sword +1, +2 vs. magic users and enchanted creatures",[2,"wizards (GM checks other enchanted creatures)",s=>s.identity?.className?.split("/").some(c=>classGroup(c)==="wizard")]]
]);
function rule(i){
 if(i?.type!=="weapon"||i.system.secretId||i.system.cursed)return;
 return rules.get(i.name?.trim());
}
export function weaponHint(i){
 const r=rule(i);
 return r?"Attack and damage count as +"+r[0]+" vs. "+r[1]+".":"";
}
export function weaponBoost(i,b){
 const r=rule(i),s=b?.system;
 return r&&s?.training&&r[2](s,s.training,b)?Math.max(0,r[0]-(i.system.magicBonus??0)):0;
}

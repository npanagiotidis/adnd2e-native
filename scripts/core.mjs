// PHB tables 7, 8, 22 and 60. Scores follow the printed ability order.
export const stats = "strength dexterity constitution intelligence wisdom charisma".split(" ");
export const saves = ["paralyzation","rod","petrification","breath","spell"];
export const alignments = "LG NG CG LN N CN LE NE CE".split(" ");
const common = "Fighter Cleric Thief";
const mixed = "Fighter/Mage Fighter/Thief Fighter/Mage/Thief Mage/Thief";
const race = (min, mods, classes, resistance=0, caps={}) => ({min,mods,classes:classes.split(" "),resistance,caps});
export const races = {
 Human:race([],{},common+" Ranger Paladin Mage Druid Bard"),
 Elf:race([3,6,7,8,3,8],{dexterity:1,constitution:-1},common+" Ranger Mage "+mixed,90),
 "Half-Elf":race([3,6,6,4,3,3],{},common+" Ranger Mage Druid Bard "+mixed+" Cleric/Fighter Cleric/Fighter/Mage Cleric/Ranger Cleric/Mage Druid/Fighter Druid/Fighter/Mage Druid/Ranger Druid/Mage",30),
 Dwarf:race([8,3,11,3,3,3],{constitution:1,charisma:-1},common+" Fighter/Cleric Fighter/Thief",0,{dexterity:17,charisma:17}),
 Gnome:race([6,3,8,6,3,3],{intelligence:1,wisdom:-1},common+" Fighter/Cleric Fighter/Thief Fighter/Illusionist Cleric/Thief Cleric/Illusionist Illusionist/Thief"),
 Halfling:race([7,7,10,6,3,3],{dexterity:1,strength:-1},common+" Fighter/Thief",0,{wisdom:17})
};
export function classLevel(a,kind){
 const id=a.system.identity;
 const match=id.className.split("/").find(n=>n===kind||classGroup(n)===kind);
 return id.paths?.find(p=>p.name===match)?.level??id.level;
}
export const classGroup=name=>classes[name]?.[0];
const classes = {
 Fighter:["warrior",{strength:9}], Ranger:["warrior",{strength:13,dexterity:13,constitution:14,wisdom:14},["LG","NG","CG"]],
 Paladin:["warrior",{strength:12,constitution:9,wisdom:13,charisma:17},["LG"]],
 Mage:["wizard",{intelligence:9}], Cleric:["priest",{wisdom:9}],
 Druid:["priest",{wisdom:12,charisma:15},["N"]],
 Thief:["rogue",{dexterity:9},alignments.filter(a=>a!=="LG")],
 Bard:["rogue",{dexterity:12,intelligence:13,charisma:15},["NG","LN","N","CN","NE"]]
};
for(const [name,key,min,others] of [
 ["Abjurer","wisdom",15,[]],["Conjurer","constitution",15,["Half-Elf"]],
 ["Diviner","wisdom",16,["Half-Elf","Elf"]],["Enchanter","charisma",16,["Half-Elf","Elf"]],
 ["Illusionist","dexterity",16,["Gnome"]],["Invoker","constitution",16,[]],
 ["Necromancer","wisdom",16,[]],["Transmuter","dexterity",15,["Half-Elf"]]
]){
 classes[name]=["wizard",{intelligence:9,[key]:min}];
 for(const r of ["Human",...others]) races[r].classes.push(name);
}
// PHBR05, PHBR06, PHBR08 and PHBR09. Standard PHB choices stay available.
classes.Psionicist=["psion",{constitution:11,intelligence:12,wisdom:15},alignments.filter(n=>!n.startsWith("C"))];
for(const r of Object.values(races))r.classes.push("Psionicist");
for(const r of [races.Dwarf,races.Halfling])r.classes.push("Fighter/Psionicist","Thief/Psionicist");
export const family=name=>races[name]?.parent??name;
function profile(name,parent,feet,mods,min,info){
 const base=races[parent];
 races[name]={...base,parent,feet,mods:mods??base.mods,min:min??base.min,info,classes:[...base.classes]};
}
profile("High Elf","Elf",60);
profile("Grey Elf","Elf",60,{strength:-1,dexterity:1,intelligence:2,constitution:-2},[3,7,5,8,3,8],"Access to elven libraries by permission");
profile("Sylvan Elf","Elf",60,{strength:1,dexterity:1,constitution:-1,charisma:-1},[6,6,7,8,3,7],"Woodland upbringing");
profile("Aquatic Elf","Elf",360,{dexterity:1,intelligence:-1},[3,6,8,7,3,8],"Gills · underwater sight range. GM handles exposure to air.");
profile("Drow","Elf",90,{dexterity:2,intelligence:1,constitution:-1,charisma:-2},[3,8,7,9,3,6],"Bright light penalties · magic saves +2");
profile("Hill Dwarf","Dwarf",60);
profile("Mountain Dwarf","Dwarf",60);
profile("Deep Dwarf","Dwarf",90,{constitution:2,charisma:-2},[8,3,13,3,3,3],"Additional +1 vs magic and poison");
profile("Duergar","Dwarf",120,{constitution:1,charisma:-2},null,"Light sensitivity · stealthy approach · immune to magical and alchemical poisons, paralysis, illusions and phantasms");
profile("Sundered Dwarf","Dwarf",30,{strength:1,constitution:1,charisma:-1},null,"Claustrophobia underground · save vs death");
profile("Gully Dwarf","Dwarf",60,{strength:1,dexterity:1,charisma:-2},[6,6,8,3,3,3],"Grovel to plead for mercy");
profile("Rock Gnome","Gnome",60);
profile("Deep Gnome","Gnome",120,{wisdom:1,dexterity:1,intelligence:-1,charisma:-2},[6,6,6,3,4,3],"Non-detection · +3 saves except +2 against poison");
profile("Forest Gnome","Gnome",0,{dexterity:1,wisdom:1,strength:-1,intelligence:-1},null,"Forest languages · woodland concealment");
profile("Tinker Gnome","Gnome",60,{dexterity:2,strength:-1,wisdom:-1},[6,8,8,8,3,3],"Engineering and invention");
profile("Hairfoot","Halfling",0,null,[3,8,10,6,3,7]);
profile("Stout (DEX)","Halfling",60,null,[5,8,10,6,3,5]);
profile("Stout (CON)","Halfling",60,{strength:-1,constitution:1},[5,8,10,6,3,5]);
profile("Tallfellow (DEX)","Halfling",0,null,[3,8,10,7,5,3]);
profile("Tallfellow (WIS)","Halfling",0,{strength:-1,wisdom:1},[3,8,10,7,5,3]);
profile("Kender","Halfling",30,{strength:-1,dexterity:2},[6,8,10,6,3,6],"Fearless · handling and taunting");
profile("Athasian Halfling","Halfling",0,{dexterity:2,wisdom:2,strength:-2,constitution:-1,charisma:-1},[3,12,5,5,7,5]);
profile("Furchin","Halfling",0,{constitution:1,dexterity:1,strength:-1,wisdom:-1},[3,8,10,6,3,7],"Cold-weather survival");
races["Deep Dwarf"].caps={dexterity:16,charisma:15};
races.Duergar.caps={dexterity:17,intelligence:16,charisma:15};
races["Sundered Dwarf"].caps={dexterity:17,intelligence:16,charisma:16};
races["Gully Dwarf"].caps={constitution:16,intelligence:12,wisdom:14,charisma:12};
races["Tinker Gnome"].caps={wisdom:12};
export function sightRange(race,stout=0){
 return races[race]?.feet??(race==="Halfling"?Math.max(0,stout):["Elf","Half-Elf","Dwarf","Gnome"].includes(race)?60:0);
}
export function innateMR(a){
 const configured=a.type==="npc"?a.system.monster?.resistance:a.system.training?.magicResistance;
 if(configured>0)return Math.min(100,configured);
 const {race,level}=a.system.identity;
 if(race==="Drow")return Math.min(80,50+2*(level-1));
 if(race==="Deep Gnome")return Math.min(100,20+5*Math.max(0,level-3));
 return 0;
}
for(const r of Object.values(races))if(r.parent==="Halfling"&&r!==races.Furchin)r.caps={};
races.Kender.caps={wisdom:16};

// DMG Table 7. A warning permits optional prime requisite bonuses and campaign rulings.
const limits={Dwarf:{Cleric:10,Fighter:15,Thief:12,Psionicist:8},Elf:{Cleric:12,Fighter:12,Mage:15,Ranger:15,Thief:12,Psionicist:7},
 "Half-Elf":{Cleric:14,Druid:9,Fighter:14,Mage:12,Ranger:16,Thief:12,Psionicist:7},
 Gnome:{Cleric:9,Fighter:11,Illusionist:15,Thief:13,Psionicist:9},Halfling:{Cleric:8,Fighter:9,Thief:15,Psionicist:10}};
export function levelGuide(name,choice,level){
 const table=limits[family(name)]??{};
 return choice.split("/").flatMap(n=>{
  const limit=table[n]??(classes[n]?.[0]==="wizard"?table.Mage:null);
  return limit?[n+" "+limit+(level>limit?" (above standard limit)":"")]:[];
 }).join(" / ");
}
export function raceIssue(base,name){
 const r=races[name];
 return stats.flatMap((k,i)=>{
  const lo=r.min[i]??1, hi=r.caps[k]??(r.min.length?18:25);
  return base[k].value<lo||base[k].value>hi?[k.slice(0,3).toUpperCase()+" "+lo+"–"+hi]:[];
 }).join(", ");
}
export function options(base,raceName,alignment){
 const r=races[raceName];
 return (r?.classes??[]).map(name=>{
  const reasons=[];
  for(const part of name.split("/")){
   const [,limits,allowed]=classes[part];
   for(const [key,min] of Object.entries(limits)){
    if(base[key].value+(r.mods[key]??0)<min) reasons.push(key.slice(0,3).toUpperCase()+" ≥ "+min);
   }
   
   if(allowed&&!allowed.includes(alignment)) reasons.push(allowed.join(" / "));
  }
  return {name,limit:levelGuide(raceName,name,1),issue:[...new Set(reasons)].join(", ")};
 });
}
const tables={
 psion:[4,[13,15,10,16,15],[12,13,9,15,14],[11,11,8,13,12],[10,9,7,12,11],[9,7,6,11,9],[8,5,5,9,7]],
 priest:[3, [10,14,13,16,15],[9,13,12,15,14],[7,11,10,13,12],[6,10,9,12,11],[5,9,8,11,10],[4,8,7,10,9],[2,6,5,8,7]],
 rogue:[4,[13,14,12,16,15],[12,12,11,15,13],[11,10,10,14,11],[10,8,9,13,9],[9,6,8,12,7],[8,4,7,11,5]],
 warrior:[2,[14,16,15,17,17],[13,15,14,16,16],[11,13,12,13,14],[10,12,11,12,13],[8,10,9,9,11],[7,9,8,8,10],[5,7,6,5,8],[4,6,5,4,7],[3,5,4,4,6]],
 wizard:[5,[14,11,13,15,12],[13,9,11,13,10],[11,7,9,11,8],[10,5,7,9,6],[8,3,5,7,4]]
};
export function progression(name,level){
 const groups=name.split("/").map(n=>classes[n]?.[0]).filter(Boolean);
 if(!groups.length) return null;
 const rows=groups.map(g=>{const t=tables[g];return t[Math.min(t.length-1,Math.ceil(level/t[0]))]});
 const thac0=Math.min(...groups.map(g=>20-({warrior:level-1,priest:2*Math.floor((level-1)/3),psion:Math.floor((level-1)/2),rogue:Math.floor((level-1)/2),wizard:Math.floor((level-1)/3)})[g]));
 return {thac0,saves:Object.fromEntries(saves.map((k,i)=>[k,Math.min(...rows.map(row=>row[i]))]))};
}
export function ancestry(name){
 const r=races[name];
 const changes=Object.entries(r.mods).map(([k,value])=>({key:"system.abilities."+k+".value",type:"add",value:String(value)}));
 const rules=r.resistance?["charm","sleep"].map(tag=>({kind:"resistance",target:"spell."+tag,chance:r.resistance,timing:"target"})):[];
 const actions=r.resistance?["Notice concealed door within 10 ft","Search for secret door","Search for concealed door"].map((label,i)=>({label,formula:"1d6",trait:String(i+1)})):[];
 return {name,type:"race",system:{rules,actions},effects:changes.length?[{name:name+" • Ability adjustments",transfer:true,system:{changes}}]:[]};
}

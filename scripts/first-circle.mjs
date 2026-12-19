import {installNinth} from "./ninth-circle.mjs";
import {installEighth} from "./eighth-circle.mjs";
import {installSeventh} from "./seventh-circle.mjs";
import {installSixth} from "./sixth-circle.mjs";
import {installFifth} from "./fifth-circle.mjs";
import {installFourth} from "./fourth-circle.mjs";
import {installThird} from "./third-circle.mjs";
import {installSecond} from "./second-circle.mjs";
// First-level catalog defaults. An explicit world rule takes precedence.
import {catalog} from "./catalog.mjs";
import data from "./spell-data.mjs";
const defaults=new Map();
function preset(level,kind,name,scope,note,base=0,per=0,options={}){
 const index=catalog[kind][level-1].findIndex(n=>n.replace(/^!/,"")===name);
 if(index<0)throw Error("Unknown catalog spell "+name);
 const id=kind+"."+level+"."+name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
 const time=data[kind+"."+level+"."+(index+1)].time;
 defaults.set(id,Object.freeze({[level===1?"first":"second"]:name,scope,mode:"mark",value:"1d6",shared:false,condition:"stunned",
  category:"spell",save:"",mod:0,cap:0,time:/^\d+$/.test(time)?Number(time):0,casting:time,
  unit:1,base,per,note,...options}));
}
installEighth(preset.bind(null,8));
installNinth(preset.bind(null,9));
installSeventh(preset.bind(null,7));
installSixth(preset.bind(null,6));
installFifth(preset.bind(null,5));
installFourth(preset.bind(null,4));
installThird(preset.bind(null,3));
installSecond(preset.bind(null,2));
const add=preset.bind(null,1);
const w=(...args)=>add("wizard",...args),p=(...args)=>add("priest",...args);
const save={save:"negate"},record={mode:"record"};
w("Affect Normal Fires","self","Adjust an ordinary fire with the GM.",0,2);
w("Alarm","self","Ward a location. The GM announces intruders.",240,30);
w("Armor","one","Unarmored base AC 6. Ends after more than 8 + level damage.");
w("Audible Glamer","self","Describe the illusory sound to the GM.",0,3);
w("Cantrip","self","Describe a minor magical trick. GM adjudicates.",0,60);
w("Change Self","self","Disguise only. No change to physical abilities.",0,2,{durationDie:"2d6"});
w("Chill Touch","touch","Confirm one successful touch. Save or lose 1d4 HP and 1 STR. Undead may flee. GM handles later touches.",0,0,{...save,mode:"damage",value:"1d4",damageType:"magic",time:1});
w("Color Spray","many","Nearest 1d6 sighted creatures. HD determine unconsciousness, blindness or stun.",0,0,save);
w("Comprehend Languages","self","Understand speech or writing by touch.",0,5);
w("Detect Undead","self","Scan for undead. GM reports concealed creatures.",30);
w("Erase","self","GM checks the writing, magical protections and chance of erasure.",0,0,record);
w("Feather Fall","many","Reduces falling speed. Check combined weight with the GM.",0,1);
w("Friends","self","Temporary Charisma increase. GM determines reactions.",0,1,{durationDie:"1d4"});
w("Gaze Reflection","self","Reflect a qualifying gaze. GM resolves the reflected attack.",2,1);
w("Grease","many","Initial save or fall prone. GM handles later checks and greased objects.",3,1,save);
w("Hold Portal","self","Bar a door or opening. GM checks attempts to force it.",0,1);
w("Hypnotism","many","Up to 1d6 listeners in selection order. GM checks language and suggestion.",1,1,save);
w("Jump","one","Record enhanced jumps. GM checks distance and landing.",0,1);
w("Light","one","Illuminate the target for 20 feet. Use on a willing bearer.",0,10);
w("Mending","self","GM verifies and repairs a small break in an object.",0,0,record);
w("Message","many","Select listeners for whispered communication.",0,5);
w("Mount","self","GM supplies the appropriate mount for the caster level.",120,60);
w("Nystul's Magical Aura","self","Record the affected object and false aura with the GM.",0,1,{unit:1440});
w("Phantasmal Force","self","Describe the illusion. GM handles disbelief and ends it when concentration stops.");
w("Read Magic","self","Decipher magical writing.",0,2);
w("Shocking Grasp","touch","Confirm a successful touch to discharge 1d8 + caster level lightning damage.",0,0,{mode:"damage",value:"1d8+@level",damageType:"lightning"});
w("Spider Climb","one","Climb walls and ceilings with free hands. GM checks encumbrance.",3,1);
w("Spook","single","Flee on a failed save. GM repeats the save without penalty each round.",0,0,{...save,mode:"condition",condition:"frightened"});
w("Taunt","many","Select listeners. GM resolves provoked attacks.",1,0,save);
w("Tenser's Floating Disc","self","Track cargo and distance with the GM.",30,10);
w("Unseen Servant","self","Give the servant simple tasks. GM tracks its position.",60,10);
w("Ventriloquism","self","Project speech from a chosen location.",4,1);
w("Wall of Fog","self","GM places the fog and handles visibility and wind.",0,1,{durationDie:"2d4"});
w("Wizard Mark","self","Describe the permanent inscription to the GM.",0,0,record);
p("Animal Friendship","single","GM confirms eligibility, intent and training limits.",0,0,save);
p("Combine","self","GM verifies assisting priests and adjusts the effective level for the next casting.");
p("Command","single","State a one-word order. GM checks language. INT 13+ or 6+ HD allow a save.",1,0,{...save,time:1});
p("Create Water","self","Provide a suitable container. GM records the water.",0,0,record);
p("Detect Evil","self","GM reports qualifying evil emanations in the chosen direction.",10,5);
p("Detect Poison","self","GM checks the examined creature or object for poison.",10);
p("Detect Snares & Pits","self","GM reveals eligible hazards along the search path.",10,1);
p("Endure Heat/Endure Cold","one","Declare heat or cold. GM adjudicates exposure and the first qualifying hit.",1440);
p("Entangle","many","Target vegetation. Failed save stops movement. Success allows escape at 10 ft per round.",10,0,save);
p("Invisibility to Animals","many","GM checks animal senses and actions that end concealment.",10,1);
p("Invisibility to Undead","one","GM checks undead HD and actions that end concealment.",6);
p("Light","one","Illuminate a willing bearer for 20 feet.",60,10,{time:4});
p("Locate Animals or Plants","self","Name a species and direction. GM reports the nearest match.",0,1);
p("Magical Stone","self","Equip ordinary sling stones. Up to three shots count as +1 for immunity and deal 1d4 or 2d4 against undead.",30);
p("Pass Without Trace","one","Conceal tracks and scent. GM resolves tracking attempts.",0,10);
p("Purify Food & Drink","self","GM records the purified supplies.",0,0,record);
p("Sanctuary","one","Attackers must save before a direct attack. GM checks attacks and early termination.",2,1);
p("Shillelagh","self","Equip an ordinary oak club or quarterstaff. +1 to hit, 2d4 damage or 1d4+1 against large targets.",4,1);

export function firstRule(id){
 return typeof id==="string"?defaults.get(id.replace(/^ranger\./,"priest.")):undefined;
}
export function firstHint(r){
 const duration=[r.durationScale?r.durationDie+" x "+r.durationScale:r.durationDie,r.rounds||null].filter(Boolean).join(" + ");
 return [r.note,duration&&duration+" rounds",r.casting&&!/^\d+$/.test(r.casting)&&"Casting time "+r.casting].filter(Boolean).join(" / ");
}
export function checkFirst(r,count,rank){
 if(!r?.first&&!r?.second)return;
 if(r.scope==="self"&&count)throw Error("This spell is tracked on the caster.");
 if(["touch","single"].includes(r.scope)&&count!==1)throw Error("Select exactly one target.");
 if(r.scope==="one"&&count>1)throw Error("Select one target or clear targets for yourself.");
 if(r.scope==="many"&&!count)throw Error("Select affected creatures first.");
 if(r.first==="Invisibility to Animals"&&count>rank)throw Error("Select at most one creature per caster level.");
}
export function colorResult(rank,hd){
 const difference=hd-rank;
 return {save:difference>0||hd>=6,condition:difference<=0?"unconscious":difference<=2?"blind":"stunned",
  duration:difference<=0?"2d4":difference<=2?"1d4":1};
}
export function needsFirstSave(name,rank,hd,intelligence,undead,blind){
 if(name==="Color Spray")return !blind&&colorResult(rank,hd).save;
 if(name==="Command")return !undead&&(hd>=6||intelligence>=13);
 return true;
}

import {combatDefaults} from "./monster-defaults.mjs";
import {enrich} from "./raven-bestiary.mjs";
import {progression} from "./core.mjs";
import {hitDice} from "./monster.mjs";
export const settings={core:"General AD&D","forgotten-realms":"Forgotten Realms",ravenloft:"Ravenloft"};
const ns="adnd2e-native",root="systems/"+ns+"/artwork/monsters/";
const align={"lawful good":"LG","neutral good":"NG","chaotic good":"CG","lawful neutral":"LN","neutral":"N","true neutral":"N","chaotic neutral":"CN","lawful evil":"LE","neutral evil":"NE","chaotic evil":"CE"};
const turn={Skeleton:0,Zombie:1,Ghoul:2,Lacedon:2,Shadow:3,Wight:4,Ghast:5,Wraith:6,Mummy:7,"Strahd Zombie":7,Spectre:8,Vampire:9,Ghost:10,Lich:11,Banshee:12};
const dragons={Black:["acid","line",60,5],Blue:["lightning","line",100,5],Red:["fire","cone",90,30],White:["cold","cone",70,25],Green:["poison","circle",50,40]};
const intro={
 "Alaghi":"A shaggy forest dweller with great strength and a strong sense of territory. Signs of habitation can be easier to find than the people themselves.",
 "Alhoon":"An illithid that pursued arcane undeath. The familiar tentacled face is dry and withered, but the mind behind it is still active.",
 "Asperii":"A pale, wingless horse capable of flight. Tracks ending abruptly at the edge of a cliff may be the only indication that a herd passed this way.",
 "Banelich":"An undead priest of Bane. Old symbols of his faith and the hierarchy of his mortal life still shape the way he commands his followers.",
 "Banedead":"An undead servant of Bane with a withered, clawed hand. It retains enough purpose to coordinate with other servants of its faith.",
 "Drider":"A drow torso rises from the body of an enormous spider. The creature can approach from walls and ceilings as readily as along the floor.",
 "Deepspawn":"A mass of tentacles and mouths with the unsettling ability to produce copies of creatures it has consumed. The guards around its lair may all be its offspring.",
 "Chitine":"A small, many-armed inhabitant of the Underdark. Its community makes extensive use of webbing for ropes, paths and structures.",
 "Darkenbeast":"An animal transformed into a flying horror by hostile magic. Its master can send it out after dark, far beyond the reach of ordinary guards.",
 "Brain, Living":"A disembodied intellect sustained outside its original body. It relies on mental influence and servants for what it can no longer do with its own hands.",
 "Carrionette":"A small articulated figure that moves with an intent of its own. What appears to be an abandoned plaything may be looking for a living body.",
 "Boneless":"A limp, flattened body capable of slipping through gaps too narrow for a human skeleton. A crumpled shape on the floor may suddenly rise.",
 "Vampire, Illithid":"An undead mind flayer driven by hunger. Its tentacles and predatory habits remain recognizable despite the changes brought on by vampirism.",
 "Lycanthrope, Werewolf":"A shapechanger whose tracks can pass from human footprints to those of a large wolf. The creature may be part of the very community it hunts.",
 "Lycanthrope, Wereraven":"A shapechanger able to watch events from a rooftop without drawing more notice than a common raven.",
 "Revenant":"A dead person returned with a single consuming purpose. It pursues the one responsible for its death with a persistence that outlasts the grave.",
 "Death Knight":"A fallen knight in ruined armor. Fragments of courtly behavior survive alongside a terrible supernatural presence.",
 "Kobold":"A small subterranean humanoid. Low tunnels and narrow passages let a colony move rapidly through terrain awkward for larger intruders.",
 "Ogre":"A heavy, hulking humanoid whose appetite and greed often bring it into conflict with travellers and isolated settlements.",
 "Bugbear":"A shaggy goblinoid whose size belies its ability to approach quietly. It favors sudden attacks from cover.",
 "Owlbear":"A massive, furred beast with an owl-like face and a powerful beak. It defends its territory aggressively.",
 "Gelatinous Cube":"A nearly transparent scavenger that fills a corridor from wall to wall. Suspended coins and bones may be visible before the creature itself.",
 "Mimic":"An ambush predator able to take the shape of an ordinary object. A surface that gives slightly under the hand may already have trapped its visitor.",
 "Displacer Beast":"A dark, six-legged feline with two long tentacles. Its visible outline appears a short distance from its true position.",
 "Rust Monster":"An armored scavenger drawn to metal. Its searching antennae are a greater threat to a party's equipment than its jaws.",
 "Tarrasque":"A colossal, horned creature with a ridged carapace. Its long periods of dormancy turn each reappearance into a catastrophe that few witnesses remember.",
 "Dragon, Chromatic, Black":"A dark-scaled dragon of swamps and stagnant water. Curving horns frame a skull-like face that can rise silently from a flooded lair.",
 "Dragon, Chromatic, Blue":"A desert dragon with a prominent horn. It can wait beneath loose sand, with only the horn breaking the surface.",
 "Dragon, Chromatic, Green":"A forest dragon with a sweeping crest. It uses cover and conversation to keep intruders uncertain of its position and intentions.",
 "Dragon, Chromatic, Red":"A massive fire-breathing dragon with swept horns and a fiercely guarded hoard. It favors high lairs with a clear view of approaching visitors.",
 "Dragon, Chromatic, White":"A pale hunter of snowfields and frozen caverns. Its scales blend into the ice where it waits for movement below.",

 "Aarakocra":"A winged mountain hunter with a beaked face, long pinions and grasping feet. A patrol can watch an entire pass from a single high ledge.",
 "Ankheg":"An enormous burrowing insect whose tunnels can undermine a field. A furrow rising through the soil is often the first warning of an attack.",
 "Banshee":"The restless spirit of an elf, recognizable by her billowing hair and a cry that carries across the night. She feels the approach of living creatures long before they see her.",
 "Beholder":"A floating sphere of eyes and teeth. Each stalk can turn independently while the great central eye sweeps the ground ahead.",
 "Carrion Crawler":"A pale scavenger that clings to walls and ceilings. Its ring of tentacles probes for prey beyond the reach of its jaws.",
 "Goblin":"A small, wiry humanoid that relies on numbers and knowledge of its tunnels. A lone sentry is likely to raise the alarm and withdraw.",
 "Orc":"A broad, tusked humanoid. Tribal markings distinguish rival bands and identify leaders, scouts and guards.",
 "Skeleton":"Bare bones animated by magic. The remains carry out simple orders and can stand watch for years without rest.",
 "Zombie":"A reanimated corpse with stiff limbs and a slow, unbroken gait. It obeys its last orders without regard for its own survival.",
 "Strahd Zombie":"A corpse animated by the lord of Barovia. Its unnatural vitality can persist in separated limbs, turning a single fallen body into several moving threats.",
 "Strahd Skeleton":"An animated servant of Castle Ravenloft. Its movements show an intelligence easily mistaken for the obedience of an ordinary skeleton.",
 "Zombie Lord":"Unlike the corpses surrounding it, this undead creature plans, bargains and commands. The smell of decay can reach the party before the lord comes into view.",
 "Gremishka":"A small, malicious creature of Ravenloft. A lone glimpse of movement can distract a traveller from the rest of the swarm.",
 "Ghoul":"A hungry undead scavenger with long claws and a distended jaw. It lurks near graves and seeks to immobilize prey before feeding.",
 "Ghast":"A foul-smelling relative of the ghoul. It can hide among ordinary ghouls until its stench betrays it.",
 "Ghost":"A spirit tied to the living world by an unfinished purpose. Identifying that purpose can matter more than confronting its apparition.",
 "Lich":"An undead spellcaster whose existence is anchored to a hidden phylactery. Destroying the visible body alone may leave the real threat intact.",
 "Wight":"An intelligent undead guardian of graves and barrows. Its touch can strip the living of their vitality.",
 "Wraith":"An incorporeal presence like a patch of moving darkness. It stalks the living through places where daylight seldom reaches.",
 "Spectre":"A translucent figure that still resembles the person it was in life. Its touch drains the strength of the living.",
 "Vampire":"An intelligent undead predator capable of passing among the living. Its gaze can turn a guest into an ally and its resting place is a closely guarded secret.",
 "Mummy":"A preserved corpse wrapped for burial and bound to a tomb or sacred duty. Its presence can freeze intruders with terror.",
 "Troll":"A lanky giant with rubbery flesh and a remarkable ability to recover from wounds. Even apparently fatal injuries may be temporary.",
 "Wolf":"A social hunter that follows scent and watches for stragglers. The first wolf seen may be only one member of a wider circle.",
 "Worg":"A large, cunning wolf capable of cooperating with goblins. It can stalk travellers and lead them into an ambush.",
 "Wolf, Dire":"A heavily built relative of the common wolf. A pack can bring down prey much larger than an individual hunter.",
 "Wolf, Winter":"A white-coated hunter of the frozen wastes. Its breath is a danger even beyond the reach of its jaws.",
 "Dracolich":"The undead remains of a dragon, sustained by magic tied to a separate vessel. Its ruined body still bears the features of its living form.",
 "Mind Flayer":"A tentacled humanoid with a powerful mind. Its apparent stillness can conceal a mental assault already under way.",
 "Drow":"A subterranean elf accustomed to darkness. House loyalties, rivalries and the demands of powerful patrons shape encounters with these elves."
};
const number=s=>Number(String(s??"").replaceAll(",","").trim().match(/^-?\d+(?=$|[\s(+/;])/u)?.[0]??NaN);
const first=(...values)=>values.find(Number.isFinite);
function vital(text,src,review){
 const raw=text.replaceAll("½","0.5").replaceAll("¼","0.25").replaceAll("¾","0.75").replace(/\s*\+\s*/g,"+");
 const fixed=raw.match(/(?:^|\()(\d+) (?:hp|hit points)\b/i);
 const hpOnly=raw.match(/^(\d+)(?:-(\d+))? (?:hp|hit points)\b/i);
 const hpDice=raw.match(/^(\d+)d(\d+)(?:\+(\d+))? hp/i);
 if(hpDice){
  const n=+hpDice[1],s=+hpDice[2],b=Number(hpDice[3]||0);
  const h=s===8?n:n===1&&[2,4,6].includes(s)?s/8:0;
  return {hd:h,bonus:b,hp:Math.floor(n*(s+1)/2+b),roll:!!h};
 }
 const select=raw.match(/^(?:Worker: |.*?minimum )?(\d+)(\+\d+)?(?:,|\/\d|;)/);
 if(select){
  review.push("HD selection");
  const hd=Number(select[1]),bonus=Number(select[2]||0);
  return {hd,bonus,hp:Math.max(1,Math.floor(hd*4.5)+bonus),roll:!!hitDice(hd,bonus)};
 }
 const parsed=raw.match(/^(\d+(?:\.\d+)?)([+-]\d+)?(?:$|\s|\+)/);
 let hd=parsed?Number(parsed[1]):0,bonus=Number(parsed?.[2]||0);
 if(hpOnly){
  const high=Number(hpOnly[2]||hpOnly[1]);
  const die=hpOnly[1]==="1"&&[2,4,6,8].includes(high);
  return {hd:die?high/8:0,bonus:0,hp:Math.floor((Number(hpOnly[1])+high)/2),roll:die};
 }
 if(bonus<0&&hd>1&&-bonus>hd){bonus=0;review.push("HD range");}
 if(!hd||!hitDice(hd,bonus)){
  review.push("HD / HP");
  hd=0;bonus=0;
 }
 const hp=first(fixed?Number(fixed[1]):NaN,Number(src?.hp),Math.floor(hd)*4.5+(hd%1?((hd%1)*8+1)/2:0)+bonus);
 return {hd,bonus,hp:Math.max(1,Math.floor(hp)),roll:!!hd&&!fixed};
}
const valid=f=>/^[1-9]\d?d[1-9]\d?(?:[+-]\d{1,2})?$/.test(f);
function formula(s){
 const explicit=s.match(/\((\d+d\d+(?:[+-]\d+)?)\)/i)?.[1];
 if(explicit&&valid(explicit))return explicit;
 const f=s.trim().toLowerCase().split(/[\s(]/)[0];
 if(valid(f))return f;
 if(/^[1-9]\d?$/.test(f))return f+"d1";
 const range=f.match(/^(\d+)-(\d+)$/);
 if(!range)return "";
 const lo=Number(range[1]),hi=Number(range[2]);
 if(!lo||lo>=hi)return "";
 for(const n of [lo,1]){
  const sides=(hi-lo)/n+1;
  if(Number.isInteger(sides)&&sides>=2&&sides<=99&&lo<=99)return n+"d"+sides+(lo>n?"+"+(lo-n):"");
 }
 return "";
}
function attacks(r,review){
 const [count,damage]=r.raw.slice(13,15);
 const draft=r.src?.strikes??[];
 const clean=damage.replace(/\s*-\s*/g,"-").replace(/^\d+(?:-\d+)? HD: |^Worker: /i,"").split(/;\s*(?:\d|Warrior)/)[0].split(/\s+or\s+/i)[0].replace(/\([^)]*\/[^)]*\)/g,"").replace(/\/;|;\s*\//g,"/").replace(/\/\s*specia[l1]$/i,"").replace(/\/\s*$/,"");
 const parts=clean.split("/").flatMap(s=>{
  const repeat=s.match(/(?:\(|\s)×(\d+)/)?.[1];
  return Array(Math.min(12,Number(repeat||1))).fill(formula(s));
 });
 const n=/^\d+ claws? and \d+ bite/i.test(count)?parts.length:Number(count.match(/^(?:Up to )?(\d+)/i)?.[1]||0);
 const labels=draft.map(d=>d[0].split(/ [—–] /)[0].slice(0,48));
 const out=[];
 if(n&&n<=12&&parts.length===n&&parts.every(valid)){
  for(const [j,d] of parts.entries())out.push({name:labels[j]||"Attack "+(j+1),count:1,damage:d});
 }else if(draft.length&&draft.length<=12&&draft.every(([,f,k])=>valid(f)&&Number(k)>0&&Number(k)<=12)&&draft.reduce((a,d)=>a+Number(d[2]),0)<=24){
  draft.forEach(([,f,k],j)=>out.push({name:labels[j]||"Attack "+(j+1),count:Number(k),damage:f}));
 }else if(n&&n<=12&&parts.length===1&&valid(parts[0]))out.push({name:"Attack",count:n,damage:parts[0]});
 if((!out.length&&!/^(nil|none|0)$/i.test(count))||/[-/]| or /i.test(count)||/ or |by weapon/i.test(damage))review.push("attack routine");
 return out.map(row=>({...row,bonus:0}));
}
function classify(name){
 if(Object.hasOwn(turn,name)||/^(?:Skeleton,|Zombie,|Zombie Lord|Zombie Wolf|Vampire,|Mummy,|Ghoul,|Ghoul Lord|Ghost,|Lich,|Wraith,|Alhoon$|Banedead$|Bat, Bonebat$|Bat \(Ravenloft\), Skeletal$|Dracolich|Revenant$|Death Knight$|Strahd Skeleton$|Strahd's Skeletal Steed|Uncle Skeleton$|Banelich|Dragon, Lesser Undead|Dragon, Ghost|Skeleton Warrior|Spectre,)/i.test(name))return "Undead";
 if(/^Lycanthrope,/.test(name))return "Lycanthrope";
 if(/^Dragon,/.test(name))return "Dragon";
 return /^(Orc|Goblin|Hobgoblin|Kobold|Gnoll|Bugbear|Ogre|Troll|Giant|Titan|Dwarf|Gnome|Bird|Mammal|Reptile)(?:,|$)/.exec(name)?.[1]||"Other";
}
function special(r,t,m){
 const name=r.name;
 if(t.creature==="Undead"){
  m.bloodless=true;m.immunities={poisoned:true,sleep:true};
  if(Object.hasOwn(turn,name))m.turnAs=String(turn[name]);
 }
 if(name==="Skeleton")m.damageRates={P:50,S:50,cold:0};
 if(name==="Banshee")Object.assign(m,{damageRates:{cold:0,lightning:0},immunities:{...m.immunities,paralyzed:true}});
 if(name==="Gremishka")t.save=4;
 if(name==="Troll")m.regen=3;
 if(name==="Vampire")m.regen=3;
 if(name==="Zombie Lord")m.turnAs="9";
 const min=m.specialDefenses.match(/^\+([1-5]) or better (?:magical )?weapon/i);
 if(min)m.minimumMagic=Number(min[1]);
 const color=name.match(/^Dragon, Chromatic, (\w+)$/)?.[1];
 if(dragons[color]){
  const [type,shape,length,width]=dragons[color];
  const dice=r.actions.join(" ").match(/(\d+d\d+\+\d+) breath/i)?.[1];
  if(dice)Object.assign(m,{breathEnabled:true,breathType:type,breathDamage:dice,breathShape:shape,breathLength:length,breathWidth:width});
 }
}
function describe(r){
 const [habitat,freq,group,cycle,diet,intel,,alignment,appearing,,,,,,,attack,defense]=r.raw;
 const plain=v=>v&&!/^(?:nil|none|varies|any|n\/a|special|see below|unknown|see text|variable|-)$/i.test(v);
 const parts=[];
 if(plain(habitat))parts.push("Look for "+r.name+" in "+habitat.replace(/^[A-Z][a-z]+\b/,s=>/^(?:Tropical|Cold|Warm|Temperate|Arctic|Any|Subtropical|All|Mountain|Underground|Forests?)$/.test(s)?s.toLowerCase():s)+".");
 if(plain(cycle))parts.push("Active period: "+cycle.toLowerCase()+".");
 if(plain(group))parts.push("Social pattern: "+group.toLowerCase()+".");
 if(plain(intel))parts.push("Intelligence: "+intel+".");
 if(plain(alignment))parts.push("Usual alignment: "+alignment.toLowerCase()+".");
 if(plain(attack))parts.push("Watch for "+attack.charAt(0).toLowerCase()+attack.slice(1)+".");
 if(plain(defense))parts.push("Defenses: "+defense+".");
 return parts.join(" ")||r.name+" ("+settings[r.world]+"). See the linked entry for the individual profile.";
}
export function actorData(r,legacy=false){
 const {name,raw,src}=r;
 const [climate,frequency,organization,activity,diet,intelligence,treasure,alignment,appearing,armor,movementModes,hit,thaco,count,damage,specialAttacks,specialDefenses,mr,sizeDetail,moraleClass,xpText]=raw;
 const review=[];
 const {hd,bonus,hp,roll}=vital(hit,src,review);
 const size=sizeDetail.match(/^[TSMLHG]/i)?.[0].toUpperCase()||"M";
 const morale=Number(moraleClass.match(/\(?(\d+)/)?.[1]??10);
 const training={hd,hdBonus:bonus,size,morale:Math.min(20,morale),creature:classify(name)};
 const level=Math.max(1,Math.min(20,Math.ceil(hd||hp/4.5)));
 const combat=progression("Fighter",level);
 const ac=first(src?.ac,number(armor)),th=first(src?.th,number(thaco));
 if(ac==null)review.push("AC");
 if(th==null)review.push("THAC0");
 combat.armorClass=ac??10;combat.thac0=th??combat.thac0;
 if(name==="Beholder")combat.thac0=hp>=70?5:hp>=60?7:hp>=50?9:11;
 const xp=first(number(src?.xp),number(xpText));
 if(xp==null)review.push("XP");
 const resistance=Number(String(src?.mr||mr).match(/^(\d+)\s*%/)?.[1]??0);
 const routine=attacks(r,review);
 const book=r.books.join(" / ")||settings[r.world];
 const source="https://www.completecompendium.com/appendix/"+r.key+"/";
 const desc=intro[name]||describe(r);
 const combatNotes=["AC "+armor+" | HD "+hit+" | THAC0 "+thaco+" | MR "+(mr||"-")+" | XP "+(xpText||"-"),"Attacks: "+(count||"-")+" | Damage: "+(damage||"-"),...r.actions].join("\n\n");
 const monster={climate,frequency,organization,activity,diet,intelligence,treasure,appearing,movementModes,sizeDetail,moraleClass,source:book,reference:source,variant:settings[r.world],description:desc,combatNotes,specialAttacks,specialDefenses,
 society:[organization&&"Organization: "+organization,appearing&&"Number appearing: "+appearing].filter(Boolean).join(". "),
 ecology:[diet&&"Diet: "+diet,frequency&&"Frequency: "+frequency,climate&&"Range: "+climate].filter(Boolean).join(". "),
 resistance:Math.min(100,resistance),attacks:routine,xp:Math.max(0,xp??0),overrideXP:xp!=null,rollOnDrop:roll};
 special(r,training,monster);
 if(legacy!==true&&r.world==="ravenloft")enrich(r,training,monster);
 if(!legacy)combatDefaults(r,training,monster);
 const img=r.portrait?root+r.portrait:"icons/svg/mystery-man.svg";
 const texture=r.texture?root+r.texture:img;
 const width=({L:2,H:3,G:4})[size]??1;
 const movement=Math.max(0,number(movementModes)||0);
 return {name,type:"npc",img,prototypeToken:{name,actorLink:false,texture:{src:texture},width,height:width,disposition:-1},
  flags:{[ns]:{bestiaryId:r.id,world:r.world,art:r.artKind,review}},
  system:{identity:{level,alignment:align[alignment.toLowerCase()]??""},combat,training,monster,resources:{hitPoints:{value:hp,max:hp},movement,autoMove:false}}};
}

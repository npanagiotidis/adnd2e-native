import {itemArt} from "./magic-art.mjs";
import {variant} from "./enchanted-gear.mjs";
import {catalog} from "./gear.mjs";
import {catalog as spells} from "./catalog.mjs";

// A leading digit weights a row. ! marks harmful identities. # encodes spell counts.
const data=`89a Animal Control|Clairaudience|Clairvoyance|Climbing|2!Delusion|Diminution|Dragon Control|Elixir of Health|2!Elixir of Madness|Elixir of Youth|ESP|2Extra-healing|Fire Breath|Fire Resistance|Flying|Gaseous Form
89b Giant Control|Giant Strength|Growth|2Healing|Heroism|Human Control|Invisibility|Invulnerability|Levitation|Longevity|Oil of Acid Resistance|Oil of Disenchantment|Oil of Elemental Invulnerability|Oil of Etherealness|Oil of Fiery Burning|!Oil of Fumbling|Oil of Impact|Oil of Slipperiness
89c Oil of Timelessness|Philter of Glibness|Philter of Love|Philter of Persuasiveness|!Philter of Stammering and Stuttering|Plant Control|2!Poison|Polymorph Self|Rainbow Hues|Speed|2Super-heroism|Sweet Water|Treasure Finding|Undead Control|Ventriloquism|Vitality|Water Breathing
90a 3#1:1-4|2#1:1-6|#1:2-9|#2:1-4|#2:2-9|#3:1-4|#3:2-9|#4:1-6|#4:1-8|#5:1-6|#5:1-8|#6:1-6|#6:3-8|#7:1-8|#7:2-9|#7:4-9
90b Map|Acid|Cold|Dragon Breath|Electricity|2Elementals|Fire|Gas|2Lycanthropes|Magic|Petrification|Plants|Poison|Possession|Undead|Water|!Cursed Scroll
91a Animal Friendship|Blinking|Chameleon Power|!Clumsiness|!Contrariness|2!Delusion|Djinni Summoning|Elemental Command|Feather Falling|Fire Resistance|Free Action|Human Influence|Invisibility|2Jumping|Mammal Control|Mind Shielding|Protection
91b 2Protection|the Ram|Regeneration|Shocking Grasp|Shooting Stars|Spell Storing|Spell Turning|Sustenance|Swimming|Telekinesis|Truth|Warmth|Water Walking|!Weakness|Multiple Wishes|Three Wishes|Wizardry|X-Ray Vision
92 2Absorption|2Alertness|Beguiling|2Cancellation|Flailing|Lordly Might|Passage|Resurrection|Rulership|2Security|2Smiting|Splendor|2Terror
93 2Mace|Command|2Curing|Magi|Power|Serpent|2Slinging|2Spear|2Striking|Swarming Insects|Thunder and Lightning|2Withering|Woodlands
94 Conjuration|Earth and Stone|Enemy Detection|Fear|Fire|Flame Extinguishing|Frost|Illumination|Illusion|Lightning|Magic Detection|Magic Missiles|Metal and Mineral Detection|Negation|Paralyzation|Polymorphing|Secret Door and Trap Location|Size Alteration|Wonder
95 3Boccob's Blessed Book|Book of Exalted Deeds|Book of Infinite Spells|Book of Vile Darkness|Libram of Gainful Conjuration|Libram of Ineffable Damnation|Libram of Silver Magic|Manual of Bodily Health|Manual of Gainful Exercise|Manual of Golems|Manual of Puissant Skill at Arms|Manual of Quickness in Action|Manual of Stealthy Pilfering|Tome of Clear Thought|Tome of Leadership and Influence|Tome of Understanding|!Vacuous Grimoire
96a !Amulet of Inescapable Location|Amulet of Life Protection|Amulet of the Planes|Amulet of Proof against Detection and Location|Amulet Versus Undead|Beads of Force|Brooch of Shielding|Gem of Brightness|Gem of Insight|Gem of Seeing|!Jewel of Attacks|Jewel of Flawlessness|Medallion of ESP|!Medallion of Thought Projection|Necklace of Adaptation|2Necklace of Missiles|Necklace of Prayer Beads|!Necklace of Strangulation
96b Pearl of Power|Pearl of the Sirines|Pearl of Wisdom|!Periapt of Foul Rotting|Periapt of Health|Periapt of Proof Against Poison|Periapt of Wound Closure|Phylactery of Faithfulness|Phylactery of Long Years|!Phylactery of Monstrous Attention|!Scarab of Death|!Scarab of Enraging Enemies|Scarab of Insanity|Scarab of Protection|Scarab Versus Golems|Talisman of Pure Good|Talisman of the Sphere|Talisman of Ultimate Evil|Talisman of Zagy
97 Cloak of Arachnida|Cloak of Displacement|2Cloak of Elvenkind|!Cloak of Poisonousness|3Cloak of Protection|Cloak of the Bat|Cloak of the Manta Ray|Robe of the Archmagi|Robe of Blending|Robe of Eyes|!Robe of Powerlessness|Robe of Scintillating Colors|Robe of Stars|2Robe of Useful Items|!Robe of Vermin
98 !Boots of Dancing|Boots of Elvenkind|Boots of Levitation|Boots of Speed|Boots of Striding and Springing|Boots of the North|Boots of Varied Tracks|Winged Boots|Bracers of Archery|Bracers of Brachiation|2Bracers of Defense|!Bracers of Defenselessness|Gauntlets of Dexterity|!Gauntlets of Fumbling|Gauntlets of Ogre Power|Gauntlets of Swimming and Climbing|Gloves of Missile Snaring|Slippers of Spider Climbing
99 3Girdle of Dwarvenkind|!Girdle of Femininity/Masculinity|2Girdle of Giant Strength|3Girdle of Many Pouches|Hat of Disguise|!Hat of Stupidity|Helm of Brilliance|2Helm of Comprehending Languages and Reading Magic|!Helm of Opposite Alignment|Helm of Telepathy|Helm of Teleportation|2Helm of Underwater Action
100 Alchemy Jug|Bag of Beans|!Bag of Devouring|4Bag of Holding|!Bag of Transmuting|Bag of Tricks|Beaker of Plentiful Potions|Bucknard's Everfull Purse|Decanter of Endless Water|Efreeti Bottle|Eversmoking Bottle|!Flask of Curses|Heward's Handy Haversack|Iron Flask|Portable Hole|Pouch of Accessibility
101 Candle of Invocation|Dust of Appearance|Dust of Disappearance|Dust of Dryness|Dust of Illusion|Dust of Tracelessness|!Dust of Sneezing and Choking|Incense of Meditation|!Incense of Obsession|Ioun Stones|Keoghtom's Ointment|Nolzur's Marvelous Pigments|Philosopher's Stone|Smoke Powder|Sovereign Glue|Stone of Controlling Earth Elementals|Stone of Good Luck|!Stone of Weight|Universal Solvent
102 Brazier Commanding Fire Elementals|!Brazier of Sleep Smoke|!Broom of Animated Attack|Broom of Flying|Carpet of Flying|Mattock of the Titans|Maul of the Titans|Mirror of Life Trapping|Mirror of Mental Prowess|!Mirror of Opposition|Murlynd's Spoon|2Rope of Climbing|!Rope of Constriction|Rope of Entanglement|!Rug of Smothering|Rug of Welcome|Saw of Mighty Cutting|Spade of Colossal Excavation
103 Chime of Interruption|Chime of Opening|!Chime of Hunger|!Drums of Deafening|Drums of Panic|Harp of Charming|!Harp of Discord|Horn of Blasting|!Horn of Bubbles|Horn of Collapsing|Horn of Fog|Horn of Goodness (Evil)|Horn of the Tritons|Horn of Valhalla|Lyre of Building|Pipes of Haunting|!Pipes of Pain|Pipes of Sounding|Pipes of the Sewers
104a Apparatus of Kwalish|2Folding Boat|Bowl Commanding Water Elementals|!Bowl of Watery Death|Censer Controlling Air Elementals|!Censer of Summoning Hostile Air Elementals|2Crystal Ball|!Crystal Hypnosis Ball|Cube of Force|2Cube of Frost Resistance|Cubic Gate|Daern's Instant Fortress|Deck of Illusions|Deck of Many Things|Eyes of Charming|Eyes of Minute Seeing
104b !Eyes of Petrification|Eyes of the Eagle|2Figurine of Wondrous Power|Horseshoes of a Zephyr|2Horseshoes of Speed|Iron Bands of Bilarro|Lens of Detection|Quaal's Feather Token|2Quiver of Ehlonna|Sheet of Smallness|Sphere of Annihilation|Stone Horse|Well of Many Worlds|2Wind Fan|Wings of Flying
105 Banded mail|Brigandine|3Chain mail|Field plate|Full plate|Leather|4Plate mail|Ring mail|Scale mail|3Medium shield|Splint mail|Studded leather|Special
107 2Armor of Command|2Armor of Blending|2!Armor of Missile Attraction|2!Armor of Rage|2Elven Chain Mail|2Plate Mail of Etherealness|2Plate Mail of Fear|2!Plate Mail of Vulnerability|2Large Shield +1, +4 vs. Missiles|2!Shield -1, Missile Attractor
108a Flight arrow:4d6|Flight arrow:3d6|Flight arrow:2d6|2Hand or throwing axe|Battle axe|Light quarrel:2d10|Light quarrel:2d6|Sling bullet:3d4|3Dagger or dirk|Dart:3d4|Footman's flail|Javelin:1d2|Knife|Medium horse lance|2Footman's mace|Special
108b Footman's pick|Morning star|Halberd|2Scimitar|3Spear|9Long sword|Trident|Warhammer|Special
110a Arrow of Direction|Arrow of Slaying|Throwing Axe +2|Axe of Hurling|2Bow +1|Crossbow of Accuracy +3|Crossbow of Distance|Crossbow of Speed|2Dagger +1, +2 vs. Tiny or Small|2Dagger +2, +3 vs. larger than man-sized|Dagger +2, Longtooth|Dagger of Throwing|Dagger of Venom|Dart of Homing|Hammer +3, Dwarven Thrower|Hammer of Thunderbolts
110b Hornblade|Javelin of Lightning|Javelin of Piercing|2Buckle Knife|2Mace of Disruption|Net of Entrapment|Net of Snaring|2Magical Quarterstaff|Scimitar of Speed|2Sling of Seeking +2|!Cursed Backbiter Spear|Trident of Fish Command|Trident of Submission|Trident of Warning|!Trident of Yearning
110c Sun Blade|6Sword +1, +2 vs. magic users and enchanted creatures|3Sword +1, +3 vs. lycanthropes and shape-changers|2Sword +1, +3 vs. regenerating creatures|Sword +1, +4 vs. reptiles|2!Sword +1, Cursed|Sword +1, Flame Tongue|Sword +1, Luck Blade|Sword +2, Dragon Slayer|Sword +2, Giant Slayer
110d Sword +2, Nine Lives Stealer|2Sword +3, Frost Brand|Sword +4, Defender|Sword +5, Defender|Sword +5, Holy Avenger|2!Sword -2, Cursed|Sword of Dancing|Sword of Life Stealing|Sword of Sharpness|Sword of the Planes|Sword of Wounding|3!Sword, Cursed Berserking|2Short Sword of Quickness +2|Vorpal Sword`;
export const rows=Object.fromEntries(data.split("\n").map(line=>{
 const [key,...text]=line.split(" ");
 const list=text.join(" ").split("|").flatMap(t=>Array(Number(t.match(/^\d/)?.[0]??1)).fill(t.replace(/^\d/,"")));
 if(list.length===19)list.push("DM choice");
 if(list.length!==20)throw Error("Check magic table "+key);
 return [key,list];
}));
export const groups=[
 [20,89,"Potions and oils"],[35,90,"Scrolls"],[40,91,"Rings"],[41,92,"Rods"],[42,93,"Staves"],[45,94,"Wands"],
 [46,95,"Books"],[48,96,"Jewelry"],[50,97,"Cloaks and robes"],[52,98,"Boots and gloves"],[53,99,"Girdles and helms"],
 [55,100,"Bags and bottles"],[56,101,"Dusts and stones"],[57,102,"Tools"],[58,103,"Instruments"],[60,104,"Other wonders"],
 [75,105,"Armor and shields"],[100,108,"Weapons"]
];
const bands={89:"aabbcc",90:"aaaabb",91:"aaaabb",96:"aaabbb",104:"aaabbb",108:"aabbbb",110:"aaabbbcccd"};
async function draw(id,roll,choose){
 const band=bands[id];
 const key=String(id)+(band?band[await roll("1d"+band.length)-1]:"");
 const d=await roll("1d20");
 let raw=rows[key][d-1];
 if(raw==="DM choice"){
  const choices=[...new Set(rows[key].slice(0,19))];
  raw=await choose(key,choices);
  if(!choices.includes(raw))throw Error("Selection cancelled.");
 }
 return {key,d,name:raw.replace(/^!/,""),cursed:raw.startsWith("!")};
}
async function scroll(spec,roll){
 const [count,min,max]=spec.slice(1).split(/[:-]/).map(Number);
 const school=await roll("1d100")<=70?"wizard":"priest";
 const cap=school==="wizard"?max:max===8?6:Math.min(7,max);
 const contents=[];
 for(let i=0;i<count;i++){
  const level=min-1+await roll("1d"+(cap-min+1)),list=spells[school][level-1];
  contents.push("L"+level+" "+list[await roll("1d"+list.length)-1].replace(/^!/,""));
 }
 return {name:(school==="wizard"?"Wizard":"Priest")+" scroll - "+contents.join(", "),charges:count};
}
const basesA=["Flight arrow","Flight arrow","Hand or throwing axe","Hand or throwing axe","Long bow","Long bow","Light crossbow","Light crossbow","Light crossbow",...Array(7).fill("Dagger or dirk"),"Dart","Warhammer","Warhammer"];
const basesB=["Knife","Javelin","Javelin","Knife","Knife","Footman's mace","Footman's mace","Net","Net","Quarterstaff","Quarterstaff","Scimitar","Sling","Sling","Spear","Trident","Trident","Trident","Trident"];
const signed=n=>n>0?"+"+n:String(n);
export const adjustment=(d,standard)=>d<=2?-1:standard?(d<=10?1:d<=14?2:d<=17?3:d<=19?4:5):(d<=14?1:d<=19?2:3);
async function gear(id,row,roll,choose,fixed){
 const armor=id===105;
 let charges=0;
 let [base,dice]=row.name.split(":"),name,bonus=0,cursed=false;
 if(base==="Special"){
  const special=fixed??await draw(armor?107:110,roll,choose);
  name=special.name;cursed=special.cursed;
  const index=rows[special.key].findIndex(x=>x.replace(/^!/,"")===name);
  if(armor){
   base=index>=16?(index<18?"Body shield":"Medium shield"):index===8?"Chain mail":"Plate mail";
  }else{
   base=special.key==="110a"?basesA[index]:special.key==="110b"?basesB[index]:name.startsWith("Short")?"Short sword":"Long sword";
  }
  bonus=Number(name.match(/[+-]\d/)?.[0]??0);
  if(armor){
   if(index===0||index===6)bonus=1;
   if(index===2||index===4){
    base=rows[105].filter(t=>t!=="Special"&&!t.includes("shield"))[await roll("1d16")-1];
    bonus=adjustment(index===2?2+await roll("1d18"):await roll("1d20"),true);
   }
   if(index===10){bonus=5;charges=20}
   if(index===12){bonus=1;charges=await roll("2d2")}
   if(index===14)bonus=-1-await roll("1d3");
  }
 }else{
  bonus=adjustment(await roll("1d20"),armor||base==="Long sword");
  name=base+" "+signed(bonus);cursed=bonus<0;
 }
 const source=catalog.find(i=>i.name===base);
 const item=source?structuredClone(source):{name:base,type:"equipment",system:{weight:1}};
 item.name=name;
 const s=item.system;
 Object.assign(s,{quantity:dice?await roll(dice):1,price:0,charges,chargeMax:charges,magicBonus:bonus,cursed:cursed&&!dice,power:name,notes:"DMG "+(row.name==="Special"?(armor?107:110):(armor?106:109))+". GM resolves conditional powers."});
 if(armor){
  s.magicArmor=true;
  s.armorValue+=s.shield?bonus:-bonus;
  if(name==="Elven Chain Mail")s.category="Elven chain";
 }
 return {item,alias:base};
}
export async function enchanted(n,roll,choose=async(k,options)=>options[0]){
 if(!Number.isInteger(n)||n<1||n>100)throw Error("Choose a magic category.");
 const [,id,label]=groups.find(([max])=>n<=max);
 const row=await draw(id,roll,choose);
 const result=await buildMagic(id,label,row,roll,choose);
 const img=itemArt(result.item.name);
 if(img)result.item.img=img;
 return result;
}
export async function buildMagic(id,label,row,roll,choose,special){
 if(id===105||id===108)return gear(id,row,roll,choose,special);
 let {name,cursed}=row;
 let charges=0,max=0;
 if(id===89){
  if(!/^(Oil|Philter|Elixir) of /.test(name))name="Potion of "+name;
  charges=name==="Potion of Invisibility"?8:name==="Potion of Water Breathing"?(await roll("1d100")<=75?2:4):1;
 }else if(id===90){
  if(name.startsWith("#"))({name,charges}=await scroll(name,roll));
  else if(name!=="Map"){if(!cursed)name="Scroll of Protection from "+name;charges=1}
 }else if(id>=91&&id<=94){
  name=["Ring","Rod","Staff","Wand"][id-91]+" of "+name;
  if(id===92){max=50;charges=40+await roll("1d10")}
  if(id===93){max=25;charges=19+await roll("1d6")}
  if(id===94){max=100;charges=80+await roll("1d20")}
  if(name==="Rod of Cancellation")max=charges=1;
  if(name==="Ring of Three Wishes")charges=3;
  if(name==="Ring of Multiple Wishes")charges=await roll("2d4");
 }
 name=await variant(name,roll);
 const alias="Unidentified "+(["potion","scroll","ring","rod","staff","wand"][id-89]??"item");
 return {alias,item:{name,type:"equipment",system:{price:0,quantity:1,weight:0.1,power:name,cursed,charges,chargeMax:max||charges,chargeCost:1,
 notes:"DMG "+row.key+" / "+label+". GM resolves powers. Adjust the cost before spending multiple charges."}}};
}

export const seventhChoices={
 "Delayed Blast Fireball":["Immediate","1","2","3","4","5"],
 Symbol:["Hopelessness","Pain","Persuasion"],
 Regenerate:["Member present","Member absent"],
 Sunray:["Direct","Direct with infravision","Nearby undead"]
};
export function installSeventh(add){
 const w=(...args)=>add("wizard",...args),p=(...args)=>add("priest",...args);
 const save={save:"negate"},record={mode:"record"};
 w("Banishment","many","GM checks plane, named creatures, components and banishment.",0,0,{...record,...save});
 w("Bigby's Grasping Hand","self","GM places the hand, checks grasp and tracks its HP.",0,1,{time:7});
 w("Charm Plants","many","GM verifies intelligent plant targets and resolves commands.",0,0,save);
 w("Control Undead","many","Choose nearest first. GM issues commands within hearing range.",0,1,{...save,durationDie:"3d4"});
 w("Delayed Blast Fireball","many","Choose immediate or delayed explosion. Save for half.",0,0,{mode:"damage",damageType:"fire",value:"@leveld6+@level",cap:10,save:"half",shared:true});
 w("Drawmij's Instant Summons","self","GM checks the marked item, possession and planar distance.",0,0,record);
 w("Duo-Dimension","self","GM checks facing, concealment and damage from the exposed side.",3,1);
 w("Finger of Death","single","Death without ordinary revival. Successful save still causes 2d8+1 damage.",0,0,save);
 w("Forcecage","self","GM places the cage and handles escape.",60,10);
 w("Limited Wish","self","GM resolves the request, limits and aging.",0,0,record);
 w("Mass Invisibility","many","GM checks group boundaries. Attacking ends individual invisibility.",0,0,{time:7});
 w("Mordenkainen's Magnificent Mansion","self","GM places the entrance and checks access.",0,60);
 w("Mordenkainen's Sword","self","GM resolves the sword's attacks and checks concentration.",0,1);
 w("Phase Door","self","GM tracks uses and passage through the selected wall.",0,0,record);
 w("Prismatic Spray","many","Roll rays per creature. GM resolves insanity and planar travel.",0,0,save);
 w("Reverse Gravity","many","GM moves loose objects and creatures and resolves falls.",0,1);
 w("Sequester","one","GM checks consent, suspended animation and concealment.",7,1,{unit:1440});
 w("Shadow Walk","many","GM checks linked travelers, shadows and destination.",0,60);
 w("Simulacrum","self","GM creates the duplicate and handles further enchantments.",0,0,record);
 w("Spell Turning","self","GM privately tracks capacity and resolves eligible reflections.",0,3);
 w("Statue","one","GM checks transformations, durability and exceptional risks.",0,60);
 w("Teleport Without Error","self","GM verifies destination, plane and weight and moves tokens.",0,0,record);
 w("Vanish","self","GM resolves the item's destination and recovery.",0,0,record);
 w("Vision","self","Private guidance roll. GM applies offering modifiers and reveals the result.",0,0,record);
 p("Animate Rock","self","GM animates the selected stone and resolves attacks.",0,1);
 p("Astral Spell","self","GM tracks bodies, cords and planar travel.");
 p("Changestaff","self","GM places the animated staff and tracks its return.");
 p("Chariot of Sustarre","self","GM places the chariot and checks passengers.",720);
 p("Confusion","many","Select in priority order. One extra target per two caster levels.",0,1,{...save,mod:-2,priestConfusion:true});
 p("Control Weather","self","GM checks climate and onset.",0,0,{durationDie:"4d12",durationScale:60});
 p("Creeping Doom","self","GM moves the swarm and deducts expended insects.",0,4);
 p("Earthquake","self","GM checks terrain, structures and creatures in the area.",1);
 p("Exaction","single","GM determines service, prior obligations and consequences.",1);
 p("Gate","self","GM controls the planar opening, arrival and reaction.",0,0,record);
 p("Holy Word","many","GM selects affected enemies and handles extraplanar banishment.",0,0,{time:1});
 p("Regenerate","single","GM restores missing body parts when the timer ends.");
 p("Reincarnate","single","GM checks time of death and creates the new form.",0,0,record);
 p("Succor","self","GM records the enchanted object, trigger and destination.",0,0,record);
 p("Sunray","many","First beam. GM handles subsequent beams, sunlight vulnerabilities and infravision loss.",1,0,{...save,durationDie:"1d4"});
 p("Symbol","many","GM selects viewers of the completed symbol and tracks later exposure.",0,10,save);
 p("Transmute Metal to Wood","self","GM checks eligible metal, magical items and item saves.",0,0,record);
 p("Wind Walk","many","Vapor form blocks casting. GM handles speed, weapons and physical form.",0,60);
}
export function prepareSeventh(r,targets,rank,a){
 const name=r.second,n=targets.length,hd=b=>Number(b.system.training.hd||b.system.identity.level);
 if(name==="Banishment"&&targets.reduce((sum,b)=>sum+hd(b),0)>2*rank)throw Error("Select at most twice your caster level in HD.");
 if(name==="Control Undead"&&(n>6||targets.some(b=>b.system.training.creature!=="Undead"||!(hd(b)>0))||targets.reduce((sum,b)=>sum+hd(b),0)>rank))throw Error("Select up to six undead within your HD budget.");
 if(name==="Wind Walk"&&(!targets.some(b=>b.uuid===a.uuid)||n>1+Math.min(3,Math.floor(rank/8))))throw Error("Include the caster and one companion per eight levels.");
 if(name==="Symbol"&&targets.some(b=>b.uuid===a.uuid))throw Error("Exclude the caster from the symbol.");
 if(name==="Phase Door")r.note=Math.floor(rank/2)+" uses. "+r.note;
 if(r.priestConfusion&&n>4+Math.floor(rank/2))throw Error("Too many targets for priest Confusion.");
 if(name==="Sunray"&&r.variant==="Nearby undead"&&targets.some(b=>b.system.training.creature!=="Undead"))throw Error("Select only nearby undead.");
 if(name==="Regenerate"){
  if(r.variant==="Member present")r.rounds=1;
  else {r.durationDie="1d4";r.durationScale=10}
 }
 if(name==="Delayed Blast Fireball")r.delay=Number(r.variant)||0;
}
export function prismRay(n){
 const [color,category,note]=[
  ["Red","spell","20 damage"],["Orange","spell","40 damage"],["Yellow","spell","80 damage"],
  ["Green","poison","Death. Save takes 20 poison damage."],["Blue","petrification","Petrified"],
  ["Indigo","rod","Insanity"],["Violet","spell","Planar displacement"]
 ][n-1];
 return {ray:n,category,note:color+" - "+note,...(n<=3?{mode:"damage",rolled:[20,40,80][n-1],damageType:"magic",save:"half"}:{mode:"mark",save:"negate"})};
}

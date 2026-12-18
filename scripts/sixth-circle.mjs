export const sixthChoices={
 Eyebite:["Charm","Fear","Sicken","Sleep"],
 "Otiluke's Freezing Sphere":["Cold ray","Globe of cold","Frigid globe"],
 "Fire Seeds":["Acorns","Holly berries"]
};
export function installSixth(add){
 const w=(...args)=>add("wizard",...args),p=(...args)=>add("priest",...args);
 const save={save:"negate"},record={mode:"record"};
 w("Anti-Magic Shell","self","Blocks spellcasting and incoming spells on caster. GM handles items, existing magic and other occupants.",0,10);
 w("Bigby's Forceful Hand","self","GM places the hand and checks size, resistance and displacement.",0,1);
 w("Chain Lightning","many","Choose in arc order. One fewer die per jump, save for half.",0,0,{mode:"damage",damageType:"lightning",value:"@leveld6",cap:12,save:"half"});
 w("Contingency","self","GM records the companion spell and resolves the trigger.",0,1,{unit:1440});
 w("Control Weather","self","GM checks climate and changes weather after the onset delay.",0,0,{durationDie:"4d6",durationScale:60});
 w("Death Fog","many","Acid damage 1, 2, 4, then 8 per round. Remove markers on exit or dispersal.",0,1,{durationDie:"1d4"});
 w("Death Spell","many","GM verifies planar origin and excludes lycanthropes before confirming. No ordinary revival.",0,0,record);
 w("Demi-Shadow Magic","self","GM selects the simulated attack and resolves disbelief.",0,0,record);
 w("Disintegrate","single","Living target. Failed save marks death. GM handles remains, terrain and items.",0,0,save);
 w("Enchant an Item","self","GM checks ritual, item saves, components and permanence.",0,0,record);
 w("Ensnarement","single","GM checks the planar trap, negotiation and escape.",0,0,save);
 w("Extension III","self","GM doubles eligible level 1-3 durations or extends level 4-5 by half.",0,0,record);
 w("Eyebite","single","First gaze. GM tracks subsequent gazes and special modifiers.",0,0,save);
 w("Geas","single","GM records the command, compliance and consequences.");
 w("Glassee","self","GM reveals the view through the chosen material.",0,1);
 w("Globe of Invulnerability","self","Blocks incoming level 1-4 spells. GM tracks movement and other occupants.",0,1);
 w("Guards and Wards","self","GM maps protective effects within the structure.",0,60);
 w("Invisible Stalker","self","GM records the task, summons the stalker and checks its interpretation.",0,0,record);
 w("Legend Lore","self","GM determines research time and reveals relevant lore.",0,0,record);
 w("Lower Water","self","GM changes water depth and handles water creatures.",0,5);
 w("Mass Suggestion","many","One shared request. GM checks language and reasonableness.",40,40,save);
 w("Mirage Arcana","self","GM handles terrain, disbelief and concentration.");
 w("Mislead","self","Improved invisibility. GM controls the illusory double.",0,1);
 w("Mordenkainen's Lucubration","self","GM restores an eligible level 1-5 spell used in the last day.",0,0,record);
 w("Move Earth","self","GM reshapes the terrain and checks casting time.",0,0,record);
 w("Otiluke's Freezing Sphere","many","Select the effect. For frigid globe select the caster as the marker.",0,0,{mode:"damage",damageType:"cold",value:"6d6",save:"half",shared:true});
 w("Part Water","self","GM places the passage and resolves closure.",0,5);
 w("Permanent Illusion","self","GM places the illusion and resolves disbelief.",0,0,record);
 w("Programmed Illusion","self","GM records the trigger and presentation.",0,0,record);
 w("Project Image","self","GM positions the image and checks line of sight.",0,1);
 w("Reincarnation","single","GM checks remains, rolls the new body and updates the character.",0,0,record);
 w("Repulsion","many","GM moves affected creatures away each round.");
 w("Shades","self","GM creates one species within caster HD, with 60% HP. Check disbelief.",0,1);
 w("Stone to Flesh","single","Petrified creature. System Shock determines survival.",0,0,record);
 w("Tenser's Transformation","self","Extra HP absorb damage first. Excess damage doubles. GM handles fighter attacks and weapon limits.",0,1);
 w("Transmute Water to Dust","self","GM checks water volume and elemental targets.",0,0,record);
 w("True Seeing","one","Bypasses Mirror Image and Improved Invisibility. GM reveals other hidden details.",0,1);
 w("Veil","many","GM checks the group's disguise and interaction.",0,10);
 p("Aerial Servant","self","GM places the servant and tracks the retrieval task.",0,1,{unit:1440});
 p("Animate Object","self","GM creates temporary combatants and determines attacks.",0,1);
 p("Anti-Animal Shell","self","GM enforces the animal barrier and checks forced contact.",0,10);
 p("Blade Barrier","many","Initial occupants save to avoid damage. GM applies 8d8 to subsequent crossings.",0,3,{mode:"damage",damageType:"S",value:"8d8",save:"negate",shared:true});
 p("Find the Path","one","GM provides directions and necessary actions.",0,10);
 p("Fire Seeds","self","GM tracks up to four acorns or eight berries and resolves ignition.",0,10);
 p("Forbiddance","self","GM records exclusions, password and alignment checks.",0,0,record);
 p("Heroes' Feast","many","Confirm the full uninterrupted hour. Disease cure, healing and twelve hours of protection.",720);
 p("Liveoak","self","GM designates the tree, trigger and animated form.",0,1,{unit:1440});
 p("Part Water","self","GM places the passage and checks water-based targets.",0,10);
 p("Speak With Monsters","self","GM voices monsters and resolves reactions.",0,2);
 p("Stone Tell","self","GM gives information from the stones.",10);
 p("Transmute Water to Dust","self","GM checks water volume and elemental targets.",0,0,record);
 p("Transport Via Plants","self","GM verifies linked plants and moves the caster.",0,0,record);
 p("Turn Wood","self","GM moves eligible wooden objects each round.",0,1);
 p("Wall of Thorns","self","GM places the barrier and checks movement and damage.",0,10);
 p("Weather Summoning","self","GM determines weather, arrival and duration.",0,0,record);
 p("Word of Recall","self","GM checks sanctuary and carried weight before moving tokens.",0,0,record);
}
export function prepareSixth(r,targets,rank){
 const name=r.second,n=targets.length;
 if(["Mass Suggestion","Heroes' Feast"].includes(name)&&n>rank)throw Error("Select at most one creature per caster level.");
 if(name==="Chain Lightning"&&n>Math.min(12,rank))throw Error("Too many targets for the available lightning dice.");
 if(name==="Death Fog"&&targets.some(b=>!(b.system.resources.hitPoints.max>0)))throw Error("Set maximum HP on all targets.");
 if(name==="Otiluke's Freezing Sphere"){
  if(r.variant==="Cold ray"){
   if(n!==1)throw Error("Choose the first target of the ray.");
   r.value=rank+"d4+"+2*rank;r.save="negate";
  }
  if(r.variant==="Frigid globe"){
   r.mode="record";r.save="";r.note="GM freezes the selected water surface.";
  }
 }
 if(name==="Eyebite")r.note="GM tracks up to "+Math.max(1,Math.floor(rank/3))+" gazes including this one.";
 if(sixthChoices[name])r.note=r.variant+". "+r.note;
}
export function deathCost(b){
 const t=b.system.training,hd=Number(t.hd||b.system.identity.level),bonus=t.hd?Number(t.hdBonus||0):0;
 if(!(hd>0))throw Error("Set HD or level before Death Spell.");
 if(["Undead","Lycanthrope","Extraplanar"].includes(t.creature)||hd>8||hd===8&&bonus>3)return 0;
 if(hd<2)return 1;
 if(hd<4||hd===4&&bonus<=0)return 2;
 return hd<6||hd===6&&bonus<=3?10:20;
}
export function deathPlan(targets){
 const rows=targets.map(b=>({b,cost:deathCost(b)})).filter(r=>r.cost).sort((a,b)=>a.cost-b.cost);
 const mixed=new Set(rows.map(r=>r.cost)).size>1;
 const formula=mixed?"4d20":({1:"4d20",2:"2d20",10:"2d4",20:"1d4"})[rows[0]?.cost];
 return {formula,select(total){
  if(!mixed)return rows.slice(0,total).map(r=>r.b);
  const selected=[];
  for(const {b,cost} of rows){
   if(total<cost/2)break;
   selected.push(b);total-=cost;
  }
  return selected;
 }};
}

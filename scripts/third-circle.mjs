// Third-level defaults use the same target, save and duration pipeline as level two.
export function installThird(add){
 const w=(...args)=>add("wizard",...args),p=(...args)=>add("priest",...args);
 const record={mode:"record"},hold={mode:"condition",condition:"paralyzed",save:"negate"};
 w("Blink","self","GM rolls blink timing and moves the token each round.",0,1);
 w("Clairaudience","self","GM describes sounds at the chosen location.",0,1);
 w("Clairvoyance","self","GM describes the remote view.",0,1);
 w("Delude","self","GM handles the borrowed alignment aura.",0,10);
 w("Explosive Runes","self","GM records the trapped text and resolves 6d4+6 on triggering.",0,0,record);
 w("Feign Death","one","Willing recipient. GM handles suspended effects and awakening.",60,10);
 w("Flame Arrow","self","GM resolves ammunition or ranged bolts and their fire damage.",1);
 w("Gust of Wind","self","GM resolves movement and extinguishes exposed flames.",1);
 w("Hold Undead","many","Choose undead in priority order. GM checks mindless exceptions.",0,1,{...hold,durationDie:"1d4"});
 w("Illusionary Script","self","GM records readers and resolves the suggestion on unauthorized reading.",0,1,{unit:1440});
 w("Invisibility, 10' Radius","many","Include the caster. GM ends invisibility on leaving the group or attacking.");
 w("Item","self","GM tracks the shrunken object and restoration.",0,240);
 w("Leomund's Tiny Hut","self","GM places the shelter and checks occupants.",240,60);
 w("Melf's Minute Meteors","self","GM tracks one meteor per level, attacks and expenditure.");
 w("Non-Detection","one","GM checks attempts to locate the recipient magically.",0,60);
 w("Phantom Steed","self","GM places the mount and applies terrain limits.",0,60);
 w("Protection From Evil, 10' Radius","many","Include the caster. GM checks who remains inside the aura.",0,2);
 w("Secret Page","self","GM records the hidden text and its key.",0,0,record);
 w("Sepia Snake Sigil","self","GM tracks the text, trigger and suspended reader.",0,0,record);
 w("Spectral Force","self","GM handles disbelief and ends the illusion three rounds after concentration.");
 w("Suggestion","single","GM validates the request and ends the charm when completed.",60,60,{save:"negate"});
 w("Tongues","self","GM resolves spoken languages.",0,1);
 w("Vampiric Touch","touch","Confirm a hit. Excess drained HP last one hour.");
 w("Water Breathing","many","Duration shared equally among touched creatures.",0,60,{durationDie:"1d4",durationScale:60,divide:true});
 w("Wind Wall","self","GM checks missiles and flying creatures crossing the wall.",0,1);
 w("Wraithform","self","GM handles passage, weapon immunity and action limits.",0,2);
 p("Call Lightning","many","One bolt, save for half. GM checks storm and tracks later bolts, one per turn.",0,0,{mode:"damage",damageType:"lightning",save:"half",shared:true,value:"@leveld8"});
 p("Continual Light","self","GM places permanent daylight in a 60 ft radius and resolves hostile targeting.",0,0,record);
 p("Create Food & Water","self","GM distributes provisions, food spoils after one day.",0,0,record);
 p("Feign Death","one","Willing recipient. GM handles suspended effects and awakening.",10,1);
 p("Flame Walk","many","Normal fires ignored. Magical fire saves +2 and damage halved.",1,1);
 p("Glyph of Warding","self","GM records the trigger, ward and save. Typical elemental damage is 1d4 per level.",0,0,record);
 p("Hold Animal","many","GM verifies normal or giant animal targets.",0,2,hold);
 p("Locate Object","self","GM supplies direction to the object.",480);
 p("Magical Vestment","self","Use the better armor. Remove if unconscious.",0,5);
 p("Meld Into Stone","self","GM checks stone volume and resolves early expulsion.",8,0,{durationDie:"1d8"});
 p("Negative Plane Protection","one","GM resolves the first drain attempt and removes this ward.",0,10);
 p("Plant Growth","self","GM marks the changed terrain or harvest.",0,0,record);
 p("Protection From Fire","one","Normal fires ignored. Ally gains +4 on fire saves and half fire damage.",0,10);
 p("Pyrotechnics","many","Fireworks mode. GM verifies a flame source.",1,0,{save:"negate",durationDie:"1d4",mode:"condition",condition:"blind"});
 p("Snare","self","GM places the trap and resolves its trigger.",0,0,record);
 p("Speak With Dead","self","GM checks age of remains, questions and refusal.",0,0,record);
 p("Spike Growth","self","GM applies 2d4 per 10 ft crossed and checks for movement loss.",0,10,{durationDie:"3d4",durationScale:10});
 p("Starshine","self","GM places starlight in the chosen area.",0,10);
 p("Stone Shape","self","GM resolves the new shape and fine detail.",0,0,record);
 p("Tree","self","GM handles concealment and early dismissal.",60,10);
 p("Water Breathing","many","Duration shared equally among touched creatures.",0,60,{divide:true});
 p("Water Walk","many","GM handles surface movement.",10,10);
}

export const fireProtection=a=>a?.effects?.find(e=>e.active&&!e.duration?.expired&&e.getFlag?.("adnd2e-native","kind")==="Protection From Fire");
export function fireBonus(a){
 const ward=fireProtection(a);
 if(ward)return ward.getFlag("adnd2e-native","firePool")?0:4;
 return a?.effects?.some(e=>e.active&&!e.duration?.expired&&e.getFlag?.("adnd2e-native","kind")==="Flame Walk")?2:0;
}

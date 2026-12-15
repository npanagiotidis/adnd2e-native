// Nine entries per row, severity 4 through 12. Prefix ? checks armor, # shield, @ helm.
// m2 half speed, m3 third, m4 quarter, m6 two thirds. ! internal bleeding.
const charts={
BH:[
"fall knee.hit,fall,m2 foot.broken,m2 ?armor/leg.injured,m4 hip.broken,b1,m0 ?armor/leg.broken,m0 knee.shattered,m0,a2 hip.shattered,b1,x leg.shattered,x,b2",
"s6 hit,s1,m2 ?armor,s6/s6,triple injured,m2,a2 injured,!1,m2,a2 armor,injured,b1,m2,a2 injured,x,!1 crushed,x,!2 crushed,zero,!3",
"fall,s4 hit,s1,m2 shield,hit,m2 armor,hit,m2,a2 injured,!1,x ribs.broken,!1,m2,a2 ribs.broken,!2,x crushed,zero,b3 crushed,dead",
"hand.hit,drop hit,swap hand.broken,hand ?armor/arm.broken shield,broken,s1 drop,broken,s4 shoulder.injured,a0,b1 shattered,m2,a0,b1 shoulder.shattered,x,b2",
"s6 @hit,helmout,s1/hit,s1,a2 hit,a2 helm,face.injured,s6,m2,a4 skull.broken,helm,zero,h4 face.crushed,b1,x,cha injured,d6,mind skull.crushed,zero,b2,half skull.crushed,dead"],
BA:[
"fall knee.hit,m6 foot.broken,m6 injured,m6,a2 hip.broken,b1,m0,a2,crash broken,m6,b1,land knee.shattered,m3,a2 joint.shattered,b1,x,crash shattered,x,b2",
"s6 hit,s1,m6 hit,s6,m6 injured,m6,a2 spine.broken,m0,a4 injured,b1,m6,a2 injured,x,!1 spine.crushed,x,!2 crushed,zero,!3",
"fall,s4 hit,s1,m2 hit,s6,m2 spine.hit,m2,a2 injured,!1,x ribs.broken,!1,m2,a2 ribs.broken,!2,x spine.crushed,zero,b3 crushed,dead",
"- - tip.hit,tail2 injured,retreat,tail injured,retreat,tail broken,tail,swim2 broken,tail,swim2 crushed,s3,tail,swim0 crushed,m2,a2,b1,swim0",
"s6 snout.hit,flee hit,a2 jaw.injured,s6,m6,a4 skull.broken,zero,h4 face.crushed,b1,m3,bite,a4 injured,h24,m2,a4,months skull.crushed,zero,b2,half skull.crushed,dead"],
BM:[
"fall knee.hit,m6,l2 foot.broken,m6,l4 injured,m6,a2 hip.broken,b1,m3,limb,crash broken,m6,b1,land knee.shattered,m3,a2 joint.shattered,b1,m3,a4,crash shattered,m0,a4,b2",
"s4 hit,s1,m6 hit,s6,m6 injured,m6,a2 spine.injured,m3,a4 injured,s3,b1,m3,a2 injured,x,!1 spine.crushed,x,!2 crushed,zero,!3",
"fall,s4 hit,s1,m6 hit,s6,m6 spine.hit,m2,a2 injured,!1,m4,a4 ribs.broken,!1,m2,a2 ribs.broken,!2,x spine.crushed,zero,b3 crushed,dead",
"- - tip.hit,tail2 injured,tail injured,tail broken,tail,swim2 broken,tail,swim2 crushed,s3,tail,swimStop,a4 crushed,m2,a2,b1,swim0",
"s4 jaw.hit,bite2 hit,s1,a2 jaw.injured,s4,m6,bite skull.broken,quarter,t20 face.crushed,b1,m3,bite,a4 injured,t10,m2,a4,days skull.crushed,zero,b2,half skull.crushed,dead"],
PH:[
"hit,b1 hit,b1,m2 injured,b2,m2 ?armor/injured,m2,b2 knee.shattered,b2,m0,a4 ?armor,hit,b1,m2/knee.severed,b3,x hip.shattered,x,b3 severed,b3,x thigh.severed,x,zero,b3",
"grazed,b1 hit,s1,m2,b1 ?armor/s6,b2,m2 injured,b2,m2,a2 injured,b3,m2,a4 ?armor,injured,b1,m2,a2/zero,b2 injured,x,b3 injured,zero,b3 destroyed,dead",
"grazed,b1 hit,s1,m2,b1 shield,hit,m2,b1 ?armor,hit,m2,a2/injured,x,b3 injured,b2,m2,a4 #shield,hit,a2/injured,b3,x injured,b3,x destroyed,zero,b3 destroyed,dead",
"#-/hand.hit,drop,b1 hit,swap,b1 hand.injured,hand,b1 ?armor,hit,b1/injured,b2 hand.severed,s1,b2,drop ?armor,broken/severed,s6,b2 shoulder.injured,a0,b2 severed,b3,m2 severed,x,b3",
"grazed,s3,b1 @hit,helmout,s1/hit,s1,a2,b1 hit,b1,blind helm,face.injured,s6,b1,m2,a4 skull.broken,helm,zero,b2 throat.injured,b3 skull.destroyed,zero,b3,half throat.destroyed,dead severed,dead"],
PA:[
"hit,b1 knee.hit,m6,b1 injured,b2,m6 foot.injured,m6,b1,l2 hip.injured,b2,m3,a2,crash severed,m3,b2,plunge knee.destroyed,b2,m3,a2 joint.destroyed,b3,x,crash severed,x,b3",
"grazed,b1 hit,s1,m6,b1 hit,s6,m6,b1 injured,m3,b1,a2 spine.injured,m0,b1,a4 injured,b2,m3,a2 injured,x,b2 spine.destroyed,x,b2,paralyzed destroyed,zero,b3",
"grazed,b1 hit,s1,m6,b1 hit,s6,b1 spine.hit,b2,m6,a2 injured,b3,x ribs.broken,b2,m3,a4 ribs.broken,b3,x spine.destroyed,zero,b3 destroyed,dead",
"- - tip.hit,tail2,b1 injured,b1,retreat,tail injured,b1,retreat,tail tip.severed,b2,tail,swim6 tip.severed,b2,tail,swim6 severed,s3,tail,b2,swim0 severed,s3,tail,b2,m2,a2,swim0",
"grazed,s1,b1 snout.hit,b1,flee hit,b1,a2 throat.injured,b2,m6,a4 skull.broken,zero,b2 face.destroyed,b2,m3,bite,a4 injured,zero,b3,m3,a4,months throat.destroyed,b3 severed,dead"],
PM:[
"grazed,b1 knee.hit,m6,b1 hit,b1,m6 foot.injured,m6,b1,l2 hip.injured,b2,m3,crash severed,m3,b2,plunge knee.destroyed,b2,m3,l2 joint.destroyed,b2,m0,a4,crash severed,x,b3",
"grazed,b1 hit,s1,b1 hit,s3,m6,b1 injured,m2,b1,a2 spine.injured,m3,b1,a4 injured,b2,m3,a2 injured,m3,a4,b2 spine.injured,x,b2,s6 destroyed,zero,b3",
"grazed,b1 hit,s1,b1 hit,s3,b1 spine.hit,b1,m6,a2 injured,b2,m3,a4 ribs.injured,b2,m3,a4 ribs.broken,b3,m3,a0 spine.broken,b2,x destroyed,dead",
"- - tip.hit,tail2,b1 injured,b1,a2,tail injured,b1,a2,tail severed,b2,tail,swim3 severed,b2,tail,swim3 severed,s1,tail,b2,swimPenalty severed,s1,tail,b2,m2,a2,swim0",
"grazed,b1 snout.hit,b1,flee1 hit,b1,a2 throat.injured,b2,m6,a2 skull.injured,m6,b2,a2 face.injured,b2,m3,bite,a2 injured,zero,b2,m3,a4,weeks throat.destroyed,b3 severed,dead"],
SH:[
"grazed,fall hit,b1 injured,b1,m6 ?armor/injured,m2,b2 knee.broken,b1,m3,a4 ?armor,hit,b1,m6/broken,b2,m3,a4 hip.broken,x,b2 broken,b3,x destroyed,x,b3",
"grazed,b1 hit,s1,m6,b1 ?armor/s4,b1,m6 injured,b2,m2,a2 injured,b3,m2,a4 ?armor,injured,b1,m2,a2/zero,b2 injured,m3,a0,b3 injured,zero,b3 destroyed,dead",
"grazed,b1 hit,m6,b1 shield,hit,m6,b1 ?armor,hit,m6,a2/injured,x,b3 injured,b2,m2,a4 #shield,hit,a2/ribs.broken,b3,x ribs.broken,b3,x destroyed,zero,b3 destroyed,dead",
"#-/hand.hit,drop,b1 hit,swap,b1 hand.injured,hand ?armor,hit,b1/injured,b1 broken,s1,b1,drop ?armor,injured,hand/broken,s6,b2 shoulder.injured,a0,b2 destroyed,b2,m6 destroyed,x,b2",
"grazed,s3,b1 @hit,helmout,s1/hit,s1,a2,b1 @s1/eye.injured,a4 helm,face.injured,s6,b1,m6,a4 skull.broken,helm,zero,b2 throat.injured,b3 skull.broken,zero,b2,half throat.destroyed,dead destroyed,dead"],
SA:[
"hit,b1 knee.hit,m6,b1 injured,b1,m6 foot.injured,b1,l2 hip.injured,b1,m6,a2,crash broken,m3,b1,crash knee.broken,b1,m3,a2 joint.destroyed,b2,x,crash destroyed,x,b2",
"grazed,b1 hit,s1,m6,b1 hit,s4,m6,b1 injured,m6,b2,a2 spine.injured,m3,b1,a4 injured,b2,m3,a2 injured,x,b2 spine.broken,x,b2,paralyzed destroyed,zero,b2",
"grazed,b1 hit,s1,m6,b1 hit,s4,b1 spine.hit,b1,m6,a2 injured,s1,b2 ribs.broken,b1,m3,a4 ribs.broken,b2,x spine.destroyed,zero,b2 destroyed,dead",
"- - tip.hit,tail2,b1 injured,b1,retreat,tail injured,b1,retreat,tail injured,b1,tail,swim2 injured,b1,tail,swim2 destroyed,s3,tail,b2,swim0 destroyed,s2,tail,b2,m2,a2,swim0",
"grazed,s1,b1 snout.hit,b1,flee eye.injured,s3,a2 throat.injured,b2,m6,a4 skull.broken,zero,b2 face.destroyed,b1,m3,bite,a4 injured,zero,b2,m3,a4,months throat.destroyed,b3 severed,dead"],
SM:[
"grazed,b1 knee.hit,m6 hit,b1,m6 foot.injured,b1,l2 hip.injured,b1,m3,crash broken,m3,b1,crash knee.destroyed,b2,m3,l2 joint.destroyed,b2,m0,a4,crash destroyed,x,b2",
"grazed,b1 hit,s1,b1 hit,s3,m6,b1 injured,m6,b1,a2 spine.injured,m3,b1,a4 injured,b2,m3,a2 injured,m3,a4,b2 spine.injured,x,b2,s6 destroyed,zero,b2",
"grazed,b1 hit,s1,b1 hit,s3,b1 spine.hit,b1,m6,a2 injured,b1,m3,a4 ribs.injured,b2,m3,a4 ribs.broken,b2,m3,a0 spine.broken,b2,x destroyed,dead",
"- - tip.hit,tail2,b1 injured,b1,a2,tail injured,b1,a2,tail injured,b1,tail,swim3 injured,b1,tail,swim3 destroyed,s1,tail,b2,swimPenalty destroyed,s3,tail,b2,m2,a2,swim0",
"grazed,b1 snout.hit,b1,flee1 eye.injured,s1,a2 throat.injured,b2,m6,a2 skull.injured,m6,b2,a2 face.injured,b2,m3,bite,a2 injured,zero,b2,m3,a4,weeks throat.destroyed,b3 destroyed,dead"]
};

const notes={
 armor:"Check armor damage",shield:"Check shield damage",helm:"Check helmet damage",helmout:"Remove helmet",
 cha:"Permanent CHA -2",mind:"Permanent INT, WIS and CHA -1 each",half:"Halve INT, WIS and CHA permanently",
 tail2:"Drop tail-held items and apply -2 to tail attacks",tail:"No tail attacks",bite:"No bite attacks",bite2:"Bite -2",
 l2:"Affected limb attacks -2",l4:"Affected limb attacks -4",limb:"No attacks with injured limb",
 crash:"Wing hit forces crash landing",land:"Wing hit forces landing",plunge:"Wing hit causes uncontrolled fall",
 retreat:"Animal saves vs death or retreats",flee:"Save vs death or retreat for 1d10 rounds",flee1:"Save vs death or retreat for one round",
 months:"Penalties last 1d3 months",weeks:"Penalties last 1d3 weeks",days:"Penalties last 3d6 days",
 swimPenalty:"Tail propulsion limits speed to 1/3 and attacks to -4",swimStop:"Tail propulsion disabled",
 swim0:"If tail-propelled, no movement or attacks",swim2:"If tail-propelled, half speed",swim6:"If tail-propelled, speed 2/3",swim3:"If tail-propelled, speed 1/3"
};
const speeds={m0:0,m2:1/2,m3:1/3,m4:1/4,m6:2/3};
const durations={h4:["1d4",60],h24:["2d4",60],d6:["1d6",1440],t10:["1d10",10],t20:["2d10",10]};
const kinds={B:"Bludgeoning",P:"Piercing",S:"Slashing"};
export const bodies=["Auto","Humanoid","Animal","Monster","Animal (serpentine)","Monster (serpentine)"];
export function anatomy(a){
 const {criticalBody,creature}=a.system.training;
 if(bodies.slice(1).includes(criticalBody))return criticalBody;
 if(a.type==="character"||/^(Orc|Half-Orc|Goblin|Hobgoblin|Kobold|Gnoll|Bugbear|Ogre|Troll|Ogre mage|Giant|Titan|Dwarf|Gnome|Humanoid)$/.test(creature))return "Humanoid";
 return /^(Mammal|Bird|Reptile|Animal)$/.test(creature)?"Animal":"Monster";
}
export function lookup(body,kind,loc,severity,gear={}){
 const human=body==="Humanoid",key=String(kind).trim().toUpperCase().split("/")[0];
 const code=Object.keys(kinds).find(k=>key===k||kinds[k].toUpperCase()===key);
 if(!code||!bodies.slice(1).includes(body)||!Number.isInteger(loc)||loc<1||loc>10||!Number.isInteger(severity)||severity<1)return null;
 const n=loc<=5&&body.includes("serpentine")?5:loc;
 const group=(human?[0,0,0,0,1,2,2,3,3,4]:[0,0,0,0,3,1,1,2,2,4])[n-1];
 const place=(human?["Right leg","Right leg","Left leg","Left leg","Abdomen","Torso","Torso","Right arm","Left arm","Head"]:
 ["Right forelimb or wing","Left forelimb or wing","Right hind leg","Left hind leg","Tail","Abdomen","Abdomen","Torso","Torso","Head"])[n-1];
 let entry=severity<4?"-":charts[code+body[0]][group].split(" ")[Math.min(severity,12)-4];
 const slot=({"?":"armor","#":"shield","@":"helm"})[entry[0]];
 if(slot)entry=entry.slice(1).split("/")[gear[slot]?0:1];
 const result={body,kind:kinds[code],loc,severity,place,details:[],gm:[],bleed:0};
 for(let token of entry.split(",")){
  if(token==="-")continue;
  if(token==="hand")token=gear.shield?"drop":"a2";
  if(token==="swap")token=gear.shield?"shield":"drop";
  if(token==="drop"&&gear.shield){result.gm.push("Drop shield");continue}
  if(token==="shield"&&!gear.hasShield||token==="helm"&&!gear.helm||token==="armor"&&!gear.armor)continue;
  if(notes[token])result.gm.push(notes[token]);
  else if(token in speeds)result.move=speeds[token];
  else if(token==="x"){result.move=0;result.noAttack=true}
  else if(token==="a0")result.noAttack=true;
  else if(/^a[24]$/.test(token))result.penalty=-Number(token[1]);
  else if(/^[b!][123]$/.test(token)){result.bleed=Number(token[1]);result.internal=token[0]==="!"}
  else if(/^s[12346]$/.test(token))result.stun=Number(token[1]);
  else if(durations[token])result.out=durations[token];
  else if(["zero","dead","fall","blind","paralyzed","quarter","drop","triple"].includes(token))result[token]=true;
  else result.details.push(token.replaceAll("."," "));
 }
 return result;
}
export function injuryFor(a,plan,loc,severity,worn){
 const shield=worn(a,"shield");
 return lookup(anatomy(a),plan.kind,loc,severity,{armor:!!worn(a,"armor"),hasShield:!!shield,shield:!!shield&&loc===9,
  helm:a.items.some(i=>i.system.equipped&&!i.system.ground&&/\bhelm(et)?\b/i.test(i.name))});
}
export function caption(r){
 return "Critical injury - "+r.kind+" / "+r.body+" - "+r.place+" ("+r.loc+"), severity "+r.severity;
}
export function preview(r){
 const parts=[...r.details];
 if(r.bleed)parts.push(["","Minor","Major","Severe"][r.bleed]+(r.internal?" internal":"")+" bleeding");
 if(r.noAttack)parts.push("No attacks or casting");
 if(r.move!=null)parts.push(r.move?"Movement "+({0.5:"1/2",0.25:"1/4",[1/3]:"1/3",[2/3]:"2/3"})[r.move]:"No movement");
 if(r.penalty)parts.push("Attack "+r.penalty);
 if(r.stun)parts.push("Stunned "+(r.stun===1?"1":"1d"+r.stun)+" round(s)");
 if(r.out)parts.push("Unconscious");
 if(r.blind)parts.push("Blind 2d4 rounds");
 if(r.paralyzed)parts.push("Paralyzed");
 if(r.dead)parts.push("Death");
 if(r.zero||r.quarter)parts.push(r.zero?"HP to 0":"HP to 1/4 maximum");
 if(r.drop)parts.push("Drop weapon");
 if(r.fall)parts.push("Prone");
 if(r.triple)parts.push("Triple dice if unarmored");
 return parts.concat(r.gm).join(" / ");
}

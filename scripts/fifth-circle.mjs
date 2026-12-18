import {classGroup} from "./core.mjs";

const teleportBands={"Very familiar":[3,99],"Studied carefully":[5,98],"Seen casually":[9,96],"Viewed once":[17,92],"Never seen":[33,84]};
const materials={"Vegetable matter":120,"Stone or crystal":60,"Precious metals":20,Gems:10,Mithral:2};
export const fifthChoices={
 Teleport:Object.keys(teleportBands),"Major Creation":Object.keys(materials),
 Rainbow:["Bow","Bridge"],"Plane Shift":["Willing group","Unwilling target"],
 "Distance Distortion":["Double","Halve"],Telekinesis:["Sustained","Thrust"]
};
export function arrival(mode,roll){
 const [first,last]=teleportBands[mode];
 if(roll<first)return "High by "+10*(first-roll)+" ft. GM resolves the fall.";
 if(roll>last)return "Low. GM checks for solid matter before resolving any death.";
 return "On target.";
}
export function installFifth(add){
 const w=(...args)=>add("wizard",...args),p=(...args)=>add("priest",...args);
 const save={save:"negate"},record={mode:"record"};
 w("Advanced Illusion","self","GM presents the illusion and checks disbelief.",0,1);
 w("Airy Water","many","Mark occupants. GM removes protection on leaving the bubble.",0,10);
 w("Animal Growth","many","Double physical weapon damage. GM adjusts animal HD, size and attacks.",0,1);
 w("Avoidance","self","GM records the repelling object and handles contact.",0,0,record);
 w("Bigby's Interposing Hand","self","GM places the hand, tracks its HP and applies cover against the chosen foe.",0,1);
 w("Chaos","many","Choose in priority order. Eligible creatures save. Behavior rolls each round.",0,1,{...save,mod:-2});
 w("Cloudkill","many","Lethal poison at low HD. Mark only creatures still exposed. GM removes markers on exit.",0,1,{...save,category:"poison"});
 w("Contact Other Plane","self","GM checks plane, sanity, knowledge and reliability.",0,0,record);
 w("Demi-Shadow Monsters","self","GM creates shadow creatures and resolves disbelief.",0,1);
 w("Dismissal","single","Unwilling extraplanar target. GM checks origin and return destination.",0,0,{...record,...save});
 w("Distance Distortion","self","GM applies the distance factor within the enclosed area.",0,20);
 w("Domination","single","GM checks person eligibility, commands and subsequent resistance.",0,0,{...save,mod:-2});
 w("Dream","self","GM delivers the message during sleep and tracks the trance.",0,0,record);
 w("Extension II","self","GM extends the previous eligible level 1-4 spell by half.",0,0,record);
 w("Fabricate","self","GM checks materials, volume, workmanship and casting time.",0,0,record);
 w("False Vision","self","GM supplies false information to remote observers.",0,1,{durationDie:"1d4"});
 w("Feeblemind","single","GM verifies magical ability. Blocks casting until Heal or equivalent relief.",0,0,save);
 w("Leomund's Lamentable Belaborment","many","GM checks language and resolves further stages of the conversation.",0,0,save);
 w("Leomund's Secret Chest","self","GM tracks the chest and checks loss after 60 days.",60,0,{unit:1440});
 w("Magic Jar","self","GM tracks the receptacle, possession attempts and return to the body.");
 w("Major Creation","self","GM creates an object of the chosen material.",0,0);
 w("Mordenkainen's Faithful Hound","self","GM places the guardian. On activation switch to one round per level.",60,30);
 w("Passwall","self","GM places the opening and resolves closure.",60,10);
 w("Seeming","many","One person per two levels. GM checks disguises and interactions.",720);
 w("Sending","self","GM delivers up to 25 words and handles the reply.",0,0,record);
 w("Shadow Door","self","Invisible until expiry or attack. GM presents the false doorway.",0,1);
 w("Shadow Magic","self","GM selects the simulated attack and resolves disbelief.",0,0,record);
 w("Stone Shape","self","GM resolves shape and fine detail.",0,0,record);
 w("Telekinesis","single","GM moves the target or resolves impact.",0,0,save);
 w("Teleport","self","Roll arrival by familiarity. GM verifies destination and moves tokens.",0,0,record);
 w("Transmute Rock to Mud","self","GM marks altered terrain and checks sinking.",0,0,record);
 w("Wall of Force","self","GM places the barrier and checks passage.",10,1);
 w("Wall of Iron","self","GM places the permanent wall and checks support.",0,0,record);
 w("Wall of Stone","self","GM checks anchor points and places the wall.",0,0,record);
 p("Air Walk","one","GM handles changes in elevation and wind.",60,10);
 p("Animal Growth","many","Double physical weapon damage. GM adjusts animal size, HD, HP and attacks.",0,2);
 p("Anti-Plant Shell","self","GM enforces the moving plant barrier.",0,10);
 p("Atonement","single","GM checks intent, penance and restored standing.",0,0,record);
 p("Commune","self","GM answers yes or no.",0,0,record);
 p("Commune With Nature","self","GM supplies facts about the local environment.",0,0,record);
 p("Control Winds","self","GM adjusts local wind strength and movement.",0,10);
 p("Dispel Evil","touch","Confirm a successful strike. GM checks eligibility and removes the banished creature.",0,0,{...save,...record});
 p("Insect Plague","many","One damage each round and no casting. GM checks morale and removes markers on exit.",0,2);
 p("Magic Font","self","GM provides the scrying view and tracks use of the font.",0,0,record);
 p("Moonbeam","one","Light centered on the selected token. GM handles redirection.",0,1);
 p("Pass Plant","self","GM checks tree species and moves the caster.",0,0,record);
 p("Plane Shift","many","GM checks the focus, planar restrictions and destination.",0,0,{...save,...record});
 p("Quest","single","GM tracks fulfillment and applies penalties for each day of evasion.",0,0,save);
 p("Rainbow","self","GM checks the rainbow source and resolves the chosen form.",0,1);
 p("Spike Stones","self","GM checks attacks on entry and each round, twice when running or charging.",0,10,{durationDie:"3d4",durationScale:10});
 p("Transmute Rock to Mud","self","GM marks altered terrain and checks sinking.",0,0,record);
 p("True Seeing","one","Bypasses Mirror Image and Improved Invisibility. GM reveals other hidden details.",0,1);
 p("Wall of Fire","self","GM places the wall and checks concentration, proximity and crossings.");
}
export function prepareFifth(r,targets,rank){
 const name=r.second,n=targets.length;
 if(["Animal Growth","Plane Shift"].includes(name)&&n>8)throw Error("Choose up to eight creatures.");
 if(name==="Seeming"&&n>Math.floor(rank/2))throw Error("One recipient per two caster levels.");
 if(name==="Chaos"&&n>rank+4)throw Error("Choose up to level plus four creatures.");
 if(["Cloudkill","Insect Plague"].includes(name)&&targets.some(b=>!(b.system.resources.hitPoints.max>0)))throw Error("Set maximum HP on all targets.");
 if(name==="Plane Shift"){
  if(r.variant==="Willing group")r.save="";
  else if(n!==1)throw Error("Select one unwilling target.");
 }
 if(name==="Major Creation")r.rounds=materials[r.variant]*rank;
 if(name==="Telekinesis"&&r.variant==="Sustained")r.rounds=rank;
 if(name==="Telekinesis"&&r.variant==="Thrust")r.mode="record";
 if(name==="Commune"||name==="Commune With Nature")r.note=rank+(name==="Commune"?" questions. ":" facts. ")+r.note;
 if(name==="Control Winds")r.note="Up to "+Math.floor(rank/3)+" wind categories. "+r.note;
 if(fifthChoices[name])r.note=r.variant+". "+r.note;
 if(name==="Chaos"||name==="Dismissal")r.casterRank=rank;
}
export function cloudBand(b){
 const t=b.system.training,hd=Number(t.hd||b.system.identity.level),bonus=t.hd?Number(t.hdBonus||0):0;
 if(!(hd>0))throw Error("Set HD or level before Cloudkill.");
 if(hd<4||hd===4&&bonus<1)return "lethal";
 if(hd<5||hd===5&&bonus<=1)return "penalty";
 return hd<6||hd===6&&bonus<=0?"save":"damage";
}
export function fifthTarget(rule,b,int,hd){
 const name=rule.second,id=b.system.identity,classes=id.className.split("/");
 if(name==="Dismissal")rule.mod+=hd-rule.casterRank;
 if(name==="Chaos"&&!(classes.includes("Fighter")||classes.includes("Enchanter")||int>=21||hd>rule.casterRank||
  b.type==="npc"&&int<=4&&!b.system.magic?.prepared?.length))rule.save="";
 if(name==="Feeblemind"){
  const groups=classes.map(classGroup);
  rule.mod+=groups.includes("priest")&&!groups.includes("wizard")?1:groups.length===1&&groups[0]==="wizard"&&id.race==="Human"?-4:-2;
 }
 if(name==="Cloudkill"){
  rule.band=cloudBand(b);
  if(rule.band==="penalty")rule.mod-=4;
  if(["lethal","damage"].includes(rule.band))rule.save="";
  else rule.note="Save vs. poison or die.";
 }
 return rule;
}

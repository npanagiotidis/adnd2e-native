import {intelligence,score} from "./abilities.mjs";
const ns="adnd2e-native";
const mirror="Mirror Image",skin="Stoneskin",ward="Protection From Normal Missiles";
const active=(actor,key)=>actor?.effects.find(e=>e.active&&e.getFlag(ns,"kind")===key);
const remaining=(actor,key)=>Number(active(actor,key)?.getFlag(ns,"remaining"))||0;
const report=(actor,text)=>ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:foundry.utils.escapeHTML(actor.name+" · "+text)});
export function defenseView(actor){
 return {images:remaining(actor,mirror),skins:remaining(actor,skin),ward:!!active(actor,ward),shield:!!active(actor,"Shield")};
}
export function shielded(b,rear){return !rear&&!!active(b,"Shield")}
export function physicalDefense(b,category,ac,x){
 const projectile=["Bow","Crossbow","Sling","Thrown"].includes(category)||x.projectile===true||x.enchanted===true;
 const shieldAC=category==="Thrown"?2:projectile?3:4;
 const protectedMissile=projectile&&!!active(b,ward);
 return {ac:shielded(b,x.rear)?Math.min(ac,shieldAC):ac,
   stop:protectedMissile&&!x.enchanted,reduce:protectedMissile&&!!x.enchanted};
}
export function reduction(roll){
 return roll.dice.reduce((n,die)=>n+die.results.filter(r=>r.active!==false&&!r.discarded&&r.result>1).length,0);
}
export async function castDefense(a,b,name,rank,dice,grant){
 const images=name===mirror;
 const count=Math.min(images?8:Infinity,await dice(a,"1d4 + "+Math.floor(rank/(images?3:2)),name));
 await grant(a,b,name,name+" · "+a.name,[],images?3*rank:0,"icons/svg/aura.svg",[],{remaining:count});
 return report(b,name+" · "+count+" remaining");
}
async function spend(actor,key,n){
 const effect=active(actor,key);
 if(!effect||!n)return false;
 const left=Math.max(0,remaining(actor,key)-n);
 if(left)await effect.setFlag(ns,"remaining",left);
 else await effect.delete();
 await report(actor,key+" · "+left+" remaining");
 return true;
}
export async function imageTarget(b,hit,attacker){
 if(attacker&&(active(attacker,"True Seeing")||intelligence(score(attacker,"intelligence")).illusion>=2))return false;
 const count=remaining(b,mirror);
 if(!count)return false;
 const r=await new Roll("1d"+(count+1)).evaluate();
 await r.toMessage({speaker:ChatMessage.getSpeaker({actor:b}),flavor:"Mirror Image · 1 = real target"});
 if(r.total===1)return false;
 if(hit)await spend(b,mirror,1);
 else await report(b,"Missed a duplicate");
 return true;
}
export async function intercept(b,hit,defense,attacker){
 if(!b||await imageTarget(b,hit,attacker))return true;
 const absorbed=await spend(b,skin,1);
 if(hit&&(absorbed||defense.stop))await report(b,(absorbed?skin:ward)+" · damage blocked");
 return absorbed||defense.stop;
}
export async function magicImpact(b,n){
 await spend(b,skin,n);
}

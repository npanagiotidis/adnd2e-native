import {protectedBy} from "./gear-wards.mjs";
import {potionActive} from "./potions.mjs";
import {sightRange} from "./core.mjs";
const ns="adnd2e-native";
const flag=(a,kind)=>a?.effects?.find(e=>e.active&&!e.duration?.expired&&e.getFlag?.(ns,"kind")===kind);
export function waterProfile(v={}){
 const depth=v.depth??0,light=v.waterLight??0;
 if(![depth,light].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000))throw Error("Check depth and light radius in feet.");
 return {depth,waterLight:light,salt:!!v.salt,dim:!!v.dim,night:!!v.night,murk:!!v.murk,
  aquatic:!!v.aquatic,free:!!v.free,breathing:!!v.breathing};
}
export const breathesWater=a=>!!flag(a,"Airy Water")||!!flag(a,"Water Breathing")||potionActive(a,"Water Breathing")||protectedBy(a,"water");
export function submerged(a){
 const data=flag(a,"hazard-water")?.getFlag(ns,"water")??
  (flag(a,"hazard-air")?.getFlag(ns,"exposure")?.label==="Underwater"?waterProfile():null);
 if(!data)return null;
 return {...data,breathing:!!(data.breathing||breathesWater(a)),free:!!(data.free||protectedBy(a,"free"))};
}
export function visibility(w,infra=0){
 if(w.murk)return 0;
 const daylight=Math.max(0,(w.salt?100:50)-10*Math.floor(w.depth/10));
 return Math.max(w.night?0:w.dim?daylight/2:daylight,w.waterLight/2,infra);
}
export function waterView(a){
 const w=submerged(a);
 if(!w)return null;
 const infra=sightRange(a.system.identity.race,a.system.training.stout);
 const penalty=!w.aquatic&&!w.free;
 return {...w,vision:visibility(w,infra),penalty,air:w.breathing||w.aquatic};
}
export function waterInitiative(a,melee){
 const w=submerged(a);
 return melee&&w&&!w.aquatic&&!w.free?4:0;
}
export function waterAttack(a,category,projectile,gear,kind,natural){
 const w=waterView(a);
 if(!w)return null;
 const net=projectile&&/\bnet\b/i.test(gear?.name??"");
 const bolt=projectile&&category==="Crossbow"&&gear?.system.underwater;
 if(projectile&&!net&&!bolt)throw Error("Underwater projectile unavailable. Check equipment.");
 if(!projectile&&!natural&&!w.free&&!String(kind).split("/").includes("P"))throw Error("Underwater melee requires piercing damage or Free Action.");
 const strength=a.system.abilities?.strength;
 return {hit:w.penalty?-4:0,vision:w.vision,halfRange:!!bolt,net:net?Math.max(1,(strength?.value??10)+(strength?.temporary??0)):null};
}
export function sightCheck(w,feet){
 if(!w)return;
 if(w.vision===0)throw Error("No underwater visibility.");
 if(!Number.isFinite(feet))return;
 if(feet>w.vision+0.01)throw Error("Beyond underwater visibility ("+w.vision+" ft).");
 if(w.net!=null&&feet>w.net+0.01)throw Error("Beyond underwater net range ("+w.net+" ft).");
}
const fire=new Set(["Fireball","Delayed Blast Fireball","Burning Hands","Flame Strike","Fire Storm","Produce Flame","Produce Fire","Wall of Fire","Fire Trap","Flame Arrow","Flame Blade","Fire Seeds","Fire Shield","Incendiary Cloud","Flaming Sphere","Fire Charm","Fire Gate"]);
export function waterBlock(a,name,components="",element){
 const w=submerged(a);
 if(!w)return "";
 if(fire.has(name)||element==="fire")return "Fire magic cannot ignite underwater.";
 if(name==="Call Lightning")return "Call Lightning requires open sky.";
 if(components.includes("V")&&!w.breathing&&!w.aquatic)return "Cannot speak while holding breath underwater.";
 return "";
}
export const conductive=(a,name)=>name==="Lightning Bolt"&&!!submerged(a);

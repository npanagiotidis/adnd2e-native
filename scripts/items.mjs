import {plan,findMember} from "./tactics.mjs";
import {damagePlan} from "./criticals.mjs";
import {onGround,validateStack} from "./load.mjs";
import {classLevel} from "./core.mjs";
import {trainingFor,weaponNames} from "./proficiencies.mjs";
import {physical,defense} from "./abilities.mjs";
import {reduction} from "./defenses.mjs";
const {api,sheets}=foundry.applications;
export const categories=["Melee","Bow","Crossbow","Short sword","Long sword","Sling","Thrown","Other"];
export const armors=["Leather","None","Elven chain","Padded / studded","Chain (Bard)","Heavier"];
export class GearSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2){
 static DEFAULT_OPTIONS={classes:["native-record"],position:{width:430,height:720},window:{resizable:true}};
 static PARTS={item:{template:"systems/adnd2e-native/item.hbs"}};
 async _prepareContext(opts){
  const i=this.document;
  return {...await super._prepareContext(opts),label:i.name,storage:i.type==="equipment"&&!i.system.ammo,profs:weaponNames.map(name=>({name,selected:name===i.system.proficiency})),effectiveSpeed:effectiveSpeed(i),s:i.system,ammo:i.type==="equipment"&&!!i.system.ammo,weapon:i.type==="weapon",armor:i.type==="armor",
   options:(i.type==="weapon"?categories:armors).map(name=>({name,selected:name===i.system.category}))};
 }
 async _onRender(ctx,opts){
  await super._onRender(ctx,opts);
  this.element.querySelector(".gear-form").onchange=async e=>{
   const el=e.target,k=el.dataset.key;
   if(!this.isEditable||!k)return;
   if(!el.reportValidity())return;
   if((k==="damageRoll"||k==="damageLarge"&&el.value)&&!validDamage(el.value))return ui.notifications.warn("Use a roll like 1d8 or 2d4+1");
   const value=el.type==="checkbox"?el.checked:el.type==="number"?el.valueAsNumber:el.value;
   try{validateStack(this.document,k,value)}catch(err){ui.notifications.warn(err.message);this.render({force:true});return}
   await this.document.update({[k==="name"?k:"system."+k]:value});
  };
 }
}
export function effectiveSpeed(item){
 const s=item?.system;
 return Math.max(0,(s?.speed??0)-(s?.magicBonus??0));
}
export function initiativeSpeed(actor,transformed){
 return transformed||!actor?.items?0:effectiveSpeed(worn(actor,"weapon"));
}
export const validDamage=value=>/^[1-9]\d?d[1-9]\d?([+-]\d{1,2})?$/.test(value);
const slot=i=>i.type==="armor"&&i.system.shield?"shield":i.type==="equipment"&&i.system.ammo?"ammo":i.type;
export const worn=(a,type)=>a.items.find(i=>slot(i)===type&&i.system.equipped&&i.system.quantity!==0&&!onGround(a,i)&&!i.system.bag);
export function profile(a,weapon,target){
 const s=weapon.system;
 const ammo=s.ammo?worn(a,"ammo"):null;
 if(s.ammo&&!ammo?.system.ammo.split(" ").includes(s.ammo))throw Error("Equip compatible ammunition for "+weapon.name);
 const dice=ammo?.system??s;
 const large=["L","H","G"].includes(target?.system.training.size);
 return {damage:large&&dice.damageLarge||dice.damageRoll,ammo,large};
}
function conflict(i,j){
 const w=slot(i)==="weapon"?i:j,shield=slot(j)==="shield"?j:i;
 return slot(w)==="weapon"&&slot(shield)==="shield"&&w.system.twoHands&&shield.system.shield!=="Buckler";
}
export async function equip(a,id){
 const i=a.items.get(id);
 if(!i||!["armor","weapon","equipment"].includes(i.type))return;
 if(!i.system.equipped&&(onGround(a,i)||i.system.bag))throw Error("Pick up or unpack this item first.");
 const updates=[{_id:id,"system.equipped":!i.system.equipped}];
 if(!i.system.equipped&&i.system.quantity===0)throw Error("No items left.");
 if(slot(i)!=="equipment"&&!i.system.equipped){
  for(const other of a.items)if((slot(other)===slot(i)||conflict(i,other))&&other.id!==id&&other.system.equipped)updates.push({_id:other.id,"system.equipped":false});
 }
 await a.updateEmbeddedDocuments("Item",updates);
}
export function parryBonus(a){
 const c=a.system.identity,warrior=c.className.split("/").some(v=>["Fighter","Paladin","Ranger"].includes(v));
 return Math.floor((a.system.training.hd||c.level||1)/2)+Number(warrior);
}
export function equipmentAC(a,includeDex=true,opts={}){
 const dex=includeDex?defense(a):0;
 const item=worn(a,"armor");
 const tech=globalThis.game?.combat?.started?plan(findMember(a))?.x?.technique:null;
 const base=a.system.combat.armorClass-(tech==="parry"?parryBonus(a):0);
 if(a.system.training.transformed)return base+dex;
 const shield=worn(a,"shield"),weapon=worn(a,"weapon");
 const bonus=tech==="shield"||!shield||opts.rear||opts.ignoreShield||weapon&&conflict(shield,weapon)?0:
  shield.system.armorValue+Number(shield.system.shield==="Body"&&!!opts.projectile);
 return dex+base-bonus+(opts.deferLoad?0:a.system.combat.loadAC??0)+(item?item.system.armorValue-a.toObject().system.combat.armorClass:0);
}
export async function weaponDamage(a,mode,fallback,reduce=false,opts={},usedWeapon=null){
 const weapon=usedWeapon??(opts.naturalStrike?fallback:a.system.training.transformed?{name:"Natural attack",system:{damageRoll:a.system.training.formDamage,damageBonus:0}}:worn(a,"weapon")??fallback);
 const {damage,ammo,large}=opts.resolved??profile(a,weapon??{system:{}},opts.target);
 if(!weapon||!validDamage(damage))throw Error("Equip a weapon with a valid damage roll.");
 const c=a.system.identity;
 const factor=opts.chargeDouble?2:mode==="backstab"&&c.className.split("/").includes("Thief")?Math.min(5,2+Math.floor((classLevel(a,"Thief")-1)/4)):1;
 const extra=(opts.training??trainingFor(a,weapon,opts.projectile)).damage;
 const ability=opts.naturalStrike?0:physical(a,opts.category||weapon.system.category||opts.weapon,{...opts,strBow:weapon.system.strBow??opts.strBow}).damage;
 const bonus=extra+(weapon.system.magicBonus??0)+weapon.system.damageBonus+a.system.training.damage+ability;
 const plan=damagePlan(damage,factor,bonus,opts.critical);
 const roll=await new Roll(plan.formula).evaluate({maximize:plan.maximize});
 const penalty=reduce?reduction(roll)*plan.multiplier:0;
 const points=Math.max(1,roll.total-penalty);
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML((plan.label?plan.label+" - ":"")+weapon.name+(ammo?" · "+ammo.name:"")+(large?" · L+":" · S/M")+" · damage · STR "+ability+(reduce?" · protection −"+penalty+" · applied "+points:""))});
 return points;
}

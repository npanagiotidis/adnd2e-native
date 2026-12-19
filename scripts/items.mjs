import {weaponBoost} from "./weapon-powers.mjs";
import {relicView,relicAction} from "./relics.mjs";
import {mindView,mindAction} from "./intelligent.mjs";
import {wearView,broken,readyGear} from "./durability.mjs";
import {curseOnEquip,requestEquip,magicAction,magicView,removable,concealed} from "./magic-items.mjs";
import {elements,types,validElement,elementalDice,rollElements} from "./damage.mjs";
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
  return {...await super._prepareContext(opts),label:i.name,portrait:i.img,spellCard:i.type==="spell"&&i.flags?.["adnd2e-native"]?.spellId?(await import("./spell-library.mjs")).cardFor(i):null,wear:wearView(i),relic:relicView(i),mind:mindView(i),artifact:magicView(i),masked:concealed(i)&&!game.user.isGM,editKind:game.user.isGM&&(i.type==="weapon"||i.type==="equipment"&&!!i.system.ammo),
   showElements:(i.type==="weapon"||i.type==="equipment"&&!!i.system.ammo)&&(game.user.isGM||elements.some(k=>i.system.elements?.[k])),
   elementRows:elements.map(key=>({key,label:types[key],value:i.system.elements?.[key]||""})).filter(row=>game.user.isGM||row.value),
   kinds:Object.entries({"":"Untyped","-":"Use ammunition",B:"Bludgeoning",P:"Piercing",S:"Slashing","P/S":"Piercing / Slashing","P/B":"Piercing / Bludgeoning","B/S":"Bludgeoning / Slashing"}).map(([key,label])=>({key,label,selected:i.system.kind===key})),storage:i.type==="equipment"&&!i.system.ammo,profs:weaponNames.map(name=>({name,selected:name===i.system.proficiency})),effectiveSpeed:effectiveSpeed(i),s:i.system,ammo:i.type==="equipment"&&!!i.system.ammo,weapon:i.type==="weapon",armor:i.type==="armor",
   options:(i.type==="weapon"?categories:armors).map(name=>({name,selected:name===i.system.category}))};
 }
 async _onRender(ctx,opts){
  await super._onRender(ctx,opts);
  const useButton=this.element.querySelector("[data-spell-use]");
  if(useButton)useButton.disabled=false;
  this.element.querySelector(".gear-form").onclick=async e=>{
   if(e.target.closest("[data-spell-use]")){
    if(this.usingMagic)return;
    this.usingMagic=true;
    try{await (await import("./spell-library.mjs")).useSpell(this.document)}
    catch(err){ui.notifications.warn(err.message)}finally{this.usingMagic=false}
    return;
   }
   const action=e.target.closest("[data-artifact]")?.dataset.artifact;
   if(!action||!this.isEditable||this.usingMagic)return;
   this.usingMagic=true;
   try{if(action.startsWith("relic-"))await relicAction(this.document,action);else if(action.startsWith("mind-"))await mindAction(this.document,action);else await magicAction(this.document,action)}
   catch(err){ui.notifications.warn(err.message)}
   finally{this.usingMagic=false}
  };
  this.element.querySelector(".gear-form").onchange=async e=>{
   const el=e.target,k=el.dataset.key;
   if(!this.isEditable||!k||['kind','silvered'].includes(k)&&!game.user.isGM)return;
   if(!el.reportValidity()||concealed(this.document)&&(!game.user.isGM||["name","notes"].includes(k)))return;
   if(k.startsWith("elements.")){
    if(!game.user.isGM||!elements.includes(k.slice(9)))return;
    el.value=el.value.toLowerCase().replace(/\s/g,"");
    if(el.value&&!validElement(el.value))return ui.notifications.warn("Use 1d6, 2d4+1, a positive number or leave blank.");
   }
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
export const worn=(a,type)=>a.items.find(i=>slot(i)===type&&(type==="weapon"||!broken(i))&&i.system.equipped&&i.system.quantity!==0&&!onGround(a,i)&&!i.system.bag);
export function profile(a,weapon,target){
 readyGear(weapon);
 const s=weapon.system;
 const ammo=s.ammo?worn(a,"ammo"):null;
 if(s.ammo&&!ammo?.system.ammo.split(" ").includes(s.ammo))throw Error("Equip compatible ammunition for "+weapon.name);
 const dice=ammo?.system??s;
 const large=["L","H","G"].includes(target?.system.training.size);
 const effect=kind=>a.effects?.find(e=>e.active&&e.getFlag?.("adnd2e-native","kind")===kind);
 const club=weapon.id&&effect("Shillelagh")?.getFlag("adnd2e-native","weaponId")===weapon.id;
 const stones=ammo?.id&&effect("Magical Stone");
 if(club)return {damage:large?"1d4+1":"2d4",ammo,large,shillelagh:true};
 if(stones&&stones.getFlag("adnd2e-native","ammoId")===ammo.id&&stones.getFlag("adnd2e-native","remaining")>0)
  return {damage:target?.system.training.creature==="Undead"?"2d4":"1d4",ammo,large,stones};
 const boost=weaponBoost(weapon,target);
 return {damage:large&&dice.damageLarge||dice.damageRoll,ammo,large,...(boost?{boost}:{})};
}
function conflict(i,j){
 const w=slot(i)==="weapon"?i:j,shield=slot(j)==="shield"?j:i;
 return slot(w)==="weapon"&&slot(shield)==="shield"&&w.system.twoHands&&shield.system.shield!=="Buckler";
}
export async function equip(a,id){
 const i=a.items.get(id);
 if(!i||!["armor","weapon","equipment"].includes(i.type))return;
 removable(i);
 if(!i.system.equipped)readyGear(i);
 if(!i.system.equipped&&(onGround(a,i)||i.system.bag))throw Error("Pick up or unpack this item first.");
 if(!i.system.equipped&&concealed(i)&&(!game.user.isGM||game.user.id!==game.users.activeGM?.id))return requestEquip(a,i);
 const bind=!i.system.equipped&&curseOnEquip(i);
 const updates=[{_id:id,"system.equipped":!i.system.equipped,...(bind&&!i.system.cursed?{"system.cursed":true}:{})}];
 if(!i.system.equipped&&i.system.quantity===0)throw Error("No items left.");
 if(slot(i)!=="equipment"&&!i.system.equipped){
  for(const other of a.items)if((slot(other)===slot(i)||conflict(i,other))&&other.id!==id&&other.system.equipped){removable(other);updates.push({_id:other.id,"system.equipped":false})}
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
 const bonus=tech==="shield"||!shield||a.effects?.some(e=>e.active&&e.getFlag?.("adnd2e-native","kind")==="Otto's Irresistible Dance")||opts.rear||opts.ignoreShield||weapon&&conflict(shield,weapon)?0:
  shield.system.armorValue+Number(shield.system.shield==="Body"&&!!opts.projectile);
 const armorSpell=!item&&a.effects?.some(e=>e.active&&e.getFlag?.("adnd2e-native","kind")==="Armor");
 const bark=!item&&a.effects?.find(e=>e.active&&e.getFlag?.("adnd2e-native","kind")==="Barkskin");
 const vestment=a.effects?.find(e=>e.active&&e.getFlag?.("adnd2e-native","kind")==="Magical Vestment");
 const limit=Math.min(vestment?.getFlag("adnd2e-native","baseAC")??Infinity,bark?bark.getFlag("adnd2e-native","baseAC"):armorSpell?6:Infinity);
 const armorAdjustment=Number.isFinite(limit)?Math.min(0,limit-(item?.system.armorValue??a.toObject().system.combat.armorClass)):0;
 return dex+base+armorAdjustment-bonus+(opts.deferLoad?0:a.system.combat.loadAC??0)+(item?item.system.armorValue-a.toObject().system.combat.armorClass:0);
}
export async function weaponDamage(a,mode,fallback,reduce=false,opts={},usedWeapon=null){
 const weapon=usedWeapon??(opts.naturalStrike?fallback:a.system.training.transformed?{name:"Natural attack",system:{damageRoll:a.system.training.formDamage,damageBonus:0}}:worn(a,"weapon")??fallback);
 const {damage,ammo,large,boost=0}=opts.resolved??profile(a,weapon??{system:{}},opts.target);
 if(!weapon||!validDamage(damage))throw Error("Equip a weapon with a valid damage roll.");
 const dice=opts.elementDice??elementalDice(weapon,ammo);
 const c=a.system.identity;
 const factor=opts.chargeDouble?2:mode==="backstab"&&c.className.split("/").includes("Thief")?Math.min(5,2+Math.floor((classLevel(a,"Thief")-1)/4)):1;
 const extra=(opts.training??trainingFor(a,weapon,opts.projectile)).damage;
 const ability=opts.naturalStrike?0:physical(a,opts.category||weapon.system.category||opts.weapon,{...opts,strBow:weapon.system.strBow??opts.strBow}).damage;
 const bonus=extra+boost+(weapon.system.magicBonus??0)+(ammo?.system.magicBonus??0)+weapon.system.damageBonus+a.system.training.damage+ability;
 const plan=damagePlan(damage,factor,bonus,opts.critical);
 const roll=await new Roll(plan.formula).evaluate({maximize:plan.maximize});
 const penalty=reduce?reduction(roll)*plan.multiplier:0;
 const points=Math.max(1,roll.total-penalty);
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:foundry.utils.escapeHTML((plan.label?plan.label+" - ":"")+weapon.name+(boost?" / target bonus +"+boost:"")+(ammo?" · "+ammo.name:"")+(large?" · L+":" · S/M")+" · damage · STR "+ability+(reduce?" · protection −"+penalty+" · applied "+points:""))});
 const extras=await rollElements(a,dice,plan.maximize);
 return opts.splitDamage?{points,extras}:points+Object.values(extras).reduce((sum,n)=>sum+n,0);
}

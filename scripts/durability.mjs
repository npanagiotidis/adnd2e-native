const ns="adnd2e-native";
export const wearEnabled=()=>globalThis.game?.settings?.get?.(ns,"equipmentWear")===true;
export const durable=i=>["armor","weapon"].includes(i?.type)&&i.system.quantity===1;
export const condition=i=>i.system.durability??10;
export const broken=i=>durable(i)&&condition(i)===0&&wearEnabled();
export function wearView(i){
 if(!durable(i)||!wearEnabled())return null;
 const value=condition(i);
 return {value,broken:value===0,repair:value<10&&!i.system.bag&&!i.system.ground&&i.actor?.type==="character"&&!i.actor.isToken};
}
export function readyGear(i){
 if(broken(i))throw Error(i.name+" is broken. Unequip it or visit a blacksmith.");
}
export async function wear(actor,i){
 if(!wearEnabled()||!game.user.isGM||!durable(i)||!i.id||actor.items.get(i.id)!==i||!condition(i))return;
 const value=condition(i)-1;
 await i.update({"system.durability":value});
 if(condition(i)!==value)throw Error("Durability change cancelled.");
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:foundry.utils.escapeHTML(i.name+" - durability "+value+"/10"+(!value?" - broken":""))});
}
export function repairCost(i,rate){
 if(!durable(i)||i.system.ground||i.system.bag||!Number.isInteger(condition(i))||condition(i)<0||condition(i)>=10)throw Error("Select one damaged, unpacked item.");
 if(!Number.isInteger(rate)||rate<1||rate>100||!Number.isFinite(i.system.price)||i.system.price<=0)throw Error("Set a base item price and a valid blacksmith rate first.");
 const cost=Math.ceil(i.system.price*(10-condition(i))*rate/100-1e-8);
 if(!Number.isSafeInteger(cost)||cost<1)throw Error("Invalid repair cost.");
 return cost;
}
export function registerDurability(){
 game.settings.register(ns,"equipmentWear",{scope:"world",config:true,restricted:true,name:"Weapon & Armor Durability",type:Boolean,default:false,requiresReload:true,
  hint:"House rule for individual items. Natural 1 wears the weapon. Natural 20 with physical damage wears armor, or a facing shield if unarmored. At 0/10 gear breaks. Enable Blacksmith in an NPC shop for repairs."});
 Hooks.on("preUpdateItem",(i,p)=>{
  if(!game.user.isGM&&("system.durability" in p||p.system?.durability!==undefined))return false;
  if((p["system.equipped"]??p.system?.equipped)===true&&!i.system.equipped&&broken(i))return false;
  if(wearEnabled()&&durable(i)&&condition(i)<10&&(p["system.quantity"]??p.system?.quantity)>1)return false;
 });
}

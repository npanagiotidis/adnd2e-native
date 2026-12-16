import {wards} from "./gear-wards.mjs";
import {modifiers} from "./equip-bonuses.mjs";
import {restoreBindings} from "./magic-items.mjs";
import {queue} from "./queue.mjs";
import {immobile} from "./conditions.mjs";
const ns="adnd2e-native";
const change=(key,value,type="add")=>({key:"system."+key,type,value:String(value),priority:type==="add"?20:120});
const giants=["Hill","Stone","Frost","Fire","Cloud","Storm"];
export async function variant(name,roll){
 if(name==="Ring of Protection"){
  const n=await roll("1d100");
  return name+" +"+(n<=70?1:n<=83?2:n<=91?3:n<=97?4:6)+([83,91].includes(n)?" (5 ft radius)":"");
 }
 if(name==="Cloak of Protection"){
  const n=await roll("1d100");
  return name+" +"+(1+[35,65,85,95,100].findIndex(x=>n<=x));
 }
 if(name==="Girdle of Giant Strength"){
  const n=await roll("1d100"),j=[30,50,70,85,95,100].findIndex(x=>n<=x);
  return name+" ("+giants[j]+" "+(19+j)+")";
 }
 return name;
}
export function equipmentEffects(a){
 const result=[],s=a.system;
 if(s.training.transformed)return result;
 const items=a.items.filter(i=>i.system.equipped&&i.system.quantity>0&&!i.system.bag&&!i.system.ground);
 const armor=items.find(i=>i.type==="armor"&&!i.system.shield)?.system;
 const shield=items.some(i=>i.type==="armor"&&i.system.shield);
 const magic=armor&&(armor.magicArmor||armor.magicBonus);
 const gear=items.filter(i=>i.type==="equipment"&&!i.system.secretId&&!i.system.ammo);
 function best(key,re,base,changes){
  let item,rank=0;
  for(const i of gear){
   const match=re.exec(i.name.trim());
   if(!match)continue;
   const n=Number(match[1]??base);
   if(n>rank){rank=n;item=i}
  }
  if(!item)return;
  add(item,key,changes(rank));
 }
 function add(item,key,changes){
  const data={name:item.name,img:item.img||"icons/svg/aura.svg",transfer:false,origin:item.uuid,system:{changes}};
  data.flags={[ns]:{kind:"gear-"+key,gearKey:key,gearSignature:JSON.stringify(data)}};
  result.push(data);
 }
 const dex=a.system._source?.abilities?.dexterity??s.abilities?.dexterity;
 if(dex){
  const base=dex.value+(dex.temporary??0);
  best("dexterity",/^Gauntlets of Dexterity$/i,1,()=>[change("abilities.dexterity.temporary",base<=6?4:base<=13?2:1)]);
 }
 best("climbing",/^Gauntlets of Swimming and Climbing$/i,1,()=>[]);
 const names=new Set();
 for(const item of items){
  if(item.system.secretId||item.system.ammo&&item.type==="equipment"||!["armor","weapon","equipment"].includes(item.type))continue;
  if(wards(item).length)add(item,"wards-"+item.id,[]);
  const mods=modifiers(item.system.equipBonuses);
  const name=item.name.trim().toLowerCase();
  if(!mods.length||names.has(name))continue;
  names.add(name);
  add(item,"extra-"+item.id,mods.map(m=>change(m.key,m.value)));
 }
 const ac=n=>change("combat.armorClass",-n),save=n=>change("training.save",n);
 best("ring",/^Ring of Protection(?: \+([12346]))?(?: \(5 ft radius\))?$/i,1,n=>[
  ...(magic?[]:[ac(n)]),save(n===6?1:n===4?2:n)]);
 if(!shield&&!magic&&(!armor||["Leather","None"].includes(armor.category)))
  best("cloak",/^Cloak of Protection(?: \+([1-5]))?$/i,1,n=>[ac(n),save(n)]);
 best("giant",/^Girdle of Giant Strength(?: \((?:Hill|Stone|Frost|Fire|Cloud|Storm) (19|2[0-4])\))?$/i,19,n=>[
  change("abilities.strength.value",n,"override"),change("abilities.strength.temporary",0,"override")]);
 best("ogre",/^Gauntlets of Ogre Power$/i,1,()=>[]);
 if(gear.some(i=>/^Boots of Speed$/i.test(i.name.trim()))&&!immobile(a)&&!s.training.bedDays&&s.resources.movement>0)
  best("speed",/^Boots of Speed$/i,1,()=>[ac(2)]);
 return result;
}
export async function syncGear(a){
 const pending=new Map(equipmentEffects(a).map(d=>[d.flags[ns].gearKey,d]));
 const remove=[],update=[];
 for(const e of a.effects){
  const key=e.getFlag(ns,"gearKey");
  if(!key)continue;
  const d=pending.get(key);
  if(!d){remove.push(e.id);continue}
  pending.delete(key);
  if(e.disabled||e.getFlag(ns,"gearSignature")!==d.flags[ns].gearSignature)
   update.push({_id:e.id,...d,disabled:false});
 }
 if(remove.length)await a.deleteEmbeddedDocuments("ActiveEffect",remove);
 if(update.length)await a.updateEmbeddedDocuments("ActiveEffect",update);
 if(pending.size)await a.createEmbeddedDocuments("ActiveEffect",[...pending.values()]);
}
export function registerGear(){
 const active=()=>game.user?.isGM&&game.user.id===game.users.activeGM?.id;
 function schedule(a){
  if(!active()||a?.documentName!=="Actor"||a.pack||!a.system?.training)return;
  queue(async()=>{if(active()){await restoreBindings(a);await syncGear(a)}}).catch(err=>ui.notifications.warn(err.message));
 }
 for(const op of ["create","update","delete"]){
  Hooks.on(op+"Item",i=>schedule(i.parent));
  Hooks.on(op+"ActiveEffect",e=>schedule(e.parent));
 }
 Hooks.on("createActor",schedule);
 Hooks.on("updateActor",schedule);
 Hooks.on("createToken",t=>{if(!t.actorLink)schedule(t.actor)});
 function tokens(){for(const t of globalThis.canvas?.scene?.tokens??[])if(!t.actorLink)schedule(t.actor)}
 function refresh(){if(active()){for(const a of game.actors)schedule(a);tokens()}}
 Hooks.on("ready",refresh);
 Hooks.on("canvasReady",tokens);
 Hooks.on("userConnected",refresh);
}

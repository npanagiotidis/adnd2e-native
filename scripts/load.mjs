import {gearArt} from "./core-art.mjs";
import {wearView} from "./durability.mjs";
import {canActivate} from "./devices.mjs";
import {lightKind,lampInUse,fuelMinutes} from "./lights.mjs";
import {removable} from "./magic-items.mjs";
import {strength,score,exceptional} from "./abilities.mjs";
import {family} from "./core.mjs";

const ns="adnd2e-native";
export const containers=[
 ["Backpack",200,2,50],["Large basket",30,1,20],["Small basket",5,.1,10],
 ["Large belt pouch",100,1,8],["Small belt pouch",50,.5,5],
 ["Large chest",200,25,100],["Small chest",100,10,40],
 ["Large sack",20,.5,30],["Small sack",5,.1,15],
 ["Large saddle bags",400,8,30],["Small saddle bags",300,5,20]
].map(([name,price,weight,capacity])=>({name,type:"equipment",img:gearArt[name],system:{price,weight,capacity}}));

// PHB Tables 47–48. Indexed by the unencumbered allowance from table 1.
// Each row holds the four upper bounds and the step between movement columns.
const ranges={
 1:[2,3,4,6,0],5:[6,7,9,10,0],10:[13,16,19,25,1],20:[29,38,46,55,3],
 35:[50,65,80,90,5],40:[58,76,96,110,6],45:[69,93,117,140,8],
 55:[85,115,145,170,10],70:[100,130,160,195,10],85:[121,157,193,220,12],
 110:[149,188,227,255,13],135:[174,213,252,280,13],160:[199,238,277,305,13],
 185:[224,263,302,330,13],235:[274,313,352,380,13],335:[374,413,452,480,13]
};
const labels=["Unencumbered","Light","Moderate","Heavy","Severe","Overloaded"];
const round=n=>Math.round(n*1000)/1000;
const gear=i=>["armor","weapon","equipment"].includes(i.type);
const pounds=s=>round(Math.max(0,s.weight||0)*(s.quantity??1));
const isBag=i=>i?.type==="equipment"&&i.system.capacity>0;
const bagOf=(a,i)=>i.system.bag&&a.items.get(i.system.bag);
export function onGround(a,i){
 const bag=bagOf(a,i);
 return !!(i.system.ground||isBag(bag)&&bag.system.ground);
}
export function stowed(a,bag,exclude){
 return round(a.items.filter(i=>i.id!==exclude&&i.system.bag===bag.id&&gear(i)).reduce((n,i)=>n+pounds(i.system),0));
}
export function validateStack(i,key,value){
 if(!["quantity","weight","capacity"].includes(key))return;
 const s={...i.system,[key]:value};
 if(s.capacity>0&&s.quantity!==1)throw Error("Keep one container per item.");
 const a=i.parent;
 if(!a?.items)return;
 if(isBag(i)&&s.capacity<stowed(a,i))throw Error("Remove contents before reducing capacity.");
 const bag=bagOf(a,i);
 if(isBag(bag)&&(s.capacity>0||round(stowed(a,bag,i.id)+pounds(s))>bag.system.capacity))throw Error("Not enough room. Check container capacity.");
}
export async function relocate(a,id,target){
 const item=a.items.get(id);
 if(!item||!gear(item))throw Error("Item unavailable.");
 removable(item);
 if(lampInUse(item))throw Error("Extinguish the lantern first.");
 const bag=target? a.items.get(target):null;
 if(target&&target!=="ground"){
  if(!isBag(bag)||isBag(item)||bag.system.quantity!==1)throw Error("Choose a valid container. Nested containers are unavailable.");
  if(round(stowed(a,bag,id)+pounds(item.system))>bag.system.capacity)throw Error("Not enough room in "+bag.name);
 }
 return item.update({"system.ground":target==="ground","system.bag":target==="ground"?"":target,"system.equipped":false});
}
export function inventoryRows(a){
 const bags=a.items.filter(isBag);
 return a.items.filter(i=>i.id!==a.system.identity.raceItemId).map(i=>{
  const s=i.system,bag=bagOf(a,i);
  return {wear:wearView(i),id:i.id,name:i.name,light:lightKind(i)&&!s.ground&&!s.bag&&!s.secretId&&s.quantity>0,minutes:fuelMinutes(i),holy:s.kind==="holy-water"&&s.quantity>0&&!s.ground&&!s.bag,charged:!s.secretId&&s.chargeMax>0,usable:!s.ground&&!s.bag&&canActivate(i),stats:s,type:i.type,equippable:gear(i),equipped:s.equipped,
   weight:pounds(s),stored:isBag(bag),ground:onGround(a,i),container:isBag(i),used:isBag(i)?stowed(a,i):0,
   bags:isBag(i)?[]:bags.map(b=>({id:b.id,name:b.name,selected:b.id===s.bag,ground:b.system.ground}))};
 });
}
export function inventory(a,coinsPerLb=50){
 const purse=a.system.resources.coins??{};
 const coins=Object.entries({cp:1,sp:10,ep:50,gp:100,pp:500}).map(([key,value])=>({key,label:key.toUpperCase(),count:purse[key]||0,value}));
 const money=coins.reduce((n,c)=>n+c.value*c.count,0);
 const coinWeight=coins.reduce((n,c)=>n+c.count,0)/coinsPerLb;
 const clothes=a.type!=="npc"&&a.system.resources.clothed!==false?5:0;
 let carried=0,ignored=0,price=0;
 for(const i of a.items){
  if(!gear(i)||onGround(a,i))continue;
  const s=i.system;
  carried+=pounds(s);
  price+=(s.price||0)*(s.quantity??1);
  if(i.type==="armor"&&s.equipped&&s.quantity!==0&&(s.magicArmor||s.magicBonus>0))ignored+=s.weight||0;
 }
 const total=carried+clothes+coinWeight;
 return {coins,coinWeight:round(coinWeight),clothes,carried:round(carried),gp:round((price+money)/100),
  ignored:round(ignored),total:round(total),effective:round(total-ignored)};
}
export function rating(str,base,total,effective,mode="specific"){
 const {carry,press}=str;
 // STR 1 and 19+ have no separate rows. Interpolate between allowance and maximum press.
 const row=ranges[carry],max=str.label==="1"?press:row?.[3]??press;
 const step=row?.[4]??(max-carry)/12;
 const bounds=row?[carry,...row.slice(0,3),max]:[carry,...[3,6,9,12].map(i=>carry+i*step)];
 let tier=total>max?5:bounds.findIndex(n=>effective<=n);
 if(tier<0)tier=5;
 let mv=base;
 if(tier===5)mv=0;
 else if(tier&&base>0){
  if(mode==="basic")mv=Math.max(1,Math.floor(base*[1,2/3,1/2,1/3,0][tier]));
  else{
   let col=carry===1?[0,0,2,5,8,11][Math.ceil(effective)]:carry===5?[0,0,0,0,0,0,2,4,6,8,11][Math.ceil(effective)]:Math.ceil((effective-carry)/step);
   col=Math.min(11,col??11);
   mv=base===6?[6,5,5,4,4,3,3,2,2,1,1,1][col]:Math.max(1,Math.floor(base*(12-col)/12));
  }
 }
 const [hit,ac]=tier===0||base<=0?[0,0]:mv<=1?[-4,3]:mv*3<=base?[-2,1]:mv*2<=base?[-1,0]:[0,0];
 return {tier,label:labels[tier],base,mv,hit,ac,max,carry,percent:Math.min(100,total*100/max),over:round(Math.max(0,total-max)),estimated:!row||str.label==="1"};
}
export function loadView(a,mode="specific",coinsPerLb=50){
 const s=a.system,raw=s._source?.resources?.movement??s.resources.movement;
 const racial=a.type!=="npc"&&s.resources.autoMove!==false&&raw===12&&["Dwarf","Gnome","Halfling"].includes(family(s.identity.race));
 const base=racial?6:raw;
 const str=strength(score(a,"strength"),exceptional(a)?s.training.exceptional:0);
 const inv=inventory(a,coinsPerLb);
 const load=rating(str,base,inv.total,inv.effective,mode);
 return {...inv,...load,coinsPerLb,mode};
}
export function rules(a){
 return loadView(a,game.settings.get(ns,"encumbrance"),game.settings.get(ns,"coinWeight"));
}
export function prepareLoad(a){
 const s=a.system;
 if(!a.items||s.training.transformed)return;
 const load=rules(a);
 const raw=s._source.resources.movement;
 const flying=a.effects.some(e=>e.active&&e.getFlag(ns,"kind")==="Fly");
 if(!flying){
  const factor=raw?s.resources.movement/raw:1;
  const boots=a.effects.some(e=>e.active&&e.getFlag(ns,"kind")==="gear-speed");
  const speed=24-Math.max(0,Math.floor(((s.resources.bodyWeight||0)+load.total-200)/10));
  const mv=boots&&load.mv>0?Math.max(load.mv,speed)*Math.min(1,factor):load.mv*factor;
  s.resources.movement=Math.max(0,Math.floor(mv));
 }
 s.combat.loadHit=load.hit;
 s.combat.loadAC=load.ac;
}

// The token HUD reads the same derived movement that sheets and macros use.
export function registerLoad(){
 game.settings.register(ns,"encumbrance",{name:"Encumbrance movement",scope:"world",config:true,type:String,choices:{specific:"Specific · Table 48",basic:"Basic · Table 47"},default:"specific",requiresReload:true});
 game.settings.register(ns,"coinWeight",{name:"Coins per pound",scope:"world",config:true,type:Number,range:{min:1,max:200,step:1},default:50,requiresReload:true});
 let current;
 function draw(){
  const hud=current?.hud,el=current?.el,a=hud?.actor;
  if(!a?.isOwner||!el?.isConnected)return;
  const load=rules(a);
  el.textContent="MV "+a.system.resources.movement;
  el.title=a.system.training.transformed?"Animal form":load.label+" · "+load.total+" / "+load.max+" lb";
  el.dataset.tier=a.system.training.transformed?0:load.tier;
 }
 Hooks.on("renderTokenHUD",(hud,html)=>{
  const left=html.querySelector(".col.left");
  if(!left||!hud.actor?.isOwner)return;
  left.querySelector(".native-mv")?.remove();
  const el=document.createElement("span");
  el.className="native-mv";
  left.append(el);
  current={hud,el};
  draw();
 });
 Hooks.on("closeTokenHUD",()=>{current=null});
 for(const type of ["Actor","Item","ActiveEffect"])for(const action of ["create","update","delete"]){
  Hooks.on(action+type,()=>{if(current)requestAnimationFrame(draw)});
 }
}

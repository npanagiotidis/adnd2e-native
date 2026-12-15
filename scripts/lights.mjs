import {queue} from "./queue.mjs";
const ns="adnd2e-native",path="flags."+ns+".portableLight",oilPath="flags."+ns+".oilSeconds";
const check=(v,m)=>{if(!v)throw Error(m)};
const gm=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const now=()=>game.time.worldTime;
const esc=s=>foundry.utils.escapeHTML(String(s));
const profiles={
 torch:{label:"Torch",feet:15,angle:360,seconds:1800},
 hooded:{label:"Hooded lantern",feet:30,angle:360,seconds:7200},
 bullseye:{label:"Bullseye lantern",feet:60,angle:19,seconds:7200},
 beacon:{label:"Beacon lantern",feet:240,angle:21,seconds:1800}
};
export const lightKind=i=>i?.type==="equipment"&&Object.hasOwn(profiles,i.system.kind)?i.system.kind:"";
const carried=i=>i.system.quantity>0&&!i.system.bag&&!i.system.ground&&!i.system.secretId&&!i.system.cursed&&!i.system.chargeMax;
const oil=i=>i.type==="equipment"&&i.system.kind==="lamp-oil"&&carried(i);
const reserve=i=>Number(i.getFlag?.(ns,"oilSeconds")||0);
const record=t=>t?.getFlag?.(ns,"portableLight");
export const fuelMinutes=i=>lightKind(i)&&lightKind(i)!=="torch"?Math.ceil(reserve(i)/60):0;
export function lightData(kind,units){
 const p=profiles[kind],factor=({ft:1,"ft.":1,foot:1,feet:1,m:.3048,meters:.3048,metres:.3048,yd:1/3,yards:1/3})[String(units||"ft").trim().toLowerCase()];
 check(p&&typeof factor==="number","Use scene units in feet, meters or yards.");
 const range=Math.round(p.feet*factor*100)/100;
 return {bright:range,dim:range,angle:p.angle,color:"#ffbe72",alpha:0.35};
}
function tokens(){
 return (game.scenes?.contents??[]).flatMap(s=>s.tokens.contents);
}
export function lampInUse(i){
 return !!(i?.parent&&lightKind(i)&&lightKind(i)!=="torch"&&tokens().some(t=>record(t)?.item===i.id&&t.actor?.uuid===i.parent.uuid));
}
export function lightView(a){
 const list=tokens().filter(t=>record(t)&&(game.user.isGM||!t.hidden&&game.user.viewedScene===t.parent.id)&&t.actor?.uuid===a.uuid);
 return list.map(t=>{
  const r=record(t);
  return {scene:t.parent.id,token:t.id,label:profiles[r.kind]?.label||"Light",minutes:Math.max(0,Math.ceil((r.until-now())/60)),name:t.name};
 });
}
export function supply(a){
 return {oil:a.items.filter(oil).reduce((n,i)=>n+i.system.quantity,0),sources:a.items.filter(i=>lightKind(i)&&carried(i))};
}
const tokenFor=a=>{
 const list=canvas.scene?.tokens.filter(t=>t.actor?.uuid===a.uuid)??[];
 const selected=list.filter(t=>t.object?.controlled);
 const t=selected.length===1?selected[0]:list.length===1?list[0]:null;
 check(canvas.ready&&t,"Select one token of this actor in the current scene.");
 return t;
};
const notice=(t,text)=>ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:t.actor}),content:esc(t.name+" - "+text),...(t.hidden?{whisper:game.users.filter(u=>u.isGM).map(u=>u.id)}:{})});
export async function lightOn(t,i){
 check(gm()&&t.actor?.items.get(i?.id)===i&&lightKind(i)&&carried(i),"Use an available, carried light source.");
 const kind=lightKind(i),p=profiles[kind],torch=kind==="torch";
 check(!record(t)&&!lampInUse(i),"Extinguish the existing light first.");
 check(torch||i.system.quantity===1,"Keep one lantern per item.");
 const left=torch?0:reserve(i);
 const fuel=torch?i:left?null:t.actor.items.find(oil);
 check(torch||left||fuel,"Unpack a flask of lamp oil.");
 const seconds=left||p.seconds*(game.settings.get(ns,"lampHours")==="equipment"?(kind==="beacon"?4:torch?1:3):1);
 check(Number.isFinite(seconds)&&seconds>0,"Invalid fuel duration.");
 const applied=lightData(kind,t.parent.grid.units);
 const before=Object.fromEntries(Object.keys(applied).map(k=>[k,t._source.light[k]]));
 const tag=foundry.utils.randomID(),r={tag,item:i.id,kind,duration:seconds,until:now()+seconds,before,applied};
 const old=fuel?.system.quantity;
 if(fuel)await fuel.update({"system.quantity":old-1});
 else await i.update({[oilPath]:0});
 check(fuel?fuel.system.quantity===old-1:!reserve(i),"Fuel change cancelled.");
 try{
  await t.update({light:applied,[path]:r});
  check(record(t)?.tag===tag,"Token update cancelled.");
 }catch(e){
  if(fuel)await fuel.update({"system.quantity":old});else await i.update({[oilPath]:left});
  throw e;
 }
 await notice(t,p.label+" lit - "+Math.ceil(seconds/60)+" min");
}
export async function lightOff(t,tag,expired=false){
 const r=record(t);
 check(gm()&&r&&r.tag===tag,"Light already changed.");
 const patch={};
 // Keep changes made manually or by another module while the lamp was burning.
 for(const k of ["bright","dim","angle","color","alpha"])if(t._source.light[k]===r.applied[k])patch[k]=r.before[k];
 await t.update({light:patch,[path]:null});
 check(!record(t),"Could not extinguish token light.");
 const left=Math.max(0,Math.min(r.until-now(),r.duration??r.until));
 const lamp=t.actor?.items.get(r.item);
 if(left&&r.kind!=="torch"&&lightKind(lamp)===r.kind)await lamp.update({[oilPath]:left});
 await notice(t,(profiles[r.kind]?.label||"Light")+(expired?" burned out":" extinguished"));
}
export function settleLights(){
 if(!gm())return;
 return queue(async()=>{
  for(const t of tokens()){
   const r=record(t);
   if(r&&now()>=r.until)try{await lightOff(t,r.tag,true)}catch(e){ui.notifications.warn(e.message)}
  }
 });
}
async function resolve(req,user){
 return queue(async()=>{
  const t=game.scenes.get(req.scene)?.tokens.get(req.token);
  check(gm()&&t?.actor&&t.actor.uuid===req.actor&&(user.isGM||!t.hidden&&user.viewedScene===t.parent.id&&t.actor.testUserPermission(user,"OWNER")),"Choose an owned, visible token.");
  if(req.action==="off")return lightOff(t,req.tag);
  check(req.action==="on","Unknown light action.");
  return lightOn(t,t.actor.items.get(req.item));
 });
}
export async function requestLight(a,item,scene,token){
 const t=token?game.scenes.get(scene)?.tokens.get(token):tokenFor(a);
 check(t?.actor?.uuid===a.uuid&&a.isOwner,"Token unavailable.");
 const req={action:token?"off":"on",actor:a.uuid,scene:t.parent.id,token:t.id,item,tag:record(t)?.tag};
 if(gm())return resolve(req,game.user);
 check(game.users.activeGM,"An active GM is required.");
 return ChatMessage.create({whisper:[game.users.activeGM.id],content:esc(a.name+" - "+(token?"Extinguish":"Light source")),flags:{[ns]:{lightRequest:req}}});
}
export function registerLights(){
 game.settings.register(ns,"lampHours",{scope:"world",config:true,name:"Lantern fuel duration",type:String,default:"table",choices:{table:"PHB Table 63 - 2 h / beacon 30 min",equipment:"PHB equipment - 6 h / beacon 2 h"},hint:"Applies to newly opened flasks. Torches last 30 minutes."});
 for(const event of ["ready","userConnected","updateWorldTime"])Hooks.on(event,()=>settleLights()?.catch(e=>ui.notifications.warn(e.message)));
 Hooks.on("updateToken",(t,change)=>{
  if(change.flags?.[ns]&&"portableLight" in change.flags[ns]){
   for(const app of Object.values(t.actor?.apps??{}))if(app.rendered&&app.page==="Inventory")app.render({force:true});
  }
 });
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!gm()||msg.author?.id!==userId||!msg.author.active)return;
  const req=msg.getFlag(ns,"lightRequest");
  if(!req)return;
  try{await resolve(req,msg.author)}
  catch(e){await ChatMessage.create({whisper:[game.user.id,userId],content:esc(e.message)})}
 });
 Hooks.on("preDeleteItem",i=>{if(lampInUse(i)){ui.notifications.warn("Extinguish the lantern first.");return false}});
 Hooks.on("preUpdateItem",(i,p)=>{
  const n=p.system?.quantity??p["system.quantity"];
  if(n!==undefined&&(lampInUse(i)||fuelMinutes(i))&&n!==1){ui.notifications.warn("A fueled lantern cannot be stacked.");return false}
 });
}

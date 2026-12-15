import {campaignParts,hhmm} from "./campaign-clock.mjs";
import {weatherAt} from "./weather.mjs";
const ns="adnd2e-native",path="flags."+ns+".";
const read=k=>game.settings.get(ns,k);
const gm=()=>game.user?.isGM&&game.users.activeGM?.id===game.user.id;
const kinds={manual:"Unmanaged",outdoor:"Outdoor",indoor:"Indoor",dungeon:"Dungeon"};
const flag=(s,k)=>s?.getFlag?.(ns,k);
const kind=s=>flag(s,"skyKind")??"manual";
const current=()=>globalThis.canvas?.scene;
const presets={Rain:["rain","rainstorm"],Snow:["snow","snowstorm","blizzard"],Sleet:["sleet","snow","snowstorm","rain"],Fog:["fog","mist"]};
export function effectFor(type,effects){
 if(!Object.hasOwn(presets,type))return "";
 const keys=Object.keys(effects);
 for(const pattern of presets[type]){
  const exact=keys.find(k=>k.toLowerCase()===pattern);
  if(exact)return exact;
 }
 return keys.find(k=>presets[type].some(p=>k.toLowerCase().includes(p)))??null;
}
export function daylight(hour,rise,set,night){
 const h=((hour%24)+24)%24;
 // A one-hour transition centered on each boundary.
 const t=Math.max(0,Math.min(1,Math.min(h-rise+0.5,set-h+0.5)));
 return Math.round(night*(1-t*t*(3-2*t))*1000)/1000;
}
function clock(){
 const t=Math.floor(game.time.worldTime);
 const c=campaignParts(t);
 if(Number.isFinite(c?.hour)&&Number.isFinite(c.minute))return c.hour+c.minute/60;
 return Math.floor(((t%86400)+86400)%86400/60)/60;
}
function model(){
 const w=read("skyEffects")?weatherAt():null;
 const weather=w?effectFor(w.type,CONFIG.weatherEffects??{}):null;
 const rise=read("skyRise"),set=read("skySet");
 const dark=read("skyCycle")?daylight(clock(),rise,set,read("skyNight")):null;
 return {weather,dark,missing:w&&weather===null?w.type:null,rise,set};
}
// Keep the before and last written values in the same scene update as the changes.
export function patchFor(s,m,next=kind(s)){
 const patch={};
 if(next!==kind(s))patch[path+"skyKind"]=next;
 const outdoor=next==="outdoor";
 function channel(key,field,actual,wanted,locked=false){
  const old=flag(s,key);
  if(locked)return;
  if(!outdoor||wanted==null){
   if(old){
    if(actual===old.last&&actual!==old.before)patch[field]=old.before;
    patch[path+"-="+key]=null;
   }
   return;
  }
  if(actual===wanted)return;
  patch[field]=wanted;
  patch[path+key]={before:old&&old.last===actual?old.before:actual,last:wanted};
 }
 channel("skyWeather","weather",s.weather??"",m.weather);
 if(Number.isFinite(s.environment?.darknessLevel))channel("skyDark","environment.darknessLevel",s.environment.darknessLevel,m.dark,s.environment.darknessLevelLock);
 return patch;
}
let pending=Promise.resolve();
export function syncSky(only,next){
 const run=async()=>{
  if(!gm()){
   if(only)throw Error("Only the active GM can set the scene type.");
   return;
  }
  if(only&&(!Object.hasOwn(kinds,next)||game.scenes.get(only.id)!==only||only!==current()))throw Error("Scene changed. Select the scene again.");
  const m=model();
  for(const s of only?[only]:game.scenes.contents){
   if(!gm())return;
   if(!only&&s!==current()&&!s.active){
    // Leave inactive maps untouched except to release a disabled channel.
    if(!(flag(s,"skyWeather")&&m.weather==null||flag(s,"skyDark")&&m.dark==null))continue;
    const saved={...m};
    if(m.weather!=null)saved.weather=s.weather??"";
    if(m.dark!=null)saved.dark=s.environment?.darknessLevel;
    const release=patchFor(s,saved);
    if(Object.keys(release).length)await s.update(release,{skySync:true});
    continue;
   }
   const patch=patchFor(s,m,next??kind(s));
   if(Object.keys(patch).length)await s.update(patch,{skySync:true});
  }
 };
 const task=pending.then(run);
 pending=task.catch(()=>{});
 return task;
}
export function registerSky(){
 const setting=(key,name,value,options={})=>game.settings.register(ns,key,{name:"Scene - "+name,scope:"world",config:true,type:typeof value==="boolean"?Boolean:Number,default:value,...options});
 setting("skyEffects","Visual weather",false,{hint:"Uses Weather mode on Outdoor scenes. Set each scene in Party > Travel."});
 setting("skyCycle","Day and night",false,{hint:"Only Outdoor scenes with unlocked darkness. Sunrise and sunset have one hour of twilight."});
 setting("skyRise","Sunrise hour",6,{range:{min:1,max:11,step:1}});
 setting("skySet","Sunset hour",18,{range:{min:13,max:23,step:1}});
 setting("skyNight","Night darkness",0.9,{range:{min:0,max:1,step:0.05}});
 const sync=()=>{if(gm())syncSky().catch(e=>ui.notifications.warn(e.message))};
 for(const hook of ["ready","canvasReady","userConnected","updateWorldTime"])Hooks.on(hook,sync);
 Hooks.on("updateScene",(s,c,o)=>{
  if(!o?.skySync&&("active" in c||c.environment?.darknessLevelLock!==undefined||c.flags?.[ns]?.skyKind))sync();
 });
 Hooks.on("updateSetting",s=>{if(s.key===ns+".calendarOffset"||s.key?.startsWith(ns+".sky")||s.key?.startsWith(ns+".weather"))sync()});
}
export const skyHTML=`<div class="party-actions"><label>Viewed scene<select data-sky-kind>${Object.entries(kinds).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join("")}</select></label>
<button type="button" data-sky-apply>Apply scene type</button></div><small data-sky-status></small>`;
export function bindSky(panel,view){
 const select=view.querySelector("[data-sky-kind]"),btn=view.querySelector("[data-sky-apply]"),info=view.querySelector("[data-sky-status]");
 let seen,previous;
 panel.refreshSky=()=>{
  const s=current(),m=model();
  if(s!==seen||previous!==kind(s)){select.value=kind(s);seen=s;previous=kind(s)}
  btn.disabled=!s||!gm()||!!panel.busy||!!game.combat?.started;
  const lines=[s?s.name+" / "+kinds[kind(s)]:"No scene"];
  if(kind(s)==="outdoor"){
   lines.push(m.missing?"Missing weather preset for "+m.missing:m.weather==null?"Visual weather off":"Weather "+(m.weather||"clear"));
   lines.push(s.environment?.darknessLevelLock?"Darkness locked":m.dark==null?"Day cycle off":"Sunrise "+hhmm(m.rise,0)+" / Sunset "+hhmm(m.set,0)+" / Darkness "+Math.round(m.dark*100)+"%");
  }else lines.push("Scene weather and darkness are not automated.");
  info.textContent=lines.join(" | ");
 };
 btn.onclick=async()=>{
  if(!seen||panel.busy)return;
  panel.busy=true;btn.disabled=true;
  try{await syncSky(seen,select.value)}
  catch(e){ui.notifications.warn(e.message)}
  finally{panel.busy=false;panel.refreshTravel()}
 };
}

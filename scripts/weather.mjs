const ns="adnd2e-native",day=86400;
const seasons=["Spring","Summer","Autumn","Winter"];
// Seasonal means in Celsius and precipitation chance. These are campaign defaults.
const climates={Temperate:[12,24,11,1,30],Polar:[-12,3,-10,-26,20],Desert:[24,38,25,11,5],Tropical:[27,30,27,25,55]};
// Travel factor, visibility in feet (null = no additional limit), ranged modifier.
const effects={Clear:[1,null,0],Overcast:[1,null,0],Fog:[0.75,60,-2],Rain:[0.8,300,-1],Snow:[0.6,150,-2],Sleet:[0.5,90,-3]};
const winds={Calm:0,Breeze:0,Strong:-2,Gale:-4};
const select=values=>Object.fromEntries(values.map(v=>[v,v]));
const get=k=>globalThis.game?.settings?.get?.(ns,k);
export function registerWeather(){
 const setting=(key,name,value,options={})=>game.settings.register(ns,key,{name:"Weather - "+name,scope:"world",config:true,type:typeof value==="number"?Number:String,default:value,...options});
 setting("weatherMode","Mode","off",{choices:{off:"Off",auto:"Automatic daily weather",manual:"Manual weather"},hint:"Optional campaign rules. See Party > Travel for current pace, visibility and outdoor ranged modifiers."});
 setting("weatherClimate","Climate","Temperate",{choices:select(Object.keys(climates))});
 setting("weatherStart","Season on world day zero","Spring",{choices:select(seasons)});
 setting("weatherLength","Days per season",90,{range:{min:1,max:180,step:1},hint:"Four equal seasons based on elapsed world days."});
 setting("weatherType","Manual conditions","Clear",{choices:select(Object.keys(effects))});
 setting("weatherTemp","Manual temperature (C)",15,{range:{min:-60,max:60,step:1}});
 setting("weatherWind","Manual wind","Calm",{choices:select(Object.keys(winds))});
}
export function config(){
 const mode=get("weatherMode");
 if(mode!=="auto"&&mode!=="manual")return null;
 return {mode,climate:get("weatherClimate"),start:get("weatherStart"),length:get("weatherLength"),
  type:get("weatherType"),temp:get("weatherTemp"),wind:get("weatherWind"),seed:game.world?.id??"world"};
}
// Stable per world and day, including after reloads, time jumps and rewinds.
function random(key){
 let h=2166136261;
 for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);
 return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296};
}
export function weatherAt(time=globalThis.game?.time?.worldTime??0,c=config()){
 if(!c)return null;
 const n=Math.floor(time/day),length=Number.isInteger(c.length)&&c.length>0?c.length:90;
 const i=((Math.floor(n/length)+Math.max(0,seasons.indexOf(c.start)))%4+4)%4;
 const climate=Object.hasOwn(climates,c.climate)?c.climate:"Temperate";
 let type=Object.hasOwn(effects,c.type)?c.type:"Clear",temp=Number.isFinite(c.temp)?c.temp:15,wind=Object.hasOwn(winds,c.wind)?c.wind:"Calm";
 if(c.mode==="auto"){
  const rand=random(c.seed+"/"+n),means=climates[climate];
  temp=means[i]+Math.floor(rand()*15)-7;
  const rain=rand()*100,sky=rand(),gust=rand();
  type=rain<means[4]?(temp<=-2?"Snow":temp<=2?"Sleet":"Rain"):sky<0.08?"Fog":sky<0.38?"Overcast":"Clear";
  wind=gust<0.35?"Calm":gust<0.8?"Breeze":gust<0.96?"Strong":"Gale";
 }
 const [pace,visibility,penalty]=effects[type];
 return {day:n,season:seasons[i],climate,type,temp,wind,visibility,pace:pace*(wind==="Gale"?0.75:1),hit:penalty+winds[wind]};
}
export function describe(w){
 if(!w)return "";
 return [w.season,w.climate,w.type,w.temp+" C",w.wind+" wind",w.visibility?"Visibility "+w.visibility+" ft":"No visibility limit",Math.round(w.pace*1000)/10+"% pace","Outdoor ranged "+w.hit].join(" / ");
}
export function travelWeather(hours,time=globalThis.game?.time?.worldTime??0,c=config()){
 if(!c||!Number.isFinite(hours)||hours<=0||hours>10)return {hours,notes:[]};
 let left=hours*3600,effective=0;
 const notes=[];
 while(left>0){
  const w=weatherAt(time,c),span=Math.min(left,(w.day+1)*day-time);
  if(!(span>0))throw Error("Check the world clock.");
  effective+=span*w.pace;
  notes.push(w.type+" / "+w.wind+" wind / "+Number((span/3600).toFixed(2))+" h at "+Math.round(w.pace*1000)/10+"%");
  left-=span;time+=span;
 }
 return {hours:effective/3600,notes};
}
export function outdoorWeather(projectile,water){
 if(!projectile||water||get("rangeScale")==="indoor"||["indoor","dungeon"].includes(globalThis.canvas?.scene?.getFlag?.(ns,"skyKind")))return null;
 return weatherAt();
}

import assert from "node:assert/strict";
import {registerSky,daylight,effectFor,syncSky,patchFor} from "../scripts/sky.mjs";
import {outdoorWeather} from "../scripts/weather.mjs";
const gm={id:"gm",isGM:true},settings={weatherMode:"manual",weatherType:"Rain"},hooks={};
const mock=id=>({id,active:id==="a",weather:"leaves",environment:{darknessLevel:0.23},flags:{},writes:0,
 getFlag(ns,key){return this.flags[key]},
 async update(p,o){
  assert.ok(o.skySync);
  this.writes++;
  for(const [k,v] of Object.entries(p)){
   if(k==="weather")this.weather=v;
   else if(k==="environment.darknessLevel")this.environment.darknessLevel=v;
   else if(k.includes(".-="))delete this.flags[k.split("-=")[1]];
   else this.flags[k.split(".").at(-1)]=v;
  }
 }});
const a=mock("a"),b=mock("b"),scenes=[a,b];
globalThis.game={user:gm,users:{activeGM:gm},time:{worldTime:0},scenes:{contents:scenes,get:id=>scenes.find(s=>s.id===id)},
 settings:{register(ns,k,o){assert.equal(o.scope,"world");settings[k]=o.default},get:(ns,k)=>settings[k]}};
globalThis.Hooks={on:(k,f)=>hooks[k]=f};
globalThis.canvas={scene:a};
globalThis.CONFIG={weatherEffects:{rain:{},snowStorm:{},fog:{}}};
registerSky();
assert.equal(settings.skyCycle,false);assert.equal(settings.skyEffects,false);
assert.ok(hooks.updateWorldTime&&hooks.canvasReady&&hooks.updateSetting);
assert.equal(effectFor("Snow",CONFIG.weatherEffects),"snowStorm");
assert.equal(effectFor("Sleet",CONFIG.weatherEffects),"snowStorm");
assert.equal(effectFor("Fog",{}),null);
assert.equal(effectFor("Clear",{}),"");
assert.deepEqual([-1,0,5.5,6,6.5,12,17.5,18,18.5,24].map(h=>daylight(h,6,18,0.9)),[0.9,0.9,0.9,0.45,0,0,0,0.45,0.9,0.9]);
await syncSky();assert.equal(a.writes,0);
await syncSky(a,"outdoor");assert.equal(a.weather,"leaves");assert.equal(a.environment.darknessLevel,0.23);
settings.skyCycle=true;settings.skyEffects=true;
await Promise.all([syncSky(),syncSky()]);
assert.equal(a.writes,2);assert.equal(a.weather,"rain");assert.equal(a.environment.darknessLevel,0.9);
assert.equal(b.writes,0);
game.time.worldTime=43200;settings.weatherType="Fog";
hooks.updateWorldTime();await syncSky();
assert.equal(a.weather,"fog");assert.equal(a.environment.darknessLevel,0);
a.environment.darknessLevelLock=true;game.time.worldTime=0;
settings.weatherType="Clear";await syncSky();
assert.equal(a.weather,"");assert.equal(a.environment.darknessLevel,0);
a.environment.darknessLevelLock=false;
await syncSky(a,"dungeon");assert.equal(a.weather,"leaves");assert.equal(a.environment.darknessLevel,0.23);
assert.equal(outdoorWeather(true,null),null);
await syncSky(a,"indoor");assert.equal(outdoorWeather(true,null),null);
assert.deepEqual(patchFor(a,{weather:"rain",dark:1}),{});
settings.weatherType="Rain";await syncSky(a,"outdoor");
assert.equal(outdoorWeather(true,null).type,"Rain");
game.user={id:"pc"};await assert.rejects(syncSky(a,"indoor"),/active GM/);
game.user=gm;canvas.scene=b;a.active=false;
await assert.rejects(syncSky(a,"indoor"),/changed/);
settings.skyCycle=false;await syncSky();
assert.equal(a.environment.darknessLevel,0.23);assert.equal(a.weather,"rain");
settings.skyEffects=false;await syncSky();
assert.equal(a.weather,"leaves");assert.equal(b.writes,0);
assert.deepEqual(a.flags,{skyKind:"outdoor"});
console.log("Scene weather, twilight, settings, ownership and restoration OK");

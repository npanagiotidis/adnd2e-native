import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import data from "../scripts/bestiary-data.mjs";
import {actorData,settings} from "../scripts/bestiary-actor.mjs";
import {registerBestiary,setupBestiary} from "../scripts/bestiary.mjs";
import {sequence,monsterView,hitDice} from "../scripts/monster.mjs";
const ns="adnd2e-native",folder=join(import.meta.dirname,"../artwork/monsters");
assert.deepEqual(Object.keys(settings),["core","forgotten-realms","ravenloft"]);
assert.deepEqual(Object.keys(settings).map(k=>data.filter(r=>r.world===k).length),[842,254,294]);
assert.equal(new Set(data.map(d=>d.world+"/"+d.name)).size,data.length);
const files=new Set();
let routines=0;
for(const r of data){
 const a=actorData(r),s=a.system,m=s.monster;
 assert.equal(a.type,"npc");
 assert.ok(Object.hasOwn(settings,r.world));
 assert.ok(m.description&&m.combatNotes&&monsterView(a).sourceLink,r.name);
 assert.equal(a.prototypeToken.actorLink,false);
 for(const url of [a.img,a.prototypeToken.texture.src]){
  if(url==="icons/svg/mystery-man.svg"){assert.equal(r.artKind,"default");continue}
  assert.match(url,/^systems\/adnd2e-native\/artwork\/monsters\/[a-z0-9-]+\.(png|webp)$/);
  files.add(url.split("/").at(-1));
 }
 assert.ok(Number.isInteger(s.resources.hitPoints.max)&&s.resources.hitPoints.max>0);
 assert.ok(Number.isInteger(s.combat.thac0)&&Number.isInteger(s.combat.armorClass));
 assert.ok(Number.isInteger(m.xp)&&m.xp>=0&&m.resistance>=0&&m.resistance<=100);
 if(m.rollOnDrop)assert.ok(hitDice(s.training.hd,s.training.hdBonus));
 if(m.attacks.length){sequence(a);routines++}
}
assert.deepEqual([...files].sort(),readdirSync(folder).sort());
for(const f of files){
 const bytes=readFileSync(join(folder,f));
 assert.ok(bytes.length>100);
 assert.equal(bytes.subarray(0,4).toString("hex"),f.endsWith("png")?"89504e47":"52494646");
}
const get=name=>actorData(data.find(d=>d.name===name)).system;
assert.equal(get("Strahd Zombie").monster.turnAs,"7");
assert.equal(get("Zombie Lord").monster.turnAs,"9");
assert.equal(get("Skeleton").monster.damageRates.S,50);
assert.equal(get("Wolf").monster.attacks[0].damage,"1d4+1");
assert.equal(get("Dragon, Chromatic, Red").monster.breathDamage,"12d10+6");
assert.equal(get("Gremishka").training.hd,0.5);
assert.ok(!data.some(d=>d.key==="aarakath"));
let state="",ready,fail=true;
const folders=[],docs=[],packs=new Map(),gm={id:"g",isGM:true};
globalThis.game={packs,user:{id:"p"},users:{activeGM:gm},settings:{get:()=>state,set:async(n,k,v)=>state=v,register:(n,k,v)=>assert.equal(v.scope,"world")}};
globalThis.Hooks={once:(hook,fn)=>{assert.equal(hook,"ready");ready=fn}};
globalThis.ui={notifications:{info(){},warn:assert.fail}};
globalThis.foundry={documents:{collections:{CompendiumCollection:{createCompendium:async meta=>{
 assert.equal(meta.type,"Actor");assert.equal(meta.ownership.PLAYER,"NONE");assert.equal(packs.size,0);
 const pack={collection:"world."+meta.name,documentName:"Actor",folders:{contents:folders},getIndex:async()=>docs,getDocuments:async q=>docs.filter(d=>q._id.$in.includes(d.id))};
 packs.set(pack.collection,pack);return pack;
}}}}};
globalThis.CONFIG={Folder:{documentClass:{createDocuments:async rows=>{
 const made=rows.map((r,j)=>({...r,id:String(folders.length+j+1)}));folders.push(...made);return made;
}}},Actor:{documentClass:{createDocuments:async(rows,opts)=>{
 assert.ok(packs.has(opts.pack));
 if(fail&&docs.length){fail=false;throw Error("simulated disconnect")}
 for(const r of rows)r.id=r.flags[ns].bestiaryId;docs.push(...rows);return rows;
}}}};
registerBestiary();
await ready();assert.equal(packs.size,0);
game.user=gm;
await assert.rejects(setupBestiary(),/disconnect/);
assert.equal(state,"creating");assert.equal(docs.length,40);
await Promise.all([setupBestiary(),setupBestiary()]);
assert.equal(state,"complete096");
assert.equal(folders.length,77);
assert.equal(docs.length,data.length);
assert.equal(new Set(docs.map(d=>d.flags[ns].bestiaryId)).size,docs.length);
for(const d of docs){
 const f=folders.find(f=>f.id===d.folder);
 assert.equal(f.name,d.name[0].toUpperCase());
 assert.equal(folders.find(t=>t.id===f.folder).name,settings[d.flags[ns].world]);
}
docs.pop();await ready();assert.equal(docs.length,data.length-1);
console.log(data.length+" monsters / "+files.size+" textures / "+routines+" routines / folders and interrupted import passed");

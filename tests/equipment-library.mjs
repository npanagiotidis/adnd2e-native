import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {join} from "node:path";
const ns="adnd2e-native",key="equipmentLibrary094",id="world.adnd2e-equipment";
const gm={id:"gm",isGM:true},pc={id:"pc",isGM:false};
let state="",enabled=false,stop=true,opened=false;
const docs=[],folders=[];
const pack={collection:id,folders,documentName:"Item",getIndex:async()=>docs,render:force=>opened=force};
globalThis.Hooks={on(){},once(){}};
globalThis.game={packs:new Map(),user:pc,users:{activeGM:gm},settings:{
 get:(_,k)=>k===key?state:enabled,
 set:(_,k,v)=>{assert.equal(k,key);state=v}
}};
globalThis.ui={notifications:{info(){}}};
globalThis.foundry={applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String},documents:{collections:{
 CompendiumCollection:{createCompendium:async opts=>{
  assert.equal("world."+opts.name,id);
  assert.equal(opts.type,"Item");
  assert.equal(opts.ownership.PLAYER,"OBSERVER");
  game.packs.set(id,pack);return pack;
 }}
}}};
globalThis.CONFIG={Folder:{documentClass:{createDocuments:async(rows,opts)=>{
 assert.equal(opts.pack,id);
 return rows.map(f=>{const row={...f,id:String(folders.length+1)};folders.push(row);return row});
}}},Item:{documentClass:{createDocuments:async(rows,opts)=>{
 assert.equal(opts.pack,id);assert.ok(rows.length<=40);
 if(stop&&docs.length)throw Error("interrupted");
 docs.push(...rows);return rows;
}}}};
const {setupEquipment,openEquipment,equipmentCatalog:catalog,equipmentDropAllowed}=await import("../scripts/equipment-library.mjs");
assert.equal(catalog.length,137);
await setupEquipment();assert.equal(state,"");
game.user=gm;
game.packs.set(id,pack);
await assert.rejects(setupEquipment(),/untouched/);
game.packs.clear();
await assert.rejects(setupEquipment(),/interrupted/);
assert.equal(state,"creating");assert.equal(docs.length,40);
const edited=docs[0];edited.img="worlds/test/custom.webp";
stop=false;pack.locked=true;
await assert.rejects(setupEquipment(),/Unlock/);
pack.locked=false;
await setupEquipment();await setupEquipment();
assert.equal(state,"complete");
assert.equal(docs.length,137);
assert.equal(new Set(docs.map(i=>i.flags[ns].equipmentId)).size,137);
assert.equal(folders.length,20);
assert.ok(folders.every(f=>f.sorting==="a"));
assert.equal(edited.img,"worlds/test/custom.webp");
for(const row of docs){
 const source=catalog.find(i=>i.name===row.name);
 assert.equal(row.type,source.type);assert.deepEqual(row.system,source.system);
 assert.notEqual(row.system,source.system);
 assert.ok(source.img.startsWith("icons/"));
 if(process.env.FOUNDRY_PUBLIC)assert.ok(existsSync(join(process.env.FOUNDRY_PUBLIC,source.img)));
 if(row!==edited)assert.equal(row.img,source.img);
 assert.ok(folders.find(f=>f.id===row.folder)?.folder);
}
const item=name=>docs.find(d=>d.name===name);
const group=name=>folders.find(f=>f.id===item(name).folder).name;
assert.equal(group("Flight arrow"),"Ammunition");
assert.equal(item("Flight arrow").system.quantity,12);
assert.equal(item("Flight arrow").system.price,2.5);
assert.equal(group("Long sword"),"Swords & Blades");
assert.equal(item("Long sword").system.damageRoll,"1d8");
assert.equal(group("Buckler"),"Shields");
assert.equal(group("Backpack"),"Containers");
assert.equal(group("Day Rations"),"Provisions");
assert.equal(group("Hooded lantern"),"Lighting");
assert.equal(docs.filter(equipmentDropAllowed).length,112);
enabled=true;assert.ok(docs.every(equipmentDropAllowed));
game.user=pc;
assert.equal(docs.filter(equipmentDropAllowed).length,113);
openEquipment();assert.equal(opened,true);
pack.visible=false;assert.throws(openEquipment,/unavailable/);
console.log("137 equipment entries in 20 folders, recovery, permissions, images and sheet data verified");

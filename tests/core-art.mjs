import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {gearArt,magicArt,legacySpells} from "../scripts/core-art.mjs";
import {catalog} from "../scripts/gear.mjs";
import {library} from "../scripts/magic-library.mjs";
import {previewArt,legacyPreview,managedArt} from "../scripts/magic-art.mjs";
import data from "../scripts/spell-data.mjs";
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String}};
const {upgradeArt,replacement}=await import("../scripts/art-upgrade.mjs");
const {librarySpells}=await import("../scripts/magic.mjs");
const {spellItem}=await import("../scripts/spell-library.mjs");
const spells=librarySpells().map(spellItem);
assert.equal(spells.length,486);
assert.equal(Object.keys(legacySpells).length,90);
assert.equal(Object.keys(gearArt).length,137);
for(const row of catalog)assert.ok(row.img&&row.img===gearArt[row.name]);
const icons=new Set([...Object.values(gearArt),...Object.values(magicArt),...Object.values(legacySpells),...Object.values(data).map(e=>e.art)]);
for(const icon of icons)assert.match(icon,/^icons\/[a-zA-Z0-9/-]+\.(svg|webp)$/);
if(process.env.FOUNDRY_PUBLIC){
 const root=process.env.FOUNDRY_PUBLIC;
 const files=new Set(readdirSync(join(root,"icons"),{recursive:true}).map(p=>"icons/"+p.replaceAll("\\","/")));
 for(const icon of icons){
  assert.ok(files.has(icon),icon);
  const bytes=readFileSync(join(root,icon));
  if(icon.endsWith(".webp"))assert.equal(bytes.toString("ascii",8,12),"WEBP",icon);
  else assert.match(bytes.toString(),/<svg\b/i);
 }
}
const gm={id:"gm",isGM:true},ns="adnd2e-native",old="systems/"+ns+"/artwork/spells/";
const fire=spells.find(s=>s.name==="Fireball"),custom="worlds/test/custom.webp";
const magic=library.filter(e=>previewArt(e.key).startsWith("icons/"));
const entry=magic[0];
assert.ok(magic.length>200);
const magicItem={id:"m",type:"equipment",flags:{[ns]:{libraryKey:entry.key}},img:legacyPreview(entry.key)};
const prior=old+Object.keys(legacySpells)[0];
const rows=spells.map((s,i)=>({...s,id:String(i),img:prior}));
rows.push({...fire,id:"gm",img:custom});
const pack={documentName:"Item",locked:true,getDocuments:async()=>rows};
const packs=new Map([["world.adnd2e-spells",pack],["world.adnd2e-magic-items",{documentName:"Item",getDocuments:async()=>[magicItem]}]]);
const actors=[{items:[{...fire,id:"a",img:prior},{...catalog[1],id:"b",img:"icons/svg/item-bag.svg"}],
 updateEmbeddedDocuments:async function(type,patch){assert.equal(type,"Item");return update(this.items,patch)}}];
let done=false;
function update(list,changes){
 assert.ok(changes.length<=40);
 for(const change of changes){
  assert.deepEqual(Object.keys(change).sort(),["_id","img"]);
  list.find(x=>x.id===change._id).img=change.img;
 }
 return changes;
}
globalThis.game={packs,actors,items:[],scenes:[],user:{},users:{activeGM:gm},settings:{get:()=>done,set:()=>done=true}};
globalThis.CONFIG={Item:{documentClass:{updateDocuments:async(changes,opts)=>update(await packs.get(opts.pack).getDocuments(),changes)}}};
await upgradeArt();assert.equal(rows[0].img,prior);
game.user=gm;
await assert.rejects(upgradeArt(),/Unlock/);assert.equal(done,false);
assert.equal(magicItem.img,previewArt(entry.key));assert.ok(managedArt(magicItem.img));
assert.equal(actors[0].items[0].img,fire.img);assert.equal(actors[0].items[1].img,catalog[1].img);
pack.locked=false;await upgradeArt();assert.ok(done);
assert.deepEqual(rows.slice(0,486).map(i=>i.img),spells.map(i=>i.img));
assert.equal(rows.at(-1).img,custom);
assert.equal(replacement({...magicItem,img:legacyPreview(entry.key),system:{secretId:"secret"}}),undefined);
assert.equal(replacement({...catalog[0],img:custom}),undefined);
rows[0].img=custom;await upgradeArt();assert.equal(rows[0].img,custom);
console.log(icons.size+" Core paths, "+new Set(spells.map(i=>i.img)).size+" distinct spell icons, "+magic.length+" magic entries using Core");

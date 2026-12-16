import assert from "node:assert/strict";
import {library,makeEntry,searchLibrary,grantMagic,createPack,organizePack,applyArtwork,bindMagicDrop} from "../scripts/magic-library.mjs";
import {identifyItem} from "../scripts/magic-items.mjs";
const gm={id:"g",isGM:true},flags={magicVault:true},packs=new Map();
const actor=type=>({type,isOwner:true,getFlag:()=>true,items:[],async createEmbeddedDocuments(t,[data]){
 assert.equal(t,"Item");
 const i={...data,async update(p){for(const [k,v] of Object.entries(p))if(k==="name"||k==="img")this[k]=v;else this.system[k.slice(7)]=v}};
 this.items.push(i);return [i];
}});
const hero=actor("character"),chest=actor("npc");
globalThis.game={user:gm,users:{activeGM:gm},actors:{contents:[chest]},packs,journal:[{ownership:{default:0},getFlag:(ns,k)=>flags[k],setFlag:(ns,k,v)=>flags[k]=v}]};
let serial=0;
globalThis.foundry={utils:{randomID:()=>String(++serial)},documents:{collections:{CompendiumCollection:{createCompendium:async meta=>{
 assert.equal(meta.type,"Item");assert.equal(meta.ownership.PLAYER,"NONE");
 const pack={documentName:"Item",folders:{contents:folders},getDocuments:async()=>docs,collection:"world."+meta.name};
 packs.set(pack.collection,pack);return pack;
}}}}};
const docs=[],folders=[];
globalThis.CONFIG={Folder:{documentClass:{createDocuments:async(data,opts)=>{
 assert.ok(packs.has(opts.pack));
 const made=data.map(d=>({...d,id:"folder-"+(++serial)}));
 folders.push(...made);return made;
}}},Item:{documentClass:{createDocuments:async(data,opts)=>{
 assert.ok(packs.has(opts.pack));assert.ok(data.every(i=>!i.system.secretId));
 const added=data.map((d,n)=>({...d,id:String(docs.length+n)}));docs.push(...added);return added;
},updateDocuments:async(updates,opts)=>{
 assert.ok(packs.has(opts.pack));
 for(const u of updates){
  const k="img" in u?"img":"folder";
  assert.deepEqual(Object.keys(u),["_id",k]);
  docs[Number(u._id)][k]=u[k];
 }
 return updates;
}}}};
globalThis.Roll=class{async evaluate(){return {total:1}}};
assert.equal(library.length,466);
assert.equal(new Set(library.map(e=>e.key)).size,library.length);
assert.equal(new Set(library.map(e=>e.id)).size,18);
assert.equal(searchLibrary("Fire WAND","94")[0].title,"Wand of Fire");
assert.equal(searchLibrary("wand","89").length,0);
for(const e of library){
 for(const high of [false,true]){
  const {item,alias}=await makeEntry(e.key,async f=>{
   const [n,d]=f.split("d").map(Number);
   assert.ok(n>0&&d>0,f);
   return high?n*d:n;
  });
  assert.ok(alias&&item.name&&item.system.quantity>0,e.key);
  assert.doesNotMatch(item.name,/undefined|DM choice|^Special$/);
  if(e.special)assert.equal(item.name,e.title);
 }
}
const key=searchLibrary("wand fire")[0].key;
const wand=await grantMagic(hero,{key,hidden:true});
assert.equal(wand.img,undefined);assert.equal(wand.name,"Unidentified wand");assert.equal(wand.system.charges,0);
assert.doesNotMatch(JSON.stringify(wand),/Wand of Fire/);
await identifyItem(wand);assert.ok(wand.img.startsWith("systems/adnd2e-native/artwork/magic/"));
assert.equal(wand.name,"Wand of Fire");assert.equal(wand.system.charges,81);
const ring=await grantMagic(null,{key:searchLibrary("Clumsiness","91")[0].key,hidden:true});
assert.equal(chest.items[0],ring);assert.equal(ring.system.cursed,false);
await identifyItem(ring);assert.equal(ring.system.cursed,true);
await assert.rejects(grantMagic(hero,{key:"bad",hidden:true}));
const handlers={},root={addEventListener:(k,fn)=>handlers[k]=fn};
globalThis.ui={notifications:{info(){},warn:assert.fail}};
bindMagicDrop(root,hero);
handlers.drop({dataTransfer:{types:["text/plain"]}});
handlers.drop({preventDefault(){},stopImmediatePropagation(){},dataTransfer:{types:["application/x-adnd2e-magic"],getData:()=>JSON.stringify({key,hidden:false})}});
await new Promise(r=>setImmediate(r));
assert.equal(hero.items.length,2);
assert.equal(hero.items[1].name,"Wand of Fire");
assert.equal(await createPack(),466);
await assert.rejects(createPack(),/already exists/);
const pack=packs.get("world.adnd2e-magic-items");
assert.equal(folders.length,18);
const validate=()=>docs.slice(0,466).forEach((d,n)=>assert.equal(folders.find(f=>f.id===d.folder)?.name,library[n].label,d.name));
validate();
const snapshot=JSON.stringify(docs.map(d=>d.system));
for(const d of docs)d.folder=null;
folders.splice(1);
docs.push({id:"466",system:{notes:"Custom item"}},{id:"467",folder:"custom",system:docs[0].system});
pack.locked=true;
await assert.rejects(organizePack(),/Unlock/);
pack.locked=false;
assert.equal(await organizePack(),466);
validate();
assert.equal(folders.length,18);
assert.equal(docs[466].folder,undefined);
assert.equal(docs[467].folder,"custom");
assert.equal(JSON.stringify(docs.slice(0,466).map(d=>d.system)),snapshot);
assert.equal(await organizePack(),0);
assert.equal(folders.length,18);
assert.ok(docs.slice(0,466).every(d=>d.img?.startsWith("systems/adnd2e-native/artwork/magic/")));
const beforeArt=JSON.stringify(docs.map(d=>d.folder));
for(const d of docs.slice(0,466))d.img="icons/svg/item-bag.svg";
docs[0].img="worlds/private/custom.webp";
assert.equal(await applyArtwork(),465);
assert.equal(docs[0].img,"worlds/private/custom.webp");
assert.equal(await applyArtwork(),0);
assert.equal(JSON.stringify(docs.map(d=>d.folder)),beforeArt);
assert.equal(JSON.stringify(docs.slice(0,466).map(d=>d.system)),snapshot);
game.user={id:"player"};
await assert.rejects(applyArtwork(),/GM/);
await assert.rejects(organizePack(),/GM/);
await assert.rejects(grantMagic(hero,{key,hidden:false}),/GM/);
await assert.rejects(createPack(),/GM/);

// Simulate a clean world, a second login, an older world and a partial import.
const {registerMagicLibrary,setupMagicLibrary}=await import("../scripts/magic-library.mjs");
let ready,state="";
game.settings={register:(n,k,s)=>assert.equal(s.scope,"world"),get:()=>state,set:async(n,k,v)=>{state=v}};
globalThis.Hooks={once:(hook,fn)=>{assert.equal(hook,"ready");ready=fn}};
registerMagicLibrary();
packs.clear();docs.length=folders.length=0;
await ready();
assert.equal(packs.size,0);
game.user=gm;
await Promise.all([ready(),setupMagicLibrary()]);
assert.equal(state,"complete");
assert.equal(packs.size,1);
assert.equal(docs.length,466);
assert.equal(folders.length,18);
validate();
assert.ok(docs.every(d=>d.img.startsWith("systems/adnd2e-native/artwork/magic/")));
assert.equal(new Set(docs.map(d=>d.flags["adnd2e-native"].libraryKey)).size,466);
docs[0].img="worlds/test/custom.webp";
docs[1].img="icons/svg/item-bag.svg";
docs[1].folder=null;
state="";
await ready();
assert.equal(docs[0].img,"worlds/test/custom.webp");
assert.ok(docs[1].img.startsWith("systems/adnd2e-native/artwork/magic/"));
validate();
docs.pop();
await ready();
assert.equal(docs.length,465);
state="creating";
await ready();
assert.equal(state,"complete");
assert.equal(docs.length,466);
assert.equal(new Set(docs.map(d=>d.flags["adnd2e-native"].libraryKey)).size,466);
assert.equal(docs[0].img,"worlds/test/custom.webp");
validate();
console.log("Automatic pack setup, legacy artwork, resume and repeat login passed");

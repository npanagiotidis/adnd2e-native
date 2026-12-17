import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String},documents:{collections:{}}};
let state="",fail=true;
const gm={isGM:true,id:"g"},items=[],folders=[];
const pack={collection:"world.adnd2e-spells",documentName:"Item",folders,getIndex:async()=>items};
globalThis.game={packs:new Map(),user:{},users:{activeGM:gm},settings:{get:(_,key)=>key==="spellLibrary090"?state:undefined,set:(_,k,v)=>state=v}};
globalThis.ui={notifications:{info(){}}};
foundry.documents.collections.CompendiumCollection={createCompendium:async opts=>{
 assert.equal(opts.ownership.PLAYER,"OBSERVER");
 game.packs.set(pack.collection,pack);return pack;
}};
globalThis.CONFIG={Folder:{documentClass:{createDocuments:async rows=>rows.map(r=>{
 const f={...r,id:"f"+folders.length};folders.push(f);return f;
})}},Item:{documentClass:{createDocuments:async rows=>{
 if(fail&&items.length)throw Error("interrupted");
 items.push(...rows);return rows;
}}}};
const {setupSpells,cardFor,optionsFor}=await import("../scripts/spell-library.mjs");
await setupSpells();assert.equal(state,"");
game.user=gm;game.packs.set(pack.collection,pack);
await assert.rejects(setupSpells(),/untouched/);game.packs.clear();
await assert.rejects(setupSpells(),/interrupted/);
assert.equal(state,"creating");assert.equal(items.length,40);
items[0].system.notes="custom";fail=false;
await setupSpells();await setupSpells();
assert.equal(items[0].system.notes,"custom");assert.equal(state,"complete");
assert.equal(folders.length,18);assert.equal(items.length,486);
const cards=items.map(cardFor);
assert.equal(new Set(cards.map(c=>c.id)).size,486);
assert.equal(cards.filter(c=>c.book==="Wizard").length,312);
for(const [i,c] of cards.entries()){
 const row=items[i],folder=folders.find(f=>f.id===row.folder);
 assert.equal(folder.name,"Level "+c.level);
 assert.equal(folders.find(f=>f.id===folder.folder).name,c.book);
 assert.ok(c.hint||c.rows.some(r=>r.label==="PHB scan"),c.name);
 assert.ok(c.rows.some(r=>r.label==="Components"),c.name);
 assert.match(row.img,/^icons\/[a-zA-Z0-9/-]+\.(webp|svg)$/);
}
const fire=cards.find(c=>c.name==="Fireball");
assert.equal(fire.rows.find(r=>r.label==="Casting time").value,"3");
const l={learn:[fire],known:[],prepared:[]},view={books:[{label:"Book",levels:[l]}]};
assert.equal(optionsFor(view,fire.id)[0].cmd,"rollLearn");
l.learn=[];l.known=[fire];view.open=true;
assert.deepEqual(optionsFor(view,fire.id),[]);
view.rested=true;assert.equal(optionsFor(view,fire.id)[0].cmd,"memorize");
l.full=true;assert.deepEqual(optionsFor(view,fire.id),[]);
view.open=false;l.prepared=[{...fire,area:true}];
assert.deepEqual(optionsFor(view,fire.id).map(a=>a.cmd),["cast","area"]);
l.prepared=[{id:"ranger.1.animal-friendship"}];
assert.equal(optionsFor(view,"priest.1.animal-friendship")[0].id,l.prepared[0].id);
console.log("Spell compendium verified");

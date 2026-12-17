import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {library,makeEntry} from "../scripts/magic-library.mjs";
import {artRoot,itemArt,previewArt,legacyPreview,legacyItemArt,managedArt} from "../scripts/magic-art.mjs";
globalThis.game={user:{id:"gm",isGM:true},users:{activeGM:{id:"gm"}}};
const root=join(import.meta.dirname,"../artwork/magic"),used=new Set();
function check(img){
 assert.ok(img?.startsWith(artRoot),img);
 const f=img.slice(artRoot.length);
 assert.match(f,/^[a-z0-9]+\.(svg|jpe?g)$/);
 assert.ok(existsSync(join(root,f)),f);
 used.add(f);
}
for(const e of library){
 check(legacyPreview(e.key));assert.ok(managedArt(previewArt(e.key)));
 for(const high of [true,false]){
  const {item}=await makeEntry(e.key,async f=>{
   const [n,d]=f.split("d").map(Number);return high?n*d:n;
  });
  assert.equal(item.img,previewArt(e.key));check(legacyItemArt(item.name));assert.ok(managedArt(itemArt(item.name)));
 }
}
assert.deepEqual([...used].sort(),readdirSync(root).sort());
for(const f of used){
 const data=readFileSync(join(root,f));
 if(f.endsWith(".svg")){
  assert.match(data.toString(),/<svg\b/i);
  assert.doesNotMatch(data.toString(),/<script|<foreignObject|\son\w+=|href=["'](?!#)|url\((?!#)/i);
 }else assert.equal(data.readUInt16BE(),0xffd8);
}
console.log(library.length+" entries, "+used.size+" self-contained artwork files");

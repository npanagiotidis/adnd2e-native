import {server} from "./bridge.mjs";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const m=JSON.parse(await readFile("out/system.json","utf8"));
const s=server(async(tag,file)=>{
 assert.equal(tag,file==="system.json"?null:"v"+m.version);
 return readFile("out/"+file);
});
await new Promise((ok,fail)=>s.once("error",fail).listen(38172,"127.0.0.1",ok));
try{
 const manifest=await (await fetch(m.manifest)).json();
 assert.deepEqual(manifest,m);
 const response=await fetch(manifest.download);
 assert.equal(response.status,200);
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile("out/system.zip"));
 assert.equal((await fetch(m.manifest,{headers:{Origin:"https://example.org"}})).status,403);
 assert.equal((await fetch(m.manifest+"/other")).status,404);
 console.log("Loopback, manifest, versioned ZIP, integrity and request restrictions OK");
}finally{s.close()}
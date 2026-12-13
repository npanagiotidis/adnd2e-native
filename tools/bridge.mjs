import http from "node:http";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
const repo="npanagiotidis/adnd2e-native", host="127.0.0.1", port=38172;
const origin="http://"+host+":"+port, run=promisify(execFile);
async function download(tag,file){
 const args=["release","download",...(tag?[tag]:[]),"--repo",repo,"--pattern",file,"--output","-"];
 return (await run("gh",args,{encoding:"buffer",maxBuffer:32*1024*1024,timeout:25000,windowsHide:true,env:{...process.env,GH_PROMPT_DISABLED:"1"}})).stdout;
}
export function server(fetchAsset=download){
 let current,loading;
 async function latest(){
  const m=JSON.parse(await fetchAsset(null,"system.json"));
  if(m.id!=="adnd2e-native"||!/^\d+\.\d+\.\d+$/.test(m.version)||m.manifest!==origin+"/system.json"||m.download!==origin+"/"+m.version+"/system.zip")throw Error("Invalid manifest");
  return m;
 }
 return http.createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  if(req.headers.host!==host+":"+port||req.headers.origin||!["GET","HEAD"].includes(req.method))return res.writeHead(403).end();
  try{
   if(req.url==="/system.json"){
    loading??=latest().finally(()=>loading=null);
    current=await loading;
    return res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify(current));
   }
   const match=/^\/(\d+\.\d+\.\d+)\/system\.zip$/.exec(req.url);
   if(!match)return res.writeHead(404).end();
   const tag="v"+match[1];
   const [zip,hash]=await Promise.all([fetchAsset(tag,"system.zip"),fetchAsset(tag,"sha256.txt")]);
   if(createHash("sha256").update(zip).digest("hex")!==hash.toString().trim())throw Error("Checksum");
   return res.writeHead(200,{"Content-Type":"application/zip","Content-Length":zip.length}).end(zip);
  }catch{console.error("Release unavailable. Check gh auth status, private release and checksum.");res.writeHead(502).end()}
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 server().listen(port,host,()=>console.log("Foundry manifest: "+origin+"/system.json"));

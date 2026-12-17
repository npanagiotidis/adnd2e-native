import {ravenEnabled,ravenRow} from "./ravenloft.mjs";
import {publishSaves} from "./area-saves.mjs";
const ns="adnd2e-native";
export async function encounter(a,kind,stats){
 if(!ravenEnabled()||!game.user.isGM||a.flags?.[ns]?.world!=="ravenloft")throw Error("Enable Ravenloft as GM.");
 const odor=kind==="Death Odor";
 if(odor&&a.flags[ns].bestiaryId!=="zomblord-0-0")throw Error("Requires Zombie Lord.");
 const targets=[...new Map([...game.user.targets].map(t=>[t.actor?.uuid,t.actor])).values()];
 if(!targets.length||targets.some(b=>b?.type!=="character"))throw Error("Target the affected player characters first.");
 const rows=targets.map(b=>{
  if(!odor)return ravenRow(b,kind,0,"manual",1);
  const {target,bonus}=stats(b,"poison",0);
  if(!(target>0)||!Number.isFinite(bonus))throw Error("Check poison save for "+b.name);
  return {state:"pending",uuid:b.uuid,name:b.name,category:"Poison",target,bonus,deathOdor:true,risk:"GM resolves the effect"};
 });
 await publishSaves(null,kind,rows);
}
export async function resolveOdor(b,ok){
 if(ok)return;
 if(!ravenEnabled()||!game.user.isGM)throw Error("Ravenloft checks disabled.");
 const roll=await new Roll("1d6").evaluate();
 const effects=["Weakness","Cause disease","Lose 1 Constitution","Contagion","Nausea prevents action for 1d4 rounds","Death and reanimation under the Zombie Lord"];
 await roll.toMessage({speaker:{alias:"GM"},flavor:foundry.utils.escapeHTML(b.name+" - Death Odor: "+effects[roll.total-1]+". GM applies manually.")},{messageMode:"gmroll"});
}

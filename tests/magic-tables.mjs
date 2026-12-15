import assert from "node:assert/strict";
import {rows,groups,enchanted,adjustment} from "../scripts/magic-tables.mjs";
const dice=(...nums)=>async formula=>{
 const [count,sides]=formula.split("d").map(Number);
 const n=nums.shift()??count;
 assert.ok(n>=count&&n<=count*sides,formula+" invalid "+n);
 return n;
};
const get=async(n,...nums)=>(await enchanted(n,dice(...nums))).item;
for(const r of Object.values(rows))assert.equal(r.length,20);
assert.equal(groups.length,18);
let count=0;
for(const [max,id] of groups){
 const sides=rows[id]?1:6;
 for(let sub=1;sub<=sides;sub++)for(let d=1;d<=20;d++){
  const item=await get(max,...(sides===1?[]:[sub]),d);
  assert.ok(item.name&&!/undefined|DM choice|^!|^#/.test(item.name),item.name);
  assert.ok(item.system.quantity>=1);
  if(item.type==="armor")assert.ok(Number.isInteger(item.system.armorValue));
  count++;
 }
}
for(let s=1;s<=10;s++)for(let d=1;d<=20;d++){
 const item=await get(100,3,20,s,d);
 assert.ok(item.name&&!item.name.includes("undefined"));
 count++;
}
for(let d=1;d<=20;d++){
 assert.equal((await get(61,20,d)).type,"armor");
 assert.equal((await get(61,1,d)).system.magicBonus,adjustment(d,true));
 assert.equal((await get(76,1,6,d)).system.magicBonus,adjustment(d,false));
 count++;
}
assert.equal((await get(61,8,11)).system.armorValue,6);
assert.equal((await get(75,15,20)).system.armorValue,6);
assert.equal((await get(61,20,11)).system.charges,20);
assert.equal((await get(100,1,1,20,17)).system.quantity,17);
assert.equal((await get(100,3,20,10,7)).system.cursed,true);
assert.equal((await get(40,1,4)).system.cursed,true);
assert.equal((await get(41,1,10)).system.charges,50);
assert.equal((await get(41,6)).system.charges,1);
assert.equal((await get(42,1,6)).system.charges,25);
assert.equal((await get(45,1,20)).system.charges,100);
assert.equal((await get(45,1,1)).system.charges,81);
assert.equal((await get(1,3,4)).name,"Potion of Healing");
assert.equal((await get(1,6,19,80)).system.charges,4);
assert.match((await get(21,1,19,71,4)).name,/Priest scroll - L7/);
assert.match((await get(21,1,19,70,6)).name,/Wizard scroll - L9/);
assert.equal((await get(21,5,19)).system.cursed,true);
const choice=await enchanted(43,dice(20),async(k,items)=>items.at(-1));
assert.equal(choice.item.name,"Wand of Wonder");
await assert.rejects(enchanted(100,dice(1,20,4,20),async()=>null),/cancelled/);
console.log(count+" category, subtable and equipment paths plus charges, scrolls and curses OK");

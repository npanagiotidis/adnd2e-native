import assert from "node:assert/strict";
import {rollMagicItem,describeLoot} from "../scripts/treasure.mjs";
const gm={id:"gm",isGM:true};
globalThis.game={user:gm,users:{activeGM:gm}};
const base={group:45,curse:0,charges:"table"};
const run=async(opts,seq)=>{
 const result=await rollMagicItem({...base,...opts},async f=>{
  const [formula,value]=seq.shift();
  assert.equal(f,formula);return value;
 });
 assert.equal(seq.length,0);
 return result;
};
const wand=()=>[["1d20",1],["1d20",2]];
assert.equal((await run({},wand())).item.system.charges,82);
const full=await run({group:0,charges:"full",curse:25},[["1d100",43],...wand(),["1d100",25]]);
assert.equal(full.item.system.charges,100);
assert.equal(full.item.system.cursed,true);
assert.equal(full.curseRoll,25);
assert.equal(describeLoot({coins:{},items:[full]}),"1 x Unidentified wand");
const random=await run({charges:"random",curse:25},[...wand(),["1d100",9],["1d100",26]]);
assert.equal(random.item.system.charges,9);
assert.equal(random.item.system.cursed,false);
const half=await run({group:42,charges:"half"},[["1d20",1],["1d6",1]]);
assert.equal(half.item.system.charges,13);
const single=await run({group:41,charges:"random"},[["1d20",6],["1d10",1]]);
assert.equal(single.item.system.charges,1);
const cursed=await run({group:40,curse:100},[["1d6",1],["1d20",4]]);
assert.equal(cursed.item.system.cursed,true);
const potion=await run({group:20,curse:100},[["1d6",1],["1d20",1]]);
assert.equal(potion.item.system.cursed,false);
for(const v of [{curse:101},{curse:-1},{curse:0.1},{group:43},{charges:"bad"}])
 await assert.rejects(rollMagicItem({...base,...v}),/Choose|Select/);
game.user={id:"p"};
await assert.rejects(rollMagicItem(base),/Active GM/);

import assert from "node:assert/strict";
import {recordFor,powerCheck,nextStage,requestRaven,stages,outcome} from "../scripts/ravenloft.mjs";
const gm={id:"me",isGM:true},other={id:"other",isGM:true},player={id:"pc",isGM:false};
const a={uuid:"Actor.1",name:"<Cleric>",type:"character",system:{identity:{className:"Cleric",level:5,alignment:"LG"},abilities:{wisdom:{value:12,temporary:0}}}};
const b={...a,uuid:"Actor.2"};
const messages=[],forms=[],rolls=[],saved=new Map();
let enabled=true,published=0;
globalThis.game={user:gm,users:{contents:[gm,other,player]},settings:{
 get:(_,k)=>k==="ravenloftChecks"?enabled:saved.get(game.user.id),
 set:async(_,k,v)=>{assert.equal(k,"ravenCorruption");saved.set(game.user.id,v)}
}};
globalThis.ChatMessage={create:async(m,o)=>{
 assert.deepEqual(m.whisper,["me"]);assert.equal(o.messageMode,"self");
 assert.ok(!m.flags);assert.ok(!(m.flavor??m.content).includes("<Cleric>"));messages.push(m);
}};
globalThis.Roll=class{
 constructor(formula){this.formula=formula}
 async evaluate(){const [formula,n]=rolls.shift();assert.equal(this.formula,formula);this.total=n;return this}
};
globalThis.foundry={utils:{escapeHTML:s=>s.replaceAll("<","&lt;")},applications:{api:{DialogV2:{prompt:async()=>forms.shift()}}}};
const api={members:()=>[{actor:a}],publishSaves:async()=>published++};
assert.equal(stages.length,13);
assert.equal(nextStage(0,false),1);
assert.equal(nextStage(2,true),3);
assert.equal(nextStage(12,true),12);
assert.equal(nextStage(5,false),5);
for(const kind of ["Fear","Horror","Madness"]){
 for(let i=1;i<=10;i++)assert.ok(outcome(kind,i));
 assert.throws(()=>outcome(kind,11));
}
forms.push(null);
await requestRaven("Powers",api);assert.equal(messages.length,0);
forms.push({pc:"0",chance:"2",die:"6",progress:"auto",note:"first"});
rolls.push(["1d6",2]);
await requestRaven("Powers",api);
assert.equal(messages[0].rolls[0].total,2);
assert.equal(recordFor(a).stage,3);
assert.equal(recordFor(b).stage,0);
assert.match(recordFor(a).history[0].reason,/first/);
game.user=other;assert.equal(recordFor(a).stage,0);
game.user=gm;
rolls.push(["1d100",4]);
await powerCheck(a,5,100,false);
assert.equal(recordFor(a).stage,3);assert.equal(recordFor(a).history.length,2);
await assert.rejects(powerCheck(a,7,6));
await assert.rejects(powerCheck(a,1,7));
forms.push({pc:"0"},{stage:"2",note:"redemption"});
await requestRaven("Corruption",api);
assert.equal(recordFor(a).stage,2);
forms.push({pc:"0",mode:"private",bonus:"0",pick:"0",severity:"2"});
rolls.push(["1d20",1],["1d6",4]);
await requestRaven("Fear",api);
assert.match(messages.at(-1).flavor,/Flee/);
forms.push({pc:"0",mode:"table",pick:"10"});
await requestRaven("Horror",api);
assert.match(messages.at(-1).content,/System Shock/);
assert.equal(published,0);assert.equal(rolls.length,0);
forms.push({pc:"all",mode:"player",bonus:"0",effect:"manual",rounds:"1"});
await requestRaven("Madness",api);assert.equal(published,1);
game.user=player;
assert.throws(()=>recordFor(a));await assert.rejects(powerCheck(a,5));
game.user=gm;enabled=false;
await assert.rejects(requestRaven("Powers",api));assert.throws(()=>recordFor(a));
console.log("GM-only dice, stage progression, manual correction, second GM isolation and 30 outcomes OK");

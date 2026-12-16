import assert from "node:assert/strict";
import {registerIntelligent,mindView,mindAction,personality} from "../scripts/intelligent.mjs";
const gm={id:"g",isGM:true},p={id:"owner"},other={id:"other"},users=[gm,p,other];
users.activeGM=gm;
const hooks={},msgs=[],flags={magicVault:true};
const a={type:"character",name:"Hero",testUserPermission:u=>u===p,system:{
 abilities:{intelligence:{value:10,temporary:0},charisma:{value:10,temporary:0}},
 identity:{alignment:"LG",level:7},resources:{hitPoints:{max:53,value:53}}}};
const i={actor:a,name:"Ring",type:"equipment",system:{quantity:1,equipped:false,mindId:""},update:d=>i.system.mindId=d["system.mindId"]};
a.items=[i];
let enabled=false,form={intel:{valueAsNumber:15},ego:{valueAsNumber:12},alignment:{value:"CE"},voice:{value:"Telepathy"},purpose:{value:"secret"},powers:{value:"Light\nFlight"}};
globalThis.game={user:gm,users,actors:[a],settings:{register:(ns,k,o)=>assert.equal(o.default,false),get:()=>enabled},
 journal:[{ownership:{default:0},getFlag:(ns,k)=>flags[k],setFlag:(ns,k,v)=>flags[k]=v}]};
globalThis.Hooks={on:(k,f)=>hooks[k]=f};
globalThis.ChatMessage={create:m=>msgs.push(m)};
globalThis.foundry={utils:{escapeHTML:s=>s.replaceAll("<","&lt;"),randomID:()=>"abc"},applications:{api:{DialogV2:{prompt:d=>d.ok.callback(null,{form:{elements:form}})}}}};
registerIntelligent();
assert.equal(mindView(i),null);
enabled=true;
hooks.ready();
await mindAction(i,"mind-edit");
assert.equal(i.system.mindId,"abc");
assert.equal(JSON.stringify(i.system).includes("secret"),false);
assert.deepEqual(personality(a,flags.mindabc),{item:27,owner:27,loss:0,dominates:false});
i.system.equipped=true;
hooks.updateItem(i,{system:{equipped:true}});
assert.deepEqual(msgs[0].whisper,["g"]);
function hp(value){
 a.system.resources.hitPoints.value=value;
 hooks.updateActor(a,{system:{resources:{hitPoints:{value}}}});
}
hp(46);assert.equal(msgs.length,1);
hp(45);hp(44);assert.equal(msgs.length,2);
assert.match(msgs[1].content,/dominates/);
hp(53);assert.equal(msgs.length,2);
a.system.identity.alignment="CE";
hp(45);assert.equal(msgs.length,2);
flags.mindabc.ego=19;
hp(37);assert.match(msgs.at(-1).content,/disagrees/);
await mindAction(i,"mind-check");
assert.match(msgs.at(-1).content,/declared/);
form={choice:{value:"Light"},words:{value:"<hello>"}};
await mindAction(i,"mind-power");
assert.deepEqual(msgs.at(-1).whisper,["g","owner"]);
assert.doesNotMatch(msgs.at(-1).content,/Flight|secret/);
game.user=p;
assert.deepEqual(mindView(i),{held:true});
await assert.rejects(mindAction(i,"mind-power"));
await assert.rejects(mindAction(i,"mind-clear"));
await mindAction(i,"mind-talk");
assert.match(msgs.at(-1).content,/&lt;hello/);
i.system.secretId="hidden";
assert.equal(mindView(i),null);
i.system.secretId="";
game.user=other;
await assert.rejects(mindAction(i,"mind-talk"));
game.user=gm;
await mindAction(i,"mind-clear");
assert.equal(i.system.mindId,"");

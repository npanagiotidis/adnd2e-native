import assert from 'node:assert/strict';
const hooks={},msgs=[],formulas=[],rolls=[],ns="adnd2e-native",get=(o,k)=>k.split(".").reduce((r,i)=>r[i],o),set=(o,k,v)=>{const p=k.split('.'),key=p.pop();get(o,p.join('.'))[key]=v};
Object.assign(globalThis,{Hooks:{on:(n,f)=>hooks[n]=f,once:()=>{}},
foundry:{applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String,getProperty:get},documents:{ActiveEffect:{implementation:{getEffectStart:()=>({})}}}},
CONFIG:{statusEffects:[]},canvas:{ready:false,grid:{measurePath:()=>({distance:0})}},game:{user:{id:"gm",isGM:true},actors:[]},
ChatMessage:{getSpeaker:()=>({}),create:async m=>msgs.push(m)},document:{createElement:()=>({})},ui:{notifications:{warn:m=>{throw Error(m)}}},
Roll:class{constructor(f){this.formula=f;formulas.push(f)}async evaluate(){this.total=rolls.shift();assert.ok(Number.isInteger(this.total),this.formula);this.dice=[{total:this.total,results:[{result:this.total}]}];return this}async toMessage(){}}});
game.settings={get:(_,k)=>({criticalMode:"normal",fumbleMode:"none"})[k]};
const play=await import("../scripts/play.mjs");

let uid=0;
function make(name){
 const a={name,uuid:name,documentName:"Actor",type:"character",effects:[],items:[],
 system:{training:{round:"",strikes:0,attack:0,damage:0,used:[],magicalYears:0},combat:{saves:{spell:10},thac0:20,armorClass:10},identity:{alignment:"N",race:"Human",className:"Mage",level:5},resources:{hitPoints:{value:40,max:40}},abilities:{constitution:{value:13,temporary:0}},magic:{prepared:[]}},
 toObject(){return {system:structuredClone(this.system)}},
 async update(p){for(const [k,v] of Object.entries(p))set(this,k,v)},
 async createEmbeddedDocuments(_,docs){return docs.map(raw=>{
  const data=structuredClone({_id:"e"+(++uid),...raw}),e={active:true,id:data._id,statuses:new Set(data.statuses),getFlag:(ns,k)=>data.flags[ns][k],toObject:()=>structuredClone(data),setFlag:async(n,k,v)=>data.flags[n][k]=v,delete:async()=>this.deleteEmbeddedDocuments("",[data._id]),update:async p=>Object.assign(data,structuredClone(p))};
  this.effects.push(e);return e})},
 async updateEmbeddedDocuments(_,docs){for(const doc of docs)await this.effects.find(e=>e.id===doc._id).update(doc)},
 async deleteEmbeddedDocuments(_,ids){this.effects=this.effects.filter(e=>!ids.includes(e.id))}
 };return a;
}
const a=make("A"),b=make("B");
globalThis.fromUuid=async id=>id==="A"?a:b;
play.connect((actor,id)=>({kind:"wizard",name:id}),async()=>false);
function undo(){
 const m=msgs.filter(m=>m.flags?.[ns].undo&&!m.flags[ns].undo.done).at(-1);assert.ok(m);
 let btn;
 hooks.renderChatMessageHTML({isAuthor:true,getFlag:(n,k)=>m.flags[n][k],update:async p=>{for(let [k,v] of Object.entries(p))set(m,k,v)}},{querySelector:()=>null,append:b=>btn=b});
 return btn.onclick()
}
const {equip}=await import("../scripts/items.mjs");
const {magicView,magicAction,registerMagicItems,restoreBindings,bound,removable}=await import("../scripts/magic-items.mjs");
const {queue}=await import("../scripts/queue.mjs");
const gm=game.user,player={id:"p",active:true};
game.users={activeGM:gm,get:()=>gm};
game.user.targets=[{id:"b",actor:b}];
foundry.utils.randomID=()=>"r"+(++uid);
const vault={magicVault:true,entryhidden:{name:"Ring of Misfortune",hidden:{cursed:true,charges:0,chargeMax:0,chargeCost:1}}};
game.journal=[{ownership:{default:0},getFlag:(n,k)=>vault[k],setFlag:(n,k,v)=>vault[k]=v}];
registerMagicItems({equip});
b.items.get=id=>b.items.find(i=>i.id===id);
b.testUserPermission=u=>u===player;
b.updateEmbeddedDocuments=async(type,rows)=>{assert.equal(type,"Item");for(const {_id,...p} of rows)await b.items.get(_id).update(p)};
function item(id){
 const i={id,name:"Unidentified ring",type:"equipment",actor:b,isOwner:true,
 system:{quantity:1,secretId:"hidden",equipped:false,cursed:false},
 async update(p,o){
  if(hooks.preUpdateItem(i,p,o)===false)return;
  for(const [k,v] of Object.entries(p))if(k==="name")i.name=v;else set(i,k,v);
 }};
 b.items.push(i);return i;
}
const i=item("one"),other=item("two");
assert.equal(magicView(i).trueName,vault.entryhidden.name);
game.user=player;
assert.equal(magicView(i).trueName,undefined);
assert.equal(hooks.preUpdateItem(i,{"system.equipped":true}),false);
await equip(b,i.id);
const request=msgs.at(-1),msg={author:player,getFlag:(n,k)=>request.flags[n][k]};
assert.ok(!JSON.stringify(request).includes("Misfortune"));
game.user=gm;
await hooks.createChatMessage(msg,{},player.id);
assert.ok(bound(i));assert.equal(i.name,"Unidentified ring");
await hooks.createChatMessage(msg,{},player.id);
assert.ok(bound(i));
assert.throws(()=>removable(i),/bound/);
assert.equal(hooks.preUpdateItem(i,{"system.equipped":false}),false);
await assert.rejects(equip(b,i.id),/bound/);
other.system.equipped=true;await restoreBindings(b);assert.ok(bound(other));
const [normal,raven]=await b.createEmbeddedDocuments("ActiveEffect",["curse","ravenCurse"].map(kind=>({name:kind,statuses:[],flags:{[ns]:{kind,affliction:{kind}}}})));
let choice=null;
foundry.applications.api.DialogV2={prompt:async o=>{assert.ok(o.content.includes("Misfortune"));assert.ok(!o.content.includes("ravenCurse"));return choice}};
const cmd={id:"Remove Curse"};
a.system.magic.prepared=[cmd.id];
await assert.rejects(play.dispatch(a,cmd),/cancelled/);
assert.deepEqual(a.system.magic.prepared,[cmd.id]);
choice="0";await play.dispatch(a,cmd);
assert.ok(!bound(i)&&i.system.cursed&&bound(other));
assert.equal(b.effects.length,2);
assert.equal(a.system.magic.prepared.length,0);
assert.ok(!msgs.some(m=>!m.whisper&&m.content?.includes("Misfortune")));
await undo();assert.ok(bound(i));assert.deepEqual(a.system.magic.prepared,[cmd.id]);
choice="2";await play.dispatch(a,cmd);
assert.ok(!b.effects.includes(normal)&&b.effects.includes(raven));
assert.ok(bound(i)&&bound(other));
await magicAction(i,"release");assert.equal(i.system.equipped,false);
await equip(b,i.id);assert.ok(bound(i));
await magicAction(i,"lift");assert.ok(!bound(i));
assert.notEqual(i.system.secretId,other.system.secretId);
await magicAction(i,"identify");await magicAction(other,"identify");
assert.equal(i.system.cursed,false);assert.equal(other.system.cursed,true);
await magicAction(other,"release");await equip(b,other.id);assert.ok(bound(other));
game.user=player;
await assert.rejects(magicAction(other,"release"),/active GM/);
assert.equal(hooks.preUpdateItem(other,{"system.equipped":false,"system.cursed":true},{releaseBinding:true}),false);
await queue(()=>{});
console.log("Hidden equip, binding, GM selection, cancellation, spell consumption, undo, Ravenloft isolation, rebind and per-copy lifting OK");

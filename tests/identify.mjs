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
const magic=await import("../scripts/magic-items.mjs");
const gm=game.user,player={id:"p",active:true},flags={},dialogs=[],privateRolls=[];
game.users={activeGM:gm,get:id=>id===player.id?player:gm};
game.user.targets=[];
game.journal=[{ownership:{default:0},getFlag:(_,k)=>k==="magicVault"?true:flags[k],setFlag:async(_,k,v)=>flags[k]=v}];
foundry.utils.randomID=()=>String(++uid);
foundry.utils.escapeHTML=s=>String(s).replaceAll("<","&lt;");
foundry.applications.api.DialogV2={prompt:async d=>{
 assert.ok(dialogs.length,d.window.title);
 const next=dialogs.shift();
 if(next===null)return null;
 return d.ok.callback(null,{form:{elements:next}});
}};
Roll.prototype.toMessage=async function(m,o){privateRolls.push([m,o])};
play.connect((actor,id)=>actor.system.magic.prepared.includes(id)?{id,kind:"wizard",name:id,level:1}:null,async()=>false);
a.items.get=id=>a.items.find(i=>i.id===id);
a.testUserPermission=u=>u===player;
const item={actor:a,id:"ring",type:"equipment",name:"Ring of Ice",system:{quantity:1,power:"Hidden frost",notes:"Secret notes"},async update(p){for(const [k,v] of Object.entries(p))k==="name"?this.name=v:set(this,k,v)}};
a.items.push(item);
await magic.conceal(item,"Plain ring");
const row={id:item.id,key:item.system.secretId,count:3};
const choose={n0:{valueAsNumber:3}},approve={chance:{valueAsNumber:50}};
const cast=()=>play.dispatch(a,{id:"Identify"});
assert.ok(play.automatic("Identify"));
a.system.magic.prepared=["Identify"];
dialogs.push(choose,null);
await cast();
assert.deepEqual(a.system.magic.prepared,["Identify"]);
await assert.rejects(magic.prepareStudy(a,5,[{...row,count:6}]),/Invalid/);
await assert.rejects(magic.prepareStudy(a,5,[{...row,key:"old"}]),/changed/);
dialogs.push(choose,approve,{clue:{value:"A <cold> aura"}});
rolls.push(50,51);
await cast();
assert.equal(a.system.magic.prepared.length,0);
assert.equal(item.name,"Plain ring");
assert.equal(item.system.identifyClues,"A <cold> aura");
assert.equal(privateRolls.length,2);
assert.ok(privateRolls.every(([m,o])=>o.rollMode==="selfroll"&&m.whisper[0]===gm.id));
assert.ok(msgs.some(m=>m.content.includes("A &lt;cold")&&m.whisper[0]===gm.id));
assert.doesNotMatch(JSON.stringify(msgs),/Ring of Ice|Hidden frost|Secret notes/);
a.system.magic.prepared=["Identify"];
dialogs.push(choose);
await assert.rejects(cast(),/gains a level/);
assert.equal(a.system.magic.prepared.length,1);
a.system.identity.level++;
dialogs.push(approve,{clue:{value:"Defensive"}});
rolls.push(1);
await play.resolve(a,{id:"Identify",study:[{...row,count:1}]},[],player.id);
assert.deepEqual(msgs.at(-1).whisper,[gm.id,player.id]);
assert.equal(item.system.identifyClues,"A <cold> aura / Defensive");
game.user=player;
await assert.rejects(magic.magicAction(item,"clue"),/GM/);
assert.equal(magic.magicView(item).trueName,undefined);
game.user=gm;
dialogs.push({clue:{value:"Frost ward"}});
await magic.magicAction(item,"clue");
assert.ok(item.system.identifyClues.endsWith("Frost ward"));
const scroll={actor:a,id:"scroll",type:"equipment",name:"Wizard scroll - L1 Identify",system:{quantity:1,charges:1,chargeMax:1},update:item.update};
a.items.push(scroll);
const read=()=>play.dispatch(a,{id:"wizard.1.identify",scroll:{item:scroll.id,title:scroll.name,count:1,index:0}});
dialogs.push({n0:{valueAsNumber:1}},null);
await read();
assert.equal(scroll.system.charges,1);
dialogs.push({n0:{valueAsNumber:1}},approve,{clue:{value:"Worn on finger"}});
rolls.push(26);
await read();
assert.equal(scroll.system.charges,0);
assert.ok(item.system.identifyClues.endsWith("Worn on finger"));
await magic.identifyItem(item);
assert.equal(item.name,"Ring of Ice");
assert.equal(item.system.power,"Hidden frost");
assert.equal(item.system.identifyClues,"");
assert.equal(dialogs.length+rolls.length,0);
console.log("Identify approval, privacy, clues, failure lock, level up and full reveal passed");

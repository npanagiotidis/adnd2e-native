import assert from 'node:assert/strict';
const hooks={},msgs=[],formulas=[],rolls=[],ns="adnd2e-native",get=(o,k)=>k.split(".").reduce((r,i)=>r[i],o),set=(o,k,v)=>{const p=k.split('.'),key=p.pop();get(o,p.join('.'))[key]=v};
Object.assign(globalThis,{Hooks:{on:(n,f)=>hooks[n]=f,once:()=>{}},
foundry:{applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String,getProperty:get},documents:{ActiveEffect:{implementation:{getEffectStart:()=>({})}}}},
CONFIG:{statusEffects:[]},canvas:{ready:false,grid:{measurePath:()=>({distance:0})}},game:{user:{id:"gm",isGM:true},actors:[]},
ChatMessage:{getSpeaker:()=>({}),create:async m=>msgs.push(m)},document:{createElement:()=>({})},ui:{notifications:{warn:m=>{throw Error(m)}}},
Roll:class{constructor(f){this.formula=f;formulas.push(f)}async evaluate(){this.total=rolls.shift();assert.ok(Number.isInteger(this.total),this.formula);this.dice=[{total:this.total,results:[{result:this.total}]}];return this}async toMessage(){}}});
game.settings={get:(_,k)=>({criticalMode:"normal",fumbleMode:"none"})[k]};
const play=await import("../scripts/play.mjs");
const d=await import("../scripts/defenses.mjs");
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
const x={name:"Attack",bonus:0,ac:10,mode:"",weapon:"Bow",damageRoll:"1d6"};
async function run(actor,cmd,...numbers){
 game.user.targets=[{actor:b,id:"t"}];rolls.push(...numbers);
 if(cmd.id)actor.system.magic.prepared=[cmd.id];
 await play.dispatch(actor,cmd);assert.equal(rolls.length,0);
}
const hp=()=>b.system.resources.hitPoints.value,view=()=>d.defenseView(b);
const {catalog}=await import("../scripts/gear.mjs");
a.system.identity.className="Fighter";
a.system.proficiencies={weapons:["Long sword"],specialty:"Long sword",nonweapon:[]};
a.items=[structuredClone(catalog.find(i=>i.name==="Long sword"))];
Object.assign(a.items[0].system,{equipped:true,damageBonus:0});
const {equipmentAC}=await import("../scripts/items.mjs");
const {repairCost,broken}=await import("../scripts/durability.mjs");
const {repair}=await import("../scripts/shops.mjs");
const sword=a.items[0],armor={id:"mail",name:"Mail",type:"armor",system:{armorValue:5,equipped:true}};
sword.id="sword";
b.items.push(armor);
for(const actor of [a,b]){
 actor.items.get=id=>actor.items.find(i=>i.id===id);
 actor.system.resources.coins={pp:0,gp:10,ep:0,sp:0,cp:0};
 for(const item of actor.items){
  Object.assign(item.system,{quantity:1,durability:1,price:1000});
  item.update=async p=>{for(const [k,v] of Object.entries(p))set(item,k,v)};
 }
}
const s={id:"smith",name:"Anvil",smith:5,version:"v1"};
const npc={id:s.id,type:"npc",getFlag:()=>false,system:{resources:{coins:{pp:0,gp:0,ep:0,sp:0,cp:0}}}};
a.id=a.uuid;
let enabled=false,approve=true;
const player={id:"p",active:true};
game.actors.get=id=>[npc,a].find(actor=>actor.id===id);
game.users={activeGM:game.user};
game.settings.get=(_,k)=>({equipmentWear:enabled,criticalMode:"normal",fumbleMode:"none",shops:[s]})[k];
a.testUserPermission=u=>u===player;
foundry.applications.api.DialogV2={confirm:async()=>approve};
CONFIG.Actor={documentClass:{updateDocuments:async rows=>rows.map(({_id,...p})=>{
 const actor=game.actors.get(_id);
 for(const [k,v] of Object.entries(p))set(actor,k,v);
 return actor;
})}};
await run(a,x,1);
assert.equal(sword.system.durability,1);
enabled=true;
await run(a,x,1);
assert.ok(broken(sword));
await assert.rejects(run(a,x),/broken/);
await undo();
assert.equal(sword.system.durability,1);
assert.equal(equipmentAC(b),5);
await run(a,x,20,7);
assert.equal(equipmentAC(b),10);
assert.equal(armor.system.durability,0);
assert.equal(hp(),33);
await undo();
assert.equal(armor.system.durability,1);
assert.equal(hp(),40);
assert.equal(repairCost(sword,5),450);
const req={shop:s.id,version:s.version,pc:a.id,name:sword.name,item:sword.id,total:450,value:1};
const purse=o=>Object.entries(o.system.resources.coins).reduce((n,[k,v])=>n+v*({pp:500,gp:100,ep:50,sp:10,cp:1})[k],0);
await assert.rejects(repair({...req,total:1},player),/price/);
await assert.rejects(repair(req,{active:true}),/owner/);
approve=false;
assert.match(await repair(req,player),/declined/);
assert.equal(purse(a),1000);
approve=true;
const update=sword.update;
sword.update=async()=>{};
await assert.rejects(repair(req,player),/cancelled/);
assert.equal(purse(a),1000);assert.equal(purse(npc),0);
sword.update=update;
const results=await Promise.allSettled([repair(req,player),repair(req,player)]);
assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
assert.equal(purse(a),550);assert.equal(purse(npc),450);
assert.equal(sword.system.durability,10);
console.log("Optional wear, breakage, combat Undo, blacksmith permission, rollback and duplicate requests passed");

import assert from 'node:assert/strict';
const hooks={},msgs=[],formulas=[],rolls=[],ns="adnd2e-native",get=(o,k)=>k.split(".").reduce((r,i)=>r[i],o),set=(o,k,v)=>{const p=k.split('.'),key=p.pop();get(o,p.join('.'))[key]=v};
Object.assign(globalThis,{Hooks:{on:(n,f)=>hooks[n]=f,once:()=>{}},
foundry:{applications:{api:{HandlebarsApplicationMixin:x=>class{}},sheets:{}},utils:{escapeHTML:String,getProperty:get},documents:{ActiveEffect:{implementation:{getEffectStart:()=>({})}}}},
CONFIG:{statusEffects:[]},canvas:{ready:false,grid:{measurePath:()=>({distance:0})}},game:{user:{id:"gm",isGM:true},actors:[]},
ChatMessage:{getSpeaker:()=>({}),create:async m=>msgs.push(m)},document:{createElement:()=>({})},ui:{notifications:{warn:m=>{throw Error(m)}}},
Roll:class{constructor(f){this.formula=f;formulas.push(f)}async evaluate(){this.total=rolls.shift();assert.ok(Number.isInteger(this.total),this.formula);this.dice=[{total:this.total,results:[{result:this.total}]}];return this}async toMessage(){}}});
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
assert.equal(play.playView(a).training.rate,3);
a.system.combat.loadHit=-2;
b.system.combat.loadAC=3;
await run(a,x,7,5);
assert.equal(formulas.at(-2),"1d20 + (-1)");
assert.equal(hp(),35);
await undo();
await run(a,x,6);
assert.equal(hp(),40);
delete a.system.combat.loadHit;
delete b.system.combat.loadAC;
await run(a,x,20,7);
assert.equal(formulas.at(-2),"1d20 + (1)");
assert.equal(formulas.at(-1),"(1d8) * 1 + (2)");
await undo();
assert.equal(hp(),40);
{
 const {begin,plan,execute}=await import("../scripts/declarations.mjs");
 const prev=game.user.targets,scene={id:"scene",tokens:new Map()};
 game.users={get:()=>game.user,activeGM:game.user};
 foundry.utils.randomID=()=>"round1";
 foundry.applications.api.DialogV2={prompt:async()=>[1,""]};
 const battle=game.combat={id:"fight",round:1,started:true,scene,flags:{[ns]:{}},getFlag(n,k){return this.flags[n][k]},
  async update(data){for(const [k,v] of Object.entries(data))k.includes(".")?set(this,k,v):this[k]=v},
  async updateEmbeddedDocuments(_,changes){for(const u of changes)this.combatants.get(u._id).initiative=u.initiative;
   this.turns.sort((l,r)=>l.initiative-r.initiative);this.combatant=this.turns[0]}};
 const data={};hooks.combatStart(battle,data);await battle.update(data);
 const rows=battle.combatants=battle.turns=[b,a].map(actor=>{
  actor.testUserPermission=()=>true;
  Object.assign(actor.system.combat,{initiativeModifier:0,weaponSpeed:4});
  scene.tokens.set(actor.name,{parent:scene,id:actor.name,actor});
  return {actor,id:actor.name,parent:battle,flags:{[ns]:{}},getFlag:battle.getFlag,update:battle.update};
 });
 rows.get=id=>rows.find(c=>c.id===id);
 const first=rows.get("A"),second=rows.get("B");
 b.system.magic.prepared=["Magic Missile","Magic Missile"];
 game.user.targets=[scene.tokens.get("A")];rolls.push(9);
 await play.dispatch(b,{id:"Magic Missile"});assert.equal(formulas.at(-1),"1d10 + (1)");
 game.user.targets=[scene.tokens.get("B")];rolls.push(6);
 await play.dispatch(a,x);assert.equal(formulas.at(-1),"1d10 + (4)");
 await assert.rejects(play.dispatch(a,x),/Already declared/);
 game.user.targets=[];assert.equal(hp(),40);
 rolls.push(20,7);await begin(battle,play.resolve);
 assert.equal(hp(),33);assert.equal(plan(second).status,"interrupted");assert.equal(b.system.magic.prepared.length,1);
 await execute(battle,play.resolve);assert.equal(hp(),33);
 battle.combatant=second;await execute(battle,()=>assert.fail("lost spell"));
 await undo();assert.equal(hp(),40);assert.equal(plan(first).status,"pending");assert.equal(plan(second).status,"pending");assert.equal(b.system.magic.prepared.length,2);
 rolls.push(9);
 await hooks.combatTurnChange(battle,{combatantId:"A"},{combatantId:"B"});
 assert.equal(a.system.resources.hitPoints.value,31);
 assert.equal(b.system.magic.prepared.length,1);assert.equal(plan(second).status,"done");
 await undo();assert.equal(a.system.resources.hitPoints.value,40);
 battle.round++;assert.equal(plan(first),undefined);
 const tactics=await import("../scripts/tactics.mjs");
 const fresh=async()=>{const u={};hooks.combatRound(battle,u);await battle.update(u)};
 await fresh();
 a.system.resources.movement=12;b.system.resources.movement=9;
 const melee={...x,weapon:"Melee",charge:true};
 game.user.targets=[scene.tokens.get("B")];
 await assert.rejects(play.dispatch(a,{...melee,projectile:true}),/melee/);
 rolls.push(7);await play.dispatch(a,melee);
 assert.equal(tactics.stance(first),"Charge");
 game.user.targets=[scene.tokens.get("A")];rolls.push(8);
 await play.dispatch(b,{name:"Other",retreat:"Withdraw"});
 assert.deepEqual(plan(second).targets,[]);
 await begin(battle,play.resolve);
 assert.equal(second.initiative,6);
 assert.equal(tactics.stance(second),"Withdraw");
 await assert.rejects(play.dispatch(b,x),/retreating/);
 battle.combatant=first;rolls.push(20,4);
 await execute(battle,play.resolve);
 assert.equal(hp(),36);assert.equal(plan(first).status,"done");
 await undo();assert.equal(hp(),40);
 battle.round++;await fresh();assert.equal(tactics.stance(second),"");
 game.user.targets=[];rolls.push(4);
 await play.dispatch(b,{name:"Other",retreat:"Flee"});
 game.user.targets=[scene.tokens.get("B")];rolls.push(10);
 await play.dispatch(a,{...melee,charge:false});
 await begin(battle,play.resolve);
 assert.equal(tactics.stance(second),"Flee");
 const used=a.system.training.strikes;
 rolls.push(20,3);await play.dispatch(a,{...melee,charge:false,pursuit:true});
 assert.equal(hp(),37);assert.equal(a.system.training.strikes,used);
 await undo();assert.equal(hp(),40);
 battle.round++;assert.equal(tactics.stance(second),"");
 console.log("Charge, defender initiative, withdraw, flee and free rear attack OK");
 await fresh();
 a.type="npc";a.system.training.size="L";
 a.system.monster={attacks:[{name:"Claw",count:2,damage:"1d4",bonus:1},{name:"Bite",count:1,damage:"2d6+1",bonus:0,effect:"paralyzed",rounds:2}]};
 const routine={name:"Attack",routine:true};
 game.user.targets=[scene.tokens.get("B")];rolls.push(6);
 await play.dispatch(a,routine);
 assert.equal(formulas.at(-1),"1d10 + (6)");
 assert.equal(plan(first).speed,6);
 game.user.targets=[];rolls.push(12);
 await play.dispatch(b,{name:"Other",retreat:"Withdraw"});
 rolls.push(20,3,1,20,8);
 await begin(battle,play.resolve);
 assert.equal(a.system.training.strikes,3);assert.equal(play.playView(a).maximum,3);
 assert.equal(hp(),29);assert.equal(b.effects.some(e=>e.getFlag(ns,"kind")==="paralyzed"),true);
 assert.equal(formulas.at(-1),"(2d6+1) * 1 + (0)");
 assert.equal(formulas.at(-4),"(1d4) * 1 + (0)");
 await assert.rejects(play.dispatch(a,routine));
 await undo();assert.equal(hp(),40);
 assert.equal(plan(first).status,"pending");assert.equal(b.effects.some(e=>e.getFlag(ns,"kind")==="paralyzed"),false);
 a.system.monster.attacks[0].count=3;
 await assert.rejects(execute(battle,play.resolve),/Restore/);
 a.type="character";delete a.system.monster;delete a.system.training.size;
 console.log("Monster full attack: initiative, hit/miss/hit damage, frozen declaration, undo OK");
 delete game.combat;delete game.users;game.user.targets=prev;b.system.magic.prepared=[];
 delete foundry.applications.api.DialogV2;
 console.log("Declarations, stored targets, sorting, interruption, duplicate protection and undo OK");
}
a.system.identity.className="Mage";
delete a.system.proficiencies;
a.items=structuredClone(catalog.filter(i=>["Heavy crossbow","Heavy quarrel"].includes(i.name)));
a.items.get=id=>a.items.find(i=>i.id===id);
for(const i of a.items){
 i.id=i.name;
 Object.assign(i.system,{equipped:true,damageBonus:0});
 i.update=async p=>{for(const [k,v] of Object.entries(p))set(i,k,v)};
}
b.system.training.size="L";
await run(a,x,20,5);
assert.ok(formulas.at(-1).includes("1d6+1"));
assert.equal(hp(),35);
assert.equal(a.items.get("Heavy quarrel").system.quantity,0);
await undo();
assert.equal(hp(),40);
await run(a,x,1);
assert.equal(a.items.get("Heavy quarrel").system.quantity,0);
await undo();
assert.equal(a.items.get("Heavy quarrel").system.quantity,1);
assert.equal(a.items.get("Heavy quarrel").system.equipped,true);
a.items=[];
b.system.training.size="M";
await run(a,{id:"Stoneskin"},3);assert.equal(view().skins,3);
await run(a,x,1);assert.equal(view().skins,2);await undo();assert.equal(view().skins,3);
await run(a,x,20);assert.equal(hp(),40);assert.equal(view().skins,2);
await run(a,{id:"Magic Missile"},9);assert.equal(view().skins,0);assert.equal(hp(),31);await undo();assert.equal(view().skins,2);assert.equal(hp(),40);
await run(b,{id:"Mirror Image"},2);assert.equal(view().images,2);
await run(a,x,20,2);assert.equal(view().images,1);assert.equal(view().skins,2);
await run(a,x,1,2);assert.equal(view().images,1);
await run(a,{id:"Magic Missile"},2,6);assert.equal(view().images,0);assert.equal(view().skins,0);assert.equal(hp(),34);
await undo();assert.equal(view().images,1);assert.equal(view().skins,2);assert.equal(hp(),40);
await run(a,{id:"Fireball"},15);assert.equal(view().images,1);assert.equal(view().skins,1);assert.equal(hp(),25);
b.effects=[];
await run(a,{id:"Protection From Normal Missiles"});await run(a,x,20);assert.equal(hp(),25);
await run(a,{...x,enchanted:true},20,5);assert.equal(hp(),21);
assert.equal(d.reduction({dice:[{results:[{result:1},{result:2},{result:4}]}]}),2);
b.effects=[];await run(b,{id:"Shield"});await run(a,x,16);assert.equal(hp(),21);
await run(a,{id:"Magic Missile"});assert.equal(hp(),21);
await run(a,{id:"Magic Missile",rear:true},10);assert.equal(hp(),11);
globalThis.ADND2E={RuleEngine:{checkResistance:async()=>({applicable:false})}};
b.effects=[];b.system.identity.level=1;await run(a,{id:"Sleep"},4);assert.ok(play.blocked(b));await undo();assert.ok(!play.blocked(b));
console.log("Sleep, defensive spell interactions and undo OK");
const life=await import("../scripts/revival.mjs");
assert.deepEqual([1,13,14,15,16,17,18,25].map(life.survival),[30,90,92,94,96,98,100,100]);
play.connect((actor,id)=>({kind:"priest",name:id}),async()=>false);
for(const who of [a,b])Object.assign(who.system.training,{bedDays:0,initialCon:0,conLoss:0,revived:0,failedRevival:false});
a.system.identity.className="Cleric";a.system.identity.level=14;
a.system.abilities.wisdom={value:16,temporary:0};
b.system.identity.level=4;
game.time={worldTime:100};
await play.actionLocal(b,"markDeath");
assert.ok(play.blocked(b));
const raise={id:"Raise Dead"},res={id:"Resurrection"};
let form={initial:"13",days:"1.25"};
foundry.applications.api.DialogV2={prompt:async()=>form};
await run(a,raise,90);
assert.equal(hp(),1);assert.equal(b.system.training.conLoss,1);assert.equal(b.system.training.revived,1);
assert.equal(b.system.training.bedDays,2);assert.ok(play.blocked(b));
await play.actionLocal(b,"bedDay");assert.equal(b.system.training.bedDays,1);await undo();
await undo();assert.ok(life.lifeView(b).dead);assert.equal(b.system.training.conLoss,0);assert.equal(hp(),11);
assert.deepEqual(a.system.magic.prepared,["Raise Dead"]);
form.days="14.01";await assert.rejects(run(a,raise),/time since death/);
assert.deepEqual(a.system.magic.prepared,["Raise Dead"]);
form.days="14";await run(a,raise,91);assert.ok(b.system.training.failedRevival);
await assert.rejects(play.dispatch(a,raise),/divine intervention/i);
await undo();assert.ok(!b.system.training.failedRevival);
b.system.identity.race="Elf";await assert.rejects(run(a,raise),/Race exception/);
form.shock=true;
await run(a,res,90,85);
assert.equal(hp(),40);assert.equal(b.system.training.bedDays,0);assert.equal(a.system.training.bedDays,4);
assert.equal(a.system.training.magicalYears,3);assert.ok(!play.blocked(b));assert.ok(play.blocked(a));
await undo();assert.ok(!play.blocked(a));assert.equal(a.system.training.magicalYears,0);assert.ok(life.lifeView(b).dead);
await run(a,res,90,86);assert.ok(life.lifeView(a).dead);await undo();
assert.ok(!life.lifeView(a).dead);assert.ok(life.lifeView(b).dead);
b.system.training.revived=13;b.system.training.initialCon=13;
await assert.rejects(run(a,res),/Lifetime/);
b.system.training.revived=0;
form.lifespan=true;await assert.rejects(run(a,res),/lifespan/);
delete form.lifespan;
form.days="51101";await assert.rejects(run(a,res),/time since death/);
form.days="51100";await run(a,res,90,85);
assert.equal(hp(),40);await undo();
b.effects=[];a.effects=[];a.system.identity.className="Fighter/Mage";a.system.identity.race="High Elf";
a.system.training.exceptional=97;
a.system.abilities.strength={value:18,temporary:0};
a.system.abilities.dexterity={value:19,temporary:0};
b.system.abilities.dexterity={value:16,temporary:0};
await run(a,{...x,weapon:"Long sword"},19,10);
assert.deepEqual(formulas.slice(-2),["1d20 + (3)","(1d6) * 1 + (5)"]);
await undo();
await run(a,{...x,weapon:"Bow"},19,4);
assert.deepEqual(formulas.slice(-2),["1d20 + (4)","(1d6) * 1 + (0)"]);
await undo();
b.system.abilities.wisdom={value:20,temporary:0};
play.connect((actor,id)=>({kind:"wizard",name:id,level:3}),async()=>{throw Error("Immune creature should skip save")});
await run(a,{id:"Hold Person"});assert.equal(b.effects.length,0);
b.system.abilities.constitution.value=20;
const beforeHP=hp();
await play.actionLocal(b,"regenerate",null,{querySelector:k=>({value:k.includes("Turns")?12:0})});
assert.equal(hp(),beforeHP+2);await undo();assert.equal(hp(),beforeHP);
console.log("Attack formulas, immunity, regeneration and rollback OK");
console.log("Revival limits, survival, elf eligibility, recovery, caster shock and undo OK");

{
 const {conditionRows,immune}=await import("../scripts/conditions.mjs");
 const opts={key:"paralyzed",mode:"auto",source:"natural",bonus:-2,rounds:3,fail:"2d6",success:"1"};
 b.effects=[];b.system.identity.race="Human";b.system.training.bedDays=0;
 let passed=false,last;
 play.connect((actor,id)=>({kind:"wizard",name:id,level:4}),async(actor,key,mod)=>{last=[key,mod];return passed});
 const check=key=>play.conditionAction(b,{...opts,key});
 await check("paralyzed");assert.deepEqual(last,["paralyzation",-2]);assert.ok(play.blocked(b));
 const data=b.effects[0].toObject();assert.equal(data.showIcon,2);assert.equal(data.img,"icons/svg/paralysis.svg");
 assert.equal(data.duration.value,180);assert.equal(conditionRows(b)[0].label,"Paralyzed");
 await play.conditionAction(b,{remove:b.effects[0].id});assert.equal(play.blocked(b),false);
 await undo();assert.ok(play.blocked(b));await undo();assert.equal(b.effects.length,0);
 await check("petrified");assert.equal(last[0],"petrification");assert.ok(play.blocked(b));await undo();
 const start=hp();rolls.push(6);await check("poisoned");assert.equal(hp(),start-6);assert.equal(last[0],"poison");
 assert.equal(play.blocked(b),false);await undo();assert.equal(hp(),start);assert.equal(b.effects.length,0);
 passed=true;await check("poisoned");assert.equal(hp(),start-1);assert.equal(b.effects.length,0);await undo();
 b.system.identity.race="Duergar";assert.ok(immune(b,"poisoned","magical"));passed=false;
 await check("paralyzed");assert.equal(b.effects.length,0);
 b.system.identity.race="Kender";await check("frightened");assert.equal(b.effects.length,0);
 b.system.identity.race="Human";b.system.abilities.wisdom.value=10;b.system.abilities.intelligence={value:10,temporary:0};
 a.system.identity.className="Mage";a.system.identity.level=5;a.effects=[];a.system.training.bedDays=0;
 await run(a,{id:"Fear"});assert.ok(play.blocked(b));assert.equal(b.effects[0].toObject().img,"icons/svg/terror.svg");
 await run(a,{id:"Remove Fear"});assert.equal(play.blocked(b),false);
 console.log("Condition icons, saves, immunity, removal, Fear, poison damage and undo OK");
}
{
 const caster=make("C"),victim=make("V"),friend=make("F");
 globalThis.fromUuid=async id=>({C:caster,V:victim,F:friend})[id];
 let passed=false,last;
 play.connect((actor,id)=>({kind:"wizard",name:id,level:4}),async(actor,key,mod)=>{last=[key,mod];return actor===friend||passed});
 game.user.targets=[{id:"V",actor:victim}];
 async function cast(id,...nums){
  caster.system.magic.prepared=[id];rolls.push(...nums);
  await play.dispatch(caster,{id});assert.equal(rolls.length,0);
  assert.deepEqual(caster.system.magic.prepared,[]);
 }
 const active=k=>victim.effects.find(e=>e.getFlag(ns,"kind")===k);
 const health=()=>victim.system.resources.hitPoints.value;
 await cast("Shout",9,6);assert.equal(health(),31);assert.ok(active("deaf"));
 await undo();assert.equal(health(),40);assert.equal(victim.effects.length,0);
 passed=true;await cast("Shout",9);assert.equal(health(),36);assert.ok(!active("deaf"));await undo();
 passed=false;await cast("Fire Storm",14);assert.equal(health(),26);await undo();
 await cast("Power Word, Stun",6);assert.ok(active("stunned"));assert.equal(formulas.at(-1),"2d4");await undo();
 await cast("Hold Monster");assert.ok(active("paralyzed"));assert.deepEqual(last,["spell",-3]);await undo();
 await cast("Glitterdust",3,4);assert.ok(active("Glitterdust"));assert.ok(active("blind"));await undo();
 const rule={mode:"damage",value:"@leveld6",shared:true,save:"half",category:"breath",mod:-2,cap:3,time:2,unit:1,base:0,per:0};
 game.settings={get:()=>({Custom:rule})};
 game.user.targets.push({id:"F",actor:friend});
 await assert.rejects(cast("Custom"),/breath/);assert.deepEqual(caster.system.magic.prepared,["Custom"]);
 victim.system.combat.saves.breath=friend.system.combat.saves.breath=12;
 await cast("Custom",11);assert.equal(formulas.at(-1),"3d6");assert.deepEqual(last,["breath",-2]);
 assert.equal(health(),29);assert.equal(friend.system.resources.hitPoints.value,35);await undo();
 assert.equal(health(),40);assert.equal(friend.system.resources.hitPoints.value,40);
 console.log("Spell automation, saves, shared damage and undo OK");
}
{
 const {receiveSave,renderSaves}=await import("../scripts/area-saves.mjs");
 const gm=game.user,owner={id:"P"},second={id:"Q"},caster=make("Mage"),v=make("One"),w=make("Two"),npc=make("NPC");
 game.users={activeGM:gm};game.messages=new Map();
 v.hasPlayerOwner=w.hasPlayerOwner=true;
 v.testUserPermission=u=>u===owner;w.testUserPermission=u=>u===second;
 const actors=[caster,v,w,npc];
 foundry.utils.fromUuidSync=id=>actors.find(a=>a.uuid===id);
 globalThis.fromUuid=async id=>foundry.utils.fromUuidSync(id);
 ChatMessage.create=async data=>{
  const msg={...data,id:"m"+msgs.length,author:game.user,getFlag:(n,k)=>msg.flags?.[n]?.[k],update:async p=>{for(const [k,v] of Object.entries(p))set(msg,k,v)}};
  msgs.push(msg);game.messages.set(msg.id,msg);return msg;
 };
 play.connect((a,id)=>({kind:"wizard",name:id,level:3}),async actor=>{assert.equal(actor,npc);return false},
 (actor,k,mod)=>({target:actor.system.combat.saves[k],bonus:mod+2}));
 const hp=a=>a.system.resources.hitPoints.value;
 async function fire(id,targets,...numbers){
  game.user.targets=targets.map(actor=>({id:actor.uuid,actor}));
  caster.system.magic.prepared=[id];rolls.push(...numbers);
  const start=msgs.length;
  await play.dispatch(caster,{id});
  assert.equal(rolls.length,0);
  return msgs.slice(start).find(m=>m.flags?.[ns].areaSave);
 }
 const answer=(card,i,author,n)=>receiveSave({author,getFlag:()=>({id:card.id,i}),rolls:[{formula:"1d20",dice:[{faces:20,results:[{result:n}]}],total:n}]},author.id,play.applyPlayerSave);
 const data=card=>card.getFlag(ns,"areaSave");
 const card=await fire("Fireball",[v,w,npc,v],17);
 assert.equal(data(card).rows.length,2);
 assert.deepEqual([hp(v),hp(w),hp(npc)],[40,40,23]);
 await answer(card,0,second,20);await answer(card,0,owner,45);
 assert.equal(hp(v),40);
 const elem=()=>({children:[],append(n){this.children.push(n)},querySelector:()=>null});
 document.createElement=elem;
 game.user=owner;
 const html=elem();renderSaves(card,html);
 const lines=html.children[0].children;
 assert.equal(lines[0].children[0].textContent,"Saving Throw");assert.equal(lines[1].children.length,0);
 let request;
 Roll.prototype.toMessage=async function(data,opts){if(!opts)return;assert.equal(opts.messageMode,"public");request=data.flags[ns].areaRoll};
 rolls.push(8);await lines[0].children[0].onclick();assert.deepEqual(request,{id:card.id,i:0});
 game.user=gm;
 await Promise.all([answer(card,0,owner,8),answer(card,0,owner,1),answer(card,1,second,7)]);
 assert.deepEqual([hp(v),hp(w)],[32,23]);
 assert.deepEqual(data(card).rows.map(r=>r.amount),[8,17]);
 await answer(card,1,gm,20);assert.equal(hp(w),23);
 await undo();await undo();await undo();
 assert.deepEqual([hp(v),hp(w),hp(npc)],[40,40,40]);assert.ok(data(card).cancelled);
 const cancelled=await fire("Fireball",[v],10);await undo();await answer(cancelled,0,owner,1);assert.equal(hp(v),40);
 const shout=await fire("Shout",[v],9);rolls.push(6);await answer(shout,0,gm,1);
 assert.equal(hp(v),31);assert.ok(v.effects.some(e=>e.getFlag(ns,"kind")==="deaf"));await undo();await undo();
 const hold=await fire("Hold Monster",[v]);await answer(hold,0,owner,20);
 assert.equal(v.effects.length,0);assert.ok(data(hold).rows[0].ok);
 const dust=await fire("Glitterdust",[v],4,3);await answer(dust,0,owner,1);
 assert.equal(v.effects.length,2);await undo();await undo();assert.equal(v.effects.length,0);
 assert.equal(await fire("Ice Storm",[v],12),undefined);assert.equal(hp(v),28);
 console.log("Player-owned AoE saves, permissions, concurrent rolls, duplicates, effects, no-save and undo OK");
 const {uniqueActors}=await import("../scripts/condition-panel.mjs");
 ui.notifications.info=()=>{};
 const group=uniqueActors([v,w,v,npc,undefined]);assert.equal(group.length,3);
 const opts={key:"stunned",operation:"apply",rounds:2,mode:"auto",source:"natural",bonus:0,fail:"0",success:"0"};
 game.user=owner;assert.throws(()=>play.groupCondition(group,opts),/GM only/);game.user=gm;
 await play.groupCondition(group,opts);
 const status=msgs.filter(m=>m.flags?.[ns].areaSave).at(-1);
 assert.equal(data(status).rows.length,2);assert.ok(play.blocked(npc));assert.ok(!play.blocked(v));
 await answer(status,0,owner,1);await answer(status,1,second,20);
 assert.ok(play.blocked(v));assert.ok(!play.blocked(w));
 await play.groupCondition(group,{...opts,operation:"timer",rounds:4});
 assert.equal(v.effects[0].toObject().duration.value,240);await undo();
 assert.equal(v.effects[0].toObject().duration.value,120);
 await play.groupCondition(group,{...opts,operation:"remove"});assert.ok(!play.blocked(v)&&!play.blocked(npc));await undo();
 assert.ok(play.blocked(v)&&play.blocked(npc));
 await undo();await undo();await undo();assert.ok(!play.blocked(v)&&!play.blocked(npc));
 w.system.identity.race="Kender";await play.groupCondition(group,{...opts,key:"frightened",mode:"none",rounds:0});
 assert.ok(!play.blocked(w)&&play.blocked(v));assert.equal(v.effects[0].toObject().duration.value,null);await undo();
 assert.throws(()=>play.conditionAction(v,{...opts,key:"poisoned",fail:"bad"}),/dice/);
 console.log("Group conditions, player saves, immunity, duration, removal and undo OK");
}

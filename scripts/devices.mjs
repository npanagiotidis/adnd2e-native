import {fireWard} from "./potions.mjs";
import {areaTargets,areaShapes} from "./automation.mjs";
import {classGroup} from "./core.mjs";
import {shielded,imageTarget,magicImpact} from "./defenses.mjs";
import {resisted,deviceSpell,unaffected} from "./resistance.mjs";
import {deal} from "./damage.mjs";

const ns="adnd2e-native",esc=v=>foundry.utils.escapeHTML(String(v));
const check=(v,m)=>{if(!v)throw Error(m)};
const blast=(name,type,formula="6d6",shape=areaShapes[name],cost=2)=>({name,type,formula,shape,cost,save:true,minTwo:formula==="6d6"});
const ice={name:"Ice Storm",cost:1,formula:"3d10",type:"cold",shape:areaShapes["Ice Storm"]};
const fire=blast("Fireball","fire","8d6",undefined,1),bolt=blast("Lightning Bolt","lightning","8d6",undefined,1);
const powers={
 "wand of fire":[blast("Fireball","fire"),{name:"Burning Hands",type:"fire",damage:6,shape:["cone",12,10],cost:1}],
 "wand of lightning":[blast("Lightning Bolt","lightning"),blast("Forked Lightning Bolt","lightning","6d6",["line",40,10])],
 "wand of frost":[blast("Cone of Cold","cold","6d6",["cone",60,20]),ice],
 "wand of paralyzation":[{name:"Paralyzation",cost:1,condition:"paralyzed",save:true}],
 "wand of fear":[{name:"Fear",cost:1,condition:"frightened",save:true,shape:["cone",60,20]}],
 "wand of magic missiles":[{name:"Magic Missile",cost:1,formula:"1d4+1",type:"magic",missile:true}],
 "staff of power":[fire,bolt,blast("Cone of Cold","cold","8d4+8",["cone",40,8],1)],
 "staff of magi":[fire,bolt,ice],
 "staff of curing":[{name:"Cure Wounds",cost:1,formula:"3d6+3",heal:true}],
 "rod of terror":[{name:"Terror",cost:1,save:true,terror:true,shape:["aura",30]}]
};
function list(i){
 const name=String(i.name??'').trim().toLowerCase().replace(/^staff of the magi$/,"staff of magi");
 return i.type==="equipment"&&!i.system.secretId&&Object.hasOwn(powers,name)?powers[name]:[];
}
export const devicePowers=i=>list(i).map(({name,cost})=>({name,cost}));
export const canActivate=i=>!i.system.secretId&&!i.system.bag&&!i.system.ground&&i.system.quantity===1&&i.system.chargeMax>0&&(i.system.charges>=i.system.chargeCost||list(i).some(p=>p.cost<=i.system.charges));
export function deviceDamage(a,b,row,ok,adjust){
 return deal(a,b,ok?Math.floor(row.damage/2):row.damage,row.damageType,adjust,ok===false);
}
export async function chooseDevice(i){
 const options=list(i);
 if(!options.length)return {};
 const choices=options.map(p=>'<option value="'+p.name+'" '+(i.system.charges<p.cost?"disabled":"")+'>'+p.name+' ('+p.cost+')</option>').join("");
 const choice=await foundry.applications.api.DialogV2.prompt({window:{title:i.name+" / "+i.system.charges+" charges"},
  content:'<label>Power (charges)<select name="power">'+choices+'<option value="">Manual ('+i.system.chargeCost+')</option></select></label>'+
   '<label><input type="checkbox" name="area" checked> Preview area from one target</label><p>Target one token to aim, or uncheck for manual targets. Terror centers on the wielder. Verify range, class and line of sight. Manual spends charges only.</p>',
  rejectClose:false,ok:{label:"Continue",callback:(_,btn)=>({power:btn.form.elements.power.value,area:btn.form.elements.area.checked})}});
 if(!choice)return null;
 const p=options.find(v=>v.name===choice.power);
 if(!p)return {};
 const targets=choice.area&&p.shape?await areaTargets(i.actor,p.name,8,p.shape):[...game.user.targets];
 if(!targets)return null;
 check(targets.length&&targets.every(t=>t.actor&&t.visible),"Select visible targets first.");
 return {power:p.name,itemName:i.name,scene:canvas.scene.id,targets:targets.map(t=>t.id)};
}
function resolve(i,req,user){
 const options=list(i),p=options.find(v=>v.name===req.power);
 check(p&&req.itemName===i.name&&i.system.charges>=p.cost,"Check item, power and remaining charges.");
 check(req.scene===canvas.scene?.id&&Array.isArray(req.targets)&&req.targets.length>0&&req.targets.length<=(p.shape?200:1),"Check the scene and number of targets.");
 const targets=req.targets.map(id=>{
  const t=canvas.tokens.get(id);
  check(t?.actor&&(user.isGM||!t.document.hidden),"Target unavailable.");
  return t.actor;
 });
 check(new Set(targets.map(b=>b.uuid)).size===targets.length,"Select each actor only once.");
 return {p,targets};
}
export async function approveDevice(i,req,user){
 const {p,targets}=resolve(i,req,user);
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Magic item activation"},defaultYes:false,rejectClose:false,
  content:"<p>"+esc(user.name+" / "+i.actor.name+" / "+i.name+" / "+p.name+" ("+p.cost+" charges)")+"</p><p>"+esc(targets.map(b=>b.name).join(", "))+"</p><p>Confirm eligibility, range and targets.</p>"});
 check(ok,"Activation declined.");
 return targets.map(b=>b.uuid);
}
export function planDevice(i,req,user,api,approved){
 const {p,targets}=resolve(i,req,user),a=i.actor;
 check(user.isGM||targets.every((b,j)=>approved?.[j]===b.uuid),"GM approval required.");
 check(!api.isDead(a)&&!api.blocked(a),"Unable to use this item.");
 const patch={},now=game.time.worldTime;
 if(i.name.trim().toLowerCase().startsWith("wand of ")&&game.combat?.started){
  const round=game.combat.id+"/"+game.combat.round,prior=i.getFlag(ns,"wandRound");
  const uses=prior?.round===round?prior.uses:0;
  check(uses<(p.missile?2:1),"No more uses this round.");
  patch["flags."+ns+".wandRound"]={round,uses:uses+1};
 }
 if(p.missile)check(a.system.identity.className.split("/").some(c=>classGroup(c)==="wizard"),"Non-wizards need an attack roll. Resolve manually.");
 if(p.heal){
  const b=targets[0],hp=b.system.resources.hitPoints;
  check(!api.isDead(b)&&hp.max>0&&hp.value<hp.max,"Choose a living, injured target.");
  const log=(i.getFlag(ns,"curingLog")??[]).filter(r=>r.time>now-86400);
  check(log.length<2&&!log.some(r=>r.id===b.uuid),"Staff healing limit reached for this target or day.");
  patch["flags."+ns+".curingLog"]=[...log,{time:now,id:b.uuid}];
 }
 const rows=targets.map(b=>{
  if(!p.save||unaffected(a,b,deviceSpell(p)))return null;
  const {target,bonus}=api.illnessSave(b,"rod",0);
  check(target>0&&Number.isFinite(bonus),"Set the rod/staff/wand save for "+b.name);
  return {state:"pending",uuid:b.uuid,name:b.name,category:"Rod / Staff / Wand",target,bonus,device:true};
 });
 return {p,targets,rows,patch};
}
export async function activateDevice(i,plan,api){
 const {p,targets,rows}=plan,a=i.actor,title=i.name+" - "+p.name;
 const speaker=ChatMessage.getSpeaker({actor:a});
 const say=text=>ChatMessage.create({speaker,content:esc(text)});
 const roll=async(formula,label,minTwo=false)=>{
  const r=await new Roll(formula).evaluate();
  const extra=minTwo?r.dice[0].results.filter(d=>d.result===1).length:0;
  await r.toMessage({speaker,flavor:esc(label+(extra?" / ones count as 2, adjusted total "+(r.total+extra):""))});
  return r.total+extra;
 };
 const value=p.formula?await roll(p.formula,title,p.minTwo):p.damage;
 const blocked=b=>resisted(a,b,deviceSpell(p),null,(_,formula,label)=>roll(formula,label),(_,text)=>say(text));
 if(p.heal){if(!await blocked(targets[0]))await api.adjust(a,targets[0],value);return}
 if(p.terror){
  const loss=await roll("1d100",title+" - CHA loss on 01-20");
  if(loss<=20)await say(a.name+" - GM: apply permanent loss of 1 CHA.");
 }
 const pending=[];
 for(const [j,b] of targets.entries()){
  if(await blocked(b))continue;
  if(p.missile){
   if(shielded(b,false)){await say(b.name+" - Shield blocks Magic Missile");continue}
   if(await imageTarget(b,true,a))continue;
  }
  if(value)await magicImpact(b,1);
  const ward=fireWard(b,p.type,value,p.formula);
  if(!p.save){await deal(a,b,ward.damage,p.type,api.adjust);continue}
  const row=rows[j];
  row.bonus+=ward.bonus;
  if(p.condition){
   const rounds=p.condition==="paralyzed"?await roll("5d4",title+" - duration in rounds"):6;
   row.conditionRequest={key:p.condition,mode:"rod",source:"magical",rounds,bonus:0};
   row.risk=p.name+" for "+rounds+" rounds";
  }else if(p.terror){
   row.terror=true;row.risk="Motionless until GM clears terror. Success requires morale at -1.";
  }else Object.assign(row,{damage:ward.damage,damageType:p.type,half:true});
  pending.push(row);
 }
 if(pending.length)await api.publishSaves(a,title,pending);
}

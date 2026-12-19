import {fireWard} from "./potions.mjs";
import {drainLevel} from "./energy.mjs";
import {deal,damageResult,weaponType} from "./damage.mjs";
import {isMonster,validDuration} from "./monster.mjs";
import {tracked} from "./history.mjs";
import {publishSaves} from "./area-saves.mjs";
import {afflict,conditions,immune} from "./conditions.mjs";
import {contains} from "./automation.mjs";
const ns="adnd2e-native";
const check=(v,m)=>{if(!v)throw Error(m)};
const hp=a=>a.system.resources.hitPoints;
const esc=s=>foundry.utils.escapeHTML(String(s));
const gm=()=>game.user===game.users.activeGM;
const whisper=content=>ChatMessage.create({whisper:[game.user.id],content:esc(content)});
const valid=v=>/^(?:[1-9]\d?d[1-9]\d{0,2}(?:[+-]\d{1,3})?|[1-9]\d{0,3})$/.test(v);
export function silverHit(b,weapon,ammo,natural=0){
 const m=b?.system.monster;
 return !!(m?.silverBypass&&(ammo??weapon)?.silvered&&m.minimumMagic>Math.max(0,weapon?.magicBonus||0,ammo?.magicBonus||0,natural));
}
export function immunity(b,weapon,ammo,natural=0,hasElements=false){
 if(!isMonster(b)||!b.system.monster)return "";
 const p=b.system.monster,bonus=Math.max(0,weapon?.magicBonus||0,ammo?.magicBonus||0,natural);
 if(p.minimumMagic>bonus&&!silverHit(b,weapon,ammo,natural))return "Requires +"+p.minimumMagic+" or better"+(p.silverBypass?" or silver":"");
 const result=damageResult(b,1,weaponType(weapon,ammo));
 if(!hasElements&&result.percent===0)return "Immune to "+result.label+" (0%)";
 return "";
}
export function breathPlan(a){
 const m=a.system.monster;
 check(isMonster(a)&&m?.breathEnabled&&["cone","line","circle"].includes(m.breathShape),"Enable a breath weapon on this monster.");
 check(valid(m.breathDamage)&&m.breathLength>0&&m.breathWidth>0,"Check breath damage and dimensions.");
 return {damageType:m.breathType||"",shape:m.breathShape,length:m.breathLength,width:m.breathWidth,damage:m.breathDamage,mod:m.breathSave||0};
}
function preview(p,o,t,scale){
 const g=new PIXI.Graphics(),angle=Math.atan2(t.y-o.y,t.x-o.x);
 const point=(d,w)=>({x:o.x+(d*Math.cos(angle)-w*Math.sin(angle))*scale,y:o.y+(d*Math.sin(angle)+w*Math.cos(angle))*scale});
 const points=[],w=p.width/2;
 if(p.shape==="circle"){
  for(let i=0;i<64;i++){const r=Math.PI*i/32;points.push({x:t.x+p.length*scale*Math.cos(r),y:t.y+p.length*scale*Math.sin(r)})}
 }else{
  points.push(point(0,p.shape==="line"?w:0),point(p.length,w),point(p.length,-w));
  if(p.shape==="line")points.push(point(0,-w));
 }
 const coords=points.flatMap(v=>[v.x,v.y]);
 if(g.poly)g.poly(coords).fill({color:0xe47723,alpha:0.35}).stroke({width:3,color:0xffbd66});
 else g.lineStyle(3,0xffbd66).beginFill(0xe47723,.35).drawPolygon(coords).endFill();
 canvas.stage.addChild(g);return g;
}
export async function aimBreath(a,aim=[...game.user.targets]){
 const p=breathPlan(a),scene=canvas.scene;
 check(gm()&&canvas.ready&&aim.length===1,"Active GM: target one token to aim.");
 const active=a.getActiveTokens();
 const src=a.token?.object??canvas.tokens.controlled.find(t=>t.actor===a)??(active.length===1?active[0]:null);
 check(src&&aim[0]!==src,"Control the monster and aim at another token.");
 const grid=scene.grid,feet=({ft:1,"ft.":1,foot:1,feet:1,m:1/0.3048,meters:1/0.3048,yd:3,yards:3})[String(grid.units).trim().toLowerCase()];
 const scale=grid.size/(grid.distance*feet);
 check(Number.isFinite(scale)&&scale>0,"Use a scene grid in feet, yards or meters.");
 const t=aim[0].center,o=p.shape==="circle"?t:src.center;
 const pool=canvas.tokens.placeables.filter(v=>v.actor&&v.actor.uuid!==a.uuid&&hp(v.actor).value>0&&contains(p.shape,o,t,v.center,p.length*scale,p.width*scale));
 check(pool.length,"No living targets in the template.");
 const graphic=preview(p,o,t,scale);
 try{
  const result=await foundry.applications.api.DialogV2.prompt({window:{title:"Breath - "+p.shape+" / "+p.damage},content:"<p>Token centers in 2D. Check walls, height, allies and hidden targets. Selection is locked on declaration.</p>"+pool.map((v,i)=>'<label><input type="checkbox" value="'+i+'" '+(v.document.hidden?'':'checked')+'>'+esc(v.name)+'</label><br>').join(""),rejectClose:false,ok:{label:"Use selected targets",callback:(_,btn)=>[...btn.form.querySelectorAll("input:checked")].map(el=>pool[el.value])}});
  if(!result)return null;
  check(result.length&&canvas.scene===scene&&result.every(v=>canvas.tokens.get(v.id)===v),"Check scene and targets.");
  return result;
 }finally{graphic.destroy()}
}
export async function resolveBreath(a,targets,schedule,api){
 const p=breathPlan(a);
 check(gm()&&targets.length&&hp(a).value>0,"Active GM and living source required.");
 check(!schedule.combat||!schedule.used,"Action already used.");
 check(targets.every(b=>b!==a&&hp(b).max>0&&b.system.combat.saves.breath>0),"Check maximum HP and breath saves on each target.");
 const rolled=Math.max(0,await api.dice(a,p.damage,"Breath - "+p.shape)),requests=[];
 if(schedule.combat)await a.update({"system.training.round":schedule.key,"system.training.strikes":Math.max(1,schedule.maximum)});
 for(const b of targets){
  if(hp(b).value<=0)continue;
  const {damage,bonus:resist}=fireWard(b,p.damageType,rolled,p.damage);
  if(b.hasPlayerOwner&&api.stats){
   const {target,bonus}=api.stats(b,"breath",p.mod+resist);
   requests.push({state:"pending",uuid:b.uuid,name:b.name,category:"Breath",target,bonus,damage,half:true,damageType:p.damageType,monsterBreath:true});
  }else await breathDamage(a,b,damage,await api.save(b,"breath",p.mod+resist),api.adjust,p.damageType);
 }
 if(requests.length)await publishSaves(a,"Breath",requests);
}
export async function breathDamage(a,b,dmg,ok,adjust,kind){
 if(typeof ok!=="boolean")return;
 const n=ok?Math.floor(dmg/2):dmg;
 return deal(a,b,n,kind,adjust,ok===false);
}
export async function strikeEffect(a,b,row,api){
 if(!row?.effect||hp(b).value<=0)return;
 const key=row.effect,cat=conditions[key]?.[3]??"paralyzation";
 const id=a.flags?.[ns]?.bestiaryId;
 if(key==="disease"&&(b.system.training.creature==="Undead"||b.system.identity.className?.split("/").includes("Paladin")))return api.say(b,b.name+" - immune to disease");
 if(key==="paralyzed"&&["ghoul-0-0","ghoul-0-1"].includes(id)&&b.system.identity.race==="Elf")return api.say(b,b.name+" - immune to ghoul paralysis");
 if(immune(b,key,"natural"))return api.say(b,b.name+" - immune to "+key);
 if(row.allowSave&&b.hasPlayerOwner&&api.stats){
  const {target,bonus}=api.stats(b,cat,row.saveMod);
  if(!target)return whisper("Missing "+cat+" save for "+b.name+". Resolve "+key+" manually.");
  return publishSaves(a,row.name+" - "+key,[{state:"pending",uuid:b.uuid,name:b.name,category:cat,target,bonus,risk:key+(row.durationRoll?" / "+row.durationRoll+(row.durationTurns?" turns":" rounds"):""),monsterStrike:row}]);
 }
 const ok=row.allowSave?await api.save(b,cat,row.saveMod):false;
 if(ok!=null)await applyStrike(a,b,row,ok,api);
}
export async function applyStrike(a,b,row,ok,api){
 if(ok||hp(b).value<=0)return;
 const key=row.effect;
 if(row.durationRoll&&key!=="energy"){
  check(validDuration(row.durationRoll),"Invalid duration dice.");
  const n=await api.dice(a,row.durationRoll,row.name+" - duration in "+(row.durationTurns?"turns":"rounds"));
  row={...row,rounds:n*(row.durationTurns?10:1)};
 }
 if(Object.hasOwn(conditions,key)){
  await afflict(b,{key,rounds:row.rounds,mode:"none",source:"natural",bonus:row.saveMod,fail:row.poisonDamage,success:"0"},{saving:api.save,...api});
  if(key==="paralyzed"&&!immune(b,key,"natural"))await api.interrupt(b);
  return;
 }
 if(key==="disease"){
  const rot=["mummy-0-0","mummybog-0-0"].includes(a.flags?.[ns]?.bestiaryId);
  await api.grant(a,b,"disease",(rot?"Mummy rot":"Disease")+" - "+a.name,[],row.rounds,"icons/svg/biohazard.svg",[],{mummyRot:rot});
  await api.say(b,b.name+(rot?" - mummy rot. Cure Wounds blocked. GM tracks progression.":" - diseased"));
  return;
 }
 if(key==="energy"){
  if(b.type!=="character")return whisper("GM resolves Hit Dice drain on "+b.name);
  if(b.system.training.creature==="Undead")return api.say(b,"Undead - unaffected.");
  return drainLevel(a,b,row.drain,api);
 }
 const levels=key==="level";
 check(levels||["strength","dexterity","constitution","intelligence","wisdom","charisma"].includes(key),"Unknown drain.");
 const current=levels?b.system.identity.level:api.score(b,key);
 const amount=Math.max(0,Math.min(current-1,row.drain));
 if(amount){
  const changes=[{key:levels?"system.identity.level":"system.abilities."+key+".temporary",type:"add",value:String(-amount)}];
  if(levels)changes.push({key:"system.combat.thac0",type:"add",value:String(amount)});
  await api.grant(a,b,"drain-"+foundry.utils.randomID(),key+" drain -"+amount+" ("+a.name+")",changes,row.rounds);
 }
 await api.say(b,b.name+" - "+key+" drain -"+amount+(levels?" | THAC0 +"+amount+" | GM checks class, HD and spells":"")+(amount<row.drain?" | GM resolves drain below 1":""));
}
export async function morale(a,api){
 const target=a.system.training.morale;
 if(target>=20)return whisper(a.name+" - morale holds automatically");
 const roll=await api.dice(a,"2d10","Morale "+target+" or less");
 if(roll>target){
  if(game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===a.uuid)){
   await a.update({"system.monster.rout":game.combat.id});
   await api.interrupt(a);
   return whisper(a.name+" routed. Move toward safety. Use Rally to resume actions.");
  }
  return whisper(a.name+" - failed morale");
 }
 return whisper(a.name+" - holds");
}
export function regeneratingDeath(a){
 return a.system.monster?.trollRegen&&a.effects.find(e=>e.active&&e.getFlag(ns,"kind")==="dead"&&e.getFlag(ns,"cause")==="Zero HP");
}
export async function monsterRound(combat,change,options,api){
 if(!gm()||!combat.started||change.round!==combat.round||!Number.isInteger(change.round)||change.round<2||options?.direction===-1)return;
 const round=combat.round;
 for(const c of combat.combatants){
  const a=c.actor,m=a?.system.monster;
  if(!isMonster(a)||c.defeated&&!regeneratingDeath(a)||!(m?.regen||m?.moraleAt))continue;
  await tracked(a,[],"Monster round "+round,async()=>{
   if(!gm()||combat.round!==round||!combat.started||(!m.trollRegen&&hp(a).value<=0)||(c.defeated||api.isDead(a))&&!regeneratingDeath(a))return;
   const same=m.tickCombat===combat.id,wasLow=same&&m.wasLow;
   if(same&&m.tickRound>=round)return;
   const low=!!(hp(a).value>0&&m.moraleAt&&hp(a).max>0&&hp(a).value*100<=hp(a).max*m.moraleAt);
   await a.update({"system.monster.tickCombat":combat.id,"system.monster.tickRound":round,"system.monster.wasLow":low});
   if(low&&!wasLow&&m.rout!==combat.id)await morale(a,api);
   if(m.trollRegen&&hp(a).value<hp(a).max){
    if(m.woundedCombat!==combat.id){
     await a.update({"system.monster.woundedCombat":combat.id,"system.monster.woundedRound":round-1});
     return;
    }
    if(round-m.woundedRound<3)return;
   }
   const heal=Math.min(m.regen||0,hp(a).max-hp(a).value-(m.holyLoss||0)-(a.system.training.exposureLoss||0));
   if(heal>0)await api.adjust(a,a,heal,"regen");
  });
 }
}

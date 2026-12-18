import {ravenEnabled,powerCheck,sides} from "./ravenloft.mjs";
import {clearWound,woundView} from "./dying.mjs";
import {recoveryReset} from "./calendar.mjs";
import {family} from "./core.mjs";
import {shockChance,survival,hpMaximum} from "./abilities.mjs";
export {survival};
import {tracked} from "./history.mjs";
const ns="adnd2e-native";
export const ravenRevival=()=>ravenEnabled()&&game.settings.get(ns,"ravenRevival")===true;
export const revivals=["Raise Dead","Resurrection"];
const eligible=["Dwarf","Gnome","Half-Elf","Halfling","Human"];
const con=a=>a.system.abilities.constitution.value+a.system.abilities.constitution.temporary;
const deaths=a=>a.effects.filter(e=>e.active&&(e.statuses.has("dead")||["dead","shockDeath"].includes(e.getFlag(ns,"kind"))));
const assert=(ok,text)=>{if(!ok)throw Error(text)};
const now=()=>game.time?.worldTime??0;
// PHB table 3. This is a separate column from System Shock.

export function lifeView(a){
 const t=a.system.training;
 return {wound:woundView(a),dead:!!deaths(a).length,chance:survival(con(a)),limit:t.initialCon||a.system.abilities.constitution.value+(t.conLoss||0)};
}
export async function markDeath(a,grant,shock=false,cause=""){
 assert(!deaths(a).length,"Already marked dead.");
 await clearWound(a);
 await grant(a,a,shock?"shockDeath":"dead",shock?"Dead · failed System Shock":"Dead",[],0,"icons/svg/skull.svg",["dead"],{died:now(),...(cause?{cause}:{})});
}
export function lifeAction(a,cmd,grant){
 assert(game.user.isGM,"GM only.");
 return tracked(a,[],cmd==="markDeath"?"Mark dead":"One day of bed rest",async()=>{
  if(cmd==="markDeath")return markDeath(a,grant);
  const t=a.system.training;
  assert(!deaths(a).length&&t.bedDays>0,"No recovery day available.");
  await a.update({...recoveryReset(a,t.bedDays-1),"system.training.bedDays":t.bedDays-1});
 });
}
export async function planRevival(a,b,name,rank){
 assert(game.user.isGM,"An active GM is required for revival.");
 const t=b.system.training,full=name==="Resurrection",dead=deaths(b);
 assert(a.uuid!==b.uuid&&dead.length,"Target a dead creature. The GM can mark death in Combat.");
 assert(!dead.some(e=>e.getFlag(ns,"cause")==="Finger of Death"),"Finger of Death prevents ordinary revival.");
 assert(!dead.some(e=>e.getFlag(ns,"cause")==="Death Spell"),"Death Spell prevents ordinary revival.");
 assert(!t.failedRevival,"A previous survival check failed. Divine intervention is required.");
 assert(t.creature!=="Undead","Resolve the undead state before revival.");
 assert(b.system.resources.hitPoints.max>0&&con(b)>0,"Set maximum HP and a positive Constitution.");
 const {limit,chance}=lifeView(b);
 assert(!t.initialCon||t.revived<limit,"Lifetime revival limit reached.");
 const exception=!full&&!eligible.includes(family(b.system.identity.race));
 const stamp=dead[0].getFlag(ns,"died");
 const elapsed=Number.isFinite(stamp)?Math.max(0,now()-stamp)/86400:null;
 const max=full?rank*3650:rank;
 const label=foundry.utils.escapeHTML(b.name);
 const raven=ravenRevival();
 const result=await foundry.applications.api.DialogV2.prompt({
  window:{title:name+" · "+label},
  content:'<p>'+label+' · CON '+con(b)+' · survival '+chance+'% · prior revivals '+t.revived+'</p>'+
   '<label>Days dead (fractions allowed, maximum '+max+')<input name="days" type="number" step="any" min="0" required value="'+(elapsed??"")+'"></label>'+
   '<label>Starting CON<input name="initial" type="number" min="1" max="25" required value="'+limit+'" '+(t.initialCon?'readonly':'')+'></label>'+
   (exception?'<label><input type="checkbox" name="exception"> GM allows this race for Raise Dead</label>':'')+
   (full?'<label><input type="checkbox" name="lifespan"> Died at the end of natural lifespan</label><label><input type="checkbox" name="shock" checked> Roll caster System Shock for three years of magical aging</label>':'')+
   (raven?'<fieldset><legend>Ravenloft - caster Powers check (GM only)</legend><label>Die<select name="powerDie">'+sides.map(n=>'<option value="'+n+'">d'+n+'</option>').join("")+'</select></label><label>Fail on or below<input type="number" min="0" max="100" step="1" name="powerRisk" required></label><small>Failure of survival requires an undead ruling. Only the GM sees the Powers roll.</small></fieldset>':'')+
   '<p>Confirm eligibility and spend one prepared spell.</p>',
  ok:{label:"Roll survival",callback:(_,btn)=>Object.fromEntries(new FormData(btn.form))},rejectClose:false});
 assert(result,"Cancelled");
 const days=Number(result.days),initial=t.initialCon||Number(result.initial);
 assert(String(result.days??"").trim()&&Number.isFinite(days)&&days>=0&&days<=max,"Check time since death. Spell not spent.");
 assert(!exception||result.exception,"Race exception required.");
 assert(!result.lifespan,"Natural lifespan exhausted.");
 assert(Number.isInteger(initial)&&initial>=1&&initial<=25&&t.revived<initial,"Check initial CON and prior revivals.");
 const die=Number(result.powerDie),risk=Number(result.powerRisk);
 if(raven)assert(sides.includes(die)&&String(result.powerRisk??"").trim()&&Number.isInteger(risk)&&risk>=0&&risk<=die,"Check private Powers threshold before casting.");
 return {full,days,initial,chance,shock:!!result.shock,...(raven?{powers:{die,risk}}:{})};
}
export async function revive(a,b,name,plan,dice,grant,say){
 const {full,days,initial,chance,shock}=plan;
 const t=b.system.training;
 const raven=!!plan.powers&&ravenRevival();
 if(raven)await powerCheck(a,plan.powers.risk,plan.powers.die,true,name);
 const ok=await dice(b,"1d100",name+" · Resurrection Survival ≤ "+chance)<=chance;
 if(ok){
  const dead=new Set(deaths(b));
  const ids=b.effects.filter(e=>dead.has(e)||e.active&&(e.statuses.has("unconscious")||e.getFlag(ns,"kind")==="unconscious")).map(e=>e.id);
  await b.deleteEmbeddedDocuments("ActiveEffect",ids);
  const bed=full?0:Math.max(1,Math.ceil(days));
  await b.update({"system.training.initialCon":initial,"system.training.revived":t.revived+1,
   "system.training.conLoss":t.conLoss+1,"system.training.bedDays":bed,...recoveryReset(b,0),...(b.getFlag?.(ns,"recovery")?{"flags.adnd2e-native.recovery":null}:{}),
   "system.resources.hitPoints.value":full?(hpMaximum(b.system,1)??b.system.resources.hitPoints.max):1});
  await say(b,name+" · returned to life · −1 CON · "+(full?"full HP":"1 HP · "+bed+" days of bed rest"));
 }else{
  await b.update({"system.training.failedRevival":true});
  if(raven){
   await say(b,"Resurrection Survival failed.");
   await ChatMessage.create({whisper:[game.user.id],content:foundry.utils.escapeHTML(b.name+" - Ravenloft: resolve undead return. Match "+b.system.identity.level+" HD, up to vampire. Keep the character marked dead until conversion.")},{messageMode:"self"});
  }else await say(b,"Resurrection Survival failed · divine intervention required");
 }
 if(full){
  const rest=ok?Math.max(1,Math.ceil(b.type==="npc"&&t.hd?t.hd:b.system.identity.level)):0;
  await a.update({"system.training.magicalYears":a.system.training.magicalYears+3,"system.training.bedDays":rest,...recoveryReset(a,0),...(a.getFlag?.(ns,"recovery")?{"flags.adnd2e-native.recovery":null}:{})});
  await say(a,"Resurrection · +3 magical years · "+rest+" days of bed rest");
  if(shock){
   const target=shockChance(con(a));
   if(await dice(a,"1d100","Resurrection · caster System Shock ≤ "+target)>target){
    await markDeath(a,grant,true);
    await say(a,"System Shock failed · Dead");
   }else await say(a,"System Shock survived");
  }
 }
}

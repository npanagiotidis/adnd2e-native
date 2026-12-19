import {catalog} from "./catalog.mjs";
import {classGroup,classLevel} from "./core.mjs";
import {areaShapes} from "./automation.mjs";
import {matches} from "./conditions.mjs";
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=s=>foundry.utils.escapeHTML(String(s));
const levels={wizard:[1,3,5,7,9,12,14,16,18],priest:[1,3,5,7,9,11,14]};
const prefix=/^(Wizard|Priest) scroll - (.+)$/i;
export const spellScroll=i=>i?.type==="equipment"&&!i.system.secretId&&prefix.test(i.name);
export function entries(i){
 check(spellScroll(i),"Identify the spell scroll first.");
 const [,school,text]=prefix.exec(i.name),kind=school.toLowerCase();
 // Commas inside spell names (Silence, 15' Radius) are not separators.
 return text.split(/,\s*(?=L\d\s)/i).map(line=>{
  const match=/^L([1-9])\s+(.+)$/i.exec(line),level=Number(match?.[1]);
  const custom=i.system.scribeId&&i.system.inscription;
  if(custom){
   check(match&&levels[kind][level-1]&&custom.startsWith(kind+"."+level+".research-")&&/research-[a-zA-Z0-9]+$/.test(custom)&&!text.match(/,\s*L\d\s/i),"Invalid researched scroll.");
   const minimum=levels[kind][level-1];
   return {name:match[2].trim(),kind,level,minimum,rank:Math.max(6,minimum+1),id:custom};
  }
  const name=catalog[kind][level-1]?.map(s=>s.replace(/^!/,"")).find(s=>s.toLowerCase()===match[2].trim().toLowerCase());
  check(name,"Check scroll spelling and spell level: "+line);
  const minimum=levels[kind][level-1];
  return {name,kind,level,minimum,rank:Math.max(6,minimum+1),id:kind+"."+level+"."+name.toLowerCase().replace(/[^a-z0-9]+/g,"-")};
 });
}
export function risk(a,spell){
 const names=a.system.identity.className.split("/");
 if(names.some(c=>classGroup(c)===spell.kind)){
  const gap=Math.max(0,spell.minimum-classLevel(a,spell.kind));
  return {gap,chance:gap*5};
 }
 for(const [name,chance] of [["Bard",15],["Thief",25]])
  if(names.includes(name)&&classLevel(a,name)>=10)return {rogue:true,chance};
 throw Error("Requires a "+spell.kind+" caster or a level 10+ thief or bard.");
}
function validate(i){
 const s=i.system;
 check(s.quantity===1&&!s.bag&&!s.ground&&s.charges>0&&s.chargeMax>=s.charges,"Pick up and unpack one charged scroll.");
 const spells=entries(i);
 check(spells.length===s.charges,"GM: match the remaining spell list to the charges before reading.");
 return spells;
}
export function scrollSpell(a,x){
 const r=x.scroll,i=a.items.get(r.item);
 check(i&&spellScroll(i)&&i.name===r.title&&i.system.charges===r.count,"Scroll changed. Choose the spell again.");
 const spells=validate(i),spell=spells[r.index];
 check(Number.isInteger(r.index)&&spell&&spell.id===x.id&&!x.counter&&!x.innate&&!x.technique&&!x.breath&&!x.routine&&!x.retreat&&!x.name,"Invalid scroll selection.");
 return {...spell,risk:risk(a,spell)};
}
export function readingBlock(a){
 return a.effects.some(e=>matches(e,"blind"))?"Cannot read a scroll while blind.":"";
}
export async function chooseScroll(i,dispatch){
 const spells=validate(i),a=i.actor;
 check(!readingBlock(a),readingBlock(a));
 const options=spells.map((s,index)=>{
  const r=risk(a,s);
  const label="caster level "+s.rank+(r.chance?" / "+r.chance+"% risk":"");
  return '<option value="'+index+'">L'+s.level+" "+esc(s.name)+" / "+label+"</option>";
 });
 const title=i.name,count=i.system.charges;
 const choice=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Read spell scroll / "+count+" remaining"},
  content:'<label>Spell<select name="entry">'+options.join("")+'</select></label><label><input type="checkbox" name="area"> Preview area from one target when supported</label><p>Requires light and speech. Reading consumes the selected spell even on failure or interruption.</p>',
  rejectClose:false,ok:{label:"Read",callback:(_,btn)=>({index:Number(btn.form.elements.entry.value),area:btn.form.elements.area.checked})}});
 if(!choice)return;
 const spell=spells[choice.index];
 return dispatch(a,{id:spell.id,scroll:{item:i.id,index:choice.index,title,count}},choice.area&&Object.hasOwn(areaShapes,spell.name));
}
export async function eraseSpell(a,x){
 check(game.user.isGM&&game.user.id===game.users.activeGM?.id,"Active GM required.");
 const spell=scrollSpell(a,x),i=a.items.get(x.scroll.item),remaining=entries(i);
 remaining.splice(x.scroll.index,1);
 const name=remaining.length?i.name.split(" - ")[0]+" - "+remaining.map(s=>"L"+s.level+" "+s.name).join(", "):"Spent spell scroll";
 const patch={name,"system.charges":remaining.length,"system.chargeMax":remaining.length,"system.chargeCost":1};
 if(i.system.power===i.name)patch["system.power"]=remaining.length?name:"";
 await i.update(patch);
 check(i.name===name&&i.system.charges===remaining.length,"Scroll update cancelled.");
 return spell;
}
export async function readSpell(a,x,dice,say){
 const item=a.items.get(x.scroll.item),id=item?.system.scribeId;
 let faulty=false;
 if(id){
  const ns="adnd2e-native",record=game.journal.find(j=>j.getFlag(ns,"magicVault")===true)?.getFlag(ns,"scribe"+id);
  check(record?.name===item.name&&typeof record.success==="boolean","Restore the original GM scroll record before reading.");
  faulty=!record.success;
 }
 const spell=await eraseSpell(a,x),{chance,gap,rogue}=spell.risk;
 if(faulty){
  await say(a,spell.name+" - faulty scroll consumed. GM resolves the mishap.");
  return false;
 }
 await say(a,"Scroll - "+spell.name+" / caster level "+spell.rank+" / "+(x.scroll.count-1)+" remaining");
 if(!chance||await dice(a,"1d100","Scroll failure on 01-"+chance)>chance)return true;
 const harmful=rogue||await dice(a,"1d100","Scroll mishap")>[95,85,75,65,50,30][Math.min(5,Math.floor((gap-1)/3))];
 await say(a,spell.name+(harmful?" - scroll mishap. GM resolves the harmful effect.":" - scroll failed without effect."));
 return false;
}

import {firstRule,firstHint} from "./first-circle.mjs";
import {conductive} from "./underwater.mjs";
import {types as damageTypes} from "./damage.mjs";
import {conditions} from "./conditions.mjs";
const ns="adnd2e-native",key="spellRules";
const check=(v,msg)=>{if(!v)throw Error(msg)};
const esc=v=>foundry.utils.escapeHTML(String(v));
const modes={damage:"Damage",heal:"Healing",attack:"Attack modifier",armorClass:"AC modifier",saves:"Save modifier",movement:"Movement modifier",condition:"Condition",mark:"Timed marker",record:"Narrative"};
const saves={spell:"Spell",rod:"Rod / staff / wand",breath:"Breath",petrification:"Petrification",paralyzation:"Paralysis",poison:"Poison"};
const outcomes={"":"No save",negate:"Negates",half:"Half damage"};
const units={1:"Rounds",10:"Turns",60:"Hours",1440:"Days"};
const effects=Object.fromEntries(Object.entries(conditions).map(([k,[label]])=>[k,label]));
const select=(name,choices,v)=>'<select name="'+name+'">'+Object.entries(choices).map(([k,label])=>'<option value="'+k+'" '+(String(v)===k?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select>';
export function registerRules(){
 game.settings.register(ns,key,{name:"Spell rules",scope:"world",config:false,type:Object,default:{},onChange:()=>{
  for(const a of game.actors)for(const app of Object.values(a.apps??{}))if(app.rendered)app.render({force:true});
 }});
}
const rules=()=>game.settings?.get?.(ns,key)??{};
export const ruleFor=id=>id?rules()[id]??firstRule(id):undefined;
const number=(n,min,max)=>{
 const v=Number(n);
 check(n!==""&&Number.isInteger(v)&&v>=min&&v<=max,"Check rule numbers and limits.");
 return v;
};
export function compileRule(raw,level){
 const r={...raw};
 if(r.mode==="damage")check(Object.hasOwn(damageTypes,r.damageType||"magic"),"Invalid damage type.");
 check(Object.hasOwn(modes,r.mode)&&Object.hasOwn(outcomes,r.save)&&Object.hasOwn(saves,r.category)&&Object.hasOwn(units,r.unit),"Invalid spell options.");
 check(r.save!=="half"||r.mode==="damage","Half applies only to damage.");
 check(r.mode!=="condition"||Object.hasOwn(effects,r.condition),"Select a condition.");
 const rank=number(level,1,100),cap=number(r.cap,0,100);
 const scaled=cap?Math.min(rank,cap):rank;
 r.mod=number(r.mod,-99,99);
 r.time=number(r.time,0,99);
 r.rounds=(number(r.base,0,9999)+number(r.per,0,999)*scaled)*Number(r.unit);
 if(r.second==="Repulsion")r.rounds=Math.max(1,Math.floor(rank/2));
 if(r.second==="Flame Blade")r.rounds+=Math.floor(rank/2);
 if(r.second==="Melf's Acid Arrow")r.rounds+=Math.floor(rank/3);
 if(r.second==="Call Lightning")r.value=(rank+2)+"d8";
 r.value=String(r.value??"").trim().toLowerCase().replaceAll("@level",String(scaled));
 if(!["record","mark","condition"].includes(r.mode)){
  check(/^(?:[1-9]\d?d[1-9]\d{0,2}([+-]\d{1,3})?|[+-]?\d{1,4})$/.test(r.value),"Use 2d6+1, @leveld6, 1d8+@level or a number.");
  check(!["damage","heal"].includes(r.mode)||!r.value.startsWith("-"),"Use a non-negative value.");
 }
 return r;
}
export function ruleHint(r){
 if(r.first||r.second)return firstHint(r);
 return [modes[r.mode],r.mode==="condition"?effects[r.condition]:["mark","record"].includes(r.mode)?"":r.value,r.save?saves[r.category]+" · "+outcomes[r.save]:"",r.rounds?r.rounds+" rounds":""].filter(Boolean).join(" · ");
}
export async function configureRule(entry,rank,manual=false){
 check(game.user.isGM,"GM only.");
 const id=entry.id;
 const r=ruleFor(id)??{mode:"record",save:"",category:"spell",condition:"stunned",value:"1d6",cap:0,mod:0,base:0,per:0,unit:1,time:entry.level??1,shared:true,note:""};
 const field=(k,max,min=0)=>`<input type="number" name="${k}" min="${min}" max="${max}" value="${r[k]}" required>`;
 const result=await foundry.applications.api.DialogV2.prompt({
  window:{title:(manual?"Resolve · ":"Automation · ")+entry.name},
  content:`<div class="native-spell-config">
  ${r.first||r.second?'<small class="wide">Saving a generic rule replaces built-in behavior. Reset to restore it.</small>':""}
  <label>Outcome${select("mode",modes,r.mode)}</label>
  <label>Damage type${select("damageType",damageTypes,r.damageType||"magic")}</label>
  <label>Condition only${select("condition",effects,r.condition)}</label>
  <label>Roll / modifier<input name="value" value="${esc(r.value)}" maxlength="24"></label>
  <label>Level cap (0 = none)${field("cap",100)}</label>
  <small>Examples: @leveld6, 1d8+@level, -2. Level cap also applies to duration.</small>
  <label>Saving throw${select("category",saves,r.category)}</label>
  <label>On success${select("save",outcomes,r.save)}</label>
  <label>Save modifier${field("mod",99,-99)}</label>
  <label>Casting time${field("time",99)}</label>
  <label>Base duration${field("base",9999)}</label>
  <label>Plus per level${field("per",999)}</label>
  <label>Time unit${select("unit",units,r.unit)}</label>
  <label><input name="shared" type="checkbox" ${r.shared?"checked":""}> One roll for all targets</label>
  <small>Zero duration lasts until removed. For no targets, the spell affects its caster.</small>
  <label class="wide">Notes<input name="note" maxlength="180" value="${esc(r.note)}"></label>
  ${manual?'<label class="wide"><input type="checkbox" name="remember"> Save rule for all casters in this world</label>':ruleFor(id)?'<label class="wide"><input type="checkbox" name="reset"> Reset to system default</label>':""}</div>`,
  ok:{label:manual?"Resolve":"Save rule",callback:(_,btn)=>Object.fromEntries(new FormData(btn.form))},rejectClose:false});
 if(!result)return null;
 check(game.user.isGM,"GM only.");
 const all={...rules()};
 if(result.reset){delete all[id];await game.settings.set(ns,key,all);return null}
 const {remember,...raw}=result;
 raw.shared=!!raw.shared;
 const rule=compileRule(raw,rank);
 if(!manual||remember){
  check(id&&/^(wizard|priest|ranger)\.\d+\.[a-z0-9-]+$/.test(id),"Invalid spell id.");
  all[id]=raw;
  await game.settings.set(ns,key,all);
 }
 return rule;
}

export const stunDice=hp=>hp<=0||hp>90?null:hp<=30?"4d4":hp<=60?"2d4":"1d4";
export const areaShapes={
 "Power Word, Kill":["circle",10],Weird:["circle",20],"Mordenkainen's Disjunction":["aura",30],
 "Mass Charm":["square",30],"Power Word, Blind":["circle",15],"Incendiary Cloud":["square",20],
 "Delayed Blast Fireball":["circle",20],"Reverse Gravity":["square",30],"Prismatic Spray":["spray",70,15],Confusion:["square",40],Sunray:["circle",5],"Holy Word":["aura",30],
 Chaos:["square",40],"Animal Growth":["square",20],"Insect Plague":["circle",90],Cloudkill:["line",20,40],
 "Produce Fire":["square",12],"Hold Plant":["square",40],Emotion:["square",20],Fumble:["square",30],"Fire Charm":["circle",15],
 "Call Lightning":["circle",10],"Invisibility, 10' Radius":["circle",10],"Protection From Evil, 10' Radius":["circle",10],
 "Stinking Cloud":["square",20],Scare:["circle",15],Web:["square",20],"Hypnotic Pattern":["square",30],"Hold Person":["square",20],
 "Color Spray":["wedge",20,20],Grease:["square",10],Entangle:["square",40],Bless:["square",50],Taunt:["circle",30],Hypnotism:["square",30],
 Fireball:["circle",20],Glitterdust:["square",20],Shout:["cone",30,10],
 "Flame Strike":["circle",5],"Ice Storm":["circle",20],"Burning Hands":["fan",5],
 "Cone of Cold":["cone",0,0],"Lightning Bolt":["line",80,5],
 "Hold Monster":["square",40],Sleep:["circle",15]
};
export function contains(shape,origin,aim,point,length,width){
 const x=point.x-origin.x,y=point.y-origin.y;
 if(shape==="circle")return Math.hypot(x,y)<=length;
 if(shape==="square")return Math.max(Math.abs(x),Math.abs(y))<=length/2;
 const dx=aim.x-origin.x,dy=aim.y-origin.y,n=Math.hypot(dx,dy);
 check(n>0,"Aim at a different token.");
 const forward=(x*dx+y*dy)/n,side=Math.abs(y*dx-x*dy)/n;
 if(shape==="spray")return forward>0&&forward<=length&&side<=width*(1+2*forward/length)/6;
 if(shape==="wedge")return forward>0&&forward<=length&&side<=width*(0.25+0.75*forward/length)/2;
 if(shape==="fan")return forward>=0&&Math.hypot(x,y)<=length&&Math.atan2(side,forward)<=Math.PI/3;
 return forward>0&&forward<=length&&side<=(shape==="cone"?forward/length:1)*width/2;
}
export async function areaTargets(a,name,rank,template=null){
 check(canvas.ready&&canvas.scene,"Open a scene first.");
 const anchors=[...game.user.targets];
 const aura=(template??areaShapes[name])?.[0]==="aura";
 check(aura||anchors.length===1,"Target one token as the center or aiming direction first.");
 const aim=anchors[0],scene=canvas.scene;
 const [shape,size,span]=template??(conductive(a,name)?areaShapes.Fireball:areaShapes[name]);
 const directed=!["circle","square"].includes(shape);
 const active=a.getActiveTokens();
 const source=a.token?.object??canvas.tokens.controlled.find(t=>t.actor===a)??(active.length===1?active[0]:null);
 check(!directed||source?.center,"Control the caster token first.");
 const origin=directed?source:aim;
 const grid=scene.grid;
 const unit=String(grid.units??"").toLowerCase().trim();
 const scale=({ft:1,"ft.":1,feet:1,foot:1,m:1/0.3048,meters:1/0.3048,yd:3,yards:3})[unit];
 check(scale&&grid.distance>0&&grid.size>0,"Use ft, m or yd scene units, or choose targets manually.");
 const pixels=grid.size/(grid.distance*scale);
 const length=(size||rank*5),width=span||rank;
 const pool=canvas.tokens.placeables.filter(t=>t.actor&&t.visible&&(game.user.isGM||!t.document.hidden)&&(!directed||t!==source)&&contains(aura?"circle":shape,origin.center,aura?origin.center:aim.center,t.center,length*pixels,width*pixels));
 check(pool.length,"No visible token centers in this area. Use manual selection.");
 const names=pool.map((t,i)=>`<label style="display:block"><input type="checkbox" name="victim" value="${i}" checked> ${esc(t.name)}${t===source?" (caster)":""}</label>`).join("");
 const selected=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Area · "+name},
  content:`<p>${shape} · ${length} ft${shape==="circle"?" radius":shape==="line"||shape==="cone"?" × "+Number(width.toFixed(1))+" ft":""} · ${directed&&!aura?"toward":"centered on"} ${esc(aura?source.name:aim.name)}</p><p>Token centers in 2D, including allies. Review walls, range and elevation manually.</p><div style="max-height:40vh;overflow:auto">${names}</div>`,
  ok:{label:"Use selected targets",callback:(_,btn)=>Array.from(btn.form.querySelectorAll("input:checked"),el=>pool[el.value])},rejectClose:false});
 if(!selected)return null;
 check(selected.length&&canvas.scene===scene&&selected.every(t=>canvas.tokens.get(t.id)===t&&t.visible),"Check targets and scene.");
 return selected;
}

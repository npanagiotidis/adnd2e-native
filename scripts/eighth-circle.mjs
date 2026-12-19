import {spellLevel} from "./resistance.mjs";

export const wizardSymbols=["Death","Discord","Fear","Hopelessness","Insanity","Pain","Sleep","Stunning"];
export const eighthChoices={"Antipathy-Sympathy":["Antipathy","Sympathy"],"Trap the Soul":["Cast directly","Accepted trigger"]};
export function installEighth(add){
 const w=(...args)=>add("wizard",...args);
 const save={save:"negate"},record={mode:"record"};
 w("Antipathy-Sympathy","many","GM checks affected groups, movement and repeat saves.",0,120,save);
 w("Bigby's Clenched Fist","single","First punch. GM directs later strikes, checks cover and tracks fist HP.",0,1);
 w("Binding","single","GM chooses the binding form, checks assistants, save eligibility and release.",0,0,record);
 w("Clone","self","GM tracks growth, duplicate identity and survival.",0,0,record);
 w("Demand","single","GM delivers up to 25 words and checks whether the suggestion is possible.",0,0,{...save,mod:-2});
 w("Glassteel","self","GM marks the treated glass or crystal.",0,0,record);
 w("Incendiary Cloud","many","Fire on rounds 3-5. GM checks the source and removes markers on exit.",4,0,{durationDie:"1d6",damageType:"fire"});
 w("Mass Charm","many","GM checks the 30 ft cube and later resistance.",0,0,{...save,mod:-2,time:8});
 w("Maze","single","Target cannot act in the encounter. GM handles removal and return.");
 w("Mind Blank","one","Blocks mental magic. GM resolves remote observation and exceptional powers.",1,0,{unit:1440});
 w("Otiluke's Telekinetic Sphere","single","GM moves the sphere and checks size, weight and barriers.",0,2,save);
 w("Otto's Irresistible Dance","touch","No actions or shield, AC worsens by 4 and only natural 20 saves.",1,0,{durationDie:"1d4"});
 w("Permanency","self","GM checks spell eligibility and Constitution cost.",0,0,record);
 w("Polymorph Any Object","self","GM checks similarity, duration, eligible saves, form and system shock.",0,0,record);
 w("Power Word, Blind","many","Lowest current HP first. Shared 100 HP budget. No save.",0,0,{mode:"condition",condition:"blind"});
 w("Prismatic Wall","self","GM places the wall, resolves layers in order and tracks dispelled colors.",0,10);
 w("Screen","self","GM sets the false scene and checks direct disbelief.",0,60);
 w("Serten's Spell Immunity","many","Duration shared equally. Bonuses apply to incoming spell saves.",0,10,{divide:true});
 w("Sink","single","GM tracks sinking, intervention and release.",0,0,save);
 w("Symbol","many","GM selects creatures exposed to the triggered wizard rune.",0,0,{wizardSymbol:true});
 w("Trap the Soul","single","GM checks the gem, trigger and eventual release.",0,0,save);
}
export function mazeDie(int){
 return int<3?["2d4",10]:int<6?["1d4",10]:[(int>=18?1:7-Math.floor(int/3))+"d4",1];
}
export function blindGroup(targets){
 const hp=b=>b.system.resources.hitPoints.value;
 const selected=targets.filter(b=>hp(b)>0&&hp(b)<=100).sort((a,b)=>hp(a)-hp(b));
 let total=0;
 for(const [i,b] of selected.entries()){
  if(total+hp(b)>100){selected.length=i;break}
  total+=hp(b);
 }
 return {selected,total};
}
export function sertenBonus(b,action){
 if(!b.effects?.some(e=>e.active&&!e.duration?.expired&&e.getFlag?.("adnd2e-native","kind")==="Serten's Spell Immunity"))return 0;
 const level=spellLevel(action);
 if(!level||level>8)return 0;
 return (level<=3?9:level<=6?7:5)-(["priest","ranger"].includes(action.kind)?2:0);
}
export function prepareEighth(r,targets,rank){
 const name=r.second;
 if(name==="Mass Charm"&&targets.reduce((sum,b)=>sum+Number(b.system.training.hd||b.system.identity.level),0)>2*rank)throw Error("Select up to twice caster level in HD.");
 if(name==="Serten's Spell Immunity"&&targets.length>Math.floor(rank/4))throw Error("Select one creature per four caster levels.");
 if(name==="Incendiary Cloud"&&targets.some(b=>!(b.system.resources.hitPoints.max>0&&b.system.combat.saves.spell>0)))throw Error("Set maximum HP and spell saves first.");
 if(name==="Bigby's Clenched Fist"&&!(targets[0].system.resources.hitPoints.max>0))throw Error("Set maximum HP first.");
 if(name==="Trap the Soul"&&r.variant==="Accepted trigger")r.save="";
 if(r.wizardSymbol){
  const limit={Death:80,Insanity:120,Stunning:160}[r.variant];
  if(limit&&(targets.some(b=>b.system.resources.hitPoints.value<=0)||targets.reduce((s,b)=>s+b.system.resources.hitPoints.value,0)>limit))throw Error("Choose living targets within "+limit+" current HP.");
  if(["Fear","Hopelessness"].includes(r.variant))r.save="negate";
  if(r.variant==="Fear")r.mod=-4;
  r.note=r.variant+". "+r.note;
 }
 if(eighthChoices[name])r.note=r.variant+". "+r.note;
}

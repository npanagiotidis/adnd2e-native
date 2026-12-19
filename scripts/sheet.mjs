import {bindSpellShortcuts} from "./spell-shortcuts.mjs";
import {spellCards,quickKey,bindPlayer} from "./player-sheet.mjs";
import {endTurn} from "./declarations.mjs";
import {findMember} from "./tactics.mjs";
import {readAttack,bindAttack} from "./attack-shortcuts.mjs";
import {eligible as canBuildCharacter} from "./character-builder.mjs";
import {encounter} from "./raven-encounters.mjs";
import {bindMagicDrop} from "./magic-library.mjs";
import {rechargeRows,requestRecharge} from "./recharge.mjs";
import {creationEnabled,requestCreation} from "./creation.mjs";
import {researchView,requestResearch} from "./research.mjs";
import {scribingEnabled,requestScribe} from "./scribing.mjs";
import {brewingEnabled,requestBrew} from "./brewing.mjs";
import {craftRows,requestCraft} from "./crafting.mjs";
import {openRepair} from "./shops.mjs";
import {enabled as itemSavesEnabled,itemSaves} from "./item-saves.mjs";
import {openShop} from "./shops.mjs";
import {mountView} from "./mounts.mjs";
import {askForSearch,sheetSkill} from "./searches.mjs";
import {requestLight,lightView} from "./lights.mjs";
import {environmentView} from "./environment.mjs";
import {companionView,companionAction} from "./companions.mjs";
import {magicAction} from "./magic-items.mjs";
import {ratePatch,rateRows,types as damageTypes} from "./damage.mjs";
import {handleMount,handleEnvironment,monsterControl,illnessSave as encounterSave} from "./play.mjs";
import {activeSpells,dismiss} from "./casting.mjs";
import {battlefieldView} from "./battlefield.mjs";
import {maneuverView} from "./maneuvers.mjs";
import {setBleeding} from "./treatment.mjs";
import {bodies} from "./injuries.mjs";
import {manageConditions} from "./condition-panel.mjs";
import {monsterView,editMonster} from "./monster.mjs";
import {career,grantXP,rollPath,correctPath,beginDual} from "./careers.mjs";
import {advancement,levelUp} from "./advancement.mjs";
import {equipmentCatalog as catalog,equipmentAllowed,equipmentDropAllowed,openEquipment} from "./equipment-library.mjs";
import {rules,inventoryRows,relocate} from "./load.mjs";
import {equip,worn,equipmentAC,weaponDamage} from "./items.mjs";
import {conditionRows,conditions} from "./conditions.mjs";
import {setSheetHP,conditionAction,connect,dispatch,actionLocal,playView,blocked} from "./play.mjs";
import {family,sightRange,innateMR} from "./core.mjs";
import {visionEffect,rollLineage,features,activate} from "./traits.mjs";
import {magicView,spellAction,preparedSpell,trimDrainedSpells} from "./magic.mjs";
import {stats,saves,alignments,races,raceIssue,options,progression,ancestry} from "./core.mjs";
const {api,sheets}=foundry.applications;
const warn=msg=>ui.notifications.warn(msg);
const esc=s=>foundry.utils.escapeHTML(String(s));
import {proficiencyView,purchase,rollSkill} from "./proficiencies.mjs";
const tabs=["Character","Abilities","Proficiencies","Combat","Magic","Effects","Inventory","Notes"];
const saveNames=["Paralysis • Poison • Death","Rod • Staff • Wand","Petrification • Polymorph","Breath weapon","Spell"];
import {score,abilityView,constitution,wisdom,defense,reaction,hpMaximum} from "./abilities.mjs";
import {tracked} from "./history.mjs";
async function abilityRoll(a,cmd,root){
 const view=abilityView(a);
 if(cmd==="exceptional"){
  if(!view.can||a.system.training.exceptional)throw Error("Exceptional Strength unavailable or already set.");
  const roll=await die("1d100");
  await post(a,roll,"Exceptional Strength · 100 = 18/00");
  return tracked(a,[],"Exceptional Strength",()=>a.update({"system.training.exceptional":roll.total}));
 }
 if(cmd==="reaction"){
  const stance=root.querySelector("[data-stance]").value;
  const bonus=view.cha.reaction+a.system.training.reaction+Number(root.querySelector("[data-social]").value);
  const roll=await die("2d10 - ("+bonus+")");
  return post(a,roll,"Reaction · "+stance+" · "+reaction(roll.total,stance));
 }
 if(cmd==="surprised"){
  const roll=await die("1d10 + ("+view.dex.reaction+")");
  return post(a,roll,"DEX · "+(roll.total<=3?"Surprised":"Not surprised"));
 }
 const [label,target,faces]={
  doors:["Open doors",view.str.doors,20],locked:["Locked doors",view.str.locked,20],bars:["Bend bars / lift gates",view.str.bars,100],
  shock:["System Shock",view.con.shock,100],survive:["Resurrection Survival",view.con.survival,100]
 }[cmd];
 if(!target)throw Error("No chance at this score.");
 const roll=await die("1d"+faces);
 await post(a,roll,label+" ≤ "+target+" · "+(roll.total<=target?"Success":"Failure"));
}
async function post(a,roll,label){
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:esc(label)});
}
async function die(formula){return new Roll(formula).evaluate()}
export function saveBonus(a,k){
 const {race:profile,className}=a.system.identity;
 const race=family(profile);
 if(profile==="Deep Gnome")return k==="poison"?2:3;
 if(profile==="Drow"&&["rod","spell"].includes(k))return 2;
 const applies=["rod","spell"].includes(k)?["Dwarf","Gnome","Halfling"]:k==="poison"?["Dwarf","Halfling"]:[];
 const con=score(a,"constitution");
 const poison=k==="poison"&&["Human","Elf","Half-Elf"].includes(race)?constitution(con,false).poison:0;
 return poison+(className==="Paladin"?2:0)+(applies.includes(race)?(profile==="Deep Dwarf"?1:0)+[4,7,11,14,18].filter(n=>con>=n).length:0);
}
const dancing=a=>a.effects?.some(e=>e.active&&!e.duration?.expired&&e.getFlag?.("adnd2e-native","kind")==="Otto's Irresistible Dance");
async function saving(a,k,bonus=0,nonmagical=false){
 bonus+=a.system.training.save+(nonmagical?0:saveBonus(a,k));
 const poison=k==="poison";
 if(poison)k="paralyzation";
 const target=a.system.combat.saves[k];
 if(!target){warn("Set the target's saving throw in Combat.");return null}
 const roll=await die("1d20 + ("+bonus+")");
 const natural=roll.dice[0].total;
 const ok=natural===20||(!dancing(a)&&natural!==1&&roll.total>=target);
 await post(a,roll,(poison?"Poison":saveNames[saves.indexOf(k)])+" save ≥ "+target+" • "+(ok?"Saved":"Failed"));
 return ok;
}
connect(preparedSpell,saving,(a,k,mod)=>({target:dancing(a)?20:a.system.combat.saves[k==="poison"?"paralyzation":k],bonus:dancing(a)?0:mod+(a.system.training.save??0)+saveBonus(a,k)}),trimDrainedSpells);
async function choose(a,key,value){
 const base=a.toObject().system;
 const id=base.identity;
 const changes={};
 foundry.utils.setProperty(base,key,value);
 const race=id.race;
 if(race&&!Object.hasOwn(races,race))throw Error("Choose a core race.");
 if(race&&raceIssue(base.abilities,race)&&!key.endsWith("temporary"))throw Error("Race requires "+raceIssue(base.abilities,race));
 const choices=options(base.abilities,race,id.alignment);
 if(id.dual){
  if(["identity.race","identity.className","identity.level"].includes(key))throw Error("Use the individual class records.");
  if(id.paths.some(p=>!choices.some(c=>c.name===p.name&&!c.issue)))throw Error("Check class alignment and ability requirements.");
 }else if(id.className&&!choices.some(c=>c.name===id.className&&!c.issue)){
  if(key!=="identity.race")throw Error("Clear the class first or meet its requirements.");
  id.className="";
 }
 if(id.className!==a.system.identity.className){
  if(a.system.identity.paths?.length&&!game.user.isGM)throw Error("Only the GM may replace a saved class combination.");
  changes["system.identity.paths"]=[];
  changes["system.identity.hpCarry"]=0;
  changes["system.identity.rankApproval"]=0;
  changes["system.magic.prepared"]=[];
  changes["system.magic.open"]=false;
  changes["system.magic.rested"]=false;
 }
  if(key==="identity.level")changes["system.identity.rankApproval"]=0;
 const prior=a.items.get(a.system.identity.raceItemId);
 let added;
 if(key==="identity.race"){
  if(race){
   const data=ancestry(race);
   let range=sightRange(race);
   if(race==="Halfling"){
    range=await rollLineage(a);
    changes["system.training.stout"]=range;
   }
   if(range)data.effects.push(visionEffect(range));
   [added]=await a.createEmbeddedDocuments("Item",[data]);
  }
  changes["system.identity.raceItemId"]=added?.id??"";
 }
 changes["system."+key]=value;
 changes["system.identity.className"]=id.className;
 if(key==="identity.className"||key==="identity.level"||id.className!==a.system.identity.className){
  const next=progression(id.className,id.level);
  changes["system.combat.thac0"]=next?.thac0??20;
  for(const k of saves)changes["system.combat.saves."+k]=next?.saves[k]??0;
 }
 try{await a.update(changes)}catch(err){await added?.delete();throw err}
 if(key==="identity.race"&&prior?.type==="race")await prior.delete();
}
export class NativeSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2){
 static DEFAULT_OPTIONS={classes:["native-record"],position:{width:860,height:730},window:{resizable:true}};
 static PARTS={record:{template:"systems/adnd2e-native/record.hbs"}};
 page=null;
 bookOpen=false;
 spellFilters={};
 picks=new Map();
 async _prepareContext(opts){
  const ctx=await super._prepareContext(opts);
  const a=this.document,s=a.system,base=a.toObject().system,id=s.identity;
  const monster=game.user.isGM?monsterView(a):null;
  const playerSheet=a.type==="character"&&!a.getFlag?.("adnd2e-native","partyVault");
  const magic=magicView(a),deck=spellCards(magic);
  if(!this.page&&playerSheet&&s.resources.hitPoints.max>0&&!game.user.isGM)this.page="Play";
  this.page??=monster?"Monster":a.getFlag?.("adnd2e-native","partyVault")?"Inventory":"Character";
  const r=a.items.get(id.raceItemId);
  const select=(name,issue="")=>({name,issue,selected:id.race===name||id.className===name||id.alignment===name});
  const prof=proficiencyView(a),brew=brewingEnabled(),creation=creationEnabled(),scribe=scribingEnabled();
  return {...ctx,s,base,canBuild:this.isEditable&&canBuildCharacter(a),magicResistance:innateMR(a),career:career(a),advance:advancement(a),shield:worn(a,"shield")?.name,ammo:worn(a,"ammo")?.name,
   bodies:bodies.map(name=>({name,selected:name===s.training.criticalBody})),
   sizes:["T","S","M","L","H","G"].map(name=>({name,selected:name===s.training.size})),
   creation:creation&&a.type==="character"&&!a.isToken,research:researchView(a),scribe:scribe&&a.type==="character"&&!a.isToken,brew:brew&&a.type==="character"&&!a.isToken,itemSaves:itemSavesEnabled(),shopGM:game.user.isGM&&!a.isToken&&!a.hasPlayerOwner&&!a.getFlag?.("adnd2e-native","partyVault"),load:rules(a),npc:a.type==="npc",catalog:catalog.map(({name,type,system:v},index)=>({index,label:name+(v.quantity?" × "+v.quantity:"")+" · "+v.price*(v.quantity??1)/100+" gp"+(v.damageRoll?" · "+v.damageRoll+" / "+v.damageLarge:type==="armor"?" · "+(v.shield?"shield +":"AC ")+v.armorValue:"")})).filter(row=>equipmentAllowed(catalog[row.index])).sort((a,b)=>a.label.localeCompare(b.label)),
   battlefield:battlefieldView(),activeSpells:activeSpells(a),moves:maneuverView(a),prof,ab:abilityView(a),wornAC:equipmentAC(a),weapon:worn(a,"weapon")?.name,armor:worn(a,"armor")?.name,feat:features(a),play:playView(a),summoned:s.training.summoned==="Yes",magic,deck,playerSheet,bookOpen:this.bookOpen,person:a.name,portrait:a.img,editable:this.isEditable,
   damageTypes:Object.entries(damageTypes).map(([key,label])=>({key,label,selected:key===s.monster?.breathType})),damageRates:monster?rateRows(s.monster):[],
   monster,pages:(monster?["Monster",...tabs]:a.type==="character"?[...(playerSheet?["Play"]:[]),...tabs.slice(0,5),"Companions",...tabs.slice(5)]:tabs).map(name=>({name,current:this.page===name})),
   races:Object.keys(races).map(n=>select(n,raceIssue(base.abilities,n))),
   classes:options(base.abilities,id.race,id.alignment).map(c=>({...select(c.name,c.issue),limit:c.limit})),
   aligns:alignments.map(n=>select(n)),
   stats:stats.map(key=>({key,label:key.slice(0,3).toUpperCase(),...base.abilities[key],total:score(a,key)})),
   saves:saves.map((key,i)=>({key,label:saveNames[i],value:base.combat.saves[key],total:s.combat.saves[key],bonus:saveBonus(a,key)})),
   actions:r?.system.actions,traits:r?.system.rules,elf:r?.name==="Elf",
   prone:a.statuses.has("prone"),ailments:conditionRows(a),conditionOptions:Object.entries(conditions).map(([key,[label]])=>({key,label})),
   effects:Array.from(a.allApplicableEffects(),e=>({name:e.name,id:e.id,injury:game.user.isGM&&!!e.getFlag('adnd2e-native','injury'),bleeding:game.user.isGM&&!!e.getFlag('adnd2e-native','injury')?.bleed,owned:e.parent===a&&e.getFlag("adnd2e-native","kind")!=="wounded",disabled:e.disabled})),
   lights:lightView(a),mount:mountView(a),env:environmentView(a),companions:companionView(a),gear:rechargeRows(a,craftRows(inventoryRows(a),prof.known)),
   notes:base.details.notes??""};
 }
 async _onRender(ctx,opts){
  await super._onRender(ctx,opts);
  const root=this.element.querySelector(".ledger");
  bindMagicDrop(root,this.document);
  const show=()=>{for(const el of root.querySelectorAll("[data-page]"))el.hidden=el.dataset.page!==this.page;
   for(const el of root.querySelectorAll("nav [data-nav]"))el.classList.toggle("chosen",el.dataset.nav===this.page)};
  show();
  const book=root.querySelector(".spellbook");
  if(book)book.ontoggle=()=>{if(book.isConnected)this.bookOpen=book.open};
  for(const picker of root.querySelectorAll("[data-pick]")){
   const last=this.picks.get(picker.dataset.pick);
   if(last&&Array.from(picker.options).some(o=>o.value===last))picker.value=last;
  }
  root.onchange=async e=>{
   const el=e.target,key=el.dataset.field;
   if(el.dataset.pick)this.picks.set(el.dataset.pick,el.value);
   if(el.dataset.location&&this.isEditable){
    try{await relocate(this.document,el.dataset.location,el.value)}
    catch(err){warn(err.message);this.render({force:true})}
    return;
   }
   if(el.dataset.strike&&this.isEditable){
    try{await editMonster(this.document,"change",Number(el.dataset.index),el.dataset.strike,el.type==="checkbox"?el.checked:el.type==="number"?el.valueAsNumber:el.value)}
    catch(err){warn(err.message);this.render({force:true})}
    return;
   }
   if(!key||!this.isEditable)return;
   const val=el.type==="checkbox"?el.checked:el.type==="number"?el.valueAsNumber:el.value;
   try{
    if((key.startsWith("monster.")||["training.magicResistance","training.immuneThrough","training.spellImmunities"].includes(key))&&!game.user.isGM)throw Error("GM only.");
    if(key.startsWith("monster.damageRates."))return await this.document.update(ratePatch(key.split(".")[2],val));
    if(!el.checkValidity()||Number.isNaN(val)||key.startsWith("resources.coins.")&&!Number.isSafeInteger(val))throw Error("Check field value.");
    if(key==="resources.hitPoints.value")return await setSheetHP(this.document,val);
    if(["identity.level","identity.experience"].includes(key)&&!game.user.isGM)throw Error("GM only.");
    if(["identity.level","identity.experience"].includes(key)&&career(this.document).split)throw Error("Use the class rows in Character.");
    if(key==="identity.experience"){
     if(!Number.isSafeInteger(val)||val<0)throw Error("Check XP total.");
     return await this.document.update({"system.identity.experience":val});
    }
    if(key==="training.hitDiceLog"||key==="training.fixedHP"){
     const data=this.document.toObject().system;
     data.training[key.split(".")[1]]=val;
     hpMaximum(data);
    }
    if(/^training[.]p[0-7]$/.test(key)){
     const view=features(this.document);
     const skill=view.skills.find(v=>"training.p"+v.i===key);
     if(!skill||val>skill.max||view.spent-skill.points+val>view.budget&&val>=skill.points)throw Error("Not enough skill points.");
    }
    if(key==="name")await this.document.update({name:val});
    else if(key==="identity.alignment"&&this.page==="Monster"&&this.document.type==="npc"&&game.user.isGM)await this.document.update({"system.identity.alignment":val});
    else if(key.startsWith("identity.")||key.startsWith("abilities."))await choose(this.document,key,val);
    else await this.document.update({["system."+key]:val});
   }catch(err){warn(err.message);this.render({force:true})}
  };
  bindAttack(root,this.document);
  if(this.isEditable)bindSpellShortcuts(root,this.document);
  if(ctx.playerSheet)bindPlayer(root,this.document,ctx.deck,this.spellFilters,this.isEditable);
  const technique=root.querySelector('[data-input="technique"]');
  if(technique){
   const sync=()=>{
    for(const node of root.querySelectorAll("[data-move]"))node.hidden=!node.dataset.move.split(" ").includes(technique.value);
    const button=root.querySelector('[data-cmd="attack"]');
    if(!root.querySelector("[data-quick-strike]"))button.textContent=technique.value?"Use "+technique.selectedOptions[0].textContent:"Attack - auto damage on hit";
   };
   technique.addEventListener("change",sync);
   sync();
  }
  root.onclick=async e=>{
   const btn=e.target.closest("button");if(!btn)return;
   const {nav,cmd,arg,magic,list,id}=btn.dataset;
   if(nav){
    this.page=nav;show();root.querySelector("main").scrollTop=0;return;
   }
   if(!this.isEditable||(!cmd&&!magic)||this.busy)return;
   const a=this.document;
   const number=k=>Number(root.querySelector("[data-input='"+k+"']").value)||0;
   this.busy=true;
   try{
    if(cmd==="openBattle")return Hooks.callAll("adnd2eOpenBattle");
    if(cmd==="endTurn")return await endTurn(findMember(a));
    if(cmd==="character-builder")return await (await import("./builder-window.mjs")).openBuilder(a);
    if(cmd==="light")return await requestLight(a,arg,btn.dataset.scene,id);
    if(cmd==="mount"){
     const v=Object.fromEntries([...root.querySelectorAll("[data-ride]")].map(el=>[el.dataset.ride,el.type==="number"?el.valueAsNumber:el.type==="checkbox"?el.checked:el.value]));
     return await handleMount(a,arg,v);
    }
    if(cmd==="environment"){
     const v=Object.fromEntries([...root.querySelectorAll("[data-env]")].map(el=>[el.dataset.env,el.type==="number"?el.valueAsNumber:el.type==="checkbox"?el.checked:el.value]));
     return await handleEnvironment(a,arg,v);
    }
    if(cmd==="companion"){
     const pet=await companionAction(a,arg,id);
     if(arg==="attack")return await dispatch(pet,{name:"Attack",routine:true,bonus:0,ac:10,mode:"",weapon:"Melee"});
     return;
    }
    if(cmd==="ravenEncounter")return await encounter(a,arg,encounterSave);
    if(cmd==="monster")return await editMonster(a,arg,Number(btn.dataset.index));
    if(cmd==="monsterMorale"||cmd==="rally")return await monsterControl(a,cmd);
    if(cmd==="breath")return await dispatch(a,{name:"Attack",breath:true});
    if(cmd==="routine"){
     if(!game.user.isGM||blocked(a))return warn("GM only. Check active conditions.");
     return await dispatch(a,{name:"Attack",routine:true,bonus:0,ac:10,mode:"",weapon:"Melee"});
    }
    if(cmd==="conditions")return await manageConditions([a],arg);
    if(cmd==="lift")return await conditionAction(a,{remove:arg});
    if(cmd==="afflict"){
     const field=k=>root.querySelector("[data-condition='"+k+"']");
     const opts=Object.fromEntries(["key","mode","source","success","fail"].map(k=>[k,field(k).value.trim()]));
     return await conditionAction(a,{...opts,rounds:field("rounds").valueAsNumber,bonus:field("bonus").valueAsNumber});
    }
    if(blocked(a)&&(["use","turn","privateSearch","skill","check","psionic","attack","classAction"].includes(cmd)||magic==="cast"||magic==="area"||magic==="counter"))return warn("Unable to act. Check recovery in Combat and active conditions.");
    if(cmd==="abilityRoll"){
     if(blocked(a)&&!["shock","survive"].includes(arg))return warn("Unable to act.");
     return await abilityRoll(a,arg,root);
    }
    if(cmd==="itemSaves")return await itemSaves(a);
    if(cmd==="research")return await requestResearch(a,arg);
    if(cmd==="scribe")return await requestScribe(a,arg);
    if(cmd==="recharge")return await requestRecharge(a,arg);
    if(cmd==="creation")return await requestCreation(a);
    if(cmd==="brew")return await requestBrew(a);
    if(cmd==="craft")return await requestCraft(a,arg);
    if(cmd==="repair")return await openRepair(a,arg);
    if(cmd==="shop")return await openShop(a);
    if(cmd==="equipmentPack")return openEquipment();
    if(cmd==="catalog"){
     const entry=catalog[Number(root.querySelector("[data-pick=gear]").value)];
     if(entry&&!equipmentAllowed(entry))return warn("This supply requires the appropriate GM option or permission.");
     if(entry)return await a.createEmbeddedDocuments("Item",[structuredClone(entry)]);
    }
    if(cmd==="path")return await rollPath(a,Number(arg),Number(btn.dataset.level),btn.dataset.name);
    if(cmd==="updatePath"&&game.user.isGM){
     const row=btn.closest("[data-path-row]");
     const patch=correctPath(a,Number(arg),row.querySelector("[data-rank]").valueAsNumber,row.querySelector("[data-total]").valueAsNumber,!!row.querySelector("[data-approve]")?.checked);
     return await a.update(patch);
    }
    if(cmd==="dual"){
     const name=root.querySelector("[data-dual]").value;
     const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Dual Class"},content:"<p>Freeze "+esc(a.system.identity.className)+" and start "+esc(name)+" at level 1 with 0 XP? Previous class levels remain fixed. Prepared spells are cleared. This switch is permanent.</p>"});
     if(ok)return await a.update(beginDual(a,name));
     return;
    }
    if(cmd==="levelUp"&&!career(a).split)return await levelUp(a,Number(arg));
    if(cmd==="grantXP"&&game.user.isGM){
     const amount=number("awardXP"),xp=a.system.identity.experience+amount;
     if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(xp))throw Error("Enter a positive whole XP award.");
     await a.update(grantXP(a,amount));
     return await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:esc(a.name+" · +"+amount+" XP · "+(career(a).split?career(a).rows.map(r=>r.name+" "+r.total).join(" / "):"Total "+xp))});
    }
    if(cmd==="approveRank"&&game.user.isGM){
     const v=advancement(a);
     if(v.approval)return await a.update({"system.identity.rankApproval":v.locked?v.next:0});
    }
    if(cmd==="prof"){
     if(arg==="check"){
      if(blocked(a))return warn("Unable to act.");
      await rollSkill(a,id,number("profMod"));
      root.querySelector("[data-input=profMod]").value="0";
      return;
     }
     const pick=k=>root.querySelector("[data-pick="+k+"]")?.value;
     const key=arg==="train"?pick("wp"):arg==="learn"?pick("nw"):id;
     const data=purchase(a,arg,key,root.querySelector("[data-detail]")?.value,game.user.isGM);
     return await a.update({"system.proficiencies":data});
    }
    if(cmd==="activateItem")return await magicAction(a.items.get(arg),"use");
    if(cmd==="equip")return await equip(a,arg);
    if(cmd==="weaponDamage"&&!blocked(a))return await weaponDamage(a,root.querySelector('[data-input="mode"]').value,null,false,{projectile:!!root.querySelector("[data-projectile]")?.checked,target:[...game.user.targets][0]?.actor});
    if(cmd==="local"&&blocked(a)&&!["week","encounter","revert","damage","aid","bleed","bedDay","markDeath","regenerate","poison"].includes(arg))return warn("Check recovery in Combat and active conditions.");
    if(cmd==="local")return await actionLocal(a,arg,btn.dataset.option,root,saving);
    if(cmd==="stand"){
     if(game.combat?.started&&game.combat.getFlag("adnd2e-native","roundState"))return await dispatch(a,{name:"Other",stand:true});
     if(blocked(a))throw Error("Unable to stand.");
     return await a.toggleStatusEffect("prone",{active:false});
    }
    if(cmd==="spellInfo")return await (await import("./spell-library.mjs")).openSpell(arg);
    if(cmd==="firstAid")return await dispatch(a,{name:"First Aid"});
    if(cmd==="retreat")return await dispatch(a,{name:"Other",retreat:arg});
    if(cmd==="classAction")return await dispatch(a,{name:arg});
    if(cmd==="use")return await dispatch(a,arg==="hands"?{name:"Lay on Hands"}:{name:arg.slice(6),innate:true});
    if(cmd==="portrait")new foundry.applications.apps.FilePicker({type:"image",current:a.img,callback:img=>a.update({img})}).render({force:true});
    if(cmd==="psionic")await activate(a,cmd,[number("powerScore"),number("powerCost")]);
    if(["backDamage","specialDamage"].includes(cmd))await activate(a,cmd,[number("baseDamage"),number("flatDamage")]);
    if(cmd==="holy")return await dispatch(a,{name:"Holy water",flask:arg});
    if(cmd==="turn"){
     const row=root.querySelector("[data-kind-turn]").value,command=!!root.querySelector("[data-command-undead]")?.checked;
     if(game.user.targets.size)return await dispatch(a,{name:"Turn undead",row,command});
     if(row==="auto")return warn("Select undead tokens or a category for a roll only.");
     return await activate(a,"turn",{row,command});
    }
    if(cmd==="privateSearch")return await askForSearch(a,features);
    if(cmd==="skill"){
     const mod=root.querySelector("[data-skill-mod]").valueAsNumber;
     const level=root.querySelector("[data-victim-level]")?.value??"";
     return await sheetSkill(a,features,arg,btn.hasAttribute("data-remove-trap"),mod,level);
    }
    if(cmd==="check")await activate(a,cmd,arg);
    if(cmd==="save"){
     const defenseType=root.querySelector("[data-defense]").value;
     const adj=defenseType==="mind"?wisdom(score(a,"wisdom")).mind:defenseType==="dodge"?-defense(a):0;
     await saving(a,arg,adj+(root.querySelector("[data-elemental]")?.checked?2:0));
    }
    if(cmd==="ability"||cmd==="search"){
     const act=cmd==="search"?a.items.get(a.system.identity.raceItemId).system.actions[arg]:null;
     const goal=act?Number(act.trait):score(a,arg),roll=await die(act?"1d6":"1d20");
     await post(a,roll,(act?.label??arg)+" ≤ "+goal+(roll.total<=goal?" • Success":" • Failure"));
    }
    if(cmd==="dismissSpell")return await dismiss(a,arg);
    if(magic){
     const pick=list?root.querySelector('[data-pick="'+list+'"]').value:id;
     const damage=root.querySelector('[data-input="damage"]')?.valueAsNumber??0;
     if(magic==="finish"&&ctx.magic.ready<ctx.magic.limit){
      const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Finish preparation?"},
       content:"<p>Unused slots will be locked until your next Long Rest.</p>",defaultYes:false,rejectClose:false});
      if(!ok)return;
     }
     const fast=btn.hasAttribute("data-fast-spell")?quickKey(a,ctx.deck.cards.find(s=>s.id===pick)):null;
     const prior=this.page;
     if(magic==="finish"&&ctx.playerSheet)this.page="Play";
     try{
      await spellAction(a,magic,pick,damage,root.querySelector('[data-school="'+list+'"]')?.value,!!root.querySelector("[data-rear-spell]")?.checked,fast);
     }catch(error){this.page=prior;throw error}
    }
    if(cmd==="attack")return await dispatch(a,readAttack(root));
    if(cmd==="item")a.items.get(arg)?.sheet.render(true);
    if(game.user.isGM&&["healInjury","stopBlood"].includes(cmd))return await tracked(a,[],"Treat injury",async()=>{
     const effect=a.effects.get(arg),injury=effect?.getFlag("adnd2e-native","injury");
     if(!injury)return;
     if(cmd==="healInjury")return effect.delete();
     await setBleeding(effect,0);
    });
    if(cmd==="effect")a.effects.get(arg)?.sheet.render(true);
    if(cmd==="toggle"){const effect=a.effects.get(arg);await effect.update({disabled:!effect.disabled})}
    if(cmd==="new"){const [effect]=await a.createEmbeddedDocuments("ActiveEffect",[{name:"New effect",transfer:false}]);effect.sheet.render(true)}
   }catch(err){warn(err.message);console.error(err)}finally{this.busy=false}
  };
 }
 async _onDropItem(event,item){
  if(item.inCompendium&&!equipmentDropAllowed(item))return warn("This supply requires the appropriate GM option or permission.");
  if(["race","class"].includes(item.type))return warn("Use Character to choose a race or class.");
  return super._onDropItem(event,item);
 }
}

import {classGroup} from "./core.mjs";
import {score,wisdom} from "./abilities.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",setting="ravenloftChecks";
const esc=s=>foundry.utils.escapeHTML(String(s));
export const ravenEnabled=()=>globalThis.game?.settings?.get?.(ns,setting)===true;
function requireGM(){
 if(!ravenEnabled()||!game.user.isGM)throw Error("Ravenloft checks require an enabled world and GM.");
}
async function cleanup(){
 if(ravenEnabled()||game.users.activeGM?.id!==game.user.id)return;
 for(const a of game.actors.contents){
  const ids=a.effects.filter(e=>e.getFlag(ns,"ravenCheck")===true||e.getFlag(ns,"affliction")?.kind==="ravenCurse").map(e=>e.id);
  if(ids.length)await a.deleteEmbeddedDocuments("ActiveEffect",ids);
 }
}
export function registerRavenloft(refresh){
 game.settings.register(ns,ledger,{name:"GM corruption history",scope:"user",config:false,type:Object,default:{}});
 const sync=()=>{
  if(!game.ready)return;
  refresh();
  for(const a of game.actors?.contents??[])for(const app of Object.values(a.apps??{}))if(app.rendered)app.render({force:true});
  if(!ravenEnabled()&&game.ready&&game.user.isGM)queue(cleanup).catch(e=>ui.notifications.error(e.message));
 };
 game.settings.register(ns,"ravenRevival",{name:"Ravenloft - Raise Dead and Resurrection",scope:"world",config:true,restricted:true,type:Boolean,default:false,
  hint:"Requires Ravenloft campaign rules. Prompt the GM for a private Powers roll and flag failed revivals for undead conversion."});
 game.settings.register(ns,setting,{name:"Ravenloft - Enable campaign rules",scope:"world",config:true,restricted:true,type:Boolean,default:false,
  hint:"Master switch for all Ravenloft rules. Off forces General turning and removes Ravenloft check effects and curses. Private history is retained.",onChange:sync});
 Hooks.once("ready",sync);
}
// Domains of Dread, class groups. Index zero is level zero, then pairs of levels.
const madness=[19,18,17,16,15,14,13,12,11,10,8];
const thresholds={
 warrior:[[13,12,11,10,9,7,6,4,2,2,2],[19,18,17,16,15,14,13,12,10,8,6],madness],
 priest:[[14,13,12,11,10,9,7,5,3,2,2],[16,15,14,13,12,11,10,9,7,5,2],madness],
 wizard:[[17,16,15,14,13,12,10,8,6,4,2],[15,14,13,12,11,10,9,8,6,4,2],madness],
 rogue:[[16,15,14,13,12,11,9,7,5,3,2],[16,15,14,13,12,11,10,9,7,5,3],madness],
 psion:[[null,15,14,13,12,11,10,7,5,3,3],[null,17,16,15,14,13,12,11,9,7,5],[null,16,15,14,13,12,11,10,9,8,6]]
};
const kinds=["Fear","Horror","Madness"];
const effects={
 flee:{label:"Flee",icon:"terror",statuses:["fear"]},
 stun:{label:"Stunned",icon:"daze",statuses:["stun"]},
 faint:{label:"Unconscious",icon:"unconscious",statuses:["unconscious"]},
 shaken:{label:"Shaken (-2 attacks and saves)",icon:"terror",statuses:[],changes:["attack","save"].map(k=>({key:"system.training."+k,type:"add",value:"-2"}))},
 manual:{label:"GM resolves",statuses:[]}
};
const defaults={Fear:["flee",1],Horror:["stun",1],Madness:["shaken",10]};
function whole(n,min,max){
 if(!Number.isInteger(n)||n<min||n>max)throw Error("Enter a whole number from "+min+" to "+max+".");
 return n;
}
export function ravenRow(a,kind,mod,effect,rounds){
 const i=kinds.indexOf(kind),id=a.system.identity;
 if(i<0||!Object.hasOwn(effects,effect)||a.type!=="character")throw Error("Invalid check.");
 const paths=id.className.split("/").map(name=>({name,level:id.paths?.find(p=>p.name===name)?.level??id.level}));
 const targets=paths.map(p=>thresholds[classGroup(p.name)]?.[i][Math.min(10,Math.ceil(p.level/2))]).filter(Number.isInteger);
 if(!targets.length)throw Error("Set class and level for "+a.name+".");
 const [law,moral]=id.alignment??"";
 const order=law==="L"?1:law==="C"?-1:0;
 const alignment=i===2?order:i===1?(moral==="E"?1:moral==="G"?-1:0)-order:0;
 const bonus=wisdom(score(a,"wisdom")).mind+alignment+whole(mod,-50,50);
 const target=Math.min(...targets);
 const raven={kind,effect,rounds:whole(rounds,1,10080)};
 return {name:a.name,uuid:a.uuid,state:"pending",category:kind,target,bonus,raven,
  risk:effects[effect].label+(effect==="manual"?"":" for "+rounds+" rounds")};
}
export async function resolveRaven(a,row,ok,grant){
 requireGM();
 const {kind,effect,rounds}=row.raven;
 if(ok||effect==="manual")return;
 if(!kinds.includes(kind)||!Object.hasOwn(effects,effect))throw Error("Invalid consequence.");
 const data=effects[effect];
 await grant(a,a,"raven"+kind,"Ravenloft - "+kind+" / "+data.label,data.changes??[],whole(rounds,1,10080),
  "icons/svg/"+data.icon+".svg",data.statuses,{ravenCheck:true});
}
const ledger="ravenCorruption";
export const sides=[100,20,12,10,8,6,4];
export const stages=["Pure","Clean","Redeemed","Unclean","Corrupted","Accursed","Beast","Creature","Monster","Demilord","Lord","Overlord","Darklord"];
const checks={
 Fear:["Fumble","Gape","Scream","Stagger","Hide","Flee","Faint","Horror","Madness","System Shock"],
 Horror:["Fear","Aversion","Nightmares","Revulsion","Obsession","Rage","Mental Shock","Fascination","Madness","System Shock"],
 Madness:["Horror","Depression","Catatonia","Delusions","Hallucinations","Schizophrenia","Paranoia","Amnesia","Multiple Personalities","System Shock"]
};
const advice={
 Fumble:"Resolve dropped items.",Gape:"Lose the next action.",Scream:"Resolve noise and nearby listeners.",Stagger:"Resolve involuntary movement.",
 Hide:"Seek cover. Adjudicate lack of shelter.",Flee:"Retreat from the threat.",Faint:"Resolve loss of consciousness.",
 Aversion:"Flee, then record the trigger to avoid.",Nightmares:"Track disturbed sleep and recovery.",Revulsion:"Record the trigger and avoidance.",
 Obsession:"Record the fixation.",Rage:"Decide the target and duration.", "Mental Shock":"Resolve incapacity and recovery.",
 Fascination:"Record the attraction to the source.",Depression:"Adjudicate motivation before actions.",Catatonia:"Resolve incapacity and care.",
 Delusions:"Choose a persistent false belief.",Hallucinations:"Describe a false perception in private.",Schizophrenia:"Determine how perception is affected.",
 Paranoia:"Choose the perceived threat.",Amnesia:"Choose which memories are inaccessible.","Multiple Personalities":"Define an alternate persona and trigger.",
 "System Shock":"Resolve a separate System Shock check."
};
export function outcome(kind,n){
 if(!Object.hasOwn(checks,kind))throw Error("Unknown consequence table.");
 return checks[kind][whole(n,1,10)-1];
}
async function selfRoll(roll,label){
 requireGM();
 const id=game.user.id;
 if(!id)throw Error("Missing GM recipient.");
 // Keep the evaluated Roll for Foundry dice rendering. Never inherit a public chat mode.
 return ChatMessage.create({whisper:[id],rolls:[roll],flavor:esc(label),speaker:{alias:"GM"}},{messageMode:"self"});
}
export async function rollOutcome(a,kind,mod=0){
 requireGM();
 whole(mod,0,4);
 const roll=await new Roll("1d6").evaluate();
 const name=outcome(kind,roll.total+mod);
 const hint=advice[name]??("Continue on the "+name+" table.");
 await selfRoll(roll,a.name+" - "+kind+" consequence (+"+mod+") - "+name+". "+hint);
 return name;
}
function records(){
 requireGM();
 return game.settings.get(ns,ledger)??{};
}
export function recordFor(a){
 const data=records()[a.uuid.replaceAll(".","_")];
 return data??{stage:0,history:[]};
}
async function record(a,stage,reason){
 const data=records(),previous=recordFor(a);
 whole(stage,0,stages.length-1);
 const event={when:Date.now(),from:previous.stage,to:stage,reason};
 await game.settings.set(ns,ledger,{...data,[a.uuid.replaceAll(".","_")]:{stage,history:[event,...previous.history].slice(0,100)}});
}
export function nextStage(stage,failed){
 whole(stage,0,stages.length-1);
 if(!failed)return stage===0?1:stage;
 return Math.min(stages.length-1,Math.max(3,stage+1));
}
export async function powerCheck(a,chance,die=100,advance=true,note=""){
 requireGM();
 if(!sides.includes(die))throw Error("Choose a supported die.");
 whole(chance,0,die);
 const roll=await new Roll("1d"+die).evaluate();
 requireGM();
 const failed=roll.total<=chance;
 const before=recordFor(a).stage,after=advance?nextStage(before,failed):before;
 const result="d"+die+" = "+roll.total+", fail on "+chance+" or less. "+(failed?"Failed":"Passed");
 await selfRoll(roll,a.name+" - Dark Powers. "+result+" | "+stages[before]+" -> "+stages[after]);
 try{await record(a,after,result+(note?" | "+note.slice(0,160):""))}
 catch(e){throw Error("Roll sent. Tracker not saved. Correct the stage manually. "+e.message)}
 return failed;
}
const prompt=(title,content,label)=>foundry.applications.api.DialogV2.prompt({window:{title},rejectClose:false,content,
 ok:{label,callback:(_,b)=>Object.fromEntries(new FormData(b.form))}});
const noteField='<label>Private note<input name="note" maxlength="160"></label>';
const stageOptions=current=>stages.map((s,i)=>'<option value="'+i+'" '+(i===current?"selected":"")+'>'+s+'</option>').join("");
async function tracker(a){
 const {stage,history}=recordFor(a);
 const lines=history.map(e=>`<li>${esc(new Date(e.when).toLocaleString())} &middot; ${esc(stages[e.from])} &rarr; ${esc(stages[e.to])}<br>${esc(e.reason)}</li>`).join("");
 const f=await prompt("Corruption - "+a.name,`<label>Stage<select name="stage">${stageOptions(stage)}</select></label>${noteField}
 <p>Private history for this GM (latest 100)</p><ol style="max-height:35vh;overflow:auto">${lines||"<li>No checks recorded.</li>"}</ol>`,"Save correction");
 if(!f)return;
 requireGM();
 if(recordFor(a).history[0]?.when!==history[0]?.when)throw Error("History changed. Reopen tracker.");
 if(Number(f.stage)!==stage||f.note)await record(a,Number(f.stage),"GM adjustment"+(f.note?" | "+f.note:""));
}
async function darkDialog(kind,party,api){
 const options=party.map((a,i)=>'<option value="'+i+'">'+esc(a.name)+" - "+stages[recordFor(a).stage]+'</option>').join("");
 const powers=kind==="Powers";
 const form=await prompt(powers?"Dark Powers - Self roll":"Corruption - Private tracker",
 `<label>Character<select name="pc">${options}</select></label>`+(powers?`
 <label>Die<select name="die">${sides.map(n=>'<option value="'+n+'">d'+n+'</option>').join("")}</select></label>
 <label>Fail on this number or less<input type="number" name="chance" required min="0" max="100" step="1"></label>
 <small>Use d100 for percentages. Other dice use a raw threshold (e.g. 2 on d6).</small>
 <label>Progression<select name="progress"><option value="auto">Update stage automatically</option><option value="hold">Log only</option></select></label>
 ${noteField}<small>Only you receive the roll. No public actor effects.</small>`:""),powers?"Roll for me only":"View history");
 if(!form)return;
 requireGM();
 const a=party[Number(form.pc)];
 if(!a||!api.members().some(m=>m.actor===a))throw Error("Party changed.");
 if(!powers)return tracker(a);
 if(!form.chance?.trim())throw Error("Enter a failure threshold.");
 return queue(()=>powerCheck(a,Number(form.chance),Number(form.die),form.progress==="auto",form.note));
}
export async function requestRaven(kind,api){
 requireGM();
 const party=api.members().map(m=>m.actor);
 if(!party.length)throw Error("Assign a character first.");
 if(kind==="Powers"||kind==="Corruption")return darkDialog(kind,party,api);
 if(!kinds.includes(kind))throw Error("Unknown Ravenloft check.");
 const options=party.map((a,i)=>'<option value="'+i+'">'+esc(a.name)+'</option>').join("");
 const [preset,duration]=defaults[kind];
 const choices=checks[kind].map((s,i)=>'<option value="'+(i+1)+'">'+(i+1)+' - '+s+'</option>').join("");
 const form=await prompt("Ravenloft - "+kind,`<label>Character<select name="pc">${options}<option value="all">Entire party</option></select></label>
 <label>Roll<select name="mode">
 <option value="player">Player d20 in public chat</option>
 <option value="private">GM d20 - only me, no actor changes</option>
 <option value="table">Consequence only - private GM roll or choice</option></select></label>
 <label>Situational modifier<input type="number" name="bonus" min="-50" max="50" value="0" required></label>
 <label>On failed player check<select name="effect">${Object.entries(effects).map(([k,v])=>`<option value="${k}" ${k===preset?"selected":""}>${v.label}</option>`).join("")}</select></label>
 <label>Duration (rounds)<input type="number" name="rounds" min="1" max="10080" value="${duration}" required></label>
 <hr><label>Private consequence<select name="pick"><option value="0">Roll d6 + modifier</option>${choices}</select></label>
 <label>Consequence modifier<input name="severity" type="number" value="0" min="0" max="4" required></label>
 <small>Private checks consult the table on failure. GM resolves the result. Player checks use the effect and duration above.</small>`,"Continue");
 if(!form)return;
 requireGM();
 const actors=form.pc==="all"?party:[party[Number(form.pc)]];
 const live=api.members().map(m=>m.actor);
 if(actors.some(a=>!live.includes(a)))throw Error("Party changed. Try again.");
 if(form.mode==="player"){
  const rows=actors.map(a=>ravenRow(a,kind,Number(form.bonus),form.effect,Number(form.rounds)));
  return api.publishSaves(null,"Ravenloft - "+kind,rows);
 }
 for(const a of actors){
  requireGM();
  if(form.mode==="private"){
   const row=ravenRow(a,kind,Number(form.bonus),"manual",1);
   const roll=await new Roll("1d20").evaluate();
   const total=roll.total+row.bonus,ok=roll.total===20||roll.total!==1&&total>=row.target;
   await selfRoll(roll,a.name+" - "+kind+" | "+total+" vs "+row.target+" | "+(ok?"Passed":"Failed"));
   if(ok)continue;
  }
  if(form.pick==="0")await rollOutcome(a,kind,Number(form.severity));
  else{
   const name=outcome(kind,Number(form.pick));
   requireGM();
   await ChatMessage.create({whisper:[game.user.id],content:esc(a.name+" - "+kind+" (GM choice) - "+name+". "+(advice[name]??"Continue on the "+name+" table."))},{messageMode:"self"});
  }
 }
}

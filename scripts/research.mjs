import {classGroup} from "./core.mjs";
import {score,intelligence} from "./abilities.mjs";
import {payment} from "./shops.mjs";
import {magicView,spellById,spellNameTaken} from "./magic.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="spellResearch";
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=v=>foundry.utils.escapeHTML(String(v));
const enabled=()=>game.settings.get(ns,key)===true;
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const groups=a=>a.system.identity.className.split("/").map(classGroup);
const records=a=>a.system.magic.research??[];
let blocked=()=>false;
export function researchView(a){
 if(a.type!=="character"||a.isToken||!groups(a).some(k=>["wizard","priest"].includes(k)))return;
 const rows=records(a);
 return {enabled:enabled(),rows:rows.filter(r=>r.complete||enabled()).map(r=>({...r,retry:!r.complete&&enabled()}))};
}
function options(a){
 check(enabled()&&a?.type==="character"&&!a.isToken&&game.actors.get(a.id)===a,"Enable Spell Research for a world character.");
 check(!game.combat?.started&&!blocked(a)&&a.system.resources.hitPoints.value>0,"Research requires uninterrupted downtime.");
 const view=magicView(a);
 const choices=view.books.flatMap(b=>b.levels.map(l=>({kind:l.kind,level:l.level}))).filter(v=>["wizard","priest"].includes(v.kind)&&groups(a).includes(v.kind));
 check(choices.length,"No eligible spell levels.");
 return {view,choices};
}
const sameName=(a,b)=>a.trim().replace(/\s+/g," ").toLowerCase()===b.trim().replace(/\s+/g," ").toLowerCase();
const coinKeys=["pp","gp","ep","sp","cp"];
const coins=a=>Object.fromEntries(coinKeys.map(k=>[k,a.system.resources.coins[k]]));
const wallet=p=>Object.fromEntries(coinKeys.map(k=>["system.resources.coins."+k,p[k]]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function planResearch(a,r){
 const {view,choices}=options(a);
 const old=r.retry?records(a).find(row=>row.id===r.retry&&!row.complete):null;
 if(r.retry)check(old,"This project is no longer pending.");
 const {kind,level,school,name,description}=old??r;
 check(choices.some(v=>v.kind===kind&&v.level===level),"Choose a spell level available to this caster.");
 check(typeof name==="string"&&name.trim()===name&&name.length>0&&name.length<=60&&!/[<>\r\n]|,\s*L\d\s/i.test(name)&&!spellNameTaken(name),"Choose a unique, plain spell name.");
 check(typeof description==="string"&&description.trim()&&description.length<=600,"Describe the spell in 600 characters or fewer.");
 check(!records(a).some(v=>v.id!==old?.id&&sameName(v.name,name)),"Spell or project already exists.");
 const wizard=kind==="wizard",m=a.system.magic;
 const own=view.choices.find(v=>v.i===school&&!v.barred);
 if(wizard&&view.spec)check(own,"Select an allowed school for this specialist.");
 const intel=intelligence(score(a,"intelligence"));
 if(wizard&&game.settings.get(ns,"intLimit")&&intel.limit!=null){
  check(m.known.filter(k=>spellById(a,k)?.level===level).length<intel.limit,"INT spell limit reached.");
 }
 const target=wizard?Math.max(0,Math.min(100,intel.learn+(view.spec?(own.primary?15:-15):0))):score(a,"wisdom");
 const days=old?7:14*level,cost=old?0:game.settings.get(ns,"researchFee")*level;
 check(Number.isSafeInteger(cost)&&cost>=0&&cost<=90000,"Invalid research fee.");
 const before=coins(a),after=cost?payment(before,{pp:0,gp:0,ep:0,sp:0,cp:0},cost*100)[0]:before;
 const project={kind,level,school:wizard&&view.spec?school:-1,name,description};
 const summary=a.name+" / "+name+" / "+kind+" L"+level+(wizard&&view.spec?" / "+own.name:"")+" / "+days+" days / "+cost+" gp / "+(wizard?"learn "+target+"%":"Wisdom d20 <= "+target);
 return {a,old,project,wizard,target,days,cost,before,after,summary};
}
export async function requestResearch(a,retry){
 check(a.isOwner&&game.users.activeGM,"Owned character and active GM required.");
 const {view,choices}=options(a);
 let draft={retry};
 if(!retry){
  const levels=choices.map((v,i)=>'<option value="'+i+'">'+v.kind+' L'+v.level+' / '+(14*v.level)+' days / '+game.settings.get(ns,"researchFee")*v.level+' gp</option>').join("");
  const schools=view.choices.filter(v=>!v.barred).map(v=>'<option value="'+v.i+'">'+v.name+'</option>').join("");
  draft=await foundry.applications.api.DialogV2.prompt({window:{title:"Propose a new spell"},rejectClose:false,
   content:'<label>Spell name<input name="title" maxlength="60" required></label><label>Tradition and level<select name="tier">'+levels+'</select></label>'+
    (schools?'<label>Wizard school<select name="school">'+schools+'</select></label>':'')+
    '<label>Effect, range, duration and save<textarea name="description" rows="5" maxlength="600" required></textarea></label>',
   ok:{label:"Review",callback:(_,btn)=>{const f=btn.form.elements;return {...choices[Number(f.tier.value)],name:f.title.value.trim(),description:f.description.value.trim(),school:Number(f.school?.value??-1)}}}});
  if(!draft)return;
 }
 const q=planResearch(a,draft),time=game.time.worldTime;
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Request research"},content:"<p>"+esc(q.summary)+"</p><p>"+esc(q.project.description)+"</p><p>Time and fees are spent even on failure. Retry for another seven days without a second fee.</p>",defaultYes:false,rejectClose:false}))return;
 const research={...draft,actor:a.id,time,cost:q.cost,target:q.target};
 return ChatMessage.create({whisper:[...new Set([game.user.id,game.users.activeGM.id])],content:esc("Research requested / "+q.summary),flags:{[ns]:{research}}});
}
function verify(r,user){
 check(active()&&user?.active,"Active GM and requester required.");
 const a=game.actors.get(r.actor);
 check(a?.testUserPermission(user,"OWNER"),"Character ownership required.");
 const q=planResearch(a,r);
 check(q.target===r.target&&q.cost===r.cost&&r.time===game.time.worldTime,"Time, fee or research check changed. Request again.");
 return q;
}
export async function resolveResearch(r,user){
 const q=verify(r,user);
 const approved=await foundry.applications.api.DialogV2.confirm({window:{title:"Approve spell research?"},defaultYes:false,rejectClose:false,
  content:"<p>"+esc(q.summary)+"</p><p>"+esc(q.project.description)+"</p><p>Confirm the proposed level, effects and "+(q.wizard?"laboratory":"place of worship")+". Advance world time for everyone?</p>"});
 if(!approved)return "Research declined / "+q.summary;
 return queue(async()=>{
  verify(r,user);
  const roll=await new Roll(q.wizard?"1d100":"1d20").evaluate();
  const {a,old,project,wizard,target,days,before,after,cost}=verify(r,user);
  check(a===q.a&&equal(project,q.project),"Project changed.");
  check(Number.isInteger(roll.total)&&roll.total>=1&&roll.total<=(wizard?100:20),"Invalid research roll.");
  const complete=roll.total<=target&&(wizard||roll.total!==20);
  const id=old?.id??project.kind+"."+project.level+".research-"+foundry.utils.randomID().toLowerCase();
  const row={...project,id,complete};
  const m=a.system.magic,prior=Array.from(records(a),v=>({...v})),known=[...m.known],schools=[...m.schools];
  const next=[...prior.filter(v=>v.id!==id),row];
  const write={"system.magic.research":next,...(cost?wallet(after):{})};
  const undo={"system.magic.research":prior,...(cost?wallet(before):{})};
  if(complete&&wizard){
   write["system.magic.known"]=[...known,id];undo["system.magic.known"]=known;
   if(row.school>=0){write["system.magic.schools"]=[...schools,id+"="+row.school];undo["system.magic.schools"]=schools}
  }
  try{
   await a.update(write);
   check(records(a).some(v=>v.id===id&&v.complete===complete)&&equal(coins(a),after)&&(!complete||!wizard||a.system.magic.known.includes(id)),"Research update cancelled.");
   check(active()&&enabled()&&!game.combat?.started&&game.time.worldTime===r.time,"World time or permissions changed.");
   await game.time.advance(days*86400);
  }catch(err){
   if(records(a).some(v=>v.id===id&&v.complete===complete)&&equal(coins(a),after))await a.update(undo);
   throw err;
  }
  const result=complete?(wizard?"Added to spellbook":"Added to prayers"):"Failed. Continue from Magic for seven more days.";
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),whisper:[...new Set([user.id,game.user.id])],flavor:esc(q.summary+" / rolled "+roll.total+" / "+result)});
 });
}
export function registerResearch(unable){
 blocked=unable;
 game.settings.register(ns,key,{name:"Spell Research",scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true,hint:"Allow original spells with GM approval. Research advances world time. Completed spells remain usable if disabled."});
 game.settings.register(ns,"researchFee",{name:"Research fee (gp per spell level)",scope:"world",config:true,restricted:true,type:Number,default:100,range:{min:0,max:10000,step:1},hint:"Charged on the first attempt only. The GM confirms access to a laboratory or place of worship."});
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const r=msg.getFlag(ns,"research");
  if(!r)return;
  let result;
  try{result=await resolveResearch(structuredClone(r),msg.author)}
  catch(e){result="Research / "+e.message}
  if(result)await ChatMessage.create({whisper:[...new Set([userId,game.user.id])],content:esc(result)});
 });
}

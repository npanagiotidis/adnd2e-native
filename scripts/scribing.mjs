import {itemArt as catalogArt} from "./magic-art.mjs";
import {gearArt} from "./core-art.mjs";
import {classLevel,classGroup} from "./core.mjs";
import {preparedSpell} from "./magic.mjs";
import {payment} from "./shops.mjs";
import {magicJournal} from "./magic-items.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="scrollScribing";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
export const scribingEnabled=()=>game.settings.get(ns,key)===true;
let blocked=()=>false;
const materials=[
 ["parchment","Scroll parchment",100,0],["paper","Fine scroll paper",200,5],["papyrus","Scroll papyrus",50,-5],
 ["quill","Enchanted quill",500,0],["chosen","Hand-picked enchanted quill",1000,5],["ink","Scribing ink",500,0]
];
export const supplies=materials.map(([id,name,price])=>({name,type:"equipment",img:gearArt[name],system:{kind:"scribe-"+id,quantity:1,weight:0.1,price}}));
const coinKeys=["pp","gp","ep","sp","cp"];
const coins=a=>Object.fromEntries(coinKeys.map(k=>[k,a.system.resources.coins[k]]));
const same=(a,p)=>coinKeys.every(k=>a.system.resources.coins[k]===p[k]);
const wallet=p=>Object.fromEntries(coinKeys.map(k=>["system.resources.coins."+k,p[k]]));
function stock(a,id){
 return a.items.find(i=>i.type==="equipment"&&i.system.kind==="scribe-"+id&&i.system.quantity>0&&!i.system.bag&&!i.system.ground&&!i.system.equipped&&!i.system.secretId&&!i.system.chargeMax&&!i.system.cursed&&!i.system.capacity);
}
function inspect(a,id){
 check(scribingEnabled()&&a?.type==="character"&&!a.isToken&&game.actors.get(a.id)===a,"Enable Scroll Scribing and use a world character.");
 check(!game.combat?.started&&!blocked(a)&&a.system.resources.hitPoints.value>0,"Scribe outside combat while able to act.");
 const spell=preparedSpell(a,id);
 check(spell&&["wizard","priest"].includes(spell.kind)&&a.system.identity.className.split("/").some(c=>classGroup(c)===spell.kind),"Select an eligible prepared wizard or priest spell.");
 const rank=classLevel(a,spell.kind),minimum=spell.kind==="wizard"?9:7;
 check(rank>=minimum,"Requires "+spell.kind+" level "+minimum+".");
 const rate=game.settings.get(ns,"scribeFee");
 check(Number.isSafeInteger(rate)&&rate>=0&&rate<=10000,"Check the GM scribing fee.");
 return {spell,rank,cost:spell.level*rate,days:spell.level};
}
function options(a,list){
 return list.map(([id,name,,mod])=>'<option value="'+id+'" '+(stock(a,id)?"":"disabled")+'>'+name+" ("+(mod>0?"+":"")+mod+"%)"+(stock(a,id)?"":" - missing")+"</option>").join("");
}
export async function requestScribe(a,id){
 const gm=game.users.activeGM;
 check(a.isOwner&&gm,"An owned character and active GM are required.");
 const {spell,cost,days,rank}=inspect(a,id);
 const choice=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Scribe Scroll - "+spell.name},rejectClose:false,
  content:"<p>One spell per scroll. The prepared spell stays available. Spend "+cost+" gp and "+days+" full day(s) of world time. The GM rolls in secret.</p>"+
   '<label>Sheet<select name="sheet" required>'+options(a,materials.slice(0,3))+'</select></label>'+
   '<label>Quill<select name="pen" required>'+options(a,materials.slice(3,5))+'</select></label>'+
   '<p>Scribing ink x 1 - '+(stock(a,"ink")?"available":"missing")+'. All three materials must be unpacked and are spent even on failure.</p>',
  ok:{label:"Request scribing",callback:(_,btn)=>({sheet:btn.form.elements.sheet.value,pen:btn.form.elements.pen.value})}});
 if(!choice)return;
 const scribe={actor:a.id,id,cost,rank,time:game.time.worldTime,...choice};
 quote(a,scribe);
 return ChatMessage.create({whisper:[...new Set([gm.id,game.user.id])],content:esc(a.name+" requested a scroll of "+spell.name+" / "+cost+" gp / "+days+" day(s)"),flags:{[ns]:{scribe}}});
}
function quote(a,r){
 const v=inspect(a,r.id);
 check(r.time===game.time.worldTime&&r.rank===v.rank&&r.cost===v.cost,"Time, caster level or fee changed. Request again.");
 const rows=[materials.slice(0,3).find(([id])=>id===r.sheet),materials.slice(3,5).find(([id])=>id===r.pen),materials[5]];
 const edits=rows.map(row=>{
  const item=row&&stock(a,row[0]);
  check(item,"Unpack a writing sheet, a new quill and scribing ink.");
  return {item,old:item.system.quantity};
 });
 const before=coins(a),after=v.cost?payment(before,{pp:0,gp:0,ep:0,sp:0,cp:0},v.cost*100)[0]:before;
 const chance=Math.min(100,80+v.rank-v.spell.level+rows[0][3]+rows[1][3]);
 return {...v,a,edits,before,after,chance,label:rows.map(row=>row[1]).join(", ")};
}
function verify(r,user){
 check(active()&&user?.active,"Active GM and requester required.");
 const a=game.actors.get(r.actor);
 check(a?.testUserPermission(user,"OWNER"),"Character ownership required.");
 return quote(a,r);
}
export async function scribe(r,user){
 const {a,spell,cost,days,chance,label}=verify(r,user);
 const summary=a.name+" / "+spell.name+" L"+spell.level+" / "+label+" / "+cost+" gp / "+days+" day(s)";
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Approve scroll scribing?"},defaultYes:false,rejectClose:false,
  content:"<p>"+esc(summary)+"</p><p>Confirm "+(spell.kind==="wizard"?"spellbook":"prepared altar")+", appropriate materials and uninterrupted time. Advance time for everyone. Secret success chance "+chance+"%.</p>"});
 if(!ok)return "Scribing declined / "+summary;
 return queue(async()=>{
  verify(r,user);
  const journal=await magicJournal(),token=foundry.utils.randomID(),flag="scribe"+token;
  const roll=await new Roll("1d100").evaluate();
  check(Number.isInteger(roll.total)&&roll.total>=1&&roll.total<=100,"Invalid scribing roll.");
  const success=roll.total<=chance;
  const name=(spell.kind==="wizard"?"Wizard":"Priest")+" scroll - L"+spell.level+" "+spell.name;
  const data={type:"equipment",name,img:catalogArt(name)??"icons/svg/scroll.svg",system:{weight:0.1,quantity:1,charges:1,chargeMax:1,chargeCost:1,power:name,scribeId:token,inscription:spell.complete?spell.id:""}};
  const matches=(e,n)=>a.items.get(e.item.id)===e.item&&e.item.system.quantity===e.old-n;
  const patch=(list,n)=>list.map(e=>({_id:e.item.id,"system.quantity":e.old-n}));
  let made,plan,paid=false;
  try{
   await journal.setFlag(ns,flag,{name,success});
   check(journal.getFlag(ns,flag)?.success===success,"GM record not saved.");
   plan=verify(r,user);
   const {edits,before,after}=plan;
   check(plan.a===a&&plan.spell.name===spell.name&&plan.chance===chance,"Caster or spell changed.");
   await a.updateEmbeddedDocuments("Item",patch(edits,1));
   check(edits.every(e=>matches(e,1))&&same(a,before),"Materials or wallet changed.");
   if(cost){
    paid=true;
    await a.update(wallet(after));
    check(same(a,after),"Payment cancelled.");
   }
   [made]=await a.createEmbeddedDocuments("Item",[data]);
   check(made&&a.items.get(made.id)===made&&made.system.scribeId===token,"Scroll creation cancelled.");
   check(active()&&scribingEnabled()&&!game.combat?.started&&game.time.worldTime===r.time,"Time or permissions changed.");
   await game.time.advance(days*86400);
  }catch(err){
   if(made&&a.items.get(made.id)===made){
    await a.deleteEmbeddedDocuments("Item",[made.id]);
    check(!a.items.get(made.id),"GM must check interrupted scribing.");
   }
   if(plan){
    if(paid&&same(a,plan.after))await a.update(wallet(plan.before));
    const changed=plan.edits.filter(e=>matches(e,1));
    if(changed.length)await a.updateEmbeddedDocuments("Item",patch(changed,0));
    check(plan.edits.every(e=>matches(e,0))&&(!paid||same(a,plan.before)),"GM must review materials and coins.");
   }
   await journal.unsetFlag(ns,flag);
   throw err;
  }
  await roll.toMessage({whisper:[game.user.id],flavor:esc(summary+" / "+roll.total+" vs "+chance+"% / "+(success?"Success":"Faulty scroll - decide the mishap when read"))},{rollMode:"selfroll"});
  return "Scroll added to inventory / "+summary;
 });
}
export function registerScribing(unable){
 blocked=unable;
 game.settings.register(ns,key,{name:"Scroll Scribing",hint:"Wizard 9+ or priest 7+. Prepared spells, private GM checks and one day per spell level. GM supplies the materials.",scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true});
 game.settings.register(ns,"scribeFee",{name:"Scribing fee (gp per spell level)",hint:"Optional house rule in addition to materials. Set to zero to waive the fee.",scope:"world",config:true,restricted:true,type:Number,default:10,range:{min:0,max:10000,step:1}});
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"scribe");
  if(!req)return;
  let result;
  try{result=await scribe(structuredClone(req),msg.author)}
  catch(e){result="Scribing / "+e.message}
  await ChatMessage.create({whisper:[...new Set([userId,game.user.id])],content:esc(result)});
 });
}

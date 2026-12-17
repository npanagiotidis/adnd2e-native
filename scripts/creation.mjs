import {itemArt as catalogArt} from "./magic-art.mjs";
import {gearArt} from "./core-art.mjs";
import {classGroup,classLevel} from "./core.mjs";
import {magicView} from "./magic.mjs";
import {payment} from "./shops.mjs";
import {recordMagic,magicJournal} from "./magic-items.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="magicItemCreation";
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=v=>foundry.utils.escapeHTML(String(v));
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
export const creationEnabled=()=>game.settings.get(ns,key)===true;
let blocked=()=>false;

// Campaign formulas. Use the same names as the passive gear and charged device handlers.
const parts={
 ring:["Runed ring blank",0.1],cloak:["Moonweave cloak",1],boots:["Windwoven boots",2],
 gloves:["Titanhide gloves",1],wand:["Spellwood wand blank",1],staff:["Consecrated staff blank",4],
 sun:["Sunstone shard",0.1],star:["Astral prism",0.1],storm:["Stormglass",0.1],
 winter:["Winterheart crystal",0.1],shade:["Dreamthorn",0.1],titan:["Titan seal",0.1]
};
export const supplies=Object.entries(parts).map(([id,[name,weight]])=>({name,type:"equipment",img:gearArt[name],system:{kind:"enchant-"+id,quantity:1,weight,price:0}}));
function formula(name,base,rare,spells,fee,days,charges=0,kind="wizard"){
 const required=kind==="wizard"?["Enchant an Item",...spells,...(charges?[]:["Permanency"])]:spells;
 return {name,base,rare,required,fee,days,charges,kind};
}
export const recipes=[
 formula("Wand of Magic Missiles","wand","star",["Magic Missile"],500,14,10),
 formula("Wand of Fire","wand","sun",["Burning Hands","Fireball"],1200,21,10),
 formula("Wand of Lightning","wand","storm",["Lightning Bolt"],1200,21,10),
 formula("Wand of Frost","wand","winter",["Ice Storm","Cone of Cold"],1500,28,10),
 formula("Wand of Fear","wand","shade",["Fear"],1000,21,10),
 formula("Wand of Paralyzation","wand","titan",["Hold Person"],1000,21,10),
 formula("Boots of Speed","boots","storm",["Haste"],2000,28),
 formula("Gauntlets of Ogre Power","gloves","titan",["Strength"],2000,28),
 formula("Ring of Protection +1","ring","star",["Shield"],1500,21),
 formula("Cloak of Protection +1","cloak","sun",["Bless","Prayer","Protection From Evil"],1500,21,0,"priest"),
 formula("Staff of Curing","staff","sun",["Cure Light Wounds","Cure Serious Wounds","Cure Critical Wounds"],2000,28,10,"priest")
];
function stock(a,id){
 return a.items.find(i=>i.type==="equipment"&&i.system.kind==="enchant-"+id&&i.system.quantity>0&&!i.system.bag&&!i.system.ground&&!i.system.equipped&&!i.system.cursed&&!i.system.secretId&&!i.system.capacity&&!i.system.chargeMax);
}
const keys=["pp","gp","ep","sp","cp"];
const coins=a=>Object.fromEntries(keys.map(k=>[k,a.system.resources.coins[k]]));
const wallet=p=>Object.fromEntries(keys.map(k=>["system.resources.coins."+k,p[k]]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function formulas(a){
 check(creationEnabled()&&a?.type==="character"&&!a.isToken&&game.actors.get(a.id)===a,"Enable Magic Item Creation and use a world character.");
 check(!game.combat?.started&&!blocked(a)&&a.system.resources.hitPoints.value>0,"Creation requires uninterrupted downtime.");
 const groups=a.system.identity.className.split("/").map(classGroup),m=a.system.magic,view=magicView(a);
 const spells=m.rested&&!m.open&&!view.over?view.books.flatMap(b=>b.levels.flatMap(l=>l.prepared)):[];
 const list=recipes.filter(r=>groups.includes(r.kind)&&classLevel(a,r.kind)>=11);
 check(list.length,"Requires wizard or priest level 11 or higher.");
 return list.map(r=>{
  const rank=classLevel(a,r.kind),required=r.required.map(name=>spells.find(s=>s.kind===r.kind&&s.name===name&&!s.complete));
  const edits=[r.base,r.rare].map(id=>({id,item:stock(a,id)}));
  const missing=[...r.required.filter((_,n)=>!required[n]),...edits.filter(e=>!e.item).map(e=>parts[e.id][0])];
  const chance=Math.min(100,60+rank-r.required.length-edits.length-1);
  return {r,rank,required,edits,missing,chance};
 });
}
const detail=r=>r.name+" / "+r.fee+" gp / "+r.days+" days"+(r.charges?" / "+r.charges+" charges":"")+" / "+parts[r.base][0]+" + "+parts[r.rare][0]+" / "+r.required.join(", ");
export async function requestCreation(a){
 const gm=game.users.activeGM;
 check(a.isOwner&&gm,"An owned character and active GM are required.");
 const list=formulas(a),first=list.findIndex(v=>!v.missing.length);
 const rows=list.map(({r,missing},n)=>'<p><label><input type="radio" name="formula" value="'+n+'" '+(n===first?"checked":"")+(!missing.length?"":" disabled")+'><b>'+esc(r.name)+'</b></label><br>'+esc(detail(r).slice(r.name.length+3))+(missing.length?"<br><small>Missing or not prepared: "+esc(missing.join(", "))+"</small>":"")+"</p>");
 const pick=await foundry.applications.api.DialogV2.prompt({window:{title:"Create Magic Item - "+a.name},position:{width:560},rejectClose:false,
  content:'<p>Finish spell preparation and unpack both materials. Each attempt spends one copy of each spell, both materials, gold and world time. The result remains unidentified and may be cursed.</p><div style="max-height:46vh;overflow:auto">'+rows.join("<hr>")+'</div>',
  ok:{label:first<0?"Close":"Request creation",callback:(_,btn)=>btn.form.querySelector('input[name="formula"]:checked')?.value}});
 if(pick==null||pick===false)return;
 const {r,rank}=list[Number(pick)];
 const creation={actor:a.id,name:r.name,rank,fee:r.fee,days:r.days,time:game.time.worldTime};
 plan(a,creation);
 return ChatMessage.create({whisper:[...new Set([gm.id,game.user.id])],content:esc(a.name+" requested / "+detail(r)),flags:{[ns]:{creation}}});
}
function plan(a,req){
 const v=formulas(a).find(row=>row.r.name===req.name);
 check(v&&!v.missing.length,"Missing formula, materials or prepared spells.");
 const {r,rank,required,edits}=v;
 check(req.rank===rank&&req.time===game.time.worldTime&&req.fee===r.fee&&req.days===r.days,"Terms or time changed. Request again.");
 const before=coins(a),after=payment(before,{pp:0,gp:0,ep:0,sp:0,cp:0},r.fee*100)[0];
 const prepared=[...a.system.magic.prepared],left=[...prepared];
 for(const s of required){
  const n=left.indexOf(s.id);
  check(n>=0,"Missing prepared spell.");
  left.splice(n,1);
 }
 return {...v,a,before,after,prepared,left,edits:edits.map(({item})=>({item,old:item.system.quantity}))};
}
function verify(req,user){
 check(active()&&user?.active,"Active GM and requester required.");
 const a=game.actors.get(req.actor);
 check(a?.testUserPermission(user,"OWNER"),"Character ownership required.");
 return plan(a,req);
}
export async function createMagic(req,user){
 const {a,r,chance}=verify(req,user);
 const summary=a.name+" / "+detail(r);
 const target=await foundry.applications.api.DialogV2.prompt({window:{title:"Approve magic item creation?"},rejectClose:false,
  content:"<p>"+esc(summary)+"</p><p>Confirm "+(r.kind==="wizard"?"workshop":"altar and divine sanction")+", materials and uninterrupted work. Advance time for everyone. Failure creates a cursed item. Set the final private chance below.</p>"+
   '<label>Success (%)<input type="number" name="chance" required min="0" max="100" step="1" value="'+chance+'"></label>',
  ok:{label:"Approve and roll",callback:(_,btn)=>btn.form.elements.chance.valueAsNumber}});
 if(target==null||target===false)return "Creation declined / "+summary;
 check(Number.isInteger(target)&&target>=0&&target<=100,"Invalid success chance.");
 return queue(async()=>{
  verify(req,user);
  const journal=await magicJournal();
  const roll=await new Roll("1d100").evaluate();
  check(Number.isInteger(roll.total)&&roll.total>=1&&roll.total<=100,"Invalid creation roll.");
  const success=roll.total<=target,charges=success?r.charges:0;
  const name=success?r.name:"Cursed "+r.name;
  const secretId=await recordMagic({type:"equipment",name,img:catalogArt(r.name),system:{charges,chargeMax:charges,chargeCost:1,cursed:!success,power:success?r.name:"Binding curse. GM resolves additional effects."}},true);
  const data={type:"equipment",name:"Unidentified "+r.base,system:{quantity:1,weight:parts[r.base][1],secretId}};
  const patch=(list,n)=>list.map(e=>({_id:e.item.id,"system.quantity":e.old-n}));
  const matches=(e,n)=>a.items.get(e.item.id)===e.item&&e.item.system.quantity===e.old-n;
  let made,q,paid=false;
  try{
   q=verify(req,user);
   const {edits,before,after,prepared,left}=q;
   check(q.a===a,"Crafter changed.");
   await a.updateEmbeddedDocuments("Item",patch(edits,1));
   check(edits.every(e=>matches(e,1))&&equal(coins(a),before)&&equal(a.system.magic.prepared,prepared),"Inventory or spells changed.");
   paid=true;
   await a.update({...wallet(after),"system.magic.prepared":left});
   check(equal(coins(a),after)&&equal(a.system.magic.prepared,left),"Payment or spell use cancelled.");
   [made]=await a.createEmbeddedDocuments("Item",[data]);
   check(made&&a.items.get(made.id)===made&&made.system.secretId===secretId,"Item creation cancelled.");
   check(active()&&creationEnabled()&&!game.combat?.started&&game.time.worldTime===req.time,"World time or permissions changed.");
   await game.time.advance(r.days*86400);
  }catch(err){
   if(made&&a.items.get(made.id)===made){
    await a.deleteEmbeddedDocuments("Item",[made.id]);
    check(!a.items.get(made.id),"GM must check interrupted creation.");
   }
   if(q){
    const undo={};
    if(paid&&equal(coins(a),q.after))Object.assign(undo,wallet(q.before));
    if(paid&&equal(a.system.magic.prepared,q.left))undo["system.magic.prepared"]=q.prepared;
    if(Object.keys(undo).length)await a.update(undo);
    const changed=q.edits.filter(e=>matches(e,1));
    if(changed.length)await a.updateEmbeddedDocuments("Item",patch(changed,0));
    check(q.edits.every(e=>matches(e,0))&&(!paid||equal(coins(a),q.before)&&equal(a.system.magic.prepared,q.prepared)),"GM must review materials, spells and coins.");
   }
   await journal.unsetFlag(ns,"entry"+secretId);
   throw err;
  }
  await roll.toMessage({whisper:[game.user.id],flavor:esc(summary+" / "+roll.total+" vs "+target+"% / "+(success?"Success":"Failure - binding curse"))},{rollMode:"selfroll"});
  return "Created "+data.name+" / spent "+summary;
 });
}
export function registerCreation(unable){
 blocked=unable;
 game.settings.register(ns,key,{name:"Magic Item Creation",hint:"Optional formulas for level 11+ wizards and priests. The GM provides materials and confirms time and success chance. Requires the private magic journal for identification.",scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true});
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"creation");
  if(!req)return;
  let result;
  try{result=await createMagic(structuredClone(req),msg.author)}
  catch(e){result="Magic item creation / "+e.message}
  await ChatMessage.create({whisper:[...new Set([userId,game.user.id])],content:esc(result)});
 });
}

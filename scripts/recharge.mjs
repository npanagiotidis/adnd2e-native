import {classGroup,classLevel} from "./core.mjs";
import {magicView} from "./magic.mjs";
import {payment} from "./shops.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="rechargeMode";
const check=(v,m)=>{if(!v)throw Error(m)};
const active=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const esc=s=>foundry.utils.escapeHTML(String(s));
const mode=()=>game.settings.get(ns,key);
const enabled=()=>["safe","dust"].includes(mode());
let blocked=()=>false,saveBonus=()=>0;

// Only devices with an explicit campaign recipe can receive new charges.
export const powers={
 "Wand of Magic Missiles":["Magic Missile"],
 "Wand of Fire":["Fireball","Burning Hands"],
 "Wand of Lightning":["Lightning Bolt"],
 "Wand of Frost":["Cone of Cold","Ice Storm"],
 "Wand of Fear":["Fear"],
 "Wand of Paralyzation":["Hold Person"],
 "Rod of Terror":["Fear"],
 "Staff of Power":["Fireball","Lightning Bolt","Cone of Cold"],
 "Staff of Curing":["Cure Light Wounds","Cure Serious Wounds","Cure Critical Wounds"]
};
function recipe(i){
 if(i?.type!=="equipment")return;
 const s=i.system;
 if((s.relicId&&mode()==="dust")||s.secretId||s.ground||s.bag||s.cursed||s.capacity||s.quantity!==1||!Number.isInteger(s.charges)||!Number.isInteger(s.chargeMax)||s.charges<0||s.charges>=s.chargeMax)return;
 return Object.keys(powers).find(k=>k.toLowerCase()===i.name.trim().toLowerCase());
}
export function rechargeRows(a,rows){
 if(a.type==="character"&&!a.isToken&&enabled())for(const row of rows)row.recharge=!!recipe(a.items.get(row.id));
 return rows;
}
const coinKeys=["pp","gp","ep","sp","cp"];
const coins=a=>Object.fromEntries(coinKeys.map(k=>[k,a.system.resources.coins[k]]));
const wallet=p=>Object.fromEntries(coinKeys.map(k=>["system.resources.coins."+k,p[k]]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function rechargeOptions(a,id){
 check(enabled()&&a?.type==="character"&&!a.isToken&&game.actors.get(a.id)===a,"Enable recharging for a world character.");
 check(!game.combat?.started&&!blocked(a)&&a.system.resources.hitPoints.value>0,"Recharge outside combat while able to act.");
 const item=a.items.get(id),name=recipe(item);
 check(name,"Choose an identified, unpacked rechargeable device below maximum charges.");
 const priest=name==="Staff of Curing",kind=priest?"priest":"wizard",setup=priest?"Prayer":"Enchant an Item";
 check(a.system.identity.className.split("/").some(c=>classGroup(c)===kind)&&classLevel(a,kind)>=11,"Requires "+kind+" level 11 or higher.");
 const view=magicView(a),m=a.system.magic;
 check(m.rested&&!m.open&&!view.over,"Finish spell preparation first.");
 const spells=view.books.flatMap(b=>b.levels.flatMap(l=>l.prepared)).filter(s=>s.kind===kind&&!s.complete);
 const prep=spells.find(s=>s.name===setup),choices=spells.filter(s=>powers[name].includes(s.name));
 check(prep&&choices.length,"Prepare "+setup+" and at least one of: "+powers[name].join(", ")+".");
 const target=a.system.combat.saves.spell,bonus=(a.system.training.save??0)+saveBonus(a,"spell")-1;
 check(Number.isInteger(target)&&target>0&&Number.isInteger(bonus),"Set a valid Spell save first.");
 const fee=game.settings.get(ns,"rechargeFee"),hours=game.settings.get(ns,"rechargeHours");
 check(Number.isSafeInteger(fee)&&fee>=0&&fee<=10000&&Number.isSafeInteger(hours)&&hours>=1&&hours<=24,"Invalid recharge terms.");
 return {item,prep,choices,target,bonus,fee,hours,mode:mode(),start:item.system.charges,max:item.system.chargeMax};
}
const warning=m=>m==="dust"?"Failure destroys this device and leaves inert dust.":"Failure leaves the device unchanged.";
export async function requestRecharge(a,id){
 const gm=game.users.activeGM;
 check(a.isOwner&&gm,"An owned character and active GM are required.");
 const q=rechargeOptions(a,id),time=game.time.worldTime;
 const options=q.choices.flatMap(s=>Array.from({length:Math.min(s.qty,q.max-q.start)},(_,j)=>({spell:s.id,n:j+1,name:s.name})));
 const list=options.map(({name,n},j)=>'<option value="'+j+'">'+esc(name)+" x "+n+" / +"+n+" / "+(n*q.fee)+" gp / "+(n*q.hours)+" h</option>").join("");
 const selected=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Recharge - "+q.item.name},rejectClose:false,
  content:"<p>Charges "+q.start+"/"+q.max+". Spend one "+q.prep.name+" plus one prepared spell per charge.</p>"+
   '<label>Power and charges<select name="batch">'+list+'</select></label><p>One private item save per attempt using your Spell save at -1. '+warning(q.mode)+" Costs, spells and world time apply either way.</p>",
  ok:{label:"Request recharge",callback:(_,btn)=>btn.form.elements.batch.value}});
 if(selected==null||selected===false)return;
 const {n,spell}=options[Number(selected)];
 const recharge={actor:a.id,item:id,name:q.item.name,start:q.start,max:q.max,mode:q.mode,n,spell,time,cost:n*q.fee,hours:n*q.hours};
 const {summary}=plan(a,recharge);
 return ChatMessage.create({whisper:[...new Set([gm.id,game.user.id])],content:esc("Recharge requested / "+summary),flags:{[ns]:{recharge}}});
}
function plan(a,r){
 const q=rechargeOptions(a,r.item),s=q.choices.find(v=>v.id===r.spell);
 check(s&&Number.isSafeInteger(r.n)&&r.n>=1&&r.n<=s.qty&&r.n<=q.max-q.start,"Invalid charge count or spell.");
 check(r.name===q.item.name&&r.start===q.start&&r.max===q.max&&r.mode===q.mode&&r.cost===q.fee*r.n&&r.hours===q.hours*r.n&&r.time===game.time.worldTime,"Device, time or terms changed. Request again.");
 const before=coins(a),after=r.cost?payment(before,{pp:0,gp:0,ep:0,sp:0,cp:0},r.cost*100)[0]:before;
 const prepared=[...a.system.magic.prepared],left=[...prepared];
 for(const id of [q.prep.id,...Array(r.n).fill(s.id)]){
  const n=left.indexOf(id);
  check(n>=0,"Prepared spells changed.");
  left.splice(n,1);
 }
 const summary=a.name+" / "+r.name+" / "+q.start+" -> "+(q.start+r.n)+" of "+q.max+" / "+q.prep.name+" + "+s.name+" x "+r.n+" / "+r.cost+" gp / "+r.hours+" h";
 return {...q,a,before,after,prepared,left,summary};
}
function verify(r,user){
 check(active()&&user?.active,"Active GM and requester required.");
 const a=game.actors.get(r.actor);
 check(a?.testUserPermission(user,"OWNER"),"Character ownership required.");
 return plan(a,r);
}
export async function recharge(r,user){
 const q=verify(r,user);
 const approved=await foundry.applications.api.DialogV2.confirm({window:{title:"Approve recharging?"},defaultYes:false,rejectClose:false,
  content:"<p>"+esc(q.summary)+"</p><p>Item save vs spell "+q.target+" / total modifier "+q.bonus+" (includes -1). "+warning(q.mode)+" Confirm facilities and advance time for everyone?</p>"});
 if(!approved)return "Recharge declined / "+q.summary;
 return queue(async()=>{
  verify(r,user);
  const roll=await new Roll("1d20").evaluate();
  const {a,item,before,after,prepared,left,target,bonus}=verify(r,user);
  check(item===q.item&&a===q.a&&target===q.target&&bonus===q.bonus,"Device or save changed.");
  const die=roll.total;
  check(Number.isInteger(die)&&die>=1&&die<=20,"Invalid save roll.");
  const ok=die===20||die!==1&&die+bonus>=target,dust=!ok&&q.mode==="dust";
  const patch=ok?{"system.charges":r.start+r.n}:dust?{name:"Inert dust",...(item.system.equipBonuses?{"system.equipBonuses":""}:{}),"system.mindId":"","system.charges":0,"system.chargeMax":0,"system.chargeCost":1,"system.power":"","system.equipped":false,"system.price":0,"system.notes":"","system.description":"","system.weight":0}:null;
  const get=k=>k==="name"?item.name:item.system[k.slice(7)];
  const prior=Object.fromEntries(Object.keys(patch??{}).map(k=>[k,get(k)]));
  const matches=p=>a.items.get(item.id)===item&&Object.entries(p).every(([k,v])=>get(k)===v);
  let changed=false;
  try{
   await a.update({...wallet(after),"system.magic.prepared":left});
   check(equal(coins(a),after)&&equal(a.system.magic.prepared,left),"Payment or spell use cancelled.");
   check(a.items.get(item.id)===item&&recipe(item)&&item.name===r.name&&item.system.charges===r.start&&item.system.chargeMax===r.max,"Device changed during payment.");
   if(patch){
    changed=true;
    await item.update(patch);
    check(matches(patch),"Device update cancelled.");
   }
   check(active()&&mode()===r.mode&&!game.combat?.started&&game.time.worldTime===r.time,"Time or permissions changed.");
   await game.time.advance(r.hours*3600);
  }catch(err){
   const undo={};
   if(equal(coins(a),after))Object.assign(undo,wallet(before));
   if(equal(a.system.magic.prepared,left))undo["system.magic.prepared"]=prepared;
   if(Object.keys(undo).length)await a.update(undo);
   if(changed&&matches(patch))await item.update(prior);
   check(equal(coins(a),before)&&equal(a.system.magic.prepared,prepared)&&(!changed||matches(prior)),"GM must review interrupted recharge.");
   throw err;
  }
  const outcome=ok?"Success":dust?"Failed - reduced to dust":"Failed - no charges gained";
  await roll.toMessage({whisper:[game.user.id],flavor:esc(r.name+" / "+die+" with modifier "+bonus+" vs "+target+" / "+outcome)},{rollMode:"selfroll"});
  return a.name+" / "+r.name+" / "+outcome+" / "+(dust?"Destroyed":item.system.charges+"/"+r.max+" charges")+" / spent "+r.cost+" gp and "+r.hours+" h";
 });
}
export function registerRecharge(unable,bonus){
 blocked=unable;saveBonus=bonus;
 game.settings.register(ns,key,{name:"Magic Item Recharging",scope:"world",config:true,restricted:true,type:String,default:"off",requiresReload:true,
  choices:{off:"Off",safe:"Failure keeps the device",dust:"DMG - failure turns the device to dust"},hint:"Spell save at -1. One prepared spell per charge plus Enchant an Item or Prayer. A GM must approve each attempt."});
 for(const [id,name,min,max,value] of [["rechargeFee","Recharging fee (gp per charge)",0,10000,10],["rechargeHours","Recharging time (hours per charge)",1,24,1]]){
  game.settings.register(ns,id,{name,scope:"world",config:true,restricted:true,type:Number,default:value,range:{min,max,step:1}});
 }
 Hooks.on("createChatMessage",async(msg,opts,userId)=>{
  if(!active()||!msg.author?.active||msg.author.id!==userId)return;
  const req=msg.getFlag(ns,"recharge");
  if(!req)return;
  let result;
  try{result=await recharge(structuredClone(req),msg.author)}
  catch(e){result="Recharge / "+e.message}
  await ChatMessage.create({whisper:[...new Set([game.user.id,userId])],content:esc(result)});
 });
}

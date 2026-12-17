import {queue} from "./queue.mjs";
import {groups,enchanted} from "./magic-tables.mjs";
import {chest,vault,moveItem,transferable} from "./loot.mjs";
import {generatedCopy,concealed} from "./magic-items.mjs";

const ns="adnd2e-native",keys=["cp","sp","gp","ep","pp"];
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const gm=()=>check(game.user.isGM&&game.user.id===game.users.activeGM?.id,"Active GM only.");
// DMG 84. Each cell is chance, dice, multiplier. The fourth currency is chosen by the GM.
const table={
 A:["25:1d3:1000","30:2d10:100","40:1d6:1000","35:3d6:100","60:10d4","50:2d6","30:3"],
 B:["50:1d6:1000","25:1d3:1000","25:2d10:100","25:1d10:100","30:1d8","20:1d4","10:arms"],
 C:["20:1d10:1000","30:1d6:1000",null,"10:1d6:100","25:1d6","20:1d3","10:2"],
 D:["10:1d6:1000","15:1d10:1000","50:1d3:1000","15:1d6:100","30:1d10","25:1d6","15:2+p"],
 E:["5:1d6:1000","25:1d10:1000","25:1d4:1000","25:3d6:100","15:1d12","10:1d6","25:3+s"],
 F:[null,"10:3d6:1000","40:1d6:1000","15:1d4:1000","20:2d10","10:1d8","30:nonweapon"],
 G:[null,null,"50:2d10:1000","50:1d10:1000","30:3d6","25:1d6","35:5"],
 H:["25:3d6:1000","40:2d10:1000","55:2d10:1000","40:1d8:1000","50:3d10","50:2d10","15:6"],
 I:[null,null,null,"30:1d6:100","55:2d6","50:2d4","15:1"],
 J:["100:3d8"],K:[,"100:3d6"],L:[,,,"100:2d6"],M:[,,"100:2d4"],N:[,,,"100:1d6"],
 O:["100:1d4:10","100:1d3:10"],P:[,"100:1d6:10",,"100:1d20"],Q:[,,,,"100:1d4"],
 R:[,,"100:2d10","100:1d6:10","100:2d4","100:1d3"],
 S:[,,,,,,"100:potions"],T:[,,,,,,"100:scrolls"],
 U:[,,,,"90:2d8","80:1d6","70:1"],V:[,,,,,,"100:2"],
 W:[,,"100:5d6","100:1d8","60:2d8","50:1d8","60:2"],X:[,,,,,,"100:pair"],
 Y:[,,"100:2d6:100"],Z:["100:1d3:100","100:1d4:100","100:1d6:100","100:1d4:100","55:1d6","50:2d6","50:3"]
};
const die=async f=>(await new Roll(f).evaluate()).total;
const pick=async (list,roll)=>list[await roll("1d"+list.length)-1];
const gemNames=["Turquoise","Moonstone","Amethyst","Aquamarine","Sapphire","Emerald"];
const values=[0.1,0.5,1,5,10,50,100,500,1000,5000,10000,20000,40000,80000,100000];
async function gem(roll){
 const n=await roll("1d100"),tier=[25,50,70,90,99,100].findIndex(x=>n<=x);
 let value=values[tier+4];
 if(await roll("1d10")===1){
  const r=await roll("1d6");
  if(r===1||r===6){
   let i=tier+4;
   do{i+=r===1?1:-1}while(i>0&&i<values.length-1&&i>tier-1&&await roll("1d6")===r);
   value=values[i];
  }else if(r===2)value*=2;
  else if(r===5)value/=2;
  else value*=1+(r===3?await roll("1d6"):-await roll("1d4"))/10;
 }
 return valuable(gemNames[tier],value,"gem");
}
const valuable=(name,gp,kind)=>({name,type:"equipment",system:{kind,price:Math.round(gp*100),weight:kind==="gem"?0.01:0.2,quantity:1}});
async function art(roll){
 const d=await roll("1d100");
 const [,f,k]=[[10,"1d10",10],[25,"3d6",10],[40,"1d6",100],[50,"1d10",100],[60,"2d6",100],[70,"3d6",100],[80,"4d6",100],[85,"5d6",100],[90,"1d4",1000],[95,"1d6",1000],[99,"2d4",1000],[100,"2d6",1000]].find(([max])=>d<=max);
 return valuable(await pick(["Engraved brooch","Filigree necklace","Jeweled bracelet","Carved ivory cameo","Silver chalice","Enamel diadem"],roll),await roll(f)*k,"art");
}
async function magicDrops(code,roll,choose){
 const out=[];
 const count=code==="potions"?await roll("1d8"):code==="scrolls"?await roll("1d4"):code==="pair"?2:code==="arms"?1:code==="nonweapon"?5:parseInt(code,10);
 for(let i=0;i<count;i++){
  const n=code==="potions"||code==="pair"?1:code==="scrolls"?21:code==="arms"?60+await roll("1d40"):await roll(code==="nonweapon"?"1d75":"1d100");
  out.push(await enchanted(n,roll,choose));
 }
 if(code.includes("+"))out.push(await enchanted(code.endsWith("p")?1:21,roll,choose));
 return out;
}
export async function generate(types,currency="pp",roll=die,choose){
 const letters=types.trim().toUpperCase().split(/[ ,+;]+/);
 check(letters.length<=8&&letters.every(t=>Object.hasOwn(table,t))&&["pp","ep"].includes(currency),"Enter up to eight treasure letters separated by spaces, e.g. A Q Q.");
 const coins={cp:0,sp:0,ep:0,gp:0,pp:0},items=[];
 for(const t of letters){
  for(const [i,cell] of table[t].entries()){
   if(!cell)continue;
   const [chance,f,scale=1]=cell.split(":");
   if(+chance<100&&await roll("1d100")>+chance)continue;
   if(i===6){items.push(...await magicDrops(f,roll,choose));continue}
   const count=await roll(f)*scale;
   if(i<4)coins[i===3?currency:keys[i]]+=count;
   else for(let j=0;j<count;j++)items.push({item:await (i===4?gem:art)(roll)});
  }
 }
 return {coins,items};
}
const coinText=c=>keys.filter(k=>c[k]>0).map(k=>c[k]+" "+k.toUpperCase()).join(", ");
const money=a=>Object.fromEntries(keys.map(k=>[k,a.system.resources.coins[k]]));
const checkMoney=c=>check(keys.every(k=>Number.isSafeInteger(c[k])&&c[k]>=0),"Invalid coin balance.");
const patch=c=>Object.fromEntries(keys.map(k=>["system.resources.coins."+k,c[k]]));
const balance=(a,c)=>keys.every(k=>money(a)[k]===c[k]);
const plus=(a,c)=>{
 const sum=money(a);checkMoney(c);checkMoney(sum);
 for(const k of keys)sum[k]+=c[k];
 checkMoney(sum);return sum;
};
const dead=a=>a?.type==="npc"&&!a.hasPlayerOwner&&!a.getFlag(ns,"partyVault")&&(a.statuses?.has("dead")||a.system.resources.hitPoints.max>0&&a.system.resources.hitPoints.value<=0);
const corpse=()=>{
 const selected=globalThis.canvas?.tokens?.controlled??[];
 const a=selected[0]?.actor;
 check(selected.length===1&&dead(a),"Select one defeated NPC token with zero HP or Dead status.");
 return a;
};
export const hoardKey=a=>"hoard_"+a.uuid.replace(/[^a-zA-Z0-9]/g,"_");
const recorded=a=>[hoardKey(a),"personal_"+hoardKey(a),"lair_"+hoardKey(a)].some(k=>vault()?.getFlag(ns,k));
function validate(a){
 gm();
 if(a)check(corpse()===a&&!recorded(a),"Selection changed or this NPC already had its treasure roll.");
}
export const describeLoot=(loot,privateView=false)=>{
 const counts=new Map();
 for(const {item,alias} of loot.items){
  const name=privateView?item.name+(alias?" (hidden"+(item.system.cursed?", cursed":"")+(item.system.chargeMax?", "+item.system.charges+"/"+item.system.chargeMax+" charges":"")+")":" / "+item.system.price/100+" gp"):alias||item.name;
  counts.set(name,(counts.get(name)??0)+(item.system.quantity??1));
 }
 return [coinText(loot.coins),...[...counts].map(([k,n])=>n+" x "+k)].filter(Boolean).join(" | ")||"No treasure";
};
export async function deposit(loot,a=null,claim=null){
 validate(a);
 claim?.check();
 const b=await chest(),data=[];
 for(const entry of loot.items)data.push(await generatedCopy(entry));
 const created=data.length?await b.createEmbeddedDocuments("Item",data):[];
 try{
  check(created.length===data.length,"Treasure creation cancelled.");
  validate(a);
  claim?.check();
  const next=plus(b,loot.coins),update=patch(next);
  if(a)update["flags."+ns+"."+hoardKey(a)]=true;
  for(const key of claim?.keys??[])update["flags."+ns+"."+key]=true;
  await b.update(update);
  check(balance(b,next)&&(!a||recorded(a))&&(!claim||claim.keys.every(k=>b.getFlag(ns,k))),"Check the chest. Treasure update cancelled.");
 }catch(e){
  if(created.length)await b.deleteEmbeddedDocuments("Item",created.map(i=>i.id));
  throw e;
 }
}
const movable=(a,i)=>i&&!i.system.bag&&!i.system.equipped&&transferable(a,i);
export async function collect(a,selected,expected){
 gm();
 check(corpse()===a&&balance(a,expected),"Selection or coins changed. Reopen Loot.");
 check(new Set(selected.map(r=>r.id)).size===selected.length&&selected.every(r=>{
  const i=a.items.get(r.id);
  return movable(a,i)&&r.name===i.name&&r.quantity===i.system.quantity;
 }),"Inventory changed. Reopen Loot.");
 const b=await chest(),lines=[];
 if(coinText(expected)){
  const zero=Object.fromEntries(keys.map(k=>[k,0])),next=plus(b,expected);
  await a.update(patch(zero));
  check(balance(a,zero),"Could not remove coins.");
  try{
   await b.update(patch(next));
   check(balance(b,next),"Chest update cancelled.");
  }catch(e){
   if(!balance(b,next)){await a.update(patch(expected));throw e}
  }
  lines.push(coinText(expected));
 }
 for(const r of selected){
  try{
   gm();
   const i=a.items.get(r.id);
   check(corpse()===a&&movable(a,i)&&i.name===r.name&&i.system.quantity===r.quantity,"Selection or stock changed.");
   const name=concealed(i)?"Unidentified "+i.type:i.name;
   await moveItem(a,[b],i.id,r.quantity);
   lines.push(r.quantity+" x "+name);
  }catch(e){
   throw Error((lines.length?"Already collected "+lines.join(", ")+". ":"")+e.message);
  }
 }
 return lines.join(" | ");
}
const prompt=(title,body,label)=>foundry.applications.api.DialogV2.prompt({window:{title},rejectClose:false,
 content:'<div style="display:grid;gap:8px;max-height:60vh;overflow:auto">'+body+'</div>',
 ok:{label,callback:(_,btn)=>new FormData(btn.form)}});
const publish=text=>ChatMessage.create({content:"<b>Treasure</b><br>"+esc(text)},{messageMode:"public"});
const reveal='<label><input type="checkbox" name="reveal"> Announce in public chat (no hidden identities or appraisals)</label>';
async function rollTreasure(a){
 validate(a);
 const form=await prompt("Treasure generator",'<small>'+(a?esc(a.name)+" / One roll per NPC. Linked tokens share this roll.":"Independent hoard")+'</small>'+
 '<label>Types A-I (lair), J-Z (individual or small hoard)<input name="types" required maxlength="60" placeholder="A Q Q" value="'+esc(a?.system.monster?.treasure??"")+'"></label>'+
 '<label>Optional currency column<select name="currency"><option value="pp">Platinum</option><option value="ep">Electrum</option></select></label>'+
 '<small>Roll lair treasure once for the location. Separate multiple letters with spaces. Magic uses tables 88-110.</small>',"Roll privately");
 if(!form)return;
 const loot=await generate(form.get("types"),form.get("currency"),die,chooseMagic);
 return preview(loot,a);
}
export async function chooseMagic(key,options){
 const f=await prompt("DM choice / Table "+key,'<label>Choose a result<select name="choice">'+options.map((v,i)=>'<option value="'+i+'">'+esc(v.replace(/^!/,"Cursed / ").replace(/^#(\d):/,"$1 spells, levels "))+'</option>').join("")+'</select></label>',"Use result");
 if(!f)throw Error("Treasure generation cancelled.");
 return options[Number(f.get("choice"))];
}
const generatorFields='<label>Category<select name="group"><option value="0">Random / Table 88</option>'+
 groups.map(([max,id,label])=>'<option value="'+max+'">'+id+' / '+label+'</option>').join("")+'</select></label>'+
 '<label>Number of rolls<input type="number" name="count" min="1" max="20" value="1" required></label>'+
 '<label>Extra binding curse (%)<input type="number" name="curse" min="0" max="100" step="1" value="0" required></label>'+
 '<small>Applies to single pieces of wearable gear, rings, rods, staves and wands. Existing curses remain.</small>'+
 '<label>Rod, staff and wand charges<select name="charges"><option value="table">Table default</option>'+
 '<option value="random">Random from 1 to maximum</option><option value="half">Half (round up)</option>'+
 '<option value="full">Full</option></select></label><small>Review privately before storing unidentified items.</small>';

export async function rollMagicItem({group,curse,charges},roll=die,choose=chooseMagic){
 gm();
 check(group===0||groups.some(([max])=>max===group),"Select a valid category.");
 check(Number.isInteger(curse)&&curse>=0&&curse<=100,"Choose a curse chance from 0 to 100.");
 check(["table","random","half","full"].includes(charges),"Select starting charges.");
 const n=group||await roll("1d100");
 const [,id]=groups.find(([max])=>n<=max);
 const result=await enchanted(n,roll,choose);
 const s=result.item.system;
 if(id>=92&&id<=94&&s.chargeMax>1){
  if(charges==="random")s.charges=await roll("1d"+s.chargeMax);
  if(charges==="half")s.charges=Math.ceil(s.chargeMax/2);
  if(charges==="full")s.charges=s.chargeMax;
 }
 const canBind=[91,92,93,94,96,97,98,99,105,108].includes(id)&&s.quantity===1&&!s.ammo&&!s.capacity;
 if(curse&&canBind&&!s.cursed){
  result.curseRoll=await roll("1d100");
  s.cursed=result.curseRoll<=curse;
 }
 return result;
}
async function rollMagic(){
 gm();
 const f=await prompt("Magic Item Generator",generatorFields,"Roll privately");
 if(!f)return;
 const count=Number(f.get("count")),options={group:Number(f.get("group")),curse:Number(f.get("curse")),charges:f.get("charges")};
 check(Number.isInteger(count)&&count>=1&&count<=20,"Choose 1-20 rolls.");
 const coins=Object.fromEntries(keys.map(k=>[k,0]));
 let items=[];
 for(let i=0;i<count;i++)items.push(await rollMagicItem(options));
 // Keep all rolls in memory until the GM confirms the final preview.
 while(items.length){
  gm();
  const review=await prompt("GM / Review magic items",items.map((entry,j)=>{
   const detail=describeLoot({coins,items:[entry]},true);
   const roll=entry.curseRoll==null?"":" / Curse d100 "+entry.curseRoll+" vs "+options.curse+"%";
   return '<label>'+esc(detail+roll)+'<select name="row'+j+'"><option value="keep">Keep</option>'+
    '<option value="roll">Reroll</option><option value="omit">Remove</option></select></label>';
  }).join("")+"<small>Rerolls return here for review. Removing every item cancels generation.</small>","Apply and continue");
  if(!review)return;
  const next=[];
  let rerolled=false;
  for(const [j,entry] of items.entries()){
   const action=review.get("row"+j);
   if(action==="keep")next.push(entry);
   else if(action==="roll"){next.push(await rollMagicItem(options));rerolled=true}
   else check(action==="omit","Invalid selection.");
  }
  items=next;
  if(!rerolled&&items.length)return preview({coins,items},null);
 }
}
async function preview(loot,a){

 const publicText=describeLoot(loot);
 const ok=await prompt("Private treasure preview",'<p>'+esc(describeLoot(loot,true))+'</p><strong>Public summary</strong><p>'+esc(publicText)+'</p>'+reveal+
 (a?"<small>Confirming also marks an empty result as claimed. Closing cancels this preview.</small>":""),"Store in Party Inventory");
 if(!ok)return;
 await queue(()=>deposit(loot,a));
 return {text:publicText,reveal:ok.has("reveal")};
}
async function takeLoot(){
 gm();
 const a=corpse(),coins=money(a),rows=a.items.filter(i=>movable(a,i)).map(i=>({id:i.id,name:i.name,quantity:i.system.quantity}));
 check(rows.length||coinText(coins),"Nothing available. Unequip and unpack gear first.");
 const f=await prompt("Collect from "+a.name,"<p>"+esc(coinText(coins)||"No coins")+"</p>"+
 "<small>All coins and checked items will move to Party Inventory. Unequip gear and empty bags first. Linked tokens share one inventory.</small>"+
 rows.map((r,j)=>'<label><input type="checkbox" checked name="take" value="'+j+'"> '+r.quantity+" x "+esc(r.name)+'</label>').join("")+reveal,"Collect loot");
 if(!f)return;
 const selected=f.getAll("take").map(j=>rows[Number(j)]);
 check(selected.length||coinText(coins),"Choose an item.");
 const text=await queue(()=>collect(a,selected,coins));
 return {text,reveal:f.has("reveal")};
}
export const treasureHTML=`<div class="loot-line"><strong>Treasure</strong>
 <button type="button" data-magic-library>Magic Compendium</button>
 <button type="button" data-treasure="magic">Magic Item Generator</button>
 <button type="button" data-treasure="roll">Generate hoard</button>
 <button type="button" data-treasure="npc">Roll selected NPC type</button>
 <button type="button" data-treasure="take">Collect carried loot</button></div>
 <small>Select one defeated NPC token for the last two actions. Only the GM sees previews.</small>`;
export function bindTreasure(panel,root){
 for(const btn of root.querySelectorAll("[data-treasure]"))btn.onclick=async()=>{
  if(panel.busy)return;
  panel.busy=true;
  const status=root.querySelector("[role=status]");
  try{
   const action=btn.dataset.treasure;
   const result=await (action==="magic"?rollMagic():action==="take"?takeLoot():rollTreasure(action==="npc"?corpse():null));
   if(!result)return;
   status.textContent="Stored / "+result.text;
   if(result.reveal)try{await publish(result.text)}catch{ui.notifications.warn("Loot stored. Chat announcement failed.")}
  }catch(e){status.textContent=e.message;ui.notifications.warn(e.message)}
  finally{panel.busy=false;panel.refreshClock()}
 };
}

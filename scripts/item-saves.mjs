import {queue} from "./queue.mjs";
const ns="adnd2e-native",setting="itemSavingThrows";
const esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
export const enabled=()=>!!globalThis.game?.user?.isGM&&game.settings?.get?.(ns,setting)===true;
const allowed=()=>enabled()&&game.users.activeGM?.id===game.user.id;
const gear=i=>!i.system?.relicId&&["armor","weapon","equipment"].includes(i.type)&&i.system.quantity>0;
const whisper=(content,flags={})=>ChatMessage.create({whisper:[game.user.id],content,flags:{[ns]:flags}});
// DMG table 29. Null denotes an inapplicable attack, never a roll.
export const attacks={acid:"Acid",crush:"Crushing blow",disintegrate:"Disintegration",fall:"Fall",fire:"Magical fire",flame:"Normal fire",cold:"Cold",lightning:"Lightning bolt",electric:"Electricity"};
export const targets={
 "Bone or ivory":[11,16,19,6,9,3,2,8,2],
 Cloth:[12,null,19,null,16,13,2,18,2],
 Glass:[5,20,19,14,7,4,6,17,2],
 Leather:[10,3,19,2,6,4,3,13,2],
 Metal:[13,7,17,3,6,2,2,12,2],
 Oils:[16,null,19,null,19,17,5,19,16],
 Paper:[16,7,19,null,19,19,2,19,2],
 Potions:[15,null,19,null,17,14,13,18,15],
 Pottery:[4,18,19,11,3,2,4,2,2],
 "Rock or crystal":[3,17,18,8,3,2,2,14,2],
 Rope:[12,2,19,null,10,6,2,9,2],
 "Thick wood":[8,10,19,2,7,5,2,12,2],
 "Thin wood":[9,13,19,2,11,9,2,10,2]
};
export function outcome(material,kind,bonus,die){
 check(Object.hasOwn(targets,material)&&Object.hasOwn(attacks,kind)&&Number.isInteger(bonus)&&Math.abs(bonus)<=99,"Check material, attack and modifier.");
 const need=targets[material][Object.keys(attacks).indexOf(kind)];
 if(need===null)return null;
 check(Number.isInteger(die)&&die>=1&&die<=20,"Invalid d20.");
 return {need,ok:die===20||die!==1&&die+bonus>=need};
}
function suggest(i){
 const n=i.name;
 if(/scroll|paper|book|map\b|parchment/i.test(n))return "Paper";
 if(/potion|elixir/i.test(n))return "Potions";
 if(/\boil\b/i.test(n))return "Oils";
 if(/glass|vial|bottle/i.test(n))return "Glass";
 if(/robe|cloth|cloak|silk|shirt|blanket/i.test(n))return "Cloth";
 if(/rope|cord\b/i.test(n))return "Rope";
 if(/leather|backpack|pouch|boots/i.test(n))return "Leather";
 if(/crystal|stone|gem\b/i.test(n))return "Rock or crystal";
 if(/wand|arrow|torch|bow\b/i.test(n))return "Thin wood";
 if(/wood|staff|chest/i.test(n))return "Thick wood";
 if(/bone|ivory/i.test(n))return "Bone or ivory";
 if(/ceramic|pottery/i.test(n))return "Pottery";
 return "Metal";
}
const options=(map,current)=>Object.entries(map).map(([v,label])=>'<option value="'+v+'" '+(v===current?"selected":"")+'>'+label+'</option>').join("");
const materials=Object.fromEntries(Object.keys(targets).map(v=>[v,v]));
const snapshot=i=>JSON.stringify([i.name,i.type,i.system.quantity,i.system.secretId,i.system.equipped,i.system.bag,i.system.ground,i.system.cursed,i.system.charges,i.system.magicBonus,i._stats?.modifiedTime]);
export async function offerItemSave(b,kind){
 if(!allowed()||!["fire","cold","acid","lightning"].includes(kind)||!b.items?.some(i=>gear(i)&&!i.system.ground))return;
 const msg=await whisper(esc(b.name+" - failed save / "+attacks[kind]+". Check exposed items only."),{itemExposure:{uuid:b.uuid,kind,done:false}});
 if(msg?.id)track?.({id:msg.id,itemExposure:true});
}
function unchanged(a,r){
 const i=a.items.get(r.id);
 check(allowed()&&i&&snapshot(i)===r.before,"Item or permissions changed. Recheck inventory.");
 return i;
}
export async function destroyOne(a,r){
 const i=unchanged(a,r);
 check(gear(i)&&r.failed===true,"Only failed saves can be applied.");
 check(!(i.system.cursed&&i.system.equipped)&&!a.items.some(v=>v.system.bag===i.id),"Release bound items or empty containers first.");
 const count=i.system.quantity;
 if(count>1)await i.update({"system.quantity":count-1});
 else await i.delete();
 check(count>1?i.system.quantity===count-1:!a.items.get(i.id),"Removal cancelled.");
}
async function run(a,kind,msg){
 check(allowed()&&a?.documentName==="Actor"&&!a.pack,"Enable item saves and use the active GM.");
 if(msg)check(!msg.getFlag(ns,"itemExposure")?.done,"Already resolved.");
 const items=a.items.filter(i=>gear(i)&&(!msg||!i.system.ground));
 check(items.length,"No items available.");
 const rows=items.map(i=>({id:i.id,before:snapshot(i),name:i.name}));
 const lines=items.map((i,n)=>{
  const mat=suggest(i),bonus=i.system.magicBonus||(mat==="Potions"?1:0);
  const where=i.system.ground?"Ground":i.system.bag?"Packed":i.system.equipped?"Equipped":"Carried";
  return '<tr><td><label><input type="checkbox" name="pick'+n+'"> '+esc(i.name)+'</label><br><small>'+where+' / '+i.system.quantity+'</small></td><td><select name="mat'+n+'">'+options(materials,mat)+'</select></td><td><input type="number" step="1" min="-99" max="99" name="mod'+n+'" value="'+Number(bonus)+'"></td></tr>';
 }).join("");
 const selected=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Item saving throws - "+a.name},position:{width:610},rejectClose:false,
  content:'<label>Attack<select name="attack">'+options(attacks,kind)+'</select></label><p>Select exposed items. Check suggested materials and total modifiers. Add +2 for specific protection. Test liquids separately from containers. Each roll covers one unit.</p><div style="max-height:42vh;overflow:auto"><table><thead><tr><th>Item</th><th>Material</th><th>Modifier</th></tr></thead><tbody>'+lines+'</tbody></table></div>',
  ok:{label:"Roll privately",callback:(_,btn)=>{
   const f=btn.form.elements;
   return rows.flatMap((r,n)=>f["pick"+n].checked?[{...r,kind:f.attack.value,material:f["mat"+n].value,bonus:f["mod"+n].valueAsNumber}]:[]);
  }}});
 if(!selected)return;
 check(selected.length,"Select an exposed item.");
 for(const r of selected){unchanged(a,r);outcome(r.material,r.kind,r.bonus,1)}
 if(msg)await msg.setFlag(ns,"itemExposure",{...msg.getFlag(ns,"itemExposure"),done:true});
 const failures=[];
 for(const r of selected){
  const title=a.name+" - "+r.name+" / "+r.material+" / "+attacks[r.kind];
  if(!outcome(r.material,r.kind,r.bonus,1)){await whisper(esc(title+" - not applicable"));continue}
  const roll=await new Roll("1d20").evaluate();
  const {ok,need}=outcome(r.material,r.kind,r.bonus,roll.total);
  const detail=title+" / "+roll.total+(r.bonus>=0?" + ":" - ")+Math.abs(r.bonus)+" vs "+need+"+ / "+(ok?"Saved":"Failed");
  await roll.toMessage({flavor:esc(detail),whisper:[game.user.id]},{rollMode:"selfroll"});
  if(!ok)failures.push({...r,failed:true,detail});
 }
 if(!failures.length)return;
 const remove=await foundry.applications.api.DialogV2.prompt({window:{title:"Failed item saves - "+a.name},rejectClose:false,
  content:"<p>Destroy one unit of each checked item permanently. Combat Undo cannot restore these items. Close to leave inventory unchanged.</p>"+failures.map((r,n)=>'<p><label><input type="checkbox" name="remove'+n+'"> '+esc(r.detail)+'</label></p>').join(""),
  ok:{label:"Destroy selected",callback:(_,btn)=>failures.filter((r,n)=>btn.form.elements["remove"+n].checked)}});
 for(const r of remove||[]){
  try{await destroyOne(a,r);await whisper(esc(a.name+" - destroyed 1 x "+r.name))}
  catch(err){ui.notifications.warn(err.message)}
 }
}
export const itemSaves=(a,kind="fire",msg)=>queue(()=>run(a,kind,msg));
let track;
export function registerItemSaves(link){
 track=link;
 game.settings.register(ns,setting,{name:"Item Saving Throws (DMG Table 29)",hint:"GM inventory checks and private prompts after failed elemental saves. Destruction requires a separate selection.",scope:"world",config:true,restricted:true,type:Boolean,default:false,requiresReload:true});
 Hooks.on("renderChatMessageHTML",(msg,html)=>{
  if(!allowed()||!msg.isAuthor||!msg.author?.isGM)return;
  const data=msg.getFlag(ns,"itemExposure");
  if(!data)return;
  const btn=document.createElement("button");
  btn.type="button";btn.disabled=data.done;btn.textContent=data.cancelled?"Damage undone":data.done?"Items checked":"Check exposed items";
  btn.onclick=async()=>{
   btn.disabled=true;
   try{await itemSaves(await fromUuid(data.uuid),data.kind,msg)}
   catch(err){ui.notifications.warn(err.message)}
   finally{btn.disabled=!!msg.getFlag(ns,"itemExposure")?.done}
  };
  (html.querySelector(".message-content")??html).append(btn);
 });
}

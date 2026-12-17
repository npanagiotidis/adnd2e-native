import {generate,describeLoot,deposit,hoardKey,chooseMagic} from "./treasure.mjs";
import {isMonster} from "./monster.mjs";
import {isCompanion} from "./companions.mjs";
import {fallen} from "./encounters.mjs";
import {vault} from "./loot.mjs";
import {queue} from "./queue.mjs";
const ns="adnd2e-native",esc=s=>foundry.utils.escapeHTML(String(s));
const check=(v,m)=>{if(!v)throw Error(m)};
const gm=b=>check(game.user.isGM&&game.user===game.users.activeGM&&game.combat===b&&b.started,"Active GM and current combat required.");
const nil=/^(?:none|nil|no treasure|[-]+)?$/i;
function letters(text){
 const clean=text.replace(/\s*[xX\u00d7*]\s*(\d+)/g,"*$1").trim().toUpperCase();
 if(nil.test(clean))return [];
 const out=[];
 for(const cell of clean.split(/[\s,;+]+/)){
  const m=cell.match(/^([A-Z])(?:\*(\d{1,2}))?$/);
  if(!m||m[2]&&Number(m[2])<1||out.length+Number(m[2]||1)>40)return null;
  out.push(...Array(Number(m[2]||1)).fill(m[1]));
 }
 return out;
}
export function parseTypes(raw){
 const value=String(raw??"").replace(/\(\s*([xX\u00d7*]\s*\d+)\s*\)/g,"$1").trim();
 const site=value.match(/^([A-Z](?:[A-Z,; +]*))\s*\((?:in lair|by group)\)$/i);
 if(site&&letters(site[1]))return {personal:[],lair:letters(site[1])};
 const normalized=value.replace(/^Individuals?:\s*/i,"").replace(/[,;]\s*\(/," (").replace(/\s+each$/i,"").replace(/;\s*([A-Z, ]+) in lair$/i," ($1)");
 const m=normalized.match(/^([^()]*?)(?:\s*\(([^()]*)\))?$/);
 if(!m)return null;
 const outer=letters(m[1]),inner=letters(m[2]||"");
 if(!outer||!inner)return null;
 return {personal:outer.filter(k=>k>"I"),lair:[...outer.filter(k=>k<="I"),...inner]};
}
export function treasureRows(b){
 gm(b);
 const rows=[],lairs=new Map(),seen=new Set(),v=vault();
 const claimed=k=>v?.getFlag(ns,k);
 for(const c of b.combatants){
  const a=c.actor;
  if(!isMonster(a)||isCompanion(a)||a.hasPlayerOwner||!a.uuid||!fallen(c)||seen.has(a.uuid))continue;
  seen.add(a.uuid);
  const raw=String(a.system.monster?.treasure??"").trim(),key=hoardKey(a);
  if(nil.test(raw)||claimed(key))continue;
  const types=parseTypes(raw);
  if((!types||types.personal.length)&&!claimed("personal_"+key)){
   rows.push({title:c.name,raw,types:types?.personal.join(" ")||"",keys:["personal_"+key],uuids:[a.uuid],kind:types?"Individual":"Manual"});
  }
  if(types?.lair.length&&!claimed("lair_"+key)){
   const code=types.lair.join(" "),id="site_"+b.id+"_"+types.lair.join("");
   if(claimed(id))continue;
   if(!lairs.has(code))lairs.set(code,{title:c.name,raw,types:code,keys:[id],uuids:[],kind:"Lair"});
   const row=lairs.get(code);
   row.keys.push("lair_"+key);row.uuids.push(a.uuid);
  }
 }
 return [...rows,...lairs.values()];
}
export function treasureFields(rows){
 if(!rows.length)return "";
 return '<fieldset class="reward-drops"><legend>Generate treasure</legend><small>Optional private rolls. A-I and parenthesized types are grouped by lair code once per encounter. Check the original entry for special cases. Use letters or multipliers like Qx5.</small>'+
 rows.map((r,i)=>'<label><input type="checkbox" name="roll'+i+'"><span>'+esc(r.kind+" / "+r.title+(r.uuids.length>1?" + "+(r.uuids.length-1)+" others":""))+'<small>'+esc(r.raw)+'</small></span><input type="text" name="types'+i+'" aria-label="Treasure types" value="'+esc(r.types)+'" placeholder="GM choice" maxlength="120"></label>').join("")+
 '<label>Optional currency<select name="treasureCurrency"><option value="pp">Platinum</option><option value="ep">Electrum</option></select></label></fieldset>';
}
export async function rollSelected(rows,form,die){
 const results=[];
 for(const [i,row] of rows.entries()){
  if(!form.has("roll"+i))continue;
  const codes=letters(form.get("types"+i)||"");
  check(codes?.length,"Enter valid letters for "+row.title+" (up to 40 rolls).");
  const loot={coins:{cp:0,sp:0,ep:0,gp:0,pp:0},items:[]};
  for(let n=0;n<codes.length;n+=8){
   const part=await generate(codes.slice(n,n+8).join(" "),form.get("treasureCurrency")||"pp",die,chooseMagic);
   for(const k of Object.keys(loot.coins))loot.coins[k]+=part.coins[k];
   loot.items.push(...part.items);
  }
  results.push({row,loot,codes:codes.join(" ")});
 }
 return results;
}
export async function reviewDrops(results){
 if(!results.length)return [];
 const content='<div class="native-rewards"><small>Private preview. Keep the coins and items you want. Confirming a source consumes its roll even if empty. Nothing is stored before final approval.</small>'+
 results.map(({row,loot,codes},i)=>'<fieldset><legend>'+esc(row.title+" / "+row.kind+" / "+codes)+'</legend>'+
 '<label><input type="checkbox" name="keep'+i+'" checked>Accept this roll</label>'+
 '<label><input type="checkbox" name="coins'+i+'" checked>'+esc(describeLoot({coins:loot.coins,items:[]} ).replace(/^No treasure$/,"No coins"))+'</label>'+
 loot.items.map((entry,j)=>'<label><input type="checkbox" name="item'+i+'_'+j+'" checked>'+esc(describeLoot({coins:{},items:[entry]},true))+'</label>').join("")+'</fieldset>').join("")+'</div>';
 const pick=await foundry.applications.api.DialogV2.prompt({window:{title:"GM / Treasure preview"},position:{width:560},content,rejectClose:false,ok:{label:"Review rewards",callback:(_,btn)=>new FormData(btn.form)}});
 if(!pick)return null;
 return results.flatMap(({row,loot,codes},i)=>pick.has("keep"+i)?[{row,codes,loot:{coins:pick.has("coins"+i)?loot.coins:{cp:0,sp:0,ep:0,gp:0,pp:0},items:loot.items.filter((entry,j)=>pick.has("item"+i+"_"+j))}}]:[]);
}
export function dropSummary(results){
 return results.map(r=>esc(r.row.title+" / "+r.codes+" - "+describeLoot(r.loot,true))).join("<br>");
}
export function checkDrops(b,results){
 if(!results.length)return;
 const available=treasureRows(b),keys=results.flatMap(r=>r.row.keys);
 check(new Set(keys).size===keys.length&&results.every(r=>available.some(v=>JSON.stringify(v)===JSON.stringify(r.row))),"Treasure already claimed or monsters changed. Review again.");
}
export async function storeDrops(b,results){
 if(!results.length)return;
 const all={coins:{cp:0,sp:0,ep:0,gp:0,pp:0},items:[]};
 for(const {loot} of results){
  for(const k of Object.keys(all.coins))all.coins[k]+=loot.coins[k];
  all.items.push(...loot.items);
 }
 await queue(()=>deposit(all,null,{keys:results.flatMap(r=>r.row.keys),check:()=>checkDrops(b,results)}));
 await ChatMessage.create({whisper:[game.user.id],content:"<b>Generated treasure / Party Inventory</b><br>"+dropSummary(results)});
}

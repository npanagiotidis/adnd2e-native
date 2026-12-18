import {queue} from "./queue.mjs";
const ns="adnd2e-native",key="companionRoster";
const labels={undead:"Animated dead",summon:"Summon",familiar:"Familiar",animal:"Animal companion"};
const check=(v,m)=>{if(!v)throw Error(m)};
const esc=v=>foundry.utils.escapeHTML(String(v));
const gm=()=>game.user.isGM&&game.user.id===game.users.activeGM?.id;
const time=()=>game.time?.worldTime??0;
const roster=()=>{const r=game.settings?.get?.(ns,key);return Array.isArray(r)?r:[]};
const save=rows=>game.settings.set(ns,key,rows);
const find=id=>roster().find(r=>r.id===id);
export function summonKind(name){
 if(["Conjure Elemental","Conjure Animals","Conjure Fire Elemental","Conjure Earth Elemental"].includes(name))return "summon";
 if(name==="Animate Dead")return "undead";
 if(name==="Find Familiar")return "familiar";
 if(/^(Monster Summoning (I|II|III|IV|V|VI|VII)|Animal Summoning (I|II|III)|Summon Shadow|Summon Swarm|Summon Insects)$/.test(name))return "summon";
 return "";
}
const matches=(a,r)=>a?.id===r.id&&a.type==="npc"&&a.getFlag(ns,"bond")===r.bond;
export function isCompanion(a){
 if(!a?.id||a.type!=="npc"||!a.getFlag?.(ns,"bond"))return false;
 const r=find(a.id);
 return !!r&&matches(a,r);
}
export function routineAllowed(a,author){
 if(!game.user.isGM)return false;
 if(author===game.user.id)return true;
 const u=game.users.get(author);
 return !!u&&isCompanion(a)&&a.testUserPermission(u,"OWNER");
}
export function remaining(r){
 if(r.kind!=="summon")return null;
 const b=game.combat;
 if(r.combat&&b?.started&&r.combat===b.id)return Math.max(0,r.endRound-b.round);
 return Math.max(0,Math.ceil((r.until-time())/60));
}
export function companionView(a){
 if(a.type!=="character")return null;
 const list=[];
 for(const r of roster().filter(r=>r.owner===a.uuid)){
  const pet=game.actors.get(r.id);
  if(!matches(pet,r)||!game.user.isGM&&!pet.testUserPermission(game.user,"OBSERVER"))continue;
  const hp=pet.system.resources.hitPoints,left=remaining(r);
  list.push({id:r.id,name:pet.name,label:labels[r.kind],hp:hp.value,max:hp.max,down:hp.value<=0,temporary:left!==null,left,placed:!!game.scenes.get(r.scene)?.tokens.get(r.token),control:pet.isOwner});
 }
 return {list,gm:gm()};
}
const activeTokens=id=>game.scenes.contents.flatMap(s=>s.tokens.filter(t=>t.actorId===id));
function anchor(a){
 const scene=canvas.scene;
 check(canvas.ready&&scene,"Open the summoner's scene.");
 const tokens=scene.tokens.filter(t=>t.actor?.uuid===a.uuid);
 const src=tokens.find(t=>t.object?.controlled)??(tokens.length===1?tokens[0]:null);
 check(src,"Select one summoner token on this scene.");
 return src;
}
function position(src,proto,extra=[]){
 const scene=src.parent,size=scene.grid.size,d=scene.dimensions;
 const w=proto.width*size,h=proto.height*size;
 for(let r=1;r<=12;r++)for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
  if(Math.max(Math.abs(x),Math.abs(y))!==r)continue;
  const left=src.x+x*size,top=src.y+y*size;
  if(left<d.sceneX||top<d.sceneY||left+w>d.sceneX+d.sceneWidth||top+h>d.sceneY+d.sceneHeight)continue;
  if([...scene.tokens.contents,...extra].some(t=>left<t.x+t.width*size&&left+w>t.x&&top<t.y+t.height*size&&top+h>t.y))continue;
  return {x:left,y:top,elevation:src.elevation};
 }
 throw Error("No free space near the summoner.");
}
export async function planCompanion(a,kind,title=labels[kind],rank=1,tradition="wizard"){
 check(gm()&&Object.hasOwn(labels,kind),"Active GM required.");
 const src=anchor(a);
 if(kind==="familiar")check(!roster().some(r=>r.owner===a.uuid&&r.kind===kind),"Release the existing familiar first.");
 const choices=game.actors.filter(b=>b.type==="npc"&&(kind!=="undead"||b.system.training.creature==="Undead")&&!b.getFlag(ns,"partyVault")&&!b.getFlag(ns,"bond")&&b.system.resources.hitPoints.max>0&&b.system.resources.hitPoints.value>0).sort((a,b)=>a.name.localeCompare(b.name));
 check(choices.length,kind==="undead"?"Import a skeleton or zombie NPC marked Undead with HP first.":"Create or import a living NPC with HP into Actors first.");
 const options=choices.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name)+' (HD '+esc(b.system.training.hd)+')</option>').join("");
 const combat=game.combat?.started&&game.combat.scene?.id===src.parent.id?game.combat:null;
 const animals=title==="Conjure Animals",elemental=["Conjure Elemental","Conjure Fire Elemental","Conjure Earth Elemental"].includes(title);
 const duration=animals?(tradition==="wizard"?rank:2*rank):elemental?10*rank:0;
 const html=(animals?'<p>Choose mammals within '+rank+' HD. Only check random if the GM determined the type randomly.</p><label><input type="checkbox" name="randomType"> Random type (double HD budget)</label>':'')+(elemental?'<p>GM selects one elemental. Check concentration and control. Duration '+10*rank+' rounds.</p>':'')+'<p>'+esc(a.name)+' &middot; '+esc(title)+'</p><label>World NPC<select name="npc">'+options+'</select></label>'+
 '<label>Custom name<input name="nickname" maxlength="60"></label>'+
 (kind==="undead"?'<p>Confirm suitable remains and select a skeleton or zombie. HD budget '+rank+'.</p><label>Creatures<input name="count" type="number" min="1" max="24" value="1" required></label>':'')+
 (kind==="summon"?'<label>Creatures<input name="count" type="number" min="1" max="24" value="1" required></label><label>Duration in rounds<input name="duration" type="number" min="1" max="9999" '+(duration?'value="'+duration+'" readonly':'required')+'></label>':'')+
 '<label><input type="checkbox" name="share"> Give character owners control of the copy, including its items and notes</label>'+
 (combat?'<label><input type="checkbox" name="join"> Add to current combat</label>':'')+
 '<p>Review the NPC before sharing. Check walls and terrain after placement. '+(kind==="summon"?"Temporary copies and their gear disappear when dismissed or expired.":"This copy persists between scenes.")+'</p>';
 const v=await foundry.applications.api.DialogV2.prompt({window:{title},content:html,rejectClose:false,ok:{label:"Create copy",callback:(_,btn)=>{
  const e=btn.form.elements;return {randomType:!!e.randomType?.checked,id:e.npc.value,name:e.nickname.value.trim(),count:e.count?.valueAsNumber??1,rounds:e.duration?.valueAsNumber??0,share:e.share.checked,join:!!e.join?.checked};
 }}});
 check(v,"Cancelled before casting.");
 const base=choices.find(b=>b.id===v.id);
 check(base&&game.actors.get(v.id)===base&&canvas.scene===src.parent&&src.parent.tokens.get(src.id)===src,"Scene or NPC changed.");
 check(Number.isInteger(v.count)&&v.count>=1&&v.count<=24&&Number.isInteger(v.rounds)&&v.rounds<=9999&&(kind==="summon"?v.rounds>=1:(kind==="undead"||v.count===1)&&v.rounds===0),"Check count and duration.");
 if(animals){
  const t=base.system.training;
  check(t.hd>0&&v.count*(t.hd+Math.max(0,t.hdBonus||0)/4)<=rank*(v.randomType?2:1),"Check the total mammal Hit Dice.");
  v.rounds=duration;
 }
 if(elemental){
  check(v.count===1,"Conjure one elemental at a time.");
  v.rounds=10*rank;
 }
 const places=[];
 if(kind==="undead")check(base.system.training.hd>0&&v.count*base.system.training.hd<=rank,"Check undead HD against caster level.");
 for(let n=0;n<v.count;n++)places.push({...position(src,base.prototypeToken,places),width:base.prototypeToken.width,height:base.prototypeToken.height});
 return {...v,kind,base,src,places,combat};
}
async function place(pet,scene,where,join,bond){
 const doc=await pet.getTokenDocument({...where,actorLink:true,name:pet.name,hidden:false,disposition:1});
 const data=doc.toObject();delete data._id;
 Object.assign(data,{actorId:pet.id,actorLink:true,flags:{...data.flags,[ns]:{bond}}});
 const [t]=await scene.createEmbeddedDocuments("Token",[data]);
 check(t,"Token creation cancelled.");
 try{
  if(join){
   check(game.combat===join&&join.started&&join.scene.id===scene.id,"Combat changed.");
   const [c]=await join.createEmbeddedDocuments("Combatant",[{tokenId:t.id,sceneId:scene.id,actorId:pet.id}]);
   check(c,"Combat entry cancelled.");
  }
  return t;
 }catch(e){await t.delete();throw e}
}
async function removeToken(r){
 const t=game.scenes.get(r.scene)?.tokens.get(r.token);
 if(!t)return;
 check(t.actorId===r.id&&t.getFlag(ns,"bond")===r.bond,"Token changed. GM review required.");
 await t.delete();
 check(!game.scenes.get(r.scene)?.tokens.get(r.token),"Token removal cancelled.");
}
async function retire(r){
 const pet=game.actors.get(r.id);
 check(!pet||matches(pet,r),"Companion link changed. GM review required.");
 await removeToken(r);
 if(pet){
  if(r.kind==="summon"&&!activeTokens(pet.id).length){
   await pet.delete();
   check(!game.actors.get(r.id),"Temporary actor removal cancelled.");
  }else{
   await pet.unsetFlag(ns,"bond");
  }
 }
}
export async function dismissGroup(group,owner){
 check(gm()&&group,"Use the active GM.");
 const list=roster().filter(r=>r.group===group&&r.owner===owner);
 for(const r of list)await retire(r.kind==="undead"?{...r,kind:"summon"}:r);
 if(list.length)await save(roster().filter(r=>r.group!==group||r.owner!==owner));
}
export async function createCompanions(a,p,focus=""){
 check(gm()&&game.actors.get(p.base.id)===p.base&&p.src.parent.tokens.get(p.src.id)===p.src,"Source actor or scene changed.");
 const group=foundry.utils.randomID(),made=[],ownership={default:0};
 if(p.share)for(const u of game.users)if(!u.isGM&&a.testUserPermission(u,"OWNER"))ownership[u.id]=3;
 try{
  for(const [index,where] of p.places.entries()){
   const bond=foundry.utils.randomID(),data=p.base.toObject();
   for(const k of ["_id","_stats","folder","sort"])delete data[k];
   data.name=(p.name||p.base.name)+(p.count>1?" "+(index+1):"");
   data.ownership=ownership;data.flags={[ns]:{bond}};
   data.prototypeToken={...data.prototypeToken,name:data.name,actorLink:true,disposition:1};
   data.system.training.summoned=p.kind==="summon"?"Yes":"No";
   Object.assign(data.system.monster,{overrideXP:true,xp:0,rout:"",tickRound:0,tickCombat:"",wasLow:false});
   const pet=await CONFIG.Actor.documentClass.create(data,{renderSheet:false});
   check(pet&&pet.id!==p.base.id,"Copy creation cancelled.");
   const r={id:pet.id,bond,group,owner:a.uuid,kind:p.kind,scene:p.src.parent.id,token:"",combat:p.combat?.id||"",endRound:(p.combat?.round||0)+p.rounds,until:time()+60*p.rounds,focus};
   made.push(r);
   const t=await place(pet,p.src.parent,where,p.join?p.combat:null,bond);
   r.token=t.id;
  }
  check(gm(),"The active GM changed.");
  await save([...roster(),...made]);
 }catch(e){
  for(const r of made.reverse())await retire({...r,kind:"summon"});
  throw e;
 }
 return group;
}
async function manage(a,action,id){
 check(gm(),"Active GM only.");
 const r=find(id),pet=game.actors.get(id);
 check(r&&r.owner===a.uuid&&matches(pet,r),"Companion unavailable.");
 if(action==="place"){
  check(!activeTokens(id).length,"This companion is already on a scene. Recall first.");
  const src=anchor(a);
  const t=await place(pet,src.parent,position(src,pet.prototypeToken),null,r.bond);
  try{await save(roster().map(v=>v.id===id?{...v,scene:src.parent.id,token:t.id}:v))}
  catch(e){await t.delete();throw e}
  return;
 }
 if(action==="recall"&&r.kind!=="summon"){
  await removeToken(r);
  await save(roster().map(v=>v.id===id?{...v,scene:"",token:""}:v));return;
 }
 check(action==="release","Unknown command.");
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Release "+pet.name+"?"},content:r.kind==="summon"?"<p>Remove the temporary copy and its gear?</p>":"<p>Remove its token and end the bond. The NPC and its existing ownership remain in Actors.</p>",rejectClose:false}))return;
 await retire(r);await save(roster().filter(v=>v.id!==id));
}
export async function companionAction(a,action,id){
 if(action==="open"||action==="attack"){
  const pet=game.actors.get(id),r=find(id);
  check(r&&r.owner===a.uuid&&matches(pet,r)&&pet.testUserPermission(game.user,"OBSERVER"),"Companion unavailable.");
  if(action==="open")return pet.sheet.render(true);
  check(pet.isOwner&&canvas.scene?.tokens.get(r.token)?.actorId===id,"Use a controlled companion on this scene.");
  return pet;
 }
 if(action!=="undead"&&Object.hasOwn(labels,action))return queue(async()=>createCompanions(a,await planCompanion(a,action)));
 return queue(()=>manage(a,action,id));
}
export function expireCompanions(ended){
 if(!gm())return;
 return queue(async()=>{
  if(!gm())return;
  const kept=[];let changed=false;
  for(let r of roster()){
   const pet=game.actors.get(r.id);
   if(!pet){changed=true;continue}
   if(r.kind==="summon"){
    if(ended&&r.combat===ended.id){
     r={...r,combat:"",until:time()+60*Math.max(0,r.endRound-ended.round)};changed=true;
    }
    const focusLost=r.focus&&(await fromUuid(r.owner))?.system.magic.focus!==r.focus;
    if(focusLost||remaining(r)<=0){
     try{await retire(r);changed=true;ui.notifications.info(pet.name+" - summon ended");continue}
     catch(e){ui.notifications.warn(e.message)}
    }
   }
   kept.push(r);
  }
  if(changed)await save(kept);
 });
}
function refresh(){
 for(const a of game.actors)if(a.type==="character")for(const app of Object.values(a.apps??{}))if(app.rendered&&app.page==="Companions")app.render({force:true});
}
export function registerCompanions(){
 game.settings.register(ns,key,{scope:"world",config:false,type:Array,default:[],onChange:refresh});
 const run=b=>expireCompanions(b)?.catch(e=>ui.notifications.warn(e.message));
 for(const event of ["ready","updateWorldTime","userConnected"])Hooks.on(event,()=>{run();if(roster().length)refresh()});
 Hooks.on("updateCombat",(b,change)=>{if("round" in change&&roster().length){run();refresh()}});
 Hooks.on("deleteCombat",b=>run(b));
 Hooks.on("updateActor",(a,change)=>{
  if(change.system?.magic&&"focus" in change.system.magic)run();
  if(isCompanion(a))refresh();
 });
 Hooks.on("deleteActor",a=>{if(a.type==="npc"&&find(a.id))run()});
 Hooks.on("deleteToken",t=>{if(find(t.actorId))refresh()});
}

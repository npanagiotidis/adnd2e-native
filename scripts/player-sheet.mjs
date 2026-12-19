import {castingTime,canEndTurn,playerAttack} from "./declarations.mjs";
import {findMember,plan} from "./tactics.mjs";
import {spellAim,attackSchedule} from "./play.mjs";
import {castingBlock} from "./casting.mjs";

export function spellCards(magic){
 const cards=magic.books.flatMap(book=>book.levels.flatMap(level=>level.prepared.map(spell=>{
  const time=castingTime(spell.id,spell.name);
  return {...spell,aim:spellAim(spell.name),level:level.level,tradition:book.label.split(" / ")[0],time,hasTime:time!=null};
 }))).sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name));
 return {cards,levels:[...new Set(cards.map(s=>s.level))],multiple:magic.books.length>1};
}
export function quickKey(a,spell){
 const c=findMember(a),s=c?.parent.getFlag("adnd2e-native","roundState");
 return s?.open&&!plan(c)&&spell?.hasTime?s.key:null;
}
export function visibleTargets(user){
 return Array.from(user.targets??[]).filter(t=>user.isGM||t.isVisible&&!t.document?.hidden&&
  !game.combat?.turns?.some(c=>c.token===t.document&&(c.hidden||c.visible===false))).map(t=>t.name);
}
export function bindPlayer(root,a,book,filters,editable){
 const boxes=[...root.querySelectorAll("[data-spell-cards]")];
 const cards=new Map(book.cards.map(s=>[s.id,s]));
 for(const box of boxes){
  const search=box.querySelector("[data-spell-search]"),level=box.querySelector("[data-spell-level]");
  if(!search)continue;
  const filter=()=>{
   let shown=0;
   for(const row of box.querySelectorAll("[data-spell-row]")){
    const s=cards.get(row.dataset.spellRow);
    row.hidden=!!level.value&&String(s.level)!==level.value||!s.name.toLowerCase().includes(search.value.trim().toLowerCase());
    if(!row.hidden)shown++;
   }
   box.querySelector("[data-no-results]").hidden=shown>0;
  };
  const key=box.closest("[data-page]").dataset.page;
  search.value=filters[key]?.search??"";
  level.value=filters[key]?.level??"";
  if(level.selectedIndex<0)level.value="";
  search.oninput=level.onchange=()=>{filters[key]={search:search.value,level:level.value};filter()};
  filter();
 }
 const prepare=root.querySelector("[data-prepare-search]");
 if(prepare){
  const results=root.querySelector("[data-prepare-results]");
  const options=Array.from(results.querySelectorAll("[data-prepare-option]"));
  prepare.value=filters.prepare??"";
  prepare.oninput=()=>{
   filters.prepare=prepare.value;
   const query=prepare.value.trim().toLowerCase();
   results.hidden=!query;
   let count=0;
   for(const option of options){
    option.hidden=!query||!option.dataset.prepareOption.toLowerCase().includes(query);
    if(!option.hidden)count++;
   }
   results.querySelector("[data-empty]").hidden=count>0;
  };
  prepare.oninput();
 }
 const sync=()=>{
  const c=findMember(a),p=plan(c),s=c?.parent.getFlag("adnd2e-native","roundState");
  const targets=visibleTargets(game.user);
  for(const node of root.querySelectorAll("[data-live-targets]"))node.textContent=targets.join(", ")||"None selected";
  for(const node of root.querySelectorAll("[data-player-end]"))node.hidden=!canEndTurn(c);
  const schedule=c?attackSchedule(a,!!p?.x?.projectile):null;
  const count=root.querySelector("[data-live-attacks]");
  if(count)count.textContent=schedule?.attackText??count.dataset.liveAttacks;
  const strike=root.querySelector("[data-player-attack]");
  if(strike){
   strike.textContent=playerAttack(c,p)?"Roll "+p.label:s?.open?"Declare attack":"Attack";
   const remaining=p?.status==="done"&&p.x.name==="Attack"&&!p.x.charge&&p.x.technique!=="parry"&&schedule?.remaining>0;
   strike.disabled=!editable||!!c?.defeated||!!(s?.open&&p)||!!(s&&!s.open&&(c.parent.combatant!==c||p&&!remaining&&!playerAttack(c,p)));
  }
  for(const node of root.querySelectorAll("[data-turn-note]"))node.textContent=p?p.label+" / "+p.status:s?.open?"Declare your action":s?c.parent.combatant===c?"Your turn":"Waiting for your turn":"";
  for(const row of root.querySelectorAll("[data-spell-row]")){
   const spell=cards.get(row.dataset.spellRow);
   const reason=c?.defeated?"Defeated.":s&&p?"Action already declared.":s&&!s.open?"Declarations are closed.":castingBlock(a,spell,spell.name);
   const manual=row.querySelector("[data-manual-time]");
   if(manual)manual.hidden=!s?.open||!!reason||!editable;
   const notice=row.querySelector("[data-cast-note]");
   notice.textContent=reason;notice.hidden=!reason;
   for(const btn of row.querySelectorAll("[data-fast-spell]")){
    btn.disabled=!editable||!!reason;
    if(btn.dataset.magic==="cast")btn.textContent=s?.open?"Declare":spell.auto?"Cast":"Cast with GM";
   }
  }
 };
 root.querySelector("[data-quick-strike]")?.addEventListener("attackState",sync);
 sync();
}

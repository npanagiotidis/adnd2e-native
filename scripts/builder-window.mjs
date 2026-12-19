import {stats,races,raceIssue,options,alignments,sightRange,saves} from "./core.mjs";
import {draft,baseScores,details,train,gear,cost,budget,validate,finish} from "./character-builder.mjs";
import {visionEffect,rollLineage} from "./traits.mjs";

const steps=["Abilities","Race & class","Training","Equipment","Review"];
const esc=s=>foundry.utils.escapeHTML(String(s));
const ab=k=>k.slice(0,3).toUpperCase();
const signed=n=>n>0?"+"+n:String(n);
const btn=(action,text,arg="",disabled=false)=>'<button type="button" data-build="'+action+'" data-arg="'+esc(arg)+'" '+(disabled?'disabled':'')+'>'+esc(text)+'</button>';
const opt=(key,label,value,disabled=false)=>'<option value="'+esc(key)+'" '+(key===value?'selected ':'')+(disabled?'disabled':'')+'>'+esc(label)+'</option>';
const label=(title,id,list)=>'<label>'+esc(title)+'<select name="'+id+'">'+list+'</select></label>';
const row=(text,actions)=>'<div class="cb-row"><span>'+esc(text)+'</span>'+actions+'</div>';
const panels=new Map();

function scores(d,edit=false){
 return '<div class="cb-scores">'+stats.map((k,i)=>{
  const n=d.scores[i],mod=races[d.race]?.mods[k]??0;
  const box=edit?'<input type="number" aria-label="'+k+'" data-score="'+i+'" min="3" max="18" step="1" value="'+n+'" '+(d.scoreRolls.length?'readonly':'')+'>':'<b>'+(n+mod)+'</b><small>'+n+(mod?" "+signed(mod):"")+'</small>';
  return '<div><strong>'+ab(k)+'</strong>'+box+(edit?btn("swap",d.swap===i?"Selected":"Swap",i):"")+'</div>';
 }).join("")+'</div>';
}
function abilities(d){
 return '<label>Character name<input name="name" maxlength="100" value="'+esc(d.name)+'"></label><h3>Base scores</h3>'+
 '<div class="cb-line">'+btn("manual","Manual")+btn("roll","Roll 3d6","3d6")+btn("roll","Roll 4d6, keep 3","4d6kh3")+'</div>'+
 '<p>'+esc(d.method)+' &middot; Choose Swap under two abilities to exchange scores. Use Manual to enter your own.</p>'+scores(d,true)+
 '<p>Racial adjustments are added on the next step. Your current sheet stays unchanged until you finish.</p>';
}
function identity(d){
 const base=baseScores(d),race=races[d.race],classes=options(base,d.race,d.alignment);
 const current=classes.find(c=>c.name===d.className);
 const issues=classes.filter(c=>c.issue);
 return '<div class="cb-line">'+label("Race","race",opt("","Choose race",d.race)+Object.keys(races).map(n=>{
  const issue=raceIssue(base,n);return opt(n,n+(issue?" / "+issue:""),d.race,!!issue);
 }).join(""))+label("Alignment","alignment",alignments.map(k=>opt(k,k,d.alignment)).join(""))+'</div>'+
 scores(d)+(race?'<p>'+esc([d.race==="Halfling"?"Stout ancestry rolled on finish":sightRange(d.race)?"Infravision "+sightRange(d.race)+" ft":"",race.resistance?"Charm and sleep resistance "+race.resistance+"%":"",race.info].filter(Boolean).join(" / "))+'</p>'+
 label("Class or multiclass","className",opt("","Choose class",d.className)+classes.filter(c=>!c.issue).map(c=>opt(c.name,c.name,d.className)).join(""))+
 (current?.limit?'<p>Level limits &middot; '+esc(current.limit)+'</p>':"")+
 (issues.length?'<details><summary>Unavailable classes ('+issues.length+')</summary>'+issues.map(c=>row(c.name,esc(c.issue))).join("")+'</details>':"")+
 '<small>Changing class clears training and equipment selections.</small>':"<p>Choose an eligible race to see classes.</p>");
}
function training(d){
 const p=details(d).prof;
 if(!p.enabled)return '<p>This class has no automatic proficiency budget. Review training with the GM.</p>';
 const choices=p.options.filter(o=>!o.free);
 return '<div class="cb-totals" role="status">Weapon slots left '+p.wpLeft+' &middot; Nonweapon slots left '+p.nwLeft+' &middot; Shared INT slots '+p.left+'</div>'+
 '<small>Both counts include the shared INT slots. '+(!p.wpLeft||!p.nwLeft?'Remove a choice to free up spent slots.':'')+'</small><div class="cb-training"><section>'+
 '<h3>Weapon proficiencies</h3><div class="cb-line">'+label("Weapon","wp",p.choices.map(n=>opt(n,n)).join(""))+btn("train","Train","",!p.wpLeft||!p.choices.length)+'</div>'+
 p.trained.map(t=>row(t.name+(t.special?" / Specialist":""),(t.canSpecialize?btn("specialize","Specialize +"+t.extra,t.name,p.wpLeft<t.extra):t.special?btn("unspecialize","Undo specialty",t.name):"")+btn("removeWP","Remove",t.name))).join("")+
 '</section><section><h3>Nonweapon proficiencies</h3><div class="cb-line">'+label("Skill / cost","nw",choices.map(o=>opt(o.name,o.name+" / "+o.cost)).join(""))+'<label>Detail (optional)<input name="detail" maxlength="60" placeholder="Language, terrain..."></label>'+btn("learn","Learn","",!p.nwLeft)+'</div>'+
 p.known.map(t=>row(t.name+(t.detail?" / "+t.detail:"")+(t.free?" (free)":"")+(t.target!=null?" / "+t.target+" or less":""),(t.ability?btn("improve","+1",t.index,!p.nwLeft):"")+(t.rank?btn("decrease","-1",t.index):"")+(t.index>=0?btn("removeNW","Remove",t.index):""))).join("")+
 '</section></div><p>Unused slots remain available on your sheet. Training does not add items to your inventory.</p>';
}
function equipment(d){
 const m=details(d),cash=budget(d);
 if(d.existingMoney)return "<p>Your existing coins are preserved. Buy equipment from Inventory after creation.</p>";
 const money='<h3>Starting funds</h3><div class="cb-line">'+btn("funds","Roll ("+m.money+") x 10 gp","",!!d.fundsRoll&&!d.noFunds)+btn("skip","Skip funds and equipment","",d.noFunds||d.cart.length>0)+'</div>';
 if(d.noFunds||cash.gp==null)return money+'<p>'+(d.noFunds?"No coins or gear will be added.":"Roll once to buy gear, or skip if the GM provides equipment.")+'</p>';
 const items=gear.map((i,n)=>({i,n})).sort((a,b)=>a.i.name.localeCompare(b.i.name));
 return money+'<div class="cb-totals">'+cash.gp+' gp &middot; Spent '+cash.spent/100+' gp &middot; Left '+cash.left/100+' gp</div>'+
 '<div class="cb-line">'+label("Buy equipment","gear",items.map(({i,n})=>opt(n,i.name+(i.system.quantity>1?" x"+i.system.quantity:"")+" / "+cost(i)/100+" gp",d.pick,cost(i)>cash.left)).join(""))+btn("buy","Add")+'</div>'+
 cash.items.map((i,n)=>row(i.name+" / "+cost(i)/100+" gp",btn("return","Remove",n))).join("")+
 '<p>Items go to Inventory unequipped. Check class restrictions with the GM.</p>'+(m.rows.some(p=>["Cleric","Druid"].includes(p.name))?"<p>Priests should settle unused funds with their order after buying equipment.</p>":"");
}
function review(d){
 const m=validate(d),cash=budget(d);
 return '<h3>'+esc(d.name)+'</h3><p>'+esc([d.race,d.className,d.alignment,"Level 1"].join(" / "))+'</p>'+scores(d)+
 '<div class="cb-totals">THAC0 '+m.combat.thac0+' &middot; HP '+(m.rows.length>1?"average of ":"")+m.dice.join(", ")+" "+signed(m.con.hp)+" CON"+(m.exceptional?" / Roll STR 18/xx":"")+'</div>'+
 '<h3>Base saves</h3><p>'+saves.map((k,i)=>["Death","Rod","Petrification","Breath","Spell"][i]+" "+m.combat.saves[k]).join(" &middot; ")+'</p>'+
 row("Weapons",esc(m.prof.trained.map(t=>t.name+(t.special?" *":"")).join(", ")||"None"))+
 row("Skills",esc(m.prof.known.map(t=>t.name+(t.detail?" ("+t.detail+")":"")+(t.rank?" +"+t.rank:"")).join(", ")||"None"))+
 row("Equipment",esc(cash.items.map(i=>i.name).join(", ")||"None"))+
 row("Funds",d.noFunds||d.existingMoney?"Unchanged":cash.left/100+" gp left")+
 '<p>Finish rolls starting HP and applies your choices. The roll summary is shared with you and the GM. Set up spells and equipped gear on the sheet.</p>';
}
const pages=[abilities,identity,training,equipment,review];
export function openBuilder(actor){
 const old=panels.get(actor.uuid);
 if(old){old.bringToFront?.();return old}
 const d=draft(actor);
 let step=0;
 class Builder extends foundry.applications.api.ApplicationV2{
  static DEFAULT_OPTIONS={classes:["adnd-builder-window"],window:{title:"Character Builder",resizable:true},position:{width:Math.min(920,(globalThis.innerWidth||960)-32),height:Math.min(680,(globalThis.innerHeight||720)-40)}};
  async _renderHTML(){
   return '<div class="native-builder" style="display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0;height:100%;overflow:hidden"><nav aria-label="Character creation steps">'+steps.map((s,i)=>'<span '+(step===i?'aria-current="step" ':'')+'class="'+(step===i?"current":"")+'">'+(i+1)+' '+esc(s)+'</span>').join(" ")+'</nav><main tabindex="0" aria-label="'+esc(steps[step])+'" style="min-height:0;overflow:auto">'+pages[step](d)+'</main><footer>'+btn("back","Back","",!step)+btn("next",step===4?"Finish & roll HP":"Continue")+'</footer></div>';
  }
  _replaceHTML(html,content){
   const scroll=content.querySelector("main")?.scrollTop??0;
   const active=content.ownerDocument?.activeElement;
   const field=active?.name,command=active?.dataset?.build,arg=active?.dataset?.arg;
   content.innerHTML=html;
   const root=content.querySelector(".native-builder"),read=k=>root.querySelector('[name="'+k+'"]')?.value;
   const main=root.querySelector("main");
   if(this.previous===step){
    main.scrollTop=scroll;
    const match=[...(root.querySelectorAll?.("input,select,button")??[])].find(el=>!el.disabled&&(field?el.name===field:command&&el.dataset.build===command&&el.dataset.arg===arg));
    (match??main).focus?.({preventScroll:true});
   }else if(this.previous!=null)main.focus?.({preventScroll:true});
   this.previous=step;
   const refresh=()=>this.render({force:false});
   root.oninput=e=>{
    if(e.target.name==="name")d.name=e.target.value;
    if(e.target.dataset.score!=null&&!d.scoreRolls.length)d.scores[Number(e.target.dataset.score)]=e.target.valueAsNumber;
   };
   root.onchange=e=>{
    const k=e.target.name;
    if(!["race","alignment","className"].includes(k))return;
    d[k]=e.target.value;
    if(k==="race"||!options(baseScores(d),d.race,d.alignment).some(o=>o.name===d.className&&!o.issue))d.className="";
    refresh();
   };
   root.onclick=async e=>{
    const el=e.target.closest("button[data-build]");
    if(!el||this.busy)return;
    const {build:cmd,arg}=el.dataset;
    this.busy=true;root.inert=true;
    try{
     if(cmd==="back")step=Math.max(0,step-1);
     else if(cmd==="next"){
      if(step===0){
       baseScores(d);
       if(!d.name.trim()||d.name.trim().length>100)throw Error("Enter a character name.");
       if(d.race&&raceIssue(baseScores(d),d.race))d.race="";
       if(!options(baseScores(d),d.race,d.alignment).some(c=>c.name===d.className&&!c.issue))d.className="";
       d.swap=null;
      }
      if(step===1){
       const m=details(d);
       if(d.trainingClass!==d.className){
        d.prof={weapons:[],nonweapon:[],specialty:""};d.cart=[];d.trainingClass=d.className;
        if(d.money!==m.money){d.fundsRoll=d.fundsCache?.[m.money]??null;d.money=m.money}
       }
      }
      if(step===2&&details(d).prof.invalid)throw Error("Remove training above the available slots.");
      if(step===3)validate(d);
      if(step===4){
       const hp=await finish(actor,d,{visionEffect,rollLineage});
       ui.notifications.info(d.name+" created with "+hp+" HP.");
       return await this.close();
      }
      step++;
     }else if(cmd==="manual"){d.scoreRolls=[];d.method="Manual";d.swap=null}
     else if(cmd==="roll"){
      const rolls=[];
      for(let j=0;j<6;j++)rolls.push(await new Roll(arg).evaluate());
      d.scoreRolls=rolls;d.method=arg;d.scores=rolls.map(r=>r.total);d.swap=null;
     }else if(cmd==="swap"){
      const i=Number(arg),j=d.swap;
      if(j==null)d.swap=i;
      else{[d.scores[i],d.scores[j]]=[d.scores[j],d.scores[i]];d.swap=null}
     }else if(cmd==="funds"){
      d.fundsRoll??=await new Roll(details(d).money).evaluate();(d.fundsCache??={})[d.money]=d.fundsRoll;d.noFunds=false;
     }else if(cmd==="skip"){d.noFunds=true}
     else if(cmd==="buy"){
      const n=Number(read("gear"));
      if(!gear[n]||cost(gear[n])>budget(d).left)throw Error("Insufficient funds.");
      d.cart.push(n);d.pick=cost(gear[n])<=budget(d).left?n:undefined;
     }else if(cmd==="return"){d.cart.splice(Number(arg),1);d.pick=undefined}
     else train(d,cmd,cmd==="train"?read("wp"):cmd==="learn"?read("nw"):arg,read("detail"));
     await refresh();
    }catch(error){ui.notifications.warn(error.message)}
    finally{this.busy=false;root.inert=false}
   };
  }
  async close(opts){panels.delete(actor.uuid);return super.close(opts)}
 }
 const app=new Builder();
 panels.set(actor.uuid,app);
 return app.render({force:true}).catch(error=>{panels.delete(actor.uuid);throw error});
}

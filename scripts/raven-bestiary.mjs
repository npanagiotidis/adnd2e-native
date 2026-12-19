const turn={aggie:10,akikage:8,arayashk:6,catcrypt:5,catskele:0,crimbone:0,hounskel:0,lichbard:9,radispir:10,remnaqua:10,skelgian:7,straskel:4,straskst:6,valpgeis:5};
const rates={
 arakalve:{lightning:0},arakbrag:{cold:0},arakfir:{cold:0},arakmury:{lightning:0},arakport:{fire:0},arakpowr:{lightning:0},arakshee:{fire:0},araksith:{fire:0},arakteg:{cold:0},
 crimbone:{S:50},deaheatr:{fire:0},golemagg:{S:0,B:50},goletopi:{B:50,S:25},golevsnl:{cold:0},grimreap:{cold:0},
 mummgrse:{B:50,P:50,S:50,cold:0},narek:{fire:0},odem:{P:0,S:0,B:0},shadasp:{P:50},skelbloo:{P:50,S:50},stafisgi:{B:50},
 straskel:{P:0,S:50,B:50,cold:0},vampeast:{lightning:50,cold:50},zombmud:{P:0}
};
export function enrich(r,t,m){
 const k=r.key,def=m.specialDefenses;
 if(Object.hasOwn(turn,k)||["cloaunde","famiunde","zomfog","lebendto","geist","treaunde"].includes(k)){
  t.creature="Undead";m.bloodless=true;
  m.immunities={...m.immunities,poisoned:true,sleep:true};
  if(Object.hasOwn(turn,k))m.turnAs=String(turn[k]);
 }
 if(rates[k])m.damageRates={...m.damageRates,...rates[k]};
 const min=def.match(/\+([123])\b(?!\s+or\s+(?:silver|gold|quartz|bronze|cedar|fir|dogwood|slate))(?=.*(?:to hit|or better|weapon))/i);
 if(min&&!/silver|cold iron/i.test(def))m.minimumMagic=Number(min[1]);
 if(["azoul","hearfien","resident","mummgrse"].includes(k))m.minimumMagic=1;
 if(k==="grimreap")m.minimumMagic=3;
 if(k==="impassas"){m.minimumMagic=2;m.regen=1}
 if(["vampeast","vampilli"].includes(k))m.regen=3;
 if(["ermonoro","unicshad","vorlog"].includes(k))m.immunities={...m.immunities,poisoned:true};
 if(["vorlog","scarecrv"].includes(k))m.immunities={...m.immunities,sleep:true};
 if(k==="shadasp")m.holyImmune=true;
 if(k==="zomblord")m.bloodless=false;
}
// Apply only the fields changed by this revision, preserving GM edits.
export function patchFor(doc,r,actorData,legacy=true){
 const before=actorData(r,legacy).system,after=actorData(r).system;
 const update={_id:doc.id};
 function walk(old,next,current,path){
  for(const [k,v] of Object.entries(next)){
   const key=path+"."+k;
   if(v&&typeof v==="object"&&!Array.isArray(v)){walk(old?.[k],v,current?.[k],key);continue}
   if(JSON.stringify(old?.[k])===JSON.stringify(v))continue;
   if(key==="system.monster.attacks"){
    // Foundry fills schema defaults on read. Compare actual combat fields
    // and leave a customized routine intact, even if only one row changed.
    const defaults={speed:"",criticalKind:"",criticalSize:"",effect:"",allowSave:true,rounds:1,saveMod:0,poisonDamage:"0",drain:1,durationRoll:"",durationTurns:false};
    const original=old[k].map(row=>({...defaults,...row}));
    const rows=current?.[k];
    if(rows?.length===original.length&&original.every((row,j)=>Object.entries(row).every(([field,value])=>(rows[j][field]??defaults[field])===value)))update[key]=v;
    continue;
   }
   const prior=old?.[k]??(path.endsWith(".damageRates")?100:typeof v==="boolean"?false:typeof v==="number"?0:"");
   if(current?.[k]===undefined||current[k]===prior)update[key]=v;
  }
 }
 walk(before,after,doc.system,"system");
 return Object.keys(update).length>1?update:null;
}

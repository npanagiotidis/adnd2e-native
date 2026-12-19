// Match catalog IDs, not user-editable names. Exclude conditional defenses
// (alternate forms, specific metals or spell-only protection).
const minimum=new Map();
for(const [n,keys] of [
 [1,"ancestor blacours bogeymen draglcot dragldre elekfire fenette ghospack golehamm golespst gremlin lichsuel ooslje00-0-2 peryton shadwrat spirbloo spirfeti undelamo zhenspir mummy mummybog"],
 [2,"banelich draglmid element1 element2 golebrai roguhero shadevar sith spirguar undedwar golebuma"],
 [3,"intedevo spiriher spirneme spirtote"],[4,"spirgrea"]
])for(const k of keys.split(" "))minimum.set(k.includes("-")?k:k+"-0-0",n);
for(const k of ["element1","element2","gremlin","shadwrat"])minimum.set(k+"-0-1",minimum.get(k+"-0-0"));
for(const j of [0,1,2])minimum.set("golegems-0-"+j,j+1);
const silver=new Set(("heucuva lycaloga lycalyth lycawebd lycawebe lycawebo lycawecr lycawefo lycawepa lycawera lycawesp lycawesr lycaweti lycawetj lycawewo poltgeis shadmast wight wraispid wraith").split(" ").map(k=>k+"-0-0").concat("troll-0-5"));
const defenses=new Map();
for(const [type,keys] of Object.entries({
 cold:"cantobel curst frost owlbear2 golevagu mummy lich shadow spectre wight wraith",
 fire:"cockatri-0-1 curst elekfaze elekfire-0-1 froghemo golebuma golem6-0-1 golevagu palimpse simpathe stonsnak",
 lightning:"anguilii behir golebuma lich wraishim",
 poison:"banedead banelich behir birdtori-0-1 burnbone hybsil peltast peltast-0-1 quaggoth shadmast stonsnak tressym zombcann",
 S:"palimpse",B:"peltast peltast-0-1"
}))for(const k of keys.split(" ")){
 const id=k.includes("-")?k:k+"-0-0";
 defenses.set(id,{...defenses.get(id),[type]:0});
}
export function combatDefaults(r,t,m){
 const id=r.id;
 const rates=values=>m.damageRates={...m.damageRates,...values};
 const immune=key=>m.immunities={...m.immunities,[key]:true};
 const strike=(effect,options={})=>{
  for(const row of m.attacks)Object.assign(row,{effect,allowSave:false,rounds:0},options);
 };
 if(minimum.has(id))m.minimumMagic=minimum.get(id);
 if(silver.has(id))Object.assign(m,{minimumMagic:1,silverBypass:true,...(id==="wraith-0-0"?{silverHalf:true}:{})});
 if(defenses.has(id)){
  rates(defenses.get(id));
  if(m.damageRates.poison===0)immune("poisoned");
 }
 if(id==="banelar-0-0")m.regen=1;
 if(id==="batbone-0-0"){rates({S:50,P:50});immune("paralyzed")}
 if(id==="burnbone-0-0")rates({fire:0,cold:25});
 if(id==="oosljegh-0-0")rates({B:50});
 if(id==="wraishim-0-0")rates({cold:0});
 if(id==="troll-0-0"||id==="troll-0-1")Object.assign(m,{regen:id==="troll-0-0"?3:1,trollRegen:true});
 if(r.key==="ghoul")strike("paralyzed",{allowSave:true,durationRoll:id==="ghoul-0-2"?"1d6+4":"1d6+2"});
 if(id==="lich-0-0")strike("paralyzed",{allowSave:true});
 if(id==="shadow-0-0")strike("strength",{drain:1,durationRoll:"2d4",durationTurns:true});
 if(id==="mummy-0-0"||id==="mummybog-0-0")strike("disease");
 if(id==="mummy-0-0")rates({S:50,P:50,B:50});
 if(["wight-0-0","wraith-0-0","spectre-0-0","vampire0-0-0"].includes(id)){
  immune("paralyzed");
  strike("energy",{drain:["spectre-0-0","vampire0-0-0"].includes(id)?2:1});
 }
 if(id==="vampire0-0-0"){
  rates({cold:50,lightning:50});
  m.attacks[0].damage="1d6+4";
 }
}

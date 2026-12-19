export const ninthChoices={"Power Word, Kill":["Single","Group"],"Meteor Swarm":["4 large","8 small"]};

export function installNinth(add){
 const w=(...args)=>add("wizard",...args),record={mode:"record"};
 w("Astral Spell","self","GM tracks travelers, bodies and silver cords.",0,0,record);
 w("Bigby's Crushing Hand","single","Concentrate to crush each round. GM tracks hand HP and releases the victim if destroyed.",0,1);
 w("Crystalbrittle","self","GM resolves metal conversion and magical item saves.",0,0,record);
 w("Foresight","one","Self: no surprise and -2 AC. For another creature, relay warnings manually.",0,1,{durationDie:"2d4"});
 w("Gate","self","GM determines the planar response and price.",0,0,record);
 w("Imprisonment","touch","GM checks identity and history, removes the token and handles Freedom.");
 w("Meteor Swarm","many","Assign each sphere per target. Direct hits bypass saves.",0,0,{mode:"damage",damageType:"fire",value:"10d4",save:"half"});
 w("Mordenkainen's Disjunction","many","GM checks protected areas, interrupted casts, item saves and artifacts separately.",0,0,record);
 w("Power Word, Kill","many","Current HP: single up to 60 or group up to 10 each and 120 total. Ordinary revival allowed.");
 w("Prismatic Sphere","self","GM tracks seven layers, crossings and blindness for creatures below 8 HD (2d4 turns).",0,1,{unit:10});
 w("Shape Change","self","GM applies each chosen form and its abilities.",0,1,{unit:10});
 w("Succor","self","Prepare the object for 1-4 days. GM tracks the trigger and destination.",0,0,record);
 w("Temporal Stasis","single","Suspended animation. GM tracks aging, timers and release.");
 w("Time Stop","self","GM runs apparent rounds within 15 ft without advancing the world clock.",1);
 w("Weird","many","GM checks spoken warning and resolves nightmare combat on failure. Only defeat kills.",0,0,{time:9,casting:"9",save:"negate"});
 w("Wish","self","Record exact wording. GM adjudicates consequences and aging.",0,0,record);
}

export function checkKill(targets,variant){
 const hp=targets.map(t=>t.system.resources.hitPoints.value),single=variant==="Single";
 if((single?hp.length!==1:hp.length<2)||hp.some(n=>!Number.isFinite(n)||n>(single?60:10))||hp.reduce((x,y)=>x+Math.max(0,y),0)>120)
  throw Error(single?"Select one target with up to 60 current HP.":"Select at least two targets with up to 10 current HP each and 120 total.");
}

export async function planMeteors(targets,rule,esc){
 const large=rule.variant==="4 large",count=large?4:8;
 rule.value=large?"10d4":"5d4";
 const rows=targets.map((t,i)=>"<fieldset><legend>"+esc(t.name)+"</legend>"+Array.from({length:count},(_,j)=>
  '<label>#'+(j+1)+' <select name="m'+i+'_'+j+'"><option value="">Miss</option><option value="blast">Blast</option><option value="direct">Direct</option></select></label>').join("")+"</fieldset>");
 const plan=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Meteor Swarm - "+rule.variant},content:"<p>GM: assign spheres by path and overlap. Diameter "+(large?30:15)+" ft. Direct hits allow no save.</p>"+rows.join(""),
  ok:{label:"Cast",callback:(_,btn)=>targets.map((_,i)=>Array.from({length:count},(_,j)=>btn.form.elements["m"+i+"_"+j].value))},rejectClose:false});
 if(!plan||plan.some(row=>!row.some(Boolean)))throw Error("Assign at least one meteor per target. Spell retained.");
 return plan;
}

// Calendar corrections shift labels and daylight, never elapsed-time mechanics.
const ns="adnd2e-native",key="calendarOffset",day=86400;
const pad=n=>String(n).padStart(2,"0");
export const hhmm=(h,m)=>pad(h)+"."+pad(m);
const offset=()=>Number(game.settings?.get?.(ns,key))||0;
export function registerDate(refresh){
 game.settings?.register(ns,key,{scope:"world",config:false,type:Number,default:0,onChange:refresh});
}
function parts(t){
 const cal=game.time.calendar,c=cal?.timeToComponents?.(Math.floor(t));
 if(Number.isInteger(c?.dayOfMonth)&&Number.isInteger(c.month)&&Number.isInteger(c.year))
  return {year:c.year+(cal.years?.yearZero??0),month:c.month+1,date:c.dayOfMonth+1,hour:c.hour,minute:c.minute};
 // A calendar without months uses UTC arithmetic starting at 01/01/0001.
 const d=new Date((t-62135596800)*1000);
 return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,date:d.getUTCDate(),hour:d.getUTCHours(),minute:d.getUTCMinutes()};
}
export const campaignParts=t=>parts(t+offset());
export function stamp(t){
 const c=campaignParts(t);
 return pad(c.date)+"/"+pad(c.month)+"/"+c.year+" "+hhmm(c.hour,c.minute);
}
function targetTime({year,month,date,hour,minute}){
 const cal=game.time.calendar;
 if(![year,month,date,hour,minute].every(Number.isInteger)||Math.abs(year)>9999||month<1||date<1||hour<0||hour>23||minute<0||minute>59)
  throw Error("Enter a valid date and a time from 00.00 to 23.59.");
 let target;
 if(cal?.componentsToTime&&Number.isInteger(cal.timeToComponents(0)?.dayOfMonth)){
  const y=year-(cal.years?.yearZero??0);
  // Foundry day is zero-based within the year. Locate the month using the world's leap rules.
  let lo=cal.componentsToTime({year:y}),hi=cal.componentsToTime({year:y+1});
  if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||hi<=lo)throw Error("Unsupported calendar year.");
  while(lo<hi){
   const mid=lo+Math.floor((hi-lo)/day/2)*day;
   if(parts(mid).month<month)lo=mid+day;
   else hi=mid;
  }
  target=lo+(date-1)*day+hour*3600+minute*60;
 }else{
  const d=new Date(0);
  d.setUTCFullYear(year,month-1,date);
  d.setUTCHours(hour,minute);
  target=d.getTime()/1000+62135596800;
 }
 const c=parts(target);
 if(c.year!==year||c.month!==month||c.date!==date||c.hour!==hour||c.minute!==minute)throw Error("This date does not exist in the campaign calendar.");
 return target;
}
export async function correctDate(values,expected=offset()){
 if(!game.user.isGM)throw Error("GM only.");
 if(expected!==offset())throw Error("Calendar changed. Reopen the editor.");
 const match=/^([01]?\d|2[0-3])[.:]([0-5]\d)$/.exec(values.time.trim());
 if(!match)throw Error("Use 24-hour time, e.g. 22.15.");
 const t=targetTime({...values,hour:Number(match[1]),minute:Number(match[2])});
 return game.settings.set(ns,key,t-Math.floor(game.time.worldTime/60)*60);
}
export async function editDate(){
 if(!game.user.isGM)return;
 const expected=offset(),c=campaignParts(game.time.worldTime);
 const input=(k,label)=>'<label>'+label+'<input type="number" step="1" name="'+k+'" required value="'+c[k]+'"></label>';
 const v=await foundry.applications.api.DialogV2.prompt({
  window:{title:"Edit date & time"},rejectClose:false,
  content:'<div class="flexrow">'+input("date","Day")+input("month","Month")+input("year","Year")+'</div>'+
   '<label>Time (24h)<input name="time" type="text" required maxlength="5" placeholder="22.15" value="'+hhmm(c.hour,c.minute)+'"></label>'+
   '<p>Correct the campaign clock and daylight without advancing timers or spending provisions.</p>',
  ok:{label:"Save",callback:(_,btn)=>{
   const f=btn.form.elements;
   return {date:f.date.valueAsNumber,month:f.month.valueAsNumber,year:f.year.valueAsNumber,time:f.time.value};
  }}});
 if(v)await correctDate(v,expected);
}

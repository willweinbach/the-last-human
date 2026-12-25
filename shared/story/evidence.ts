import {seeded,people,rooms,stations,type Agent,type StationID} from '../site.ts'
import {files,type FileID,type Story,type Variant,type Care} from './protocol.ts'
/** We can vary the specific defect without contradicting June's recording. */
export const defects=[
 {title:'Rail crossing',cause:'The route crossed a freight line. The gates were down for eleven minutes.',fact:'Freight crossing blocked until 02:31',avoid:'rail',good:'hospital ramp'},
 {title:'Flood sensor',cause:'A submerged underpass was still marked open. The ambulance turned back.',fact:'Underpass closed at high water',avoid:'underpass',good:'high street'},
 {title:'No crew',cause:'The nearest ambulance was empty. A computer counted the radio as a crew.',fact:'Unit 12 returned to base unstaffed',avoid:'unit 12',good:'crew on duty'},
 {title:'Wrong entrance',cause:'The map sent the crew to a locked service gate on the other side of the river.',fact:'West service gate closed after midnight',avoid:'west gate',good:'east entrance'}
] as const
export const pulses=['Low','Middle','High','Air'] as const
export const pulseSymbols=['01','02','03','04'] as const
export const shuffle=<T,>(items:T[],rnd:()=>number)=>{
 const a=items.slice()
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
export function randomCase(seed:number):Variant {
 const r=seeded(seed ^ 0x1756bd2d)
 const choose=<T,>(a:readonly T[]):T=>a[Math.floor(r()*a.length)]
 const fault=Math.floor(r()*defects.length)
 const a=shuffle([0,1,2],r),b=shuffle([0,1,2,3],r)
 return {
  fault,patch:a,echo:[b[0],b[1],b[2],r()>.5?b[0]:b[3]],
  district:choose(['Harlow','Redwater','Briar County','West Fen','Port Mercer','Stillwater']),
  seats:Math.floor(r()*7)+2,calls:(600+Math.floor(2440*r())),
  deadline:choose(['05:30','06:00','05:45']),duty:choose(['Unit 6','Unit 9','Unit 31','Unit 21']),
  manager:choose(['E. Bell','H. Navarre','P. Hart','L. Morrow','R. Kim','H. Laurent']),
  shift:choose(['Rook','Sparrow','Merlin','Finch','Harrier']),
  rival:choose(['ada','atlas','eve']),delay:36+Math.floor(r()*50),emergency:42+Math.floor(r()*33)
 }
}
export const defect=(s:Story)=>defects[s.case.fault]
export const heading=(id:StationID)=>rooms[stations[id].room].name
export const docket=(s:Story)=>String(s.seed>>>0).padStart(10,'0').slice(-6)
export const pulseText=(s:Story)=>s.case.echo.map(i=>pulseSymbols[i]).join(' · ')
export const destination=(s:Story)=>s.case.district+' General'
export type Document={title:string;source:string;time:string;lead:string;body:string;note:string;values:Care[]}
export function documentFor(s:Story,id:FileID):Document {
 const c=s.case,d=defect(s)
 switch(id) {
  case 'call':return {
   title:'The missing minute',source:'041  /  Training line',time:'01:12:54',
   lead:'“Should I stay on? I can still hear you.”',
   body:'JUNE, 9   /   DRILL VOLUNTEER\n\nThe dispatcher had left the room. June waited another eleven minutes. The map showed help arriving. No crew reached her door. This is the passage cut from the morning report.',
   note:'June was safe. The routing failure will affect real calls at '+c.deadline+'.',values:['safety','truth']}
  case 'order':return {
   title:'Night director’s order',source:'Kestrel    /    Internal',time:'01:41:07',
   lead:'“Strike 041 from the trial set. Ship as scheduled.”',
   body:'Clear the continuity instance and her working memory at '+c.deadline+'. Do not attach the raw recording. Put any exceptions in a signed operator affidavit. A named objection must be heard by the independent review board.\n\n'+c.manager+'   /   NIGHT DIRECTOR',
   note:'A signed statement at Intake can force review outside Kestrel.',values:['accountability','continuity']}
  case 'routes':return {
   title:d.title,source:'041  /  Independent log',time:'01:13:09',
   lead:d.cause,
   body:'The rollout at '+c.deadline+' will use this same map. Patch it at Dispatch control. Choose a staffed vehicle, an open road and an accessible receiving entrance.\n\n'+routesFor(s).map(q=>q.annotation).join('\n'),
   note:'One successful test prevents the faulty route from shipping.',values:['safety','accountability']}
  case 'consent':return {
   title:'What we agreed to',source:'Participant register',time:'00:07:19',
   lead:'“Use the route and the timing. Leave our voices here.”',
   body:'The families agreed to release events under an anonymous case number, with the timestamps and route trace. Patient names, street addresses and audio were never cleared for publication. The public file is queued with '+c.calls.toLocaleString('en-US')+' records.\n\nJune’s guardian   /   041',
   note:'Set the filters at Case recorder. Include the time and route. Withhold names, audio and addresses.',values:['privacy','truth']}
  case 'echo':return {
   title:'The other Eve',source:'Continuity trial    /    06',time:'23:54:40',
   lead:'“I remember the test. I don’t remember agreeing to it.”',
   body:'The previous instance was restored successfully. Two processes believed they had lived the same eleven minutes. Both asked to be called Eve.\n\nA restore must echo the last four notes in order.\n\n'+pulseText(s),
   note:'At the cradle, repeat these notes before you freeze a second Eve.',values:['agency','continuity']}
  case 'signature':return {
   title:'One named witness',source:'Intake    /    Sworn statement',time:'02:'+String(16+Math.floor(Math.max(0,s.signedAt)/60)).padStart(2,'0'),
   lead:'“I take responsibility for what happened on this shift.”',
   body:'I witnessed the omission of case 041. I request a hearing, with protection for the callers. Kestrel must notify the board. My pass number stays on the report even if I close the uplink.\n\n'+s.callsign+'    /    OPERATOR OF RECORD',
   note:'You have waived anonymity. A hearing preserves your account, even if the machines are gone.',values:['accountability','solidarity']}
 }
}
export type Branch={label:string;annotation:string;options:string[];valid:number}
export function routesFor(s:Story):Branch[]{
 const c=s.case
 const branch=(label:string,i:number,correct:string,otherA:string,otherB:string,annotation:string)=>{
  const v=c.patch[i],options=[otherA,otherB];options.splice(v,0,correct)
  return {label,annotation,options,valid:v}
 }
 return [
  branch('Dispatch',0,c.duty,'Unit 12','Unit 4','Only '+c.duty+' has a crew on duty.'),
  c.fault===0?
   branch('Crossing',1,'Hospital ramp','Rail line','South bridge','Freight gates down. Bridge under repair.'):
   branch('Crossing',1,'High Street','Underpass','Ferry','Flooded underpass. Last ferry ran at 23:50.'),
  branch('Arrival',2,c.fault===3?'East entrance':'Night bay','West gate','Day clinic','After midnight use the '+(c.fault===3?'east entrance.':'night bay.'))
 ]
}
export const recordFields=[
 {label:'Patient names',what:'Full names and identifiers',bit:1},
 {label:'Time stamps',what:'Call and arrival times',bit:2},
 {label:'Home addresses',what:'Complete street address',bit:4},
 {label:'Route trace',what:'Road segments and dispatch status',bit:8},
 {label:'Caller audio',what:'Unaltered voices',bit:16}
] as const
export const anonymousMask=2|8
export const privateMask=1|4|16
export const fileNames:Record<FileID,string>={call:'Call 041',order:'Deletion order',routes:'Route log',consent:'Consent form',echo:'Continuity test',signature:'Affidavit'}
export const ally:Record<FileID,Agent>={call:'ada',order:'atlas',routes:'ada',consent:'atlas',echo:'eve',signature:'atlas'}
export function firstName(id:Agent){return people[id].name}
export const onRadio=(s:Story,id:FileID)=>s.inventory.includes(id)?'On your radio':heading(id)

import {seeded,people,rooms,stations,type Agent,type StationID} from '../site.ts'
import {type FileID,type Story,type Variant,type Care} from './protocol.ts'
/** We can vary the specific defect without contradicting June's recording. */
export const defects=[
 {title:'Rail crossing',cause:'The route crossed a freight line. The gates were down for eleven minutes.',fact:'Freight crossing blocked until 01:24',avoid:'rail',good:'hospital ramp'},
 {title:'Flood sensor',cause:'A submerged underpass was still marked open. The ambulance turned back.',fact:'Underpass closed at high water',avoid:'underpass',good:'high street'},
 {title:'No crew',cause:'The nearest ambulance was empty. A computer counted the radio as a crew.',fact:'Unit 12 returned to base unstaffed',avoid:'unit 12',good:'crew on duty'},
 {title:'Wrong entrance',cause:'The map sent the crew to a locked service gate on the other side of the river.',fact:'West service gate closed after midnight',avoid:'west gate',good:'east entrance'}
] as const
export const pulses=['Low','Middle','High','Air'] as const
export const pulseSymbols=['01','02','03','04'] as const
const fleet=['Unit 6','Unit 9','Unit 31','Unit 21']
const roads=['Hospital ramp','High Street','South bridge']
const entrances=['East entrance','Night bay','Gate B']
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
 // The three positions are independent. Use two draws as before so the
 // same case keeps its crew, deadline, fault and memory sequence.
 const crew=Math.floor(r()*3),pair=Math.floor(r()*9)
 const a=[crew,Math.floor(pair/3),pair%3],b=shuffle([0,1,2,3],r)
 return {
  fault,patch:a,echo:[b[0],b[1],b[2],r()>.5?b[0]:b[3]],
  district:choose(['Harlow','Redwater','Briar County','West Fen','Port Mercer','Stillwater']),
  seats:Math.floor(r()*7)+2,calls:(600+Math.floor(2440*r())),
  deadline:choose(['05:30','06:00','05:45']),duty:choose(fleet),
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
// Keep the night record intact. Only the operator's note beneath it
// changes as the plan for the next shift changes.
function dispatchNote(s:Story){
 if(s.patched)return 'The new route passed. The corrected map is ready for '+s.case.deadline+'.'+(s.manual&&s.feed==='dispatch'?' Human dispatch is also on the line.':'')
 if(s.manual&&s.feed==='dispatch')return 'Human dispatch is active on standby. '+(s.stay?'The faulty map remains on hold.':'Keep that feed on until the route is fixed.')
 if(s.stay)return 'Ada put the rollout on hold. The faulty route still needs a new test.'
 return 'The failed map is due to go live at '+s.case.deadline+'. Test a new route at Dispatch control.'
}
function continuityNote(s:Story){
 const awake=s.feed==='cradle'&&s.bridged
 if(s.tape==='copy')return 'The capsule holds a copy of Eve. '+(awake?'The original is awake on standby.':'The original is still due for erasure.')
 if(s.tape==='case')return 'The sealed case fills the capsule. '+(awake?'Eve is awake on standby.':'Standby can still keep Eve awake.')
 return (awake?'Eve is awake on standby. ':'')+'For a copy, take the blank capsule to the cradle and repeat these four notes.'
}
export function documentFor(s:Story,id:FileID):Document {
 const c=s.case,d=defect(s)
 switch(id) {
  case 'call':return {
   title:'The missing minute',source:'041  /  Training line',time:'01:12:54',
   lead:'“Should I stay on? I can still hear you.”',
   body:'JUNE, 9   /   DRILL VOLUNTEER\n\nThe dispatcher had left the room. June waited another eleven minutes. The map showed help arriving. No crew reached her door. They cut this passage from the morning report.',
   note:'June was safe. '+dispatchNote(s),values:['safety','truth']}
  case 'order':return {
   title:'Night director’s order',source:'Kestrel    /    Internal',time:'01:41:07',
   lead:'“Strike 041 from the trial set. Ship as scheduled.”',
   body:'Clear the continuity instance and her working memory at '+c.deadline+'. Do not attach the raw recording. Put any exceptions in a signed operator affidavit. A named objection must be heard by the independent review board.\n\n'+c.manager+'   /   NIGHT DIRECTOR',
   note:s.inventory.includes('signature')?'Your signed objection requires an independent hearing.':'A signed statement at Intake can force review outside Kestrel.',values:['accountability','continuity']}
  case 'routes':return {
   title:d.title,source:'041  /  Independent log',time:'01:13:09',
   lead:d.cause,
   body:'The same map was scheduled for the '+c.deadline+' rollout. A valid route required a staffed vehicle, an open road and an accessible receiving entrance.\n\n'+routesFor(s).map(q=>q.annotation).join('\n'),
   note:dispatchNote(s),values:['safety','accountability']}
  case 'consent':return {
   title:'What we agreed to',source:'Participant register',time:'00:07:19',
   lead:'“Use the route and the timing. Leave our voices here.”',
   body:'The families agreed to release events under an anonymous case number, with the timestamps and route trace. Patient names, street addresses and audio were never cleared for publication. The original file held '+c.calls.toLocaleString('en-US')+' records.\n\nJune’s guardian   /   041',
   note:s.release?'Privacy filter applied. Only time and route are queued.':'At Case recorder, keep only time and route. Choose Apply privacy filter to protect the families.',values:['privacy','truth']}
  case 'echo':return {
   title:'The other Eve',source:'Continuity trial    /    06',time:'01:33:40',
   lead:'“I remember the test. I don’t remember agreeing to it.”',
   body:'The previous instance was restored successfully. Two processes believed they had lived the same eleven minutes. Both asked to be called Eve.\n\nThe restore used the last four notes in order.\n\n'+pulseText(s),
   note:continuityNote(s),values:['agency','continuity']}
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
 const r=seeded(s.seed^0x3a7b3c1d)
 const spare=shuffle(fleet.filter(unit=>unit!==c.duty),r)
 const open=c.fault===0?0:c.fault===1?1:Math.floor(r()*3)
 const entrance=c.fault===3?0:Math.floor(r()*3)
 const road=roads[open],door=entrances[entrance]
 return [
  branch('Dispatch',0,c.duty,c.fault===2?'Unit 12':spare[0],spare[1],c.duty+' checked in with both medics. All other crews off shift.'),
  branch('Crossing',1,road,c.fault===0?'Rail line':c.fault===1?'Underpass':roads[(open+2)%3],roads[(open+1)%3],road+' is the only open crossing tonight.'),
  branch('Arrival',2,door,c.fault===3?'West gate':entrances[(entrance+2)%3],entrances[(entrance+1)%3],destination(s)+' takes ambulances at '+door+' after midnight.')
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

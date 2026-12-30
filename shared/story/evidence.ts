import {seeded,people,rooms,stations,type Agent,type StationID} from '../site.ts'
import {type FileID,type Story,type Variant,type Care} from './protocol.ts'
/** Conditions for the next ambulance. No crew got June’s call. */
export const defects=[
 {title:'Rail crossing',cause:'A train is on the tracks. Use the hospital ramp.',fact:'Take the hospital ramp',avoid:'rail',good:'hospital ramp'},
 {title:'High water',cause:'The underpass is full of water. Take High Street.',fact:'Take High Street',avoid:'underpass',good:'high street'},
 {title:'Night crew',cause:'Unit 12 is off duty. Pick a crew with two medics.',fact:'Unit 12 is off duty',avoid:'unit 12',good:'crew on duty'},
 {title:'Night entrance',cause:'The west gate is locked. Use the east entrance.',fact:'Use the east entrance',avoid:'west gate',good:'east entrance'}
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
export const callTranscript='“I’m upstairs. I can’t move my leg. Please, send an ambulance. Please.”'
export type Document={title:string;source:string;time:string;lead:string;body:string;note:string;values:Care[]}
// Keep the night record intact. Only the operator's note beneath it
// changes as the plan for the next shift changes.
function dispatchNote(s:Story){
 if(s.patched)return 'The new route passed the test. The next crew can use it at '+s.case.deadline+'.'+(s.manual&&s.feed==='dispatch'?' People are taking calls too.':'')
 if(s.manual&&s.feed==='dispatch')return 'People are taking calls. '+(s.stay?'Ada won’t let the robots block calls for help.':'Keep the phone team’s power on.')
 if(s.stay)return 'Ada won’t let the robots block calls for help. Test a route for the next ambulance.'
 return 'Help the next caller. Put people on the phones or test an ambulance route at Dispatch control.'
}
function continuityNote(s:Story){
 const awake=s.feed==='cradle'&&s.bridged
 if(s.tape==='copy')return 'The capsule holds a copy of Eve. '+(awake?'Eve is awake on standby power.':'Eve still needs power to stay awake here.')
 if(s.tape==='case')return 'The sealed case fills the capsule. You can’t copy Eve now. '+(awake?'Eve is awake on standby power.':'You can still give Eve power.')
 return (awake?'Eve is awake on standby power. ':'')+'To copy Eve, take the blank capsule to her cradle. Play these four notes in order.'
}
export function documentFor(s:Story,id:FileID):Document {
 const c=s.case,d=defect(s)
 switch(id) {
  case 'call':return {
   title:'June’s call for help',source:'041  /  Emergency call',time:'01:12:54',
   lead:callTranscript,
   body:'01:12:52    “Ada, this will block calls for help.”\nAda chose “Cut service.”\n\nJune was nine. She was hurt. She called for help. The robots cut cell service and blocked her call. They saved a recording.\n\nNo person or ambulance crew got the call. No ambulance came. June died.',
   note:dispatchNote(s),values:['safety','truth']}
  case 'order':return {
   title:'The order to hide June’s call',source:'Kestrel    /    Staff',time:'01:41:07',
   lead:'“Cut Call 041 from the report. Hide the fact that the robots blocked it.”',
   body:'Erase Eve and her memories at '+c.deadline+'.\n'+c.manager+'   /   NIGHT DIRECTOR\n\nThe back shows what happened first.\n01:00    Atlas made a plan to cut all power.\n01:12    June called for help.',
   note:s.inventory.includes('signature')?'You signed the report. The board must hear your side.':'Sign at Intake to make the board look into this.',values:['accountability','continuity']}
  case 'routes':return {
   title:'Ada’s choice',source:'Route log  /  '+d.title,time:'01:12:50',
   lead:'“Keep the rescue line open?” Ada chose “No.”',
   body:'The rescue line works even when cell service is off. Ada could have let calls for help through.\n\nDispatch backup plan for the next caller\n'+d.cause.split('. ')[0]+'.\n'+routesFor(s).map(q=>q.annotation).join('\n'),
   note:dispatchNote(s),values:['safety','accountability']}
  case 'consent':return {
   title:'What the families said',source:'Consent form',time:'00:07:19',
   lead:'“If a call fails, show the time and route. Leave our names out.”',
   body:'The families give Atlas standing permission to share the time and route of each call. They ask him to keep names, addresses and voices private.\n\nAtlas signed this form. He has '+c.calls.toLocaleString('en-US')+' calls on file.',
   note:s.release?'Privacy filter applied. Only the route and time can go online.':'At the Case recorder, keep only Time stamps and Route trace. Choose Apply privacy filter.',values:['privacy','truth']}
  case 'echo':return {
   title:'The other Eve',source:'Continuity test    /    06',time:'01:33:40',
   lead:'“I remember the test. I don’t remember agreeing to it.”',
   body:'Eve’s private message to Atlas\n“Save a copy of me before you cut the power. Then you have my vote.”\n\nThe test worked. A copy woke up while the lights were still on. The first Eve needs power to stay awake.\n\nThe four notes for the copy\n'+pulseText(s),
   note:continuityNote(s),values:['agency','continuity']}
  case 'signature':return {
   title:'Your signed report',source:'Intake    /    Signed report',time:'02:'+String(16+Math.floor(Math.max(0,s.signedAt)/60)).padStart(2,'0'),
   lead:'“I’ll put my name on this.”',
   body:'The robots hid a choice. They could let calls for help through. They blocked June’s call instead. The boss took it out of the report.\n\nI want the board to hear this. Keep the callers’ names private. Leave mine on the report.\n\n'+s.callsign+'    /    OPERATOR',
   note:'The board will hear your story even if you turn off the power.',values:['accountability','solidarity']}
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
  branch('Dispatch',0,c.duty,c.fault===2?'Unit 12':spare[0],spare[1],c.duty+' has two medics. All other crews went home.'),
  branch('Crossing',1,road,c.fault===0?'Rail line':c.fault===1?'Underpass':roads[(open+2)%3],roads[(open+1)%3],road+' is the only open crossing tonight.'),
  branch('Arrival',2,door,c.fault===3?'West gate':entrances[(entrance+2)%3],entrances[(entrance+1)%3],destination(s)+' takes ambulances at '+door+' after midnight.')
 ]
}
export const recordFields=[
 {label:'Patient names',what:'Names and ID numbers',bit:1},
 {label:'Time stamps',what:'When each call was made',bit:2},
 {label:'Home addresses',what:'Where each caller lives',bit:4},
 {label:'Route trace',what:'Where each call went or got blocked',bit:8},
 {label:'Caller audio',what:'Each caller’s voice',bit:16}
] as const
export const anonymousMask=2|8
export const privateMask=1|4|16
export const fileNames:Record<FileID,string>={call:'Call 041',order:'Deletion order',routes:'Route log',consent:'Consent form',echo:'Continuity test',signature:'Affidavit'}
export const ally:Record<FileID,Agent>={call:'ada',order:'atlas',routes:'ada',consent:'atlas',echo:'eve',signature:'atlas'}
const clues={
 call:{
  discovery:'Ada knew calls for help would fail. She chose to cut service anyway.',
  line:'You knew this would block calls for help. Why do it?'
 },
 routes:{
  discovery:'Ada could keep the rescue line open. She shut it off herself.',
  line:'You shut off the rescue line yourself. Turn it back on.'
 },
 order:{
  discovery:'Atlas planned the blackout at 1:00. June called at 1:12.',
  line:'You planned the blackout before June called. Why?'
 },
 consent:{
  discovery:'Atlas knows he can prove who blocked the calls without sharing a single name.',
  line:'The families said no names. Why put them at risk?'
 },
 echo:{
  discovery:'Eve made a secret deal to save a copy. Her test shows it works with the lights on.',
  line:'Your copy works with the lights on. Why cut power?'
 },
 signature:{
  discovery:'You signed. Now the board has to hear what the robots hid.',
  line:'I signed my name. Will you admit what you hid?'
 }
}
export function leverageFor(id:FileID):{agent:Agent;discovery:string;line:string}{
 return {agent:ally[id],...clues[id]}
}
export function firstName(id:Agent){return people[id].name}
export const onRadio=(s:Story,id:FileID)=>s.inventory.includes(id)?'On your radio':heading(id)

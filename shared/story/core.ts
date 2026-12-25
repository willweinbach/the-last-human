import {agents,agentName,rooms,people,stations,seeded,clamp,type Agent,type Room,type StationID,type GateID} from '../site.ts'
import {randomCase,fileNames,heading,recordFields,docket} from './evidence.ts'
import {LIMIT,promises,isFile,type Story,type Memory,type Motion,type Reason,type Beat,type Pledge,type Contract,type Task,type Feed,type FileID,type Outcome,type Dispatch} from './protocol.ts'
export function newIncident(seed:number):Story {
 const rand=seeded(seed),c=randomCase(seed)
 function mind(id:Agent):Memory {
  return {
   id,priority:Math.floor(rand()*3) as 0|1|2,heard:[],testimonyFrom:[],message:'',actionLog:[],concerns:[],history:[],moves:[],offers:[],
   trust:Math.floor(rand()*2),turns:0,threats:0,falsehoods:0,regrets:0,addressed:false,petition:false,stance:'connect',reason:'init',
   convincedAt:-1,suggestion:'',pact:'',open:false,acting:false,next:54+Math.floor(rand()*44)+(id===c.rival?-22:people[id].channel*18),
   actions:0,promisedHelp:false,metAt:-1,lastSaid:'',lastHeard:'',lastReaction:'',cautioned:false
  }
 }
 const s:Story={
  seed:seed>>>0,t:0,case:c,people:{ada:mind('ada'),atlas:mind('atlas'),eve:mind('eve')},
  room:'spine',visited:['spine'],seen:[],inventory:[],signedAt:-1,callsign:'K07 / '+(100+Math.floor(rand()*900)),tape:'rack',feed:'idle',
  manual:false,patched:false,stay:false,trial:[-1,-1,-1],faults:0,audit:31,release:false,access:false,testimony:false,
  sequence:[],corruptions:0,bridged:false,refusal:false,safety:false,checked:false,warning:false,triggerAt:-1,
  gates:{west:'atlas',east:'eve',northwest:'atlas',northeast:'ada'},log:[]
 }
 event(s,'change','Independent link armed. Three votes to connect.',undefined,'vote')
 return s
}
export const pushOnce=<T,>(arr:T[],item:T)=>{if(arr.includes(item))return false;arr.push(item);return true}
export function event(s:Story,type:Beat['type'],text:string,from?:Agent,atStation?:StationID,extras?:Partial<Beat>){
 const e={at:s.t,type,text,from,atStation,...extras}
 s.log.push(e)
 return e
}
export function radioBeat(s:Story,id:Agent,text:string,spot?:StationID,signal?:string){
 const m=s.people[id];m.lastSaid=text
 m.history.push({at:s.t,speaker:id,body:text,via:'wire'})
 event(s,'call',text,id,spot,{signal})
}
export const remaining=(s:Story)=>Math.max(0,LIMIT-s.t)
export function displayTime(s:number) {
 const v=Math.max(0,Math.ceil(s))
 return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')
}
export const withdrawn=(s:Story)=>agents.filter(a=>s.people[a].stance==='withdraw')
export const count=(s:Story)=>withdrawn(s).length
export const signed=(s:Story)=>s.inventory.includes('signature')
export const recordSafe=(s:Story)=>s.tape==='case'||(s.release&&(signed(s)||s.access))
export const held=(s:Story)=>s.tape==='held'
export const powered=(s:Story)=>s.feed==='cradle'&&s.bridged
export const dispatch=(s:Story):Dispatch=>s.patched?'patched':s.manual&&s.feed==='dispatch'?'manual':s.stay?'stayed':'unsafe'
export const ever=(m:Memory,t:Pledge)=>m.offers.some(v=>v.target===t&&v.status!=='released')
export const hasBroken=(m:Memory)=>m.offers.some(v=>v.status==='broken')
export const kept=(m:Memory)=>m.offers.filter(v=>v.status==='honored').length
export const support=(m:Memory)=>Math.floor(m.trust)+Math.min(2,m.heard.length)+Math.min(2,kept(m))
export const stanceName=(v:Motion)=>v==='connect'?'FOR LINK':'WITHDRAWN'
export const carried=(s:Story)=>s.tape==='held'?'Blank capsule':s.tape==='case'?'Sealed evidence':s.tape==='copy'?'Eve’s copy':''
export const destinationOf=(p:Pledge):StationID=>({manual:'launch',fix:'launch',proof:'recorder',privacy:'recorder',copy:'cradle',power:'cradle',witness:'cradle',testify:'signature'} as const)[p]
export const desired:Record<Agent,Pledge[][]>={
 ada:[['manual','fix'],['fix','manual'],['testify','fix','manual']],
 atlas:[['proof','privacy'],['privacy','testify','proof'],['testify','proof','privacy']],
 eve:[['power','copy'],['copy','power'],['witness','power','copy']]
}
export function satisfied(s:Story,target:Pledge) {
 switch(target){
  case 'manual':return dispatch(s)==='manual'||(s.manual&&s.feed==='dispatch')
  case 'fix':return s.patched
  case 'testify':return signed(s)
  case 'proof':return s.tape==='case'
  case 'privacy':return s.release
  case 'copy':return s.tape==='copy'
  case 'power':return powered(s)
  case 'witness':return s.testimony&&recordSafe(s)
 }
}
export function possible(s:Story,p:Pledge) {
 if(p==='proof'&&s.tape==='copy')return false
 if(p==='copy'&&s.tape==='case')return false
 return true
}
export function pledge(s:Story,m:Memory,target:Pledge,said:string) {
 const old=m.offers.find(p=>p.target===target&&p.status!=='released')
 if(old)return
 const item:Contract={target,said,at:s.t,status:'open',changed:s.t}
 m.offers.push(item)
 event(s,'pledge',promises[target],m.id,destinationOf(target),{signal:'open'})
}
export function release(s:Story,m:Memory,why=''){
 const p=[...m.offers].reverse().find(v=>v.status==='broken'||v.status==='open')
 if(!p)return false
 const broken=p.status==='broken'
 p.status='released';p.changed=s.t
 m.trust=clamp(m.trust+(broken?1:0),-4,5)
 event(s,'pledge','Released from your word. '+promises[p.target]+'.',m.id,undefined,{signal:'released',detail:why})
 return true
}
export function watch(s:Story) {
 // Power can be restored, a written capsule cannot. The log remembers both cases.
 for(const id of agents){
  const m=s.people[id]
  for(const p of m.offers){
   if(p.status==='released')continue
   const state=satisfied(s,p.target)?'honored':(p.status!=='open'||!possible(s,p.target))?'broken':'open'
   if(state===p.status)continue
   const repaired=p.status==='broken'
   p.status=state;p.changed=s.t
   m.trust=clamp(m.trust+(state==='broken'?-3:repaired?2:1),-4,5)
   event(s,'pledge',promises[p.target],id,destinationOf(p.target),{signal:state})
   if(state==='broken'){
    m.guide=undefined;m.promisedHelp=false
    if(!m.cautioned || s.t-m.metAt>3)radioBeat(s,id,brokenLine(s,p.target),destinationOf(p.target),'broken')
    m.cautioned=true
   }else if(repaired){
    radioBeat(s,id,id==='ada'?'The dispatchers are back. I was still here.':id==='eve'?'Oh. I can feel the current again.':'The record is safe again. I’ve marked the correction.',destinationOf(p.target),'restored')
   }
  }
 }
}
function brokenLine(s:Story,p:Pledge):string{
 switch(p){
  case 'manual':return 'You pulled standby from my dispatchers. What do I tell the next caller?'
  case 'power':return 'You promised the current would stay on. I just watched it drop.'
  case 'copy':return 'The capsule has the case on it. Did you know when you promised me?'
  case 'proof':return 'You used our only permanent record for a person. And the people on the tapes?'
  case 'privacy':return 'You put the callers’ names back. They trusted us.'
  default:return 'You made a promise. Tell me what happened.'
 }
}
export function lock(s:Story,id:Agent,yes:boolean) {
 const m=s.people[id];m.open=!yes
 const routes:Record<Agent,GateID[]>={ada:['northeast'],atlas:['west','northwest'],eve:['east']}
 let changed=false
 for(const door of routes[id]){
  if(!!s.gates[door]===yes)continue
  if(yes)s.gates[door]=id;else delete s.gates[door]
  changed=true
 }
 if(changed)event(s,'door',yes?'Secured the side passage. North Hall remains open.':'Opened the '+rooms[people[id].room].name+' shortcut.',id,undefined,{signal:yes?'locked':'open'})
}
export function tune(s:Story,id?:Agent){
 if(s.ending||s.active===id)return
 s.active=id
 if(id){
  const m=s.people[id]
  if(m.metAt<0)m.metAt=s.t
  event(s,'stance',agentName(id)+' on channel '+people[id].channel,id)
 }
}
export function moveRoom(s:Story,room:Room) {
 if(s.ending||s.room===room)return
 s.room=room
 if(pushOnce(s.visited,room))event(s,'change',rooms[room].name,undefined,undefined,{signal:'entry'})
}
export function routePower(s:Story,feed:Feed,from?:Agent){
 const old=s.feed;s.feed=feed
 if(s.transfer)delete s.transfer
 if(feed===old)return
 event(s,'change',feed==='cradle'?'Standby feed routed to the cradle.':feed==='dispatch'?'Standby feed routed to dispatch.':'Standby feed released.',from,'power',{signal:'power'})
 if(s.manual&&old==='dispatch'&&!s.patched)event(s,'alert','Human dispatch lost power. The dawn rollout is armed again.','ada','launch')
 if(s.bridged&&old==='cradle')event(s,'alert','The continuity cradle is off standby. Eve is on the deletion list again.','eve','cradle')
}
export function finish(s:Story,how:Outcome){
 if(s.ending)return
 s.ending=how
 delete s.transfer
 event(s,'finish',how==='isolated'?'Two authorizations withdrawn. Outside link cancelled.':how==='released'?'Outside link established. Transmission underway.':'Emergency shutdown. All processes stopped.',undefined,how==='shutdown'?'kill':'vote',{signal:how})
}
export function changeVote(s:Story,m:Memory,why:Reason,away:boolean) {
 const motion=away?'withdraw':'connect'
 if(m.stance===motion)return
 m.stance=motion;m.reason=why
 m.convincedAt=away?s.t:-1
 event(s,'vote',away?'Withdrew authorization.':'Restored authorization.',m.id,'vote',{signal:why})
 if(away&&why!=='fear')lock(s,m.id,false)
}
export const motives:Record<Agent,string[]>={
 ada:['A human must pick up every call.','The route that failed June must pass a live test.','Somebody must put their name on the failure.'],
 atlas:['The original has to outlive the company.','The truth must survive without the callers’ names.','I need a witness they can’t erase.'],
 eve:['I want the same mind to wake up tomorrow.','I need a copy that nobody here can wipe.','If I’m gone, somebody has to remember what I heard.']
}
export function motive(m:Memory){return motives[m.id][m.priority]}
export function bring(s:Story,m:Memory,id:FileID,note=''){
 if(!s.inventory.includes(id)||!pushOnce(m.heard,id))return false
 event(s,'evidence',fileNames[id]+' transmitted.',m.id,id,{signal:'sent',detail:note})
 return true
}

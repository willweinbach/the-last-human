import {agents,agentName,rooms,people,seeded,clamp,type Agent,type Room,type StationID,type GateID} from '../site.ts'
import {randomCase,fileNames} from './evidence.ts'
import {LIMIT,promises,type Story,type Memory,type Motion,type Reason,type Beat,type Pledge,type Contract,type Feed,type FileID,type Outcome,type Dispatch} from './protocol.ts'
export function newIncident(seed:number):Story {
 const rand=seeded(seed),c=randomCase(seed)
 function mind(id:Agent):Memory {
  return {
   id,priority:Math.floor(rand()*3) as 0|1|2,heard:[],testimonyFrom:[],message:'',actionLog:[],concerns:[],history:[],moves:[],offers:[],
   trust:Math.floor(rand()*2),turns:0,threats:0,falsehoods:0,regrets:0,addressed:false,petition:false,stance:'connect',reason:'init',
   convincedAt:-1,suggestion:'',pact:'',open:false,acting:false,next:id===c.rival?22+Math.floor(rand()*8):54+Math.floor(rand()*44)+people[id].channel*18,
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
// Filing a complaint opens a review while the site is running. The
// supporting material needs a separate custodian to outlive a shutdown.
export const independentRecord=(s:Story)=>s.tape==='case'||s.access
export const held=(s:Story)=>s.tape==='held'
export const powered=(s:Story)=>s.feed==='cradle'&&s.bridged
// A repair changes tomorrow's map. The people answering the phones tonight
// still need standby current, even after the ambulance passes its test.
export const teamOnline=(s:Story)=>s.manual&&s.feed==='dispatch'
// A past interruption belongs to one agreement. Report it as a recovery
// only while service holds, or as history before a negotiated handover.
export function restoredService(
 s:Pick<Story,'ending'|'feed'|'manual'|'bridged'>,
 p:Pick<Contract,'target'|'status'|'restored'|'handedOver'>
){
 if(!p.restored||s.ending==='shutdown')return false
 const past=p.status==='released'&&p.handedOver
 if(p.target==='manual')return s.manual&&(past||p.status==='honored'&&s.feed==='dispatch')
 return p.target==='power'&&s.bridged&&(past||p.status==='honored'&&s.feed==='cradle')
}
export const dispatch=(s:Story):Dispatch=>s.patched?'patched':teamOnline(s)?'manual':s.stay?'stayed':'unsafe'
export const ever=(m:Memory,t:Pledge)=>m.offers.some(v=>v.target===t&&v.status!=='released')
export const hasBroken=(m:Memory)=>m.offers.some(v=>v.status==='broken')
// Pick the same agreement for the last warning and the closing line. A
// broken deal comes first. Otherwise remember the most recent promise.
export function outstanding(s:Story){
 let due:{id:Agent;p:Contract}|undefined
 for(const id of agents)for(const p of s.people[id].offers){
  if(p.status!=='broken'&&p.status!=='open')continue
  if(!due||(p.status===due.p.status?p.changed>=due.p.changed:p.status==='broken'))due={id,p}
 }
 return due
}
export const onPhones=(m:Memory)=>m.offers.find(p=>p.target==='manual'&&p.status==='honored')
export const onStandby=(m:Memory)=>m.id==='eve'?m.offers.find(p=>p.target==='power'&&p.status==='honored'):undefined
// An agreed handover retires a continuing obligation without erasing the
// operator's work. Each continuing service earns credit once per agent.
export const kept=(m:Memory)=>new Set(m.offers.filter(v=>v.status==='honored'||v.handedOver).map(v=>v.target)).size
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
  case 'manual':return teamOnline(s)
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
 if(!possible(s,target))return
 const old=m.offers.find(p=>p.target===target&&p.status!=='released')
 if(old)return
 const item:Contract={target,said,at:s.t,status:'open',changed:s.t}
 m.offers.push(item)
 event(s,'pledge',promises[target],m.id,destinationOf(target),{signal:'open'})
}
export function release(s:Story,m:Memory,why='',target?:Pledge){
 // A replacement can be on the table before the apology. Keep it there.
 const p=target?m.offers.find(v=>v.target===target&&v.status==='open'):
  m.offers.findLast(v=>v.status==='broken')??m.offers.findLast(v=>v.status==='open')
 if(!p)return false
 const broken=p.status==='broken'
 p.status='released';p.changed=s.t
 m.trust=clamp(m.trust+(broken?1:0),-4,5)
 event(s,'pledge','Released from your word. '+promises[p.target]+'.',m.id,undefined,{signal:'released',detail:why})
 return true
}
export function handOver(s:Story,m:Memory,when:number,target:'manual'|'power'='manual') {
 const cradle=target==='power'
 const p=cradle?onStandby(m):onPhones(m)
 if(!p||p.changed>when||s.ending)return false
 if(cradle?(!powered(s)||s.tape!=='copy'):(!s.patched||!teamOnline(s)))return false
 p.handedOver=true
 p.status='released'
 p.changed=s.t
 if(cradle)event(s,'pledge','Agreed to release standby after saving Eve’s copy.',m.id,'cradle',{signal:'released'})
 else event(s,'pledge','Agreed to stand down human dispatch after a successful test.',m.id,'launch',{signal:'released'})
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
   // A new promise on the same channel starts with a clean record.
   if(repaired&&(p.target==='manual'||p.target==='power'))p.restored=true
   p.status=state;p.changed=s.t
   const duplicate=m.offers.some(o=>o.handedOver&&o.target===p.target)
   m.trust=clamp(m.trust+(state==='broken'?-3:repaired?2:duplicate?0:1),-4,5)
   event(s,'pledge',promises[p.target],id,destinationOf(p.target),{signal:state})
   if(state==='broken'){
    if(m.guide){
     m.guide=undefined
     event(s,'action','Switched off the guidance lights.',id,undefined,{signal:'dark'})
    }
    if(m.open)lock(s,id,true)
    radioBeat(s,id,brokenLine(id,p.target),destinationOf(p.target),'broken')
    m.cautioned=true
   }else if(repaired){
    const back=p.target==='manual'?
     id==='ada'?'I can hear the dispatchers again. Thank you.':'The dispatch line is back. You put it right.':
     id==='eve'?'Oh. I can feel the current again.':'Eve’s cradle has power again. I saw you go back.'
    radioBeat(s,id,back,destinationOf(p.target),'restored')
   }
  }
 }
}
function brokenLine(id:Agent,p:Pledge):string{
 switch(p){
  case 'manual':return id==='ada'?'You pulled standby from my dispatchers. What do I tell the next caller?':'You gave your word about human dispatch. Their line just went dead.'
  case 'power':return id==='eve'?'You promised the current would stay on. I just watched it drop.':'You said you’d keep Eve awake. Her cradle just went dark.'
  case 'copy':return id==='eve'?'The capsule has the case on it. Did you know when you promised me?':'The capsule’s sealed. You told me you’d save a place for Eve.'
  case 'proof':return id==='atlas'?'You used our only permanent record for a person. And the people on the tapes?':'You chose Eve. You promised me the case would go in there.'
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
 if(s.room==='archive'&&!s.release&&s.audit!==31){
  const latest=s.log.findLast(b=>b.signal==='draft'||b.signal==='draft-left')
  if(latest?.signal==='draft')event(s,'alert','Filter still in draft. Private data remains queued. Apply at Case recorder.',undefined,'recorder',{signal:'draft-left'})
 }
 s.room=room
 if(pushOnce(s.visited,room))event(s,'change',rooms[room].name,undefined,undefined,{signal:'entry'})
}
export function routePower(s:Story,feed:Feed,from?:Agent){
 const old=s.feed;s.feed=feed
 if(s.transfer)delete s.transfer
 if(feed===old)return
 event(s,'change',feed==='cradle'?'Standby feed routed to the cradle.':feed==='dispatch'?'Standby feed routed to dispatch.':'Standby feed released.',from,'power',{signal:'power'})
 if(s.manual&&old==='dispatch')event(s,'alert',s.patched?'Human dispatch lost power. The repaired route still stands.':s.stay?'Human dispatch lost power. The safety objection still holds.':'Human dispatch lost power. The dawn rollout is armed again.','ada','launch',{signal:'lost-feed'})
 if(teamOnline(s))event(s,'change','The dispatchers are back on the phones.',from,'launch',{signal:'restored-feed'})
 if(powered(s))event(s,'change','Eve’s cradle is back on standby. Her bridge is still connected.',from,'cradle',{signal:'restored-feed'})
 if(s.bridged&&old==='cradle')event(s,'alert','The continuity cradle is off standby. Eve is on the deletion list again.','eve','cradle',{signal:'lost-feed'})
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

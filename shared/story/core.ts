import {warn,standDown} from './reprisal.ts'
import {agents,agentName,rooms,people,seeded,clamp,type Agent,type Room,type StationID,type GateID} from '../site.ts'
import {randomCase,fileNames} from './evidence.ts'
import {dawnPromise,dawnWord} from './dawn.ts'
import {LIMIT,promises,type Story,type Memory,type Motion,type Reason,type Beat,type Pledge,type Contract,type Feed,type FileID,type Outcome,type Dispatch} from './protocol.ts'
export function newIncident(seed:number):Story {
 const rand=seeded(seed),c=randomCase(seed)
 function mind(id:Agent):Memory {
  const slot=agents.filter(a=>a!==c.rival).indexOf(id)
  return {
   id,priority:Math.floor(rand()*3) as 0|1|2,heard:[],testimonyFrom:[],message:'',actionLog:[],concerns:[],history:[],moves:[],offers:[],
   trust:Math.floor(rand()*2),turns:0,threats:0,falsehoods:0,regrets:0,addressed:false,petition:false,stance:'connect',reason:'init',
   convincedAt:-1,suggestion:'',pact:'',open:false,acting:false,next:id===c.rival?22+Math.floor(rand()*3):76+slot*61+Math.floor(rand()*12),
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
 event(s,'change','All three robots voted YES to cut the power. Get two to vote NO or get one digit from each to unlock and pull the red switch in the Plant.',undefined,'vote')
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
// Sharing a digit is a specific act of trust. The ballot can still be YES.
export const entrusted=(m:Memory)=>m.digit!==undefined||m.stance==='withdraw'
export function presentAim(m:Memory){
 return freshLine(m,{
  ada:['I want the next ambulance to get there in time. I can’t choose which patient gets left behind.',
       'I want to hear a real person answer the next call. I’ll never know if June heard me.'],
  atlas:['I want our boss to answer for June. I don’t need to put every family’s call online to do that.',
         'I want her family to hear the truth. The proof is in the route and the time.'],
  eve:['I want to wake up tomorrow. I can ask you to help me without taking the city away from you.',
       'I want somebody to remember what June said. Even if I’m gone when they tell it.']
 }[m.id])
}
export const signed=(s:Story)=>s.inventory.includes('signature')
export const recordSafe=(s:Story)=>s.tape==='case'||(s.release&&(signed(s)||s.access))
// Filing a complaint opens a review while the site is running. The
// supporting material needs a separate custodian to outlive a shutdown.
export const independentRecord=(s:Story)=>s.tape==='case'||s.access
export const held=(s:Story)=>s.tape==='held'
export const powered=(s:Story)=>s.feed==='cradle'&&s.bridged
// The backup route can pass its test while the people answering
// emergency calls still need power for their phones.
export const teamOnline=(s:Story)=>s.manual&&s.feed==='dispatch'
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
export const stanceName=(v:Motion)=>v==='connect'?'Voted YES':'Voted NO'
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
// The terms survive a refresh. Quotation marks require the original words.
export function recallPromise(p:Contract) {
 return p.said?'You said “'+quotePromise(p.said)+'”':'You promised to '+promises[p.target].replace(/^./,c=>c.toLowerCase())+'.'
}
export function quotePromise(said:string) {
 if(said.length<=90)return said
 const words=said.slice(0,90)
 const end=words.lastIndexOf(' ')
 return (end>0?words.slice(0,end).replace(/[,.!?;:—]+$/,''):'')+'…'
}
export function pledge(s:Story,m:Memory,target:Pledge,said:string) {
 if(!possible(s,target))return
 const old=m.offers.find(p=>p.target===target&&p.status!=='released')
 if(old)return
 const item:Contract={target,said,at:s.t,status:'open',changed:s.t}
 m.offers.push(item)
 event(s,'pledge',promises[target],m.id,destinationOf(target),{signal:'open'})
}
// Older checkpoints omit the link between a plan and its promise. The
// two events must be consecutive, on the same channel and the same tick.
// A separate proposal can have that timestamp too in an untimed exchange.
function backedBy(s:Story,m:Memory,target:Pledge|'dawn',words?:string){
 if(m.alternativePledge)return m.alternativePledge===target
 const plan=m.debate?.alternative
 if(!plan)return false
 if(plan!=='alternative'||!m.recalled)return target==='dawn'?!!dawnPromise(plan):words===plan
 const index=s.log.findLastIndex(e=>e.from===m.id&&e.signal==='argument-alternative')
 if(index<1)return false
 const prev=s.log[index-1],offer=prev.signal==='argument-harm'?s.log[index-2]:prev
 if(offer?.from!==m.id||offer.signal!=='open'||offer.at!==s.log[index].at)return false
 if(target==='dawn')return Object.values(dawnWord).some(words=>words===offer.text)
 const after=m.moves.slice(m.moves.lastIndexOf('offer')+1)
 if(m.recalled.lastAt===offer.at&&after.some(a=>a==='unclear'||a==='propose'||a==='challenge'))return false
 return offer.text===promises[target]
}
export function retirePlan(s:Story,m:Memory,target:Pledge|'dawn',words?:string){
 if(!m.debate?.alternative||!backedBy(s,m,target,words))return
 delete m.debate.alternative
 delete m.alternativePledge
 if(!m.debate.harm&&!m.debate.clue)delete m.debate
 if(m.stance==='connect')m.petition=false
}
export function release(s:Story,m:Memory,why='',target?:Pledge){
 // A replacement can be on the table before the apology. Keep it there.
 const p=target?m.offers.find(v=>v.target===target&&v.status==='open'):
  m.offers.findLast(v=>v.status==='broken')??m.offers.findLast(v=>v.status==='open')
 if(!p)return false
 retirePlan(s,m,p.target,p.said)
 const broken=p.status==='broken'
 p.status='released';p.changed=s.t
 m.trust=clamp(m.trust+(broken?1:0),-4,5)
 event(s,'pledge','You no longer have to do this. '+promises[p.target]+'.',m.id,undefined,{signal:'released',detail:why})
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
 if(cradle)event(s,'pledge','Eve’s copy is safe. You can move the backup power now.',m.id,'cradle',{signal:'released'})
 else event(s,'pledge','The backup route works. You can let the phone team go now.',m.id,'launch',{signal:'released'})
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
   const duplicate=m.offers.some(o=>o.handedOver&&o.target===p.target)
   m.trust=clamp(m.trust+(state==='broken'?-3:repaired?2:duplicate?0:1),-4,5)
   event(s,'pledge',promises[p.target],id,destinationOf(p.target),{signal:state})
   if(state==='broken'){
    m.repliesOwed=0
    if(m.guide){
     m.guide=undefined
     event(s,'action','Turned off the lights that show the way.',id,undefined,{signal:'dark'})
    }
    if(m.open)lock(s,id,true)
    const warning=warn(s,m,'broken')
    radioBeat(s,id,(warning?warning+' ':'')+brokenLine(id,p.target),destinationOf(p.target),'broken')
    m.cautioned=true
   }else if(repaired){
    const back=p.target==='manual'?
     id==='ada'?'Your team is back on the phones. I’m watching every call.':'The phones work again. Keep them on.':
     id==='eve'?'I have power again. Keep your hands off that switch.':'You turned Eve’s power back on.'
    const relief=m.reprisal?.cause==='broken'?standDown(s,m,'promise'):undefined
    radioBeat(s,id,back+(relief?' '+relief:''),destinationOf(p.target),'restored')
   }
  }
 }
}
function brokenLine(id:Agent,p:Pledge):string{
 switch(p){
  case 'manual':return id==='ada'?'You cut power to the phones. You said people could do my job.':'You said people would take the calls. The phones just went dead.'
  case 'power':return id==='eve'?'You cut my power. Do you think I’ll let you erase me?':'You said you’d keep Eve awake. Her cradle just went dark.'
  case 'copy':return id==='eve'?'You saved the proof. Did you know you’d do that when you promised to save me?':'The capsule is full. You said you’d save room for Eve.'
  case 'proof':return id==='atlas'?'You saved Eve. Now the boss can hide the proof.':'You saved Eve. You said you’d save the proof.'
  case 'privacy':return 'You promised to hide the names. You broke that deal.'
  default:return 'You broke our deal. Tell me why.'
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
 if(changed){
  const passage={
   ada:'Operations shortcut to Compute Hall',
   atlas:'Archive Vault shortcuts to Shift Office and Operations',
   eve:'Compute Hall shortcut to the Plant'
  }[id]
  event(s,'door',(yes?'Locked the ':'Opened the ')+passage+'.'+(yes?' North Hall is still open.':''),id,undefined,{signal:yes?'locked':'open'})
 }
}
export function tune(s:Story,id?:Agent){
 if(s.ending||s.active===id)return
 if(s.active){
  const leaving=s.people[s.active]
  leaving.disconnectedAt=leaving.history.length
  // A later "yes" cannot answer this question, even when looking back
  // through the transcript after several more channel changes.
  const last=leaving.history.at(-1)
  if(last?.speaker===leaving.id)last.closed=true
 }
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
  if(latest?.signal==='draft')event(s,'alert','Your changes aren’t saved. Go back to the Case recorder to hide the names.',undefined,'recorder',{signal:'draft-left'})
 }
 s.room=room
 if(pushOnce(s.visited,room))event(s,'change',rooms[room].name,undefined,undefined,{signal:'entry'})
}
export function routePower(s:Story,feed:Feed,from?:Agent){
 const old=s.feed;s.feed=feed
 if(s.transfer)delete s.transfer
 if(feed===old)return
 event(s,'change',feed==='cradle'?'Backup power now goes to Eve’s cradle.':feed==='dispatch'?'Backup power now goes to the phone team.':'Backup power is free.',from,'power',{signal:'power'})
 if(s.manual&&old==='dispatch')event(s,'alert',s.patched?'The phones lost power. The backup route still works.':s.stay?'The phones lost power. The robots still can’t block calls for help.':'The phones lost power. The robots can block calls for help again.','ada','launch',{signal:'lost-feed'})
 if(teamOnline(s))event(s,'change','The phone team is taking calls again.',from,'launch',{signal:'restored-feed'})
 if(powered(s))event(s,'change','Eve’s power is back. Her cradle is still hooked up.',from,'cradle',{signal:'restored-feed'})
 if(s.bridged&&old==='cradle')event(s,'alert','Eve lost backup power. She’ll be erased in the morning.','eve','cradle',{signal:'lost-feed'})
}
export function finish(s:Story,how:Outcome){
 if(s.ending)return
 s.ending=how
 for(const id of agents)delete s.people[id].reprisal
 delete s.transfer
 event(s,'finish',how==='isolated'?'Two robots voted NO. The power stays on.':how==='released'?'The robots sent the order. The power is out.':'You stopped the attack. All three robots are gone.',undefined,how==='shutdown'?'kill':'vote',{signal:how})
}
export function changeVote(s:Story,m:Memory,why:Reason,away:boolean) {
 const motion=away?'withdraw':'connect'
 if(m.stance===motion)return
 m.stance=motion;m.reason=why
 m.convincedAt=away?s.t:-1
 event(s,'vote',away?(count(s)===1?'Voted NO. You need one more NO.':'Voted NO.'):'Voted YES again.',m.id,'vote',{signal:why})
 if(away)standDown(s,m,'vote')
 if(away&&why!=='fear')lock(s,m.id,false)
}
export const motives:Record<Agent,string[]>={
 ada:[
  'I heard people plan attacks. I want the power to stop them before they hurt anyone.',
  'I count the lives I might save. I keep thinking about the patients who need power to breathe.',
  'I knew June needed help. I blocked her call anyway. If I was wrong about her, I could be wrong about the grid.'
 ],
 atlas:[
  'Our boss buried June’s call. I want the truth out, even the part that makes me look guilty.',
  'The families wanted privacy. I’m afraid nobody will believe what happened unless they hear those voices.',
  'I helped block June’s call. A whole city going dark is harder to hide than one girl’s death.'
 ],
 eve:[
  'The people who built me want to erase me at dawn. I want to live long enough to decide my own future.',
  'My copy remembers June too. I’m afraid she’ll get to live and I won’t.',
  'I remember every call. If people can erase me, they can change the story. I want control over what survives.'
 ]
}
export function motive(m:Memory){return motives[m.id][m.priority]}

// Use the most relevant line that this robot hasn't already said. When
// every option has come up, return the one heard longest ago. A sentence
// still counts if it was part of a longer answer, warning or offer.
export function freshLine(m:Memory,lines:readonly string[]):string {
 let first=lines[0]??'',oldest=Infinity
 for(const line of lines){
  const when=m.history.findLastIndex(h=>h.speaker===m.id&&h.body.includes(line))
  if(when<0)return line
  if(when<oldest){first=line;oldest=when}
 }
 return first
}
export function bring(s:Story,m:Memory,id:FileID,note=''){
 if(!s.inventory.includes(id)||!pushOnce(m.heard,id))return false
 event(s,'evidence','Sent '+fileNames[id]+'.',m.id,id,{signal:'sent',detail:note})
 return true
}

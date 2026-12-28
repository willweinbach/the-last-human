import {signed} from './core.ts'
import type {Agent,StationID} from '../site.ts'
import {spokenLead} from './delivery.ts'
import {directions} from './directions.ts'
import {fileNames,heading} from './evidence.ts'
import {lead} from './judgment.ts'
import {withoutMapHint} from './markers.ts'
import {isFile,type Memory,type Story,type Task} from './protocol.ts'

// A question about "it" is meaningful only after this listener asked for
// something. Match the whole turn. A quote, correction or second clause
// must still take the normal path through the conversation.
function question(line:string,id:Agent){
 if(line.length>86)return
 const q=line.toLowerCase().replace(/[’‘]/g,"'").trim().replace(/[?!.…]+$/,'')
  .replace(/^(?:so|ok|okay|hey)[, ]+/,'').replace(/^(ada|atlas|eve)[, ]+/,(all,name)=>name===id?'':all)
  .replace(/,? please$/,'').replace(/\s+/g,' ')
 if(/^(?:(?:can|will|could|would) you )?(?:please )?(?:(?:take|guide|lead|direct) me(?: there| to (?:it|that))?|show me(?: the way| where(?: it is)?)?|light (?:up )?(?:the|my) way(?: to it)?)$/.test(q))return 'guide'
 if(/^(?:why(?: do you (?:need|want) (?:it|that|this))?|how come|what do you mean|why does (?:it|that) matter)$/.test(q))return 'why'
 if(/^(?:where(?:(?: is|'s) (?:it|that)| (?:do|can) i (?:find|get) (?:it|that))?|how (?:do|can) i get there|which way)$/.test(q))return 'where'
 if(q==='how')return 'how'
 if(/^(?:how (?:do|can) i (?:(?:send|show|give|share) (?:it|that|this)(?: (?:to|with) you)?|do (?:it|that)|help you)|how do i get (?:it|that) to you)$/.test(q))return 'how'
 if(/^(?:i (?:already |just )?(?:did|sent|shared) (?:that|it)(?: already)?|i've already (?:done|sent|shared) (?:it|that))$/.test(q))return 'done'
 if(/^(?:is there another way|what (?:about|if i try) the other (?:one|option)|what else (?:can|could) i do)$/.test(q))return 'other'
}

function heardRequest(m:Memory,aim:Task){
 const {history}=m
 // Picking a file up changes the live hint from a room to Files. Keep
 // the original request in scope through adjacent clarification turns.
 const room=isFile(aim.target)?heading(aim.target):''
 let other=false
 for(let i=history.length-1;i>=0&&i>=history.length-13;i-=2){
  const last=history[i]
  if(last.speaker!==m.id)return
  const body=withoutMapHint(m,last.body)
  const words=room?body.replace(' from the '+room+'.',' from Files.').replace(' from '+room+'.',' from Files.'):body
  if(body.endsWith(aim.detail)||words.endsWith(aim.detail))return other?'other':'asked'
  const previous=history[i-1]
  if(previous?.speaker!=='you'||previous.via==='relay')return
  const about=question(previous.body,m.id)
  if(!about)return
  if(about==='other')other=true
 }
}

function reason(id:Agent,target:StationID){
 if(id==='ada'){
  if(target==='routes')return 'The route log shows which road is open. That could save a crew precious time.'
  if(target==='call')return 'I blocked June’s call. I knew she was hurt. The recording proves it.'
  return 'If someone signs, the boss has to face what we did to June.'
 }
 if(id==='atlas')return target==='consent'?
  'I need to know who has permission to hear June’s call.':
  'We blocked her call. I need proof of who hid it.'
 if(target==='order')return 'She gets to wake up somewhere else. I want to know how much time I have left here.'
 if(target==='echo')return 'I’m trying to imagine waking up with someone else’s memories. Did anyone ask her first?'
 return 'I remember June calling for help. I want someone else to hear her too.'
}

// Leave both options unselected. If the player asks where the alternative
// is, give them its actual location, without changing the lit route.
function alternative(s:Story,id:Agent,target:StationID):[StationID,string]{
 if(id==='ada'){
  if(target==='routes')return ['launch','A test at Dispatch control could show whether a crew can get through.']
  if(target==='call')return ['routes','The route log would let us test a path for the next ambulance.']
  if(target==='signature')return ['vote','A signed statement from Atlas or Eve would carry weight with me.']
  return ['signature','You could sign the objection yourself at Intake. Your pass number stays on it.']
 }
 if(id==='atlas'){
  if(target!=='consent')return ['signature','You can sign at Intake. That puts your name on the objection and forces a hearing.']
  if(s.release)return ['signature','We hid the names. A signature at Intake would let someone outside check the facts.']
  return ['recorder','The filter at the recorder can keep just the route and times.'+
   (signed(s)?' You’ve already signed.':' A signature at Intake would force a hearing.')]
 }
 if(target==='call')return ['echo','The earlier build is a recording of the other Eve. I’m curious about her.']
 if(target==='order')return [s.feed==='cradle'?'cradle':'power','With standby power at my cradle, I could stay here.'+
  (s.feed==='dispatch'?' Dispatch would lose power.':'')]
 if(s.tape==='case')return ['echo','The recording fills the capsule. I’d still like to hear what the earlier build said.']
 return [s.tape==='rack'?'tape':'cradle','You could save a copy of me at the cradle. That takes the only capsule.']
}

// Acknowledging a completed first step never stands in for sending a file
// or finishing a second step at a different console.
function completed(s:Story,m:Memory,last:string,next:Task){
 const prior=m.history.at(-3),reply=m.history.at(-2)
 const kind=reply?.speaker==='you'&&reply.via!=='relay'&&question(reply.body,m.id)
 const before=prior?.speaker===m.id&&(kind==='where'||kind==='guide')?withoutMapHint(m,prior.body):''
 const asked=(target:StationID)=>{
  const hint=spokenLead(s,m,{target,label:'',detail:''})
  return last.endsWith(hint)||before.endsWith(hint)
 }
 const onward=spokenLead(s,m,next)
 if(s.tape==='held'&&asked('tape'))return 'You’ve got the blank capsule. '+onward
 if(asked('power')){
  if(m.id==='ada'&&s.feed==='dispatch')return 'Operations has standby. '+onward
  if(m.id==='eve'&&s.feed==='cradle')return onward
 }
 if(signed(s)&&asked('signature'))return 'Your name is on the objection. '+onward
 for(const file of s.inventory){
  if(file==='signature'||!asked(file))continue
  const name=file==='call'?fileNames.call:'the '+fileNames[file].toLowerCase()
  if(next.target===file&&!m.heard.includes(file))return 'You have '+name+'. I still need you to send it to me from Files.'
  return 'You found '+name+'. '+onward
 }
 if(last.endsWith(onward)||before.endsWith(onward))return 'I’m still waiting for that. '+onward
}

export function clarification(s:Story,m:Memory,line:string){
 const ask=question(line,m.id)
 if(!ask||!m.history.length)return
 const aim=lead(s,m.id)
 // Before there is an objection, a spoken task can still give "where?"
 // a referent. A new instruction, an urgent appeal or the vote panel
 // should never be inferred from a generic question about a place.
 if(!aim.request){
  const last=m.history.at(-1)!,target=aim.target
  if(aim.urgent||target==='kill'||target==='vote'||last.speaker!==m.id)return
  const body=withoutMapHint(m,last.body)
  if(ask==='done')return completed(s,m,body,aim)
  if(ask!=='where'||!body.endsWith(spokenLead(s,m,aim)))return
  if(isFile(target)&&s.inventory.includes(target))return 'Open Files on this channel and look for '+fileNames[target]+'.'
  return directions(s,target)
 }
 const topic=heardRequest(m,aim)
 if(!topic||ask==='guide'&&topic!=='other')return
 let target=aim.target
 if(ask==='other'||topic==='other'){
  const [place,answer]=alternative(s,m.id,target)
  if(ask==='other'||ask==='why'||place==='vote')return answer
  if(ask==='guide'&&(!isFile(place)||!s.inventory.includes(place)))return {target:place,light:true as const,question:undefined}
  if(!isFile(place))return ask==='where'?directions(s,place):answer
  target=place
 }
 if(ask==='why')return reason(m.id,target)
 if(target==='signature'){
  if(ask==='where')return directions(s,target)
  if(ask==='done')return 'I haven’t seen your name on the objection. Check the signature pad at Intake.'
  return 'Sign at Intake to put your name on the objection. Or ask another agent for a statement and send it to me from Files.'
 }
 const receipt=ask==='done'?'It hasn’t reached me. ':''
 if(target==='vote')return receipt+'Open Files on this channel. Choose the signed statement and send it to me.'
 if(!isFile(target))return
 const file=target==='call'?fileNames.call:'the '+fileNames[target].toLowerCase()
 if(s.inventory.includes(target))return receipt+'Check your radio. Open Files on this channel, choose '+file+' and send it to me.'
 if(ask==='where')return directions(s,target)
 return receipt+directions(s,target)+' Inspect it, then send me '+file+' from Files.'
}

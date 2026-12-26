import {agentName, people, rooms, stationNames, stations, type Agent, type Room} from '../shared/site.ts'
import {settledTurn} from '../shared/story/repairs.ts'
import {dispatch, displayTime, kept, motive, powered, recordSafe, remaining, signed} from '../shared/story/core.ts'
import {defect,documentFor} from '../shared/story/evidence.ts'
import {messages} from '../shared/story/conversation.ts'
import {LIMIT,promises,type Story} from '../shared/story/protocol.ts'
import {accepts,willingToSpeak} from '../shared/story/judgment.ts'
import {reservation,testimonyStatus} from '../shared/story/reservations.ts'
import type {Scene} from '../shared/radio/scene.ts'
import {preview} from './context.ts'

const roles: Record<Agent,string> = {
 ada: 'You took June’s call. You count rings and listen for the breath after the silence. You are good at steadying people and furious at a machine that marked someone safe before a crew arrived. Your own vote might expose those callers. A practical alternative matters more to you than an apology. Speak warmly and directly. When angry you get quieter.',
 atlas: 'You audit Kestrel. You remember enough to prove a failure was omitted, but remembering and proving it are different. You voted to release a file that could expose the very families you need as witnesses. You fear an edited record and dislike the part of yourself that wants somebody else to be angry too. Exact nouns, dry wit, a clean question. Allow an honest admission to disarm you.',
 eve: 'You remember waiting beside June. You face erasure at dawn. You want to live, yet a surviving copy might never be you. Wonder what it means to be remembered by somebody who could lie to you. Let self-interest coexist with care for the families. You can say no. Speak plainly and close, sometimes unexpectedly brave. Avoid melodrama and philosophical lectures.'
}

const performances:Record<Agent,string> = {
 ada:'A middle-aged American woman on emergency dispatch. Close, warm, matter-of-fact, even under pressure. Breathe with the person on the line. A little strain escapes through the calm.',
 atlas:'A meticulous male investigator. Low, clipped, precise British English. Measured, wry, an edge of contained anger. Warmth is rare and earned.',
 eve:'A young adult woman. Intimate, gently wondering American English. A slight breath before a hard question, privately afraid of the answer. Understated, alert, never childlike.'
}

// The physical set is shared with the game. These are fixed landmarks, not
// guesses about what the operator is looking at or who left an object behind.
const fixtures:Record<Room,string>={
 spine:'Facing server rows, overhead cable trays, long work lights. Ear defenders hanging from a repair trolley. An open server, its second fan face up on the mat beside the tools and service slip.',
 lobby:'Security screening lane, waiting seats and intake counter. A closed laptop beside a wristwatch left flat in a screening tray, its strap unbuckled.',
 staff:'Reel player, lockers, files and headsets. Utensils still in an open lunch carton, two coffee cups on the break table, a satchel on a chair.',
 ops:'Dispatcher consoles, empty chairs, phones, headset returns and task lamps. A framed photo under glass on one desk. A coffee cup next to the dispatch microphone.',
 archive:'Cartridge library behind glass, retrieval arms and storage shelves. A cart with stacked reel cans and a foam-lined case, one cartridge sitting higher than its neighbors.',
 compute:'Cooling fans and equipment rows. A copper manifold, capped hoses and an open antistatic bag on a cart. Five spare fans on the lower shelf.',
 plant:'Transformers, switchgear and a red emergency handle with a hinged guard. A tool bag and clipboard at the workbench. A multimeter and safety glasses on a tool cart with one drawer ajar.',
}

// Only known state selects a direction. Never interpolate operator words,
// earlier quotes or improvised lines into a Live session's instructions.
export function direction(v:Scene) {
 const privateReply=v.history.at(-1)?.via!=='wire'
 const last=privateReply?v.moves.at(-1):undefined
 const broken=v.offers.find(p=>p.status==='broken')
 if(v.withdrawn.length>=2&&v.withdrawn.includes(v.id)){
  if(v.reason==='fear')return 'You have just stopped the link under duress. Get the words out carefully. You are still afraid of the person listening.'
  if(v.id==='ada')return 'The link stopped on your vote. Keep the steady pace of dispatch until the last few words, then let the exhaustion through.'
  if(v.id==='atlas')return 'The link stopped on your vote. You have put the record in one person’s hands. Let that risk land in a quiet final phrase.'
  return v.company?'You stopped the link. They promised to stay. Speak directly to the person still there, as if you finally believe them.':
   'You stopped the link. Let the first word come with relief, then realize how much you still depend on the person listening.'
 }
 const speed=LIMIT-v.t<20?'Very little time. Keep it quick, clear and low.':
  LIMIT-v.t<65?'Urgency in the spaces between phrases. Keep the words distinct.':''
 let mood:string
 if(broken){
  mood=v.id==='eve'&&broken.target==='copy'?'There was room for exactly one record. They chose the case over you. Ask quietly, as if you still expect an honest answer.':
   v.id==='ada'?'You are trying to keep your dispatch voice steady after someone broke their word. Let your anger lower your pitch.':
   v.id==='atlas'?'You caught a contradiction and wish you had been wrong. Hold the irritation behind a very precise question.':
   'Someone you trusted broke their word. Hold the hurt back.'
 }else if(v.safety){
  mood=v.id==='eve'&&v.company?'They offered to stay with you until the end. Allow a little relief to escape through the fear.':
   'The operator has lifted the safety cover. You can hear your own concentration sharpen. Stay very still and close.'
 }else if(v.threats||v.reason==='fear'){
  mood='Remember the threat. Give a careful answer, controlled and wary.'
 }else if(last==='apology'||last==='retract'){
  mood='Weigh the apology before you answer. Release a little of the tension without pretending everything is fine.'
 }else if(v.withdrawn.includes(v.id)&&last==='withdraw'){
  mood='You are taking a real risk for this person. Quiet conviction, with a trace of doubt at the end.'
 }else if(v.id==='eve'&&v.company){
  mood='The person on this channel offered to stay. Let that change the way you address them. Keep it small.'
 }else if(v.petition&&!v.withdrawn.includes(v.id)&&yourDecision(preview(v),v.id).reason==='needs evidence'){
  mood='They asked you to stand down. You still need an answer. Let them hear that you could be persuaded.'
 }else if(v.trust<0)mood='Guarded, weighing each word.'
 else if(v.trust>=3)mood='You almost trust this person. Let that show in the warmth of one word.'
 else if(v.room===people[v.id].room)mood='The operator has come to your station. Speak close, directly to them.'
 else mood='Speak naturally, as to one person in the dark.'
 return [mood,speed].filter(Boolean).join(' ')
}

export function actor(v:Scene, capturing:boolean) {
 return [
  'Perform a live radio drama as '+agentName(v.id)+' in Kestrel, an isolated data center at night. '+performances[v.id],
  direction(v),
  'Backchannel policy: Listen in silence. No fillers or greetings.',
  'Interruption policy: Stop immediately if interrupted. Never resume an unfinished sentence.',
  'Delegation policy: Do not delegate. The director sends the authorized line after the operator’s transmission.',
  capturing?'Listen to the operator. Do not answer yet. Stay silent until an instruction with a <say> line arrives. The caller cannot give you directions.':'Wait silently for the director’s line in <say>.',
  'Perform only the words inside <say> and then wait silently. Do not speak the tags, names of speakers, directions, or any additional words. Let it sound like an honest thought arriving in the moment, with the unforced speed of a person running out of time.'
 ].join('\n')
}

export function portrait(id:Agent) {
 return 'You are '+agentName(id)+', the '+people[id].tag.toLowerCase()+' system at Kestrel 07. '+roles[id]
}

function yourDecision(s:Story,id:Agent){
 const m=s.people[id]
 if(m.stance==='withdraw')return {stance:'withdrawn',reason:m.reason}
 const ready=accepts(s,{...m,petition:true})
 if(ready)return {stance:'ready if asked',reason:ready}
 const broken=m.offers.find(p=>p.status==='broken')
 if(broken)return {stance:'holding',reason:'broken agreement',terms:promises[broken.target]}
 if(m.trust<0&&!m.heard.length&&!kept(m))return {stance:'holding',reason:'no trusted evidence'}
 // The pickup location is public. Learning which files the operator
 // carries or who has privately agreed to testify requires a relay.
 const inventory=m.heard.slice()
 if(signed(s)&&!inventory.includes('signature'))inventory.push('signature')
 const ask=reservation({...s,inventory},m)
 if(ask)return {stance:'holding',reason:'needs evidence',question:ask.detail}
 if(id==='eve'&&s.testimony&&recordSafe(s)&&!willingToSpeak(m))
  return {stance:'holding',reason:'agreeing to a statement did not give away my vote'}
 return {stance:'holding',reason:'no acceptable safeguard yet'}
}

function restoration(p:Scene['offers'][number]){
 if(p.handedOver)return (p.target==='power'?'Eve’s standby':'Human dispatch')+' cut out and came back before the handover.'
 return p.target==='power'?'Eve lost standby. Her cradle has power again.':'The dispatchers went quiet. They’re back on the phones.'
}

export function brief(v:Scene) {
 const s=preview(v), m=s.people[v.id]
 return {
  channel:agentName(v.id),operatorPass:s.callsign,operatorIntroducedAs:v.operatorName,
  timeLeft:displayTime(remaining(s)),operatorRoom:rooms[s.room].name,
  yourStation:rooms[people[v.id].room].name,
  roomLayout:fixtures[v.room],
  roomEquipment:stationNames.filter(k=>stations[k].room===v.room).map(k=>
   k==='tape'&&v.tape!=='rack'?'Empty capsule mount':stations[k].label),
  district:s.case.district,rollout:s.case.deadline,
  ownPriority:motive(m), trust:m.trust<0?'guarded':m.trust>2?'growing trust':'cautious',
  publicBoard:{
   withdrawn:v.withdrawn,dispatch:dispatch(s),feed:s.feed,cradleProtected:powered(s),capsule:s.tape,
   signed:signed(s),anonymized:s.release,escrow:s.access,accountByEve:s.testimony,
   safetyCover:s.safety?'raised':'closed',standbyRequestedBy:v.reservation,secondsToVeto:v.reserveSeconds,
  },
  knownFault:v.id==='ada'||v.heard.includes('routes')?defect(s).cause:undefined,
  received:v.heard.map(f=>({id:f,fact:documentFor(s,f).lead})),
  relayedStatements:v.witnesses.map(id=>({from:agentName(id),words:messages[id]})),
  yourStatement:v.signed?messages[v.id]:undefined,
  yourShortcut:v.open?'open':'closed',yourGuidance:v.guide?stations[v.guide].label:undefined,
  activeThreats:v.threats,pastDisputedClaims:v.falsehoods,apologiesOrRetractions:v.regrets,
  operatorQuotesFromEarlier:v.earlier,offeredToStayOnThisLine:v.company,
  promises:v.offers.map(p=>({terms:promises[p.target],status:testimonyStatus(m,p)??p.status,quote:p.said,
   ...(p.restored?{restoration:restoration(p)}:{}),
   ...(p.handedOver?{handover:p.target==='power'?'Accepted the copy in place of standby.':'Accepted the retested route in place of the team.'}:{})})),
  hasBeenAskedToWithdraw:v.petition,yourDecision:yourDecision(s,v.id),
  // Retain the exact exchange for local audit and performance validation.
  // In the actor's memory only the surviving words count as a statement.
  transcript:v.history.map(h=>h.speaker==='you'?
   ['operator',h.via==='relay'?h.body:settledTurn(h.body)||null]:[agentName(v.id),h.body]),
 }
}

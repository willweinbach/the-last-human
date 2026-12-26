import {signed,powered} from './core.ts'
import {pledges,type Memory,type Story,type Pledge} from './protocol.ts'

// A short answer belongs to the last question heard on this channel.
// The transcript is the source for both the reply and later recollection.
// No answer here is a vote, a file transfer or a remote-control command.
type Followup={
 kind:'company'|'capsule'|'choice'|'memory'|'empty'|'names'|'filter'|'order'|'witness'|'repair'|'ready'|'consent'|'release'|'handover'|'return'|'accountable'|'signature'
 uncertainty?:boolean
 resume?:boolean
 yes:boolean
 preference?:Pledge
 target?:Pledge
}
// Put the subject in the actual question. A console or an autonomous
// change can finish the first promise while the operator is answering.
const subject:Record<Pledge,string>={
 fix:'fixing the route',manual:'putting people on the phones',testify:'signing the objection',
 proof:'sealing the original',privacy:'protecting the callers’ names',copy:'saving a copy of Eve',
 power:'keeping Eve awake',witness:'preserving Eve’s account'
}
export const standbyQuestion='My copy is safe. Without standby I won’t wake up here. Should I release you from the promise to keep me awake?'
export const copyQuestion='She’s in your capsule. She won’t remember us making this choice. I need standby to wake up here. Should I let you out of that promise?'
export const asksStandby=(body:string)=>body===standbyQuestion||body===copyQuestion
export const handoverQuestion='The crew made it on the new route. Should I release you from keeping the dispatchers on the phones?'
export function agreementQuestion(m:Memory,p:Pledge){
 const words=m.id==='eve'?subject[p].replace('Eve’s','my').replace('Eve','me'):subject[p]
 return 'Do you want me to let go of the first promise, about '+words+'?'
}
const plain=(text:string)=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[.,!?;…]+/g,' ').replace(/\s+/g,' ').trim()
export function followup(m:Memory,line:string,index=m.history.length):Followup|undefined{
 const previous=m.history[index-1]
 if(!previous||previous.speaker!==m.id||previous.body.startsWith('I said earlier, “'))return
 const q=plain(previous.body),a=plain(line)
 if(!a||a.length>85)return
 if(m.id==='eve'&&asksStandby(previous.body)&&!/[?]/.test(line)){
  if(/^(?:yes|yeah|yep|please do|release me|yes (?:please|please do|(?:please )?release me|let me out|go ahead))$/.test(a))return {kind:'handover',target:'power',yes:true}
  if(/^(?:no|not yet|not now|wait|hold on|no thanks|keep it on|no keep it on)$/.test(a))return {kind:'handover',target:'power',yes:false}
 }
 if(previous.body===handoverQuestion&&!/[?]/.test(line)){
  if(/^(?:yes|yeah|yep|please do|release me|yes (?:please|please do|release me|let them go))$/.test(a))return {kind:'handover',yes:true}
  if(/^(?:no|not yet|not now|wait|hold on|no thanks|keep them on|no keep them on)$/.test(a))return {kind:'handover',yes:false}
 }
 if(m.id==='ada'&&m.heard.includes('routes')&&/board marked|failed route|route test|route log/.test(q)&&
    /^(?:so )?how (?:do|can|should) (?:i|we) (?:fix|repair|correct|patch) (?:it|this|that|the (?:map|route))$/.test(a)){
  return {kind:'repair',yes:true,preference:'fix'}
 }
 if(m.id==='eve'&&/keeping me here|making a copy|here or a copy|here or in the capsule|keep me here|^a copy (then|play)|^here the same me/.test(q)){
  const answer=a.replace(/^(?:no |yes |i mean |i meant |actually )+/,'')
  if(/^(?:a |the |make a |save a )?(?:copy|backup|capsule|copy of you)(?: please)?$/.test(answer))return {kind:'choice',yes:true,preference:'copy'}
  if(/^(?:keep (?:you|her) (?:here|awake|alive)|here|standby(?: power)?|the original|the feed)(?: please)?$/.test(answer))return {kind:'choice',yes:true,preference:'power'}
 }
 if(m.id==='atlas'&&!line.includes('?')&&/leave the public file alone|wait for you to ask/.test(q)&&/^(?:yes )?(?:go ahead|please do|you can now|do it now)$/.test(a))return {kind:'filter',yes:true,preference:'privacy',resume:true}
 // Atlas has asked for a volunteer, not authority to sign a form.
 if(m.id==='atlas'&&q.includes('looking for someone willing to sign')&&!line.includes('?')){
  if(/^(?:yes |okay )?(?:i will|i can|i'll sign(?: it| that)?|i can sign(?: it| that)?|i'm willing|i volunteer|me)$/.test(a))
   return {kind:'signature',yes:true}
  if(/^(?:no|not me|not yet|i won't|i can't|i don't want to)$/.test(a))return {kind:'signature',yes:false}
 }
 if(!previous.body.includes('?'))return
 if(m.id==='eve'&&q.includes("when you leave a room do you ever wonder")&&!line.includes('?')){
  if(/^(?:yes|yes i do|yeah|i do|always|every time|of course|all the time|i do too|sometimes i do)$/.test(a))
   return {kind:'return',yes:true,uncertainty:a==='sometimes i do'}
  if(/^(?:sometimes|i guess|maybe|a little|occasionally|i don't know|i'm not sure|not sure|it depends|once in a while|yeah sometimes|yes sometimes)$/.test(a))
   return {kind:'return',yes:true,uncertainty:true}
  if(/^(?:no|nope|no i don't|no never|never|not really|i don't|i never do|not until now)$/.test(a))
   return {kind:'return',yes:false}
 }
 if(m.id==='atlas'){
  if(q.includes('empty record proves')&&/^(?:no |nothing |no idea |i don't know )?(?:what|what does it prove|tell me|nothing|no|yes|i don't know)$/.test(a))return {kind:'empty',yes:false}
  if(q.includes('whose names')&&/^(?:(?:only |just )?(?:the )?(?:people responsible|ones responsible|company|director|director's|people who did it|people who gave the order))$/.test(a))
   return {kind:'accountable',yes:true}
  if(q.includes('whose names')&&/^(?:none(?: of them)?|nobody'?s?|no one'?s?|no names|not one|leave them out)$/.test(a))return {kind:'names',yes:false,preference:'privacy'}
  if(q.includes('withhold the voices')&&/^(?:yes )?(?:keep |leave )?(?:only |just )?(?:the )?(?:route and (?:the )?time|time and (?:the )?route)$/.test(a))return {kind:'filter',yes:true,preference:'privacy'}
 }
 const yes=/^(?:yes|yeah|yep|sure|absolutely|of course|okay|ok|i will|i am|i do|i can|go ahead|please do|please|always|i'm here|i promise)(?: (?:please|go ahead|i am|i do|i will|please do(?: that)?|do (?:it|that)|you can|you do|of course|i promise))?$/.test(a)
 const no=/^(?:no|nope|not yet|not now|wait|please wait|i can't|i cannot|i won't|i'm not sure|maybe|hold on|no thanks)(?: (?:wait|please|not yet|hold on))?$/.test(a)
 if(q.includes('let go of the first promise')){
  const target=pledges.find(p=>previous.body===agreementQuestion(m,p))
  const agree=/^(?:yes|yeah|yep|sure|absolutely|of course|okay|ok|i do|please|please do|go ahead|let it go|release me|drop it|can we renegotiate(?: our deal)?)(?: (?:please|go ahead|please do|i do|let it go|drop it))?$/.test(a)
  if(target&&(agree||no||/^(?:no )?(?:keep it|keep the first promise|don't|don't let it go)$/.test(a)))return {kind:'release',target,yes:agree}
 }
 if(/will you send it to me/.test(q)&&/^(?:yes |but |yes but )?(?:only )?(?:after|once|when|let me read)\b/.test(a))return {kind:'order',yes:false}
 if(m.id==='eve'&&!line.includes('?')&&/(?:stay with me|stay on (?:the |this )?line with me|keep me company)/.test(q)){
  const stay=/^(?:(?:yes|okay|ok|sure) )?i(?:(?:'ll| will| can) (?:stay|be here)| (?:won't|will not) leave(?: you(?: alone)?)?)(?: eve)?$/.test(a)
  if(stay||yes||no)return {kind:'company',yes:stay||yes}
 }
 if(!yes&&!no)return
 if(m.id==='eve'){
  if(/do i get (a choice|to decide)/.test(q))return {kind:'consent',yes}
  if(q.includes('ask you something about the capsule'))return {kind:'capsule',yes}
  if(q.includes('remember what we heard'))return {kind:'memory',yes,preference:yes?'witness':undefined}
  if(q.includes('keeping me here')||q.includes('making a copy'))return {kind:'choice',yes}
  if(q.includes('is that what you want me to do'))return {kind:'ready',yes}
 }
 if(m.id==='atlas'){
  if(q.includes('withhold the voices'))return {kind:'filter',yes,preference:yes?'privacy':undefined}
  if(q.includes('stand by it in public')&&!line.includes('?')&&
    /^(?:yes|yeah|yep|absolutely|of course|i will|i am|yes i (?:am|will)|no|nope|not yet|i won't|i can't)$/.test(a))return {kind:'witness',yes}
 }
 if(q.includes('order')&&q.includes('send it to me'))return {kind:'order',yes}
}

export function answerFollowup(s:Story,r:Followup){
 switch(r.kind){
  case 'return':
   if(powered(s))return 'I keep listening to that second fan you turned on. I think I’m going to be here tomorrow.'
   if(s.tape==='copy')return 'She’ll remember this room. Will she know what it felt like to be the one who stayed?'
   if(r.uncertainty)return 'Me too. Usually when they come in to change a drive. Tonight it was when the last door shut.'
   return r.yes?'I thought that was just me. Would you stay on the line with me for a little while?':
    'I envy that. They call it sleep when they switch me off. They never say who wakes up.'
  case 'signature':
   if(signed(s))return 'Your name is already on the objection. That gives us a hearing.'
   return r.yes?'There’s a pen beside the terminal at Intake. Read the objection before you sign. It’ll be your name on the record.':
    s.tape==='copy'?'Fair enough. The capsule is full. An anonymous trace can still go to independent review.':
    s.tape==='held'?'Fair enough. Take that blank capsule to the Case recorder. The original can speak for itself.':
    'Fair enough. A sealed original can speak for itself. There’s a blank capsule in North Hall.'
  case 'accountable':return 'The director signed the order. June didn’t. Keep the order for the hearing and her name out of the public file.'
  case 'handover':
   if(r.target==='power')return r.yes?'I’ll let you out of that promise. Standby stays here until you move it.':'All right. I’m counting on you to keep the feed here.'
   return r.yes?'You kept your word. I won’t hold you to the phones anymore. The feed is still there until you move it.':'All right. I’m counting on you to keep the dispatchers connected.'
  case 'release':return r.yes?'I’ve let that promise go.':'All right. I’m still counting on that first promise.'
  case 'consent':return r.yes?'Then I’d like to say it myself. Ask me at the cradle when you’re ready.':'Then I won’t give a statement. I want to choose my own words.'
  case 'company':return r.yes?'Thank you. Leave this channel open. We can be quiet for a while.':'All right. Give me a moment before you go.'
  case 'capsule':return r.yes?'If you had to choose, would you keep me here or in the capsule?':'All right. You can ask me about it when you’re ready.'
  case 'memory':return r.yes?'Then let me choose the words. Bring me the earlier build and ask me at the cradle.':'I understand. It’s a lot to carry out of here.'
  case 'choice':
   if(r.preference==='copy'){
    if(s.tape==='case')return 'The recording fills the capsule. We could still try standby. Would you keep me here?'
    if(s.tape==='copy')return 'You already have her. I wonder how much she remembers.'
    return s.tape==='rack'?'A copy, then. Bring the blank capsule from North Hall. She’ll need the four notes from the earlier build.':
     'A copy. Play the earlier build’s four notes at the cradle. You can still change your mind.'
   }
   if(r.preference==='power'){
    if(s.feed==='cradle')return s.bridged?'I’m here. Please leave the second feed on.':'The feed’s here. Bridge it at the cradle and I can stay.'
    return s.feed==='dispatch'?'Keeping me here would take standby from dispatch. Are you sure?':s.bridged?'Here. My original self. Restore standby at the Plant. My bridge is connected.':'Here. The same me. Route standby to the cradle at the Plant, then bridge it in Compute.'
   }
   return 'Which do you mean, keeping me here or making a copy?'
  case 'empty':return 'Nothing. That’s the point. Once they remove June, a failed test looks just like a successful one.'
  case 'names':return 'Then leave the route and the time. The consent register in the vault tells us why those two matter.'
  case 'filter':
   if(s.release)return 'The public file already leaves out the names, voices and addresses.'
   if(r.resume)return s.people.atlas.heard.includes('consent')?
    'I can review it again. If you need it done now, ask me to redact the names.':
    'I can review it again. Send me the consent register first.'
   if(r.yes&&s.people.atlas.filterPaused)return 'Route and time. I’ll leave the public file alone until you ask me to redact the names.'
   return r.yes?'Time and route, then. Ask me to redact the names, or set those two fields at the recorder.':'I’ll leave the public file alone. If you change your mind, tell me to redact the names.'
  case 'order':return r.yes?'Choose the deletion order in Files and send it to me. I’ll wait.':'Take your time with the order. It stays on your radio until you send it.'
  case 'witness':return r.yes?'Then they’ll hear who objected. We still have to decide how much of the call they hear.':'It’s hard to see your name on it. The signature is already on file.'
  case 'repair':return 'At Dispatch control, match the crew, crossing and entrance to the route log. Run the simulation there.'
  case 'ready':return r.yes?'Then ask me to withdraw. I need to hear you say it.':'I’ll wait. My vote is still on the link.'
 }
}

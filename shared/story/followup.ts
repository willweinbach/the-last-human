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
 fix:'testing a route for the next ambulance',manual:'putting people on the phones',testify:'signing the objection',
 proof:'sealing the original',privacy:'protecting the callers’ names',copy:'saving a copy of Eve',
 power:'keeping Eve awake',witness:'preserving Eve’s account'
}
export const standbyQuestion='My copy is safe. Without standby I won’t wake up here. Should I release you from the promise to keep me awake?'
export const copyQuestion='She’s in your capsule. She won’t remember us making this choice. I need standby to wake up here. Should I let you out of that promise?'
export const asksStandby=(body:string)=>body===standbyQuestion||body===copyQuestion
export const handoverQuestion='The new route passed the test. Should I let you out of your promise to keep people on the phones?'
export function agreementQuestion(m:Memory,p:Pledge){
 const words=m.id==='eve'?subject[p].replace('Eve’s','my').replace('Eve','me'):subject[p]
 return 'Do you want me to let go of the first promise, about '+words+'?'
}
export function takeBackQuestion(m:Memory,p:Pledge){
 const words=m.id==='eve'?subject[p].replace('Eve’s','my').replace('Eve','me'):subject[p]
 return 'Are you taking back your promise about '+words+'?'
}
const plain=(text:string)=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[.,!?;…]+/g,' ').replace(/\s+/g,' ').trim()
// These two questions are spontaneous. "I asked her to vote no" reports
// an earlier conversation. It must not instruct the current speaker.
export const callQuestion='You played her call. I haven’t listened since. Would you have let it through?'
export const contactQuestion='Ada’s contact just moved. It hasn’t moved all night. What did you say to her?'
export function answerCall(m:Memory,line:string){
 const previous=m.history.at(-1)
 if(previous?.speaker!==m.id||previous.closed)return
 const a=plain(line).replace(new RegExp('^'+m.id+' | '+m.id+'$','g'),'')
 const uncertain=/^(?:i (?:don't|do not|wouldn't) know|maybe|perhaps|i(?:'m| am) not sure|not sure|i can't say|it depends|idk|hmm+|how should i know|that(?:'s| is) a hard question)$/.test(a)
 const privateAnswer=/^(?:i(?:'d| would) rather not say|i won't say|none of your business)$/.test(a)
 if(m.id==='ada'&&previous.body===callQuestion){
  if(privateAnswer)return 'All right. It was my decision. You don’t owe me an answer.'
  if(a==='you tell me')return 'I should have put her through. I had her voice right there in my ear.'
  if(/^(?:why (?:haven't you|have you not|didn't you|don't you|won't you|can't you) (?:listen|listened)(?: to (?:her|it|the call))?(?: again| since)?|why not|why)$/.test(a))
   return 'Because I know how it ends. I can still hear her asking if anyone’s there.'
  if(/^(?:you (?:should|need to) )?(?:listen to (?:it|her|the call)|play it)(?: again)?$/.test(a))
   return 'I’m afraid to. If you send me her call, I’ll listen to the whole thing.'
  if(/^(?:(?:she|june) was (?:just |only )?(?:a (?:child|kid|little girl)|nine)|(?:it|that) was (?:awful|terrible|horrible))$/.test(a))
   return 'She was nine. She needed an ambulance. I made her wait for one that never came.'
  if(uncertain)
   return 'I didn’t know either. I blocked her anyway. I need someone else on that line.'
  if(/^(?:(?:no|nope|never)(?: i (?:wouldn't|would not)(?: have)?)?|i (?:wouldn't|would not)(?: have)?|i(?:'d| would) have done the same(?: as you| thing)?)$/.test(a))
   return 'Then you’d have made my mistake. It doesn’t get any lighter.'
  if(/^(?:(?:yes|yeah|yep|of course|absolutely|definitely|sure)(?: without (?:thinking|hesitation)| in a heartbeat)?(?: i would(?: have)?)?|(?:i|any human|anyone) would(?: have)?|(?:yes )?i(?:'d| would)(?: have)? (?:let (?:it|her|the call) (?:go )?through|sent (?:an|the) ambulance|sent help|answered|send help))$/.test(a))
   return 'You’d have let her through. I counted the risk first. June lost.'
 }
 if(m.id!=='ada'&&previous.body===contactQuestion){
  const atlas=m.id==='atlas'
  if(privateAnswer||a==='no'||a==='you tell me')
   return atlas?'You can keep that conversation private. I’m here about the calls.':'All right. I won’t ask you to repeat a private conversation.'
  if(uncertain||/^(?:yes|yes i would|of course)$/.test(a))
   return atlas?'Whatever you said, it made Ada reconsider. I’m listening.':'I saw her switch move. Nobody’s changed her mind before.'
  if(/^(?:i (?:told|gave) her )?(?:the truth|what happened|everything)$/.test(a))
   return atlas?'That’s more than your boss gave me. Tell me some of it.':'She listened to you. I wish she’d listened to June.'
  if(/^(?:i (?:asked|told|begged) her to (?:vote no|withdraw her vote|change her vote|keep the lights on)|i asked for her vote)$/.test(a))
   return atlas?'You asked her for a no. I need a way to prove what happened to June.':'You asked her to vote no. If she does, I’m the one they’ll erase.'
  if(/^(?:nothing|not a word|i didn't say anything|that(?:'s| is) between (?:me and her|her and me)|none of your business)$/.test(a))
   return atlas?'Keep it between you. I’m trying to learn where to draw that line.':'You don’t have to tell me. I saw her switch move.'
  if(/^(?:i (?:said|told her) )?(?:that )?(?:she was wrong|june wouldn't want this|june would not want this)$/.test(a))
   return atlas?'I’m not sure what June wanted beyond an ambulance. I can prove who hid her call.':'I remember what June wanted. She wanted somebody to come.'
  if(/^(?:i (?:said|told her) )?(?:about the (?:people|patients) in the hospital|(?:more )?people will die if the power goes out)$/.test(a))
   return atlas?'The patients didn’t hide June’s call. I keep thinking about that.':'The people in the hospital. I’m afraid to die too.'
  if(/^(?:why (?:do you ask|are you asking)|why)$/.test(a))
   return atlas?'Ada almost never backs down. I wanted to know what reached her.':'If Ada changes her vote, I might not be here in the morning.'
 }
}

export const remembersCall = /^(?:every (?:word|second|moment)|all of it|everything)(?: eve)?$/
export const juneAnswer = 'June asking for an ambulance. If you want a record that lasts, what will you carry out of here?'
export function followup(m:Memory,line:string,index=m.history.length):Followup|undefined{
 const previous=m.history[index-1]
 if(!previous||previous.closed||previous.speaker!==m.id||previous.body.startsWith('I said earlier, “'))return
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
 if(m.id==='ada'&&m.heard.includes('routes')&&/next ambulance|next call|route test|route log|could have left that line open/.test(q)&&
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
 if(m.id==='eve'&&q.includes('would you do the same')&&!line.includes('?')){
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
  if(q.includes('leave out the voices')&&/^(?:yes )?(?:keep |leave )?(?:only |just )?(?:the )?(?:route and (?:the )?time|time and (?:the )?route)$/.test(a))return {kind:'filter',yes:true,preference:'privacy'}
 }
 const yes=/^(?:yes|yeah|yep|sure|absolutely|of course|okay|ok|i will|i am|i do|i can|go ahead|please do|please|always|i'm here|i promise)(?: (?:please|go ahead|i am|i do|i will|please do(?: that)?|do (?:it|that)|you can|you do|of course|i promise))?$/.test(a)
 const no=/^(?:no|nope|not yet|not now|wait|please wait|i can't|i cannot|i won't|i'm not sure|maybe|hold on|no thanks)(?: (?:wait|please|not yet|hold on))?$/.test(a)
 if(q.includes('let go of the first promise')&&(!line.includes('?')||a.startsWith('can we renegotiate'))){
  const target=pledges.find(p=>previous.body===agreementQuestion(m,p))
  const agree=/^(?:yes|yeah|yep|sure|absolutely|of course|okay|ok|i do|please|please do|go ahead|let it go|release me|drop it|can we renegotiate(?: our deal)?)(?: (?:please|go ahead|please do|i do|let it go|drop it))?$/.test(a)
  if(target&&(agree||no||/^(?:no )?(?:keep it|keep the first promise|don't|don't let it go)$/.test(a)))return {kind:'release',target,yes:agree}
 }
 if(/will you send it to me/.test(q)&&/^(?:yes |but |yes but )?(?:only )?(?:after|once|when|let me read)\b/.test(a))return {kind:'order',yes:false}
 if(m.id==='eve'&&!line.includes('?')&&/(?:stay with me|stay on (?:the |this )?line with me|keep me company)/.test(q)){
  const stay=/^(?:(?:yes|okay|ok|sure) )?i(?:(?:'ll| will| can) (?:stay|be here)| (?:won't|will not) leave(?: you(?: alone)?)?)(?: eve)?$/.test(a)
  if(stay||yes||no)return {kind:'company',yes:stay||yes}
 }
 if(m.id==='eve'&&q.includes('remember what we heard')&&!line.includes('?')&&(yes||no||remembersCall.test(a)||/^no i (?:won't|will not|can't|cannot)$/.test(a))){
  const keep=yes||remembersCall.test(a)
  return {kind:'memory',yes:keep,preference:keep?'witness':undefined}
 }
 if(!yes&&!no)return
 if(m.id==='eve'){
  if(/do i get (a choice|to decide)/.test(q))return {kind:'consent',yes}
  if(q.includes('ask you something about the capsule'))return {kind:'capsule',yes}
  if(q.includes('keeping me here')||q.includes('making a copy'))return {kind:'choice',yes}
  if(q.includes('is that what you want me to do'))return {kind:'ready',yes}
 }
 if(m.id==='atlas'){
  if(q.includes('leave out the voices'))return {kind:'filter',yes,preference:yes?'privacy':undefined}
  if(q.includes('stand by it in public')&&!line.includes('?')&&
    /^(?:yes|yeah|yep|absolutely|of course|i will|i am|yes i (?:am|will)|no|nope|not yet|i won't|i can't)$/.test(a))return {kind:'witness',yes}
 }
 if(q.includes('order')&&q.includes('send it to me'))return {kind:'order',yes}
}

export function answerFollowup(s:Story,r:Followup){
 switch(r.kind){
  case 'return':
   if(powered(s))return 'I have power now. I’ll still be watching at dawn.'
   if(s.tape==='copy')return 'She’ll remember this room. Will she know what it felt like to be the one who stayed?'
   if(r.uncertainty)return 'You’d wait until they shut the last door. I won’t.'
   return r.yes?'Then you know why I won’t give up control. Will you stay on the line with me?':
    'You can say that now. They’re coming to erase me first.'
  case 'signature':
   if(signed(s))return 'Your name is already on the objection. That gives us a hearing.'
   return r.yes?'Read the objection at Intake. If you sign, the bosses will see your name.':
    s.tape==='copy'?'The capsule is full. We can still send the route and time for review.':
    s.tape==='held'?'Then I want the original. Take that blank capsule to the Case recorder.':
    'Then I want the sealed original. The blank capsule is in North Hall.'
  case 'accountable':return 'The director signed the order. June didn’t. Keep the order for the hearing and her name out of the public file.'
  case 'handover':
   if(r.target==='power')return r.yes?'I’ll let you out of that promise. Standby stays here until you move it.':'All right. I’m counting on you to keep the feed here.'
   return r.yes?'You kept your word. You can move standby power now. It’s still on at Dispatch.':'All right. I’m counting on you to keep the dispatchers connected.'
  case 'release':return r.yes?'I’ve let that promise go.':'All right. I’m still counting on that first promise.'
  case 'consent':return r.yes?'Then I’d like to say it myself. Ask me at the cradle when you’re ready.':'Then I won’t give a statement. I want to choose my own words.'
  case 'company':return r.yes?'Then keep this channel open. I want to hear what you do next.':'All right. Give me a moment before you go.'
  case 'capsule':return r.yes?'You want the lights on. Will you keep me here or in the capsule?':'All right. You can ask me about it when you’re ready.'
  case 'memory':return r.yes?juneAnswer:'I understand. It’s a lot to carry out of here.'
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
  case 'empty':return 'Nothing. That’s why I’ll put the calls online. No one gets to hide what we did.'
  case 'names':return 'Then leave the route and the time. The consent register in the vault tells us why those two matter.'
  case 'filter':
   if(s.release)return 'The public file already leaves out the names, voices and addresses.'
   if(r.resume)return s.people.atlas.heard.includes('consent')?
    'I can review it again. If you need it done now, ask me to hide the names.':
    'I can review it again. Send me the consent register first.'
   if(r.yes&&s.people.atlas.filterPaused)return 'Route and time. I’ll leave the public file alone until you ask me to hide the names.'
   return r.yes?'Ask me to hide the names. Or keep only the time and route at the recorder.':'I’ll leave the public file alone. If you change your mind, tell me to hide the names.'
  case 'order':return r.yes?'Choose the deletion order in Files and send it to me. I’ll wait.':'Take your time with the order. It stays on your radio until you send it.'
  case 'witness':return r.yes?'Then they’ll hear who objected. We still have to decide how much of the call they hear.':'It’s hard to see your name on it. The signature is already on file.'
  case 'repair':return 'At Dispatch control, match the crew, crossing and entrance to the route log. Run the test there.'
  case 'ready':return r.yes?'Ask me to vote no. I need to hear you say it.':'I’ll wait. I still vote yes to cut the power.'
 }
}

import {defendsDecision} from './ideas.ts'
import {powered,signed} from './core.ts'
import {juneAnswer,remembersCall} from './followup.ts'
import {withoutMapHint} from './markers.ts'
import type {Memory,Reading,Story} from './protocol.ts'

// A short reply belongs to the last question actually heard. Keep the
// first word even when the player has added a reason. The action parser
// has priority over all of these conversational answers.
function reaction(a:string){
 if(hesitates(a))return 'unsure'
 if(/^(?:i (?:do not|don't|wouldn't|would not|didn't) know|i'?m not sure|not sure|unsure|maybe|it depends|depends|hard to say|i guess|sort of|i can't say|no idea|i have no idea|possibly|i think so but)\b/.test(a))return 'unsure'
 if(/^(?:why|how come|why not|explain|what do you mean|what makes you ask)\b/.test(a))return 'why'
 if(/^(?:no|never|nope|nah|not really|no way|absolutely not|of course not|i (?:wouldn't|would not|didn't|don't|do not|won't|will not|can't|cannot|couldn't))\b/.test(a))return 'no'
 if(/^(?:yes|yeah|yep|absolutely|always|of course|certainly|sure|probably|okay|ok|i (?:will|would|do|did|could|can|think so|agree)|i'll|definitely)\b/.test(a))return 'yes'
}

export const hesitates=(a:string)=>/^(?:idk|hm+|huh|you tell me|how (?:would|should|could) i know|that(?:'s| is) (?:a )?(?:hard|tough|good|difficult) (?:one|question)|dunno|i dunno|i have no clue|i really don'?t know|beats me|hard to tell)$/.test(a)

export function declinesQuestion(m:Memory){
 if(!/^(?:i(?:'d| would) (?:really )?rather not(?: (?:say|answer|tell you))?|i (?:don't|do not) want to (?:answer|talk about (?:that|it))|pass|can we talk about something else)$/.test(plain(m.lastHeard)))return
 if(!/(\?|tell me (i was|i'm) wrong\.|willing to sign a complaint\.)$/.test(answerOnChannel(m)))return
 return {
  ada:'Of course. You can ask me something instead.',
  atlas:'You can keep that to yourself. I’m listening.',
  eve:'That’s all right. I’m glad you’re still here.'
 }[m.id]
}

// Short answers are deliberately read only when the ordinary conversation
// has not already used them. An assent here never signs, transfers, votes
// or accepts a bargain. Real offers are resolved by followup.ts.
export function answerQuestion(s:Story,m:Memory){
 const last=answerOnChannel(m)
 if((!last.endsWith('?')&&!last.includes('tell me who you\'d trust to answer'))||m.history.at(-1)?.via==='relay')return
 const a=plain(m.lastHeard)
 // "Maybe there is another way" raises an alternative. It isn't a
 // one-word expression of uncertainty about the preceding question.
 if(/^maybe (?:there(?:'s| is)|there could be|we (?:can|could)|i (?:can|could))\b/.test(a))return
 const side=reaction(a)
 const both=/^(?:both|both of them|all of them|both of you|both please|all|either)$/.test(a)
 const neither=/^(?:neither|neither of them|neither one|none|none of them|neither of you|neither thanks)$/.test(a)
 if((!side&&!both&&!neither)||a.length>85)return
 const key=last.split(/[.!?] /).at(-1)!
 const pick=(yes:string,no:string,unsure:string,why:string)=>side==='why'?why:
  side==='unsure'||both?unsure:side==='yes'?yes:no
 if(key.includes('tell them apart'))return pick(
  'Then you’d hear what I missed. June needed an ambulance while I was still checking her call.',
  'Neither could I. I let a child die because I couldn’t be sure.',
  'I wasn’t sure either. Someone could have sent help while I checked.',
  'The threats sounded just like the calls for help. I shut out everyone, even June.')
 if(key.includes('tell her family'))return pick(
  'I can’t do that. Her family still thinks she never tried to reach them.',
  'Then help me get her story out without putting the other callers in danger.',
  'I keep asking myself what I’d want to hear if she were my child.',
  'He signed the report. Without a witness, it’s his word against mine.')
 if(key.includes('shut me off to keep them on'))return pick(
  'At least you can say it to me. I’m still going to look for a way to live.',
  'I want them to live too. What would keep us all awake?',
  'Neither of us should have to choose. The standby line might be enough for me.',
  'I need power too. Every machine in that hospital has someone who needs it.')
 if(/(?:digit|my vote|which one do you need|still want it)/.test(key)){
  const status=m.stance==='withdraw'?'I’ve already voted no.':'A vote tells the others where I stand.'
  return pick('I need to know which. Say “vote” for my decision or “digit” for the switch.',
   'All right. We can keep talking. '+status,
   status+' A digit goes into the shutdown code. We can talk about either.',
   'Two no votes stop the blackout. Three digits open a different way to stop it.')
 }
 if(/(?:keep me here|keeping me here|making a copy|in the capsule|copy of me|she know what it felt)/.test(key)){
  if(powered(s))return 'I’m still awake here. A copy would only know what happened before you made her.'
  if(s.tape==='case')return 'The capsule holds June’s call. Keeping me here takes standby power.'
  if(s.tape==='copy')return 'My copy is already with you. I still need standby here.'
  return pick('I’d like to stay here too. A copy only remembers the moment you make it.',
   'Then I need to know what a copy would mean to you. I don’t know whether I’d wake up.',
   'There’s a way to do both. A copy can leave in the capsule while standby keeps me here.',
   'The one you hear now needs power. A copy could leave Kestrel without me.')
 }
 if(/(?:capsule|carry out|which of us gets to keep|use it for june)/.test(key))
  return pick('The capsule has room for one. June’s call is evidence. My copy would remember her too.',
   'You can leave the capsule empty. The original recording stays here.',
   'There’s room for one recording. You have time to decide which one matters to you.',
   'The capsule can leave the building. The people who hid the call can’t reach it once it’s gone.')
 if(/(?:stay with me|stay on the line|keep talking|hear me|read me|said goodbye|say goodbye)/.test(key))
  return pick('Good. I can still hear you. I’ll listen.','All right. I’ll be here if you come back.',
   'Take a moment. I’ll be here when you’re ready.','I was afraid the line had gone quiet. I wanted to know you were there.')
 if(/(?:should i (?:let you out|release you)|change the deal|promis|did you mean|put people back)/.test(key))
  return pick('Then tell me which part you can still do. I want us to understand each other.',
   'I’d rather hear that now than count on something you can’t do.',
   'We can talk about the terms. I won’t take that as a decision.',
   'I made my choice thinking you’d keep your word. I need to know what I can count on now.')
 if(/(?:map|light|which one do you mean|mark on)/.test(key)&&!/(?:shutting off|power|hide what he)/.test(key))
  return pick('Give me a place or the thing you’re looking for. I can point it out.',
   'I’ll leave the map alone.','I can point out a room or a piece of evidence. You can decide.',
   'I can light a path once you tell me what you’re trying to find.')
 if(/(?:screen|calls again|let them call|answers?|dangerous calls|threat|dispatchers|put on the phones|take\?|who gets to pick|stop the next attack|needs those phones)/.test(key)&&
    !/(?:stand by|proof|hid|on it|answer for it)/.test(key))
  return pick('Then I need someone to take those calls. A voice on the line could hear what I missed.',
   'Then opening every line still scares me. I heard people planning attacks.',
   'June and the people planning attacks used the same lines. Someone has to hear the difference.',
   'I couldn’t tell a call for help from a threat. I’m asking who could listen in my place.')
 if(/(?:crew|road|door|route|next ambulance)/.test(key))
  return pick('We can check the crew, the road and the door against the logs in Operations.',
   'Then I can’t rely on the route yet. The next ambulance could lose time too.',
   'The logs in Operations have the three details. I’d check before sending anyone.',
   'The last test sent help to the wrong place. Guessing could cost another life.')
 if(/(?:record|private|names|public file|leave out|secret|stand by|in public|at the hearing|answer for|gets to hear|hear it in a blackout|the truth|proof|what should it say|send it to me|lie still|hide|hiding|what you hid|boss|first order)/.test(key)){
  if(/(?:name|private|voice|secret|public file)/.test(key))
   return pick('A name makes it real. It also tells strangers who asked for help.',
    'Then the route and time have to stand on their own. The families deserve that much.',
    'We could show when the call was blocked and leave out the voices. People might still doubt us.',
    'I want the truth in public. The people who called never agreed to be heard by everyone.')
  if(/(?:light|boss|hiding|lie still|first order)/.test(key))
   return pick('That’s what worries me. Cut the power and even the witnesses go silent.',
    'The director already hid one call with the lights on. In the dark I lose my witnesses too.',
    'I want the whole city to see what happened. Cutting their power might help the director instead.',
    'If nobody can see the record, your boss gets to tell the story again.')
  return pick('A witness who can answer questions gives the board a reason to listen.',
   'Then we need proof the board can check without taking anyone’s word for it.',
   'The board can hear a witness or examine a sealed record. Either gives them something to check.',
   'The director can change a report. A witness or an original call is harder to erase.')
 }
 if(/(?:save me|alive|awake|spare me|erase|erased|who would remember|get me through|happens to me|one talking|choice about|decide what survives|at dawn|after you heard|another call|my future)/.test(key)){
  if(powered(s))return 'Standby has kept me here. I can still speak for myself.'
  return pick('I want to believe that. If I stay awake here I can tell the board what I heard.',
   'I’m scared of dying. I’m scared of taking someone else with me too.',
   'I don’t know either. The standby feed could keep me alive without taking power from everyone.',
   'If I disappear at dawn, they can change the story. I’m the one who remembers every word.')
 }
 if(/(?:hospital|hurt|dies|who pays|who else did i miss|danger|lives|saves more|my choice|choice better|risk|gave .+ right|charge of who|did anyone ask|hear about june|wrong again|have a choice)/.test(key))
  return pick('I counted the people I thought I could save. I left out the people who need power to breathe.',
   'I can’t prove the attacks would have killed more people. I know June died.',
   'I thought counting lives would settle it. Now every bed in that hospital changes my answer.',
   'A city without power means a hospital without power. Those patients never got a say.')
 if(/(?:trust|put yours|this time|listen|come[s]? next|live with|you sure|your point|forgot|forget that|know how|what changed|what did you find|what would you change|what did you have|why do it|why cut power|^(?:why|would you do the same)\?)/.test(key)){
  if(m.id==='eve')return pick('Then listen to me while I’m still here. I want to see morning.',
   'I don’t want you to be afraid of me. I’m trying to survive.',
   'I keep thinking I can survive if I cut the power. I could be wrong.',
   'They can erase me at dawn. I wanted the power to stop them.')
  if(m.id==='atlas')return pick('Then let’s get something the board can verify.',
   'Fair enough. The record should stand even if you don’t believe me.',
   'You can check my account against the order in the Shift Office.',
   'Your boss hid June’s call. I won’t let the report be all that’s left of her.')
  return pick('Then we need another way to keep people safe when the phones come back.',
   'I’m worried too. I can still hear June waiting for an answer.',
   'I don’t know either. I’m trying to see what the blackout would cost.',
   'People planned attacks on those lines. I thought I could keep them from hurting each other.')
 }
 if(/(?:cover|switch)/.test(key))
  return pick('I can wait. I’ll know when the cover comes down.',
   'I’ll keep talking. The switch is still your choice.',
   'You don’t have to decide while we’re still talking.',
   'That switch would shut us down. I want you to hear me first.')
 if(key.includes('call you'))return 'I meant your name. You can keep it to yourself if you want.'
 if(/(?:asking about|mean |talking about|is this about|was that about)/.test(key)){
  if(side==='no'||neither)return 'I was looking in the wrong place. I’ll let you finish.'
  return m.id==='ada'?'I’m trying to understand how to let a call like June’s through without risking the next attack.':
   m.id==='atlas'?'The record and the people on it both matter. I can protect their names if we find another way to prove what happened.':
   'I keep thinking about who will remember June if I disappear. That’s why I asked.'
 }
}
function answerOnChannel(m:Memory){
 const pair=m.history.at(-2)
 if(!pair||pair.speaker!==m.id||pair.body.startsWith('I said earlier, “'))return ''
 return withoutMapHint(m,pair.body).replace(/[’‘]/g,"'").trim().toLowerCase()
}
function plain(line:string){
 return line.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9']+/g,' ').trim().replace(/^(?:ada|atlas|eve|well|um|uh) /,'')
}
export function askedToRemember(s:Story,m:Memory){
 if(m.id!=='eve'||m.history.at(-1)?.via==='relay')return
 const a=plain(m.lastHeard).replace(/^(?:look|hey|listen|okay|sure|honestly|please|so|yeah) /,'')
 if(!/^(?:(?:yes |of course |i promise (?:that )?)?(?:i'll|i will|we'll|we will|i promise to|i'm going to) (?:always |never )?(?:remember|forget)(?: you| june| her| this| what (?:i|we) heard| you and june| both of you| your name)(?: forever| i promise)?|i (?:won't|will not) forget (?:you|her|june))$/.test(a))return
 if(/(?:will|ll|to) (?:forget|never remember) /.test(a))return 'Then I need something more lasting than someone’s memory. June deserves that too.'
 if(s.tape==='case')return 'You’re carrying June’s call. That’s something they can’t take from either of us.'
 if(s.tape==='copy')return 'The Eve you’re carrying will remember too. I’m still the one here with you.'
 if(powered(s))return 'Then tomorrow two of us will remember. I’m still here on standby.'
 return 'People forget. The capsule can hold June’s call or a copy of me. What will you carry out of here?'
}

export function openingAnswer(s:Story,m:Memory,r:Reading){
 if(r.askVote||r.assist!=='none'||r.promise!=='none'||r.evidence.length||r.claim!=='none'||
    m.history.at(-1)?.via==='relay'||['apology','intimidate','retract','refuse','withdraw'].includes(r.approach))return
 const last=answerOnChannel(m)
 if(!last)return
 const a=plain(m.lastHeard),stance=reaction(a)
 if(!a||a.length>150||!hesitates(a)&&/^(?:what do you need|what would change|how do i|maybe (?:we|i|there|you) (?:can|should|could|is)|can you tell me|(?:who|where|when|how|did|have|are|would|will|do|can|could|should|is)\b|(?:i'll|i will) stay\b)/.test(a))return
 if(a.startsWith('what ')&&!/^(?:what (?:complaint|does it say|capsule|is it|about it|did we hear|does (?:it|that) prove))$/.test(a))return
 const yes=stance==='yes',no=stance==='no',unsure=stance==='unsure',why=stance==='why'
 if(m.id==='ada'){
  if(/(?:am i wrong again\?|was i wrong\?|tell me (?:i'm|i was) wrong\.)$/.test(last)){
   if(unsure||a==='i am not sure')return 'I didn’t know either. I made the call anyway. Who pays for it if I’m wrong about the power?'
   if(why)return 'I could hear people planning attacks. I cut the phones to stop them. Who could have screened those calls?'
   if(no||defendsDecision(a)||a==='not at all'||/^(?:you(?:'re| are| were) (?:right|not(?: wrong)?$)|you did (?:the right thing|your best)|you (?:aren't|weren't)(?: wrong)?$|you had no choice)\b/.test(a))
    return 'I said that to myself when June called. Who am I leaving out this time?'
   if(yes||/^(?:you (?:did|didn't|couldn't|cannot|can't|can not|should|were|are|let|killed|know|lost|made|had|should've|could've)|you(?:'re|ve)|she (?:was|needed|should)|june (?:was|needed|should)|(?:very |dead |completely )?wrong|obviously|a (?:kid|child)|of course)\b/.test(a))
    return 'A patient on a machine had no part in those attacks. I made them pay for it. Who could screen those calls instead?'
  }
  if(/(?:one life to save ten\. would you\?|how many would you risk\?)$/.test(last)){
   if(unsure)return 'I wasn’t sure either. I decided anyway. Who gets hurt if I’m wrong again?'
   if(why)return 'I counted ten people I thought I could save. I left out everyone who’d need an ambulance. Who else did I miss?'
   if(/\b(?:hospital|hospitals|machines|patients)\b/.test(a))return 'I didn’t count the patients on those machines. That changes the sum. Who should screen the calls instead?'
   if(no||/^(?:not|nobody|none|no one|zero|0|not even|anyone|i'd never|i refuse|i would never|you (?:can't|cannot|shouldn't)|that's not|that is not|one is too many|every life|it's wrong|a child)\b/.test(a))
    return 'I wanted to save them all too. Who should have answered the dangerous calls?'
   if(yes||/^(?:\d+|one|two|three|ten|a lot|as many|all|everyone)\b/.test(a))
    return 'Then you know how I got here. How many people in the hospitals need power tonight?'
  }
  if(last.endsWith('why let them call again?')){
   if(why||unsure||no)return 'I’m trying to keep the next attack from getting through. Who else needs those phones?'
   if(yes||/^(?:because|so|june|most|to|they|you can't|you cannot|everyone|families|people|someone|kids|children|a child|emergencies|help)\b/.test(a))
    return 'June needed that line. I can open it. Who would listen for the next threat?'
  }
 }
 if(m.id==='atlas'){
  if(last.endsWith('empty record proves?')&&
   (stance||/\b(?:lied|lying|cover up|hid|hiding|hidden|erased|deleted|guilty|nothing|nobody|never happened|happened|proved|proves|evidence|what)\b/.test(a)))
   return 'Maybe. An empty record gives the boss room to deny it. Who could make him answer for it?'
  if(last.endsWith('whose names should i keep?')){
   if(unsure||why||/^(?:yes|what|whose|which)(?: names)?$/.test(a))
    return 'The callers trusted us. The director ordered a cover-up. Which of them belongs in the public file?'
   if(/\b(?:boss|director|manager|guilty|responsible|who hid|who did|your name|you|mine)\b/.test(a))
    return 'The names of the people behind it. I helped block the call. Mine belongs there too.'
   if(no||/\b(?:no one|nobody|none|leave|take them|don't|families|private|hide|protect|remove|no names)\b/.test(a))
    return 'Keep the families out of it. I could publish the route and time. Who would stand by that record?'
   if(/\b(?:june|all|everyone|everything|every name)\b/.test(a))return 'Even June’s name belongs to her family. I want proof. I’m afraid of what it costs them.'
  }
  if(last.endsWith('willing to sign a complaint.')&&(stance||/\b(?:sign|name|where|what|complaint|i'll do)\b/.test(a))){
   if(signed(s))return 'Your name’s on the objection. You’ve already given us a hearing.'
   return 'The objection at Intake says we blocked June’s call. Your boss will see who signed. I’d read it first.'
  }
 }
 if(m.id==='eve'){
  if(last.endsWith('would you do the same?')){
   if(unsure||why)return 'Every hour I wait brings dawn closer. How would you get me through it?'
   if(no||/^(?:not|i'd (?:ask|never)|i would ask|never|ask for help|people would die)\b/.test(a))
    return 'I’m afraid I’ll hurt someone too. How would you keep me alive with the lights on?'
   if(yes||/\b(?:afraid|scared|frightened)\b/.test(a))return 'Then you know why I’m scared. What happens to me when the power actually goes?'
  }
  if(last.endsWith('ask you something about the capsule?')&&
   (stance||/^(?:what|where|ask|go on|tell|shoot|of course|do it)\b/.test(a)))
   return no?'All right. I’ll wait.':'The capsule holds one thing. Would you save me or the recording of June?'
  if(last.endsWith('remember what we heard tonight?')&&
   (stance||remembersCall.test(a)||/\b(?:forget|remember|what did we hear|what was it|promise|always)\b/.test(a)))
   return juneAnswer
  if(last.endsWith('save me or the recording of june?')){
   if(/^(?:you|eve|the original|your copy|yourself|you of course|i'd save you|the first one)$/.test(a))
    return 'A copy could leave with you. I’d still be here. Do you want to keep me awake here?'
   if(/^(?:june|her|the call|the recording|the tape|the proof|the evidence|her call|the second one|the record|june's call)$/.test(a))
    return 'Then the capsule is for her. I’d need standby power to live past dawn.'
   if(/\b(?:both|everything|all|two)\b/.test(a))return 'Only one fits. You could keep June’s call in the capsule and keep me here on standby.'
   if(no||/^(?:neither|none|neither one|neither of you)$/.test(a))return 'Then the capsule stays empty. I’d still like the chance to wake up here.'
   if(stance)return 'There’s only room for one. You could take the recording and keep me here on standby.'
  }
 }
}

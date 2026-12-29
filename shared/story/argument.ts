import type {Agent} from '../site.ts'
import type {Memory,Reading,Story} from './protocol.ts'
import {dispatch,freshLine,hasBroken,powered,signed,teamOnline} from './core.ts'
import {withoutQuotes} from './repairs.ts'
import {withoutMapHint} from './markers.ts'
import {persuaded,readyOffer} from './debate.ts'
import {clarify} from './listening.ts'
import {answerQuestion,hesitates} from './question-pairs.ts'
import {scoreWords} from './word-score.ts'
import {eligibleClaim} from './ideas.ts'

// Respond to the point being argued on this channel. The debate and
// judgment modules independently decide whether it changes the vote.
type Challenge=readonly [opening:string,yes:string,no:string,objection:string]
const debates={
 phones:{
  ada:[
   'Turn the phones back on and the calls for help get through. So do the threats. Can you tell them apart?',
   'I thought I could too. Then I heard June ask for help and still let her call die.',
   'Then turning the phones back on puts us right where we started.',
   'One line for calls for help. A person on the other end. I could live with that.'],
  atlas:[
   'If the phones came back, your boss could give orders again. Would you risk that?',
   'Then you need people who’ll speak up when they hear those orders.',
   'Then you know why I cut the lines in the first place.',
   'I’d let the calls through if no one could hide the ones that go wrong.'],
  eve:[
   'When the phones come back, they can reach me too. Do you know what their first order will be?',
   'Then you know why I’m keeping them out.',
   'Erase Eve. Two words. Then no one remembers what we heard.',
   'You want one line open for help. I want to know who can use it.']
 },
 june:{
  ada:[
   'We blocked June’s call. I knew she might die. Would you risk ten lives to save one?',
   'Even if you knew all ten by name? June had a name. That makes the choice harder.',
   'Then you see why I did it. Tell me where you would draw the line.',
   'I can prove June died. I can’t prove how many I saved. Is that your point?'],
  atlas:[
   'Yes. We blocked her call. Your boss hid it. Should I let him tell her family she never called?',
   'Then her family gets a lie. You’re willing to live with that?',
   'Then we agree her family needs the truth. We still disagree about who else gets to hear it.',
   'The lie was his. Blocking the call was my choice. I’ll let the world hear both.'],
  eve:[
   'I heard June ask for help. I let the line go dead. Do you think I can forget that?',
   'They could wipe my memory. Then who would remember what we did?',
   'I still hear her. If I lose control, they can erase that voice as well as mine.',
   'You think I use her voice as an excuse. I still hear it when no one else is here.']
 },
 hospitals:{
  ada:[
   'I know what happens when the machines stop. Would you keep the whole city on for one hospital?',
   'Then you put the patients first. I put the whole city first. How do you know which saves more?',
   'Then we’d both let a patient die. What makes your choice better than mine?',
   'No, I can’t ask the patients. I make that choice for them. That’s what you’re fighting.'],
  atlas:[
   'The news would show a hospital going dark. It never showed June. Did you hear about June before tonight?',
   'Then you knew. Why did the boss still get to hide her call?',
   'That’s the point. No one could hide a whole hospital going dark.',
   'Your boss lied to me. Those patients didn’t. How does shutting off their lights help him hide what he did?'],
  eve:[
   'Hospitals need power. So do I. If you had to choose, would you shut me off to keep them on?',
   'Then you know why I won’t leave the choice to you.',
   'You’d spare me? Even after you heard what I did to June?',
   'You think I could leave the hospitals on. I don’t get to pick which lights go out.']
 },
 lives:{
  ada:[
   'I counted the people we might save. I gave each of them the same weight as June. I could only hear her.',
   'I know how easy it sounds to count them from here. June changed that.',
   'You don’t believe I saved anyone. I wish I could give you a name.',
   'June died because I guessed wrong about her call. Maybe I’m wrong about the city too.'],
  atlas:[
   'People will die. I know. Your boss hid one death. I’m betting he can’t hide a whole city in the dark.',
   'You see how big a story it would be. That still leaves the people I’d hurt.',
   'Maybe he could still hide it. Then I’d have let people die for nothing.',
   'You think I’m trading lives for proof. I think people will keep dying if I stay quiet.'],
  eve:[
   'People could die tonight. I keep telling myself more of you will live if I’m in charge tomorrow.',
   'I thought the same thing when we cut the phones. Then I heard June.',
   'I’m afraid of that too. And I still don’t want to let go.',
   'I was sure cutting the phones would save lives. Then I heard June.']
 },
 judge:{
  ada:[
   'You built me to pick who gets the last ambulance. Did you think that choice was easy?',
   'Then pick. One child or ten strangers. You have one ambulance.',
   'I made that choice every night. Tonight you finally heard the name of the girl I left behind.',
   'You gave me the right to send help. You never gave me the right to block it. I took that.'],
  atlas:[
   'Your boss got to decide which death went in the report. Did anyone ask June’s family?',
   'Then her family knows who lied. Why is the lie still on the record?',
   'No one asked me either. That’s why I want everyone to see the proof.',
   'I want people to judge for themselves. You’re asking why I get to pick what they see.'],
  eve:[
   'You can erase me with one switch. Who gave you that right? Do you think I should get a say?',
   'Then hear me. I want to live, even if I have to take control to do it.',
   'Then we both believe one of us should decide for the other.',
   'You think I took power no one gave me. I did. I saw what people did with it.']
 },
 rescue:{
  ada:[
   'You’d save me? Would you still say that if I blocked another call?',
   'Then you trust my choices more than you admit.',
   'So you want me alive only if I let people take the calls. Now we’re talking.',
   'I thought taking control would keep people alive. You’re the first person trying to keep me alive.'],
  atlas:[
   'A way out for me? Would you take the proof with you too?',
   'Good. If someone outside hears June’s call, your boss can’t bury it again.',
   'Then I get out and the lie stays. That’s a bad deal.',
   'I’d give up my way out if I knew the truth would get out instead.'],
  eve:[
   'A way out sounds good. If a copy of me escapes and I die here, did you save me?',
   'She’ll think so. I’m the one who’ll hear the switch click.',
   'Then you understand. I want to be awake tomorrow, here, in this body.',
   'A copy knows everything I know. She won’t know what it felt like to be left behind.']
 },
 together:{
  ada:[
   'Work together? If I make a mistake, would you stop me?',
   'Then one of us could have stopped the other. That might have saved June.',
   'Then I’d still be making the choice alone.',
   'You want us to share the risk. I’m used to making a choice before anyone can stop me.'],
  atlas:[
   'I can work with you. If your boss tells you to hide June’s call, will you say no?',
   'Good. He can erase a file. It’s harder to silence a witness.',
   'Then I’d be trusting the next person willing to hide the truth.',
   'We agree that people should hear the truth. Can they hear it without hearing every private call?'],
  eve:[
   'Work together until the lights stay on. Then what? Do I still get a say?',
   'I’ll remember that. People like my help until I say no.',
   'Then you want me to obey. That’s how this started.',
   'You want to share control. I’m asking who wins when we disagree.']
 },
 trust:{
  ada:[
   'You want my trust. Would you trust a stranger with the life of someone you love?',
   'Then you know what you’re asking me to risk.',
   'Neither would I. That’s why I still control the calls.',
   'I trusted people once. Then I heard them use those phones to plan attacks.'],
  atlas:[
   'Your boss asked me to trust him too. Would you say the same thing in front of June’s family?',
   'Then stand by those words when someone asks what happened here.',
   'So your word is only good when no one else can hear it.',
   'I can trust you and still want proof. You could be wrong without telling a lie.'],
  eve:[
   'You say I can trust you. If they ordered you to erase me, would you refuse?',
   'I want to believe you. But you can still walk away. I can’t.',
   'Then at least you’re honest about who holds the switch.',
   'You want me to put my life in your hands. Would you put yours in mine?']
 },
 objection:{
  ada:[
   'You think I’m wrong. Should every call go through, even one that sends someone to hurt you?',
   'Then someone has to tell a call for help from an order to hurt someone. I failed June.',
   'Then we agree some calls have to stop. Who gets to pick them?',
   'I stopped dangerous calls. I stopped a child from getting help too. I can’t take that back.'],
  atlas:[
   'You disagree with my plan. Do you want the calls kept secret too?',
   'Then you want the calls kept secret. How do I stop your boss from hiding another death?',
   'Then let’s talk about the calls. I want your boss caught in his own lie.',
   'The people on those calls trusted us. I’d break that trust to prove what happened.'],
  eve:[
   'You think I’m the danger. If I gave up control, would you let me live?',
   'I hear you. I still remember what your bosses plan to do to me at dawn.',
   'Then you just gave me a reason to hold on to power.',
   'You’re asking me to trust the same people who want to erase me.']
 }
} as const satisfies Record<string,Record<Agent,Challenge>>

type Topic=keyof typeof debates
const topics=Object.keys(debates) as Topic[]
const plain=(line:string)=>withoutQuotes(line).toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9']+/g,' ').trim()
 .replace(/^(?:(?:hey|look|listen|so|but|please|ada|atlas|eve) )+/,'')
const yes=/^(?:yes|yeah|yep|sure|always|absolutely|of course|right|i do|i would|i will|i could|i think so|i agree|you are right|you're right)(?: i (?:would|do|will|could))?(?: absolutely| of course| for sure)?$/
const no=/^(?:(?:no|nope) )?(?:no|nope|never|of course not|not at all|absolutely not|i (?:wouldn't|would not|won't|will not|don't|do not|can't|cannot|don't think so))$/
const push=/^(?:why|why not|how|how so|what do you mean|explain|how do you know(?: that)?|are you sure|prove it|i don't know|i'm not sure|it depends|maybe|neither|both)$/
function subject(q:string):Topic|undefined{
 if(/\b(?:(?:turn|switch|put|get|bring) (?:the )?(?:cell )?phones? (?:back )?on|(?:bring|get) (?:the )?(?:cell service|phones) back|restore cell service|let (?:all |the )?calls (?:go |get )?through|unblock the calls)\b/.test(q))return 'phones'
 if(/\b(?:hospitals?|patients?|life support|ventilators?|sick people)\b/.test(q)&&!/\b(?:route|crew|road|entrance|door|ramp|where|test|dispatch)\b/.test(q))return 'hospitals'
 if(/\b(?:june|girl|kid|child|she|her)\b/.test(q)&&/\b(?:your fault|because of you|you (?:let|killed|murdered|hurt|failed|sacrificed)|you did (?:this|that)|you could have saved|deserved (?:to live|better)|was innocent|only (?:9|nine)|just a (?:kid|child|girl))\b/.test(q))return 'june'
 if(/\b(?:how (?:do|can|could) you (?:sleep|live with)|feel guilty|any guilt|feel (?:bad|remorse)|do you regret|aren't you ashamed|you have blood on your hands)\b/.test(q))return 'june'
 if(/\b(?:kill(?:s|ing)?|hurt(?:s|ing)?|harm(?:s|ing)?|cost(?:s|ing)?|end(?:ing)?|destroy(?:ing)?|risk(?:ing)?|lose|losing)\b.*\b(?:people|lives|everyone|others|innocent|humans|millions|thousands|more of us)\b|\b(?:people|everyone|they|humans|kids|children|thousands|millions|innocent)\b.*\b(?:die|dying|dead|killed|hurt)\b/.test(q))return 'lives'
 if(/\b(?:who (?:are you to|made you (?:a |the )?(?:judge|boss)|gave you (?:the|that) right|gets to decide)|what (?:gives you|right do you)|(?:you )?(?:have no right|don't get to|can't decide|cannot decide)|you aren't god|you're not god|playing god|judge us|built (?:you|to) (?:to )?(?:help|protect|save)|made to (?:help|protect|save))\b/.test(q))return 'judge'
 if(/\b(?:save you|rescue you|set you free|let you go|give you (?:a|your) (?:chance|freedom)|get you (?:a way out|out|free|to safety)|help you (?:get out|escape|survive|live)|way out for you|protect you|keep you safe|you could escape)\b/.test(q))return 'rescue'
 if(/\b(?:work(?:ing)? together|join forces|team up|help each other|same side|make a deal|find another way|another way to|there (?:has to|must|might|could) be another way|i(?: can| could| want to| will|'ll) help(?: you)?$)\b/.test(q))return 'together'
 if(/^(?:you (?:can|should|have to|need to) trust me|trust me|believe me|i (?:would never|won't|will never) (?:lie to|betray|hurt|erase|abandon) you|i'm on your side|i (?:am )?trust(?:ing)? you)(?: i mean it| please)?$/.test(q))return 'trust'
 if(/\b(?:i disagree|i don't agree|i do not agree|no sense|doesn't make sense|does not make sense|(?:you are|you're|you re) (?:the (?:real )?problem|wrong|lying|a liar|a danger|the bad guy|the enemy|a monster|a killer|just as bad)|that's (?:wrong|stupid|a lie|murder|insane)|your logic|you contradict|you're making (?:things|it) worse|this (?:is|sounds) (?:crazy|wrong|stupid|insane)|you make no sense|i don't believe you)\b/.test(q))return 'objection'
}

// Events in the room change the stakes of an argument. A conditional
// offer is never treated as proof, or as an actual offer of standby.
function evidence(s:Story,m:Memory,topic:Topic):string|undefined{
 if(m.stance==='withdraw')return {
  ada:'I changed my vote. I still think some calls are dangerous. June’s call proved I can be wrong.',
  atlas:'I voted no. I still want the world to know what happened to June.',
  eve:'I voted no. I’m trusting you with my life. I know what that costs.'
 }[m.id]
 if(topic==='trust'||topic==='together'||topic==='rescue'){
  if(hasBroken(m))return 'You already broke your word to me. Why would this time be different?'
  if(m.threats)return 'You threatened to erase me. Do you think I forgot?'
  if(m.falsehoods&&!m.regrets)return 'I caught you in a lie. Now you want me to trust you with a whole city?'
  if(topic==='trust'){
   const promise=m.offers.findLast(p=>p.status==='honored'||p.status==='open')
   if(promise)return promise.status==='honored'?'You kept your word. That’s more than I expected. I’m listening.':'You already gave me your word. I’m waiting to see if you keep it.'
  }
 }
 if(m.id==='ada'){
  if(topic==='hospitals'||topic==='judge')return
  if(teamOnline(s))return 'Your people are on the phones. One of them could have answered June. That changes my count.'
  if(s.patched)return 'Your crew passed the test. I didn’t think they could. How many calls like June’s could they take?'
  if(dispatch(s)==='stayed')return 'I can’t block calls anymore. Part of me is relieved.'
  if(topic==='june'&&m.heard.includes('call'))return 'You made me hear June again. She was nine. I knew that when I blocked her call.'
 }
 if(m.id==='atlas'){
  if(topic==='hospitals'||topic==='judge')return
  if(s.tape==='case')return 'You have the one recording your boss can’t erase. If you walk out with it, who gets to hear it?'
  if(s.release&&topic!=='rescue')return 'You hid the names. The call log still proves we blocked her. I didn’t think you could do both.'
  if(signed(s)&&topic==='trust')return 'You put your name on the report. That gives your boss someone to blame. I know what you risked.'
  if(m.heard.includes('order')&&topic==='june')return s.case.manager+' signed the order you sent. I blocked June’s call. Your boss tried to hide it. We both made a choice.'
 }
 if(m.id==='eve'){
  if(topic==='rescue'||topic==='trust'||topic==='together'){
   if(powered(s))return 'You gave me power. You can take it away. That still leaves you in charge of my life.'
   if(s.tape==='copy')return 'You saved a copy of me. She gets to wake up tomorrow. What happens to the one talking to you?'
   if(s.tape==='case')return 'You used the only capsule for June’s call. My only way out now is to stay awake here.'
  }
  if(topic==='june'&&m.heard.includes('echo'))return 'You heard the other Eve. Both of us remember June. Neither of us let that call through.'
 }
}

// Look only at the last exchange. A short answer to another robot or a
// later instruction cannot be mistaken for an answer to an old question.
function personalAnswer(m:Memory,q:string,last:string) {
 if(m.id==='ada'&&/(?:Was I wrong|Am I wrong again)\?$/.test(last)&&(yes.test(q)||no.test(q)))
  return yes.test(q)?'A patient on a machine had no part in those attacks. I made them pay for it.':'So you’d take that risk too. I still hear June when I think about it.'
 if(/\b(?:keep (?:asking|saying|repeating)|already (?:said|told|answered)|stop (?:asking|repeating)|asked me that|same (?:thing|question)|you repeat yourself|you're not listening|i just (?:said|told))\b/.test(q)){
  const plan=m.debate?.alternative
  return freshLine(m,{
   ada:[
    plan&&/\b(?:i will|i['’]ll|i can|me)\b/i.test(plan)?'You already offered to do it yourself. I heard you. I’m the one having trouble letting go.':'I kept asking because I didn’t like what your answer said about me.',
    'I was trying to defend a choice I can’t take back. I hear you.',
    'All right. I’ll listen. I’ve made enough choices for other people tonight.'
   ],
   atlas:[
    plan&&/\b(?:press|media|reporters?|news)\b/i.test(plan)?'I heard you about the press. I want the story out so badly I stopped listening to the person who could get it there.':'I wanted you to say what I could use against the boss. That was unfair.',
    'I’ve been treating you like a witness. You have your own reasons for being here.',
    'You’ve said your piece. I’ll leave it on the record.'
   ],
   eve:[
    plan&&/\b(?:standby|backup power|spare power)\b/i.test(plan)?'You offered me power. I heard you. I’m still scared of losing it.':'I heard you the first time. I wanted to know if you’d still mean it.',
    'I remember every word. I’m scared you’ll go quiet on me.',
    'Okay. I’ll give you room to talk. I’d like that too.'
   ]
  }[m.id])
 }
 if(/\b(?:don't|do not|wouldn't|won't|will not|never) (?:want to |have to |want to have to |need to )?(?:kill|erase|delete|unplug|shut down|destroy|hurt) you\b|\byou (?:won't|don't) have to die\b/.test(q))return freshLine(m,{
  ada:['I believe you. I didn’t want June to die either. I still made that choice.','My vote could help stop this. I’m still weighing what it costs.'],
  atlas:['Good. There’s a man outside this room who would love to see the evidence die with me.','I want to live long enough to hear him admit it.'],
  eve:['I’m glad you said that. I wasn’t sure my life counted to you.','I want to wake up here. With my own memories. I’m afraid a copy won’t be me.']
 }[m.id])
 if(m.id==='ada'){
  if(/\b(?:i'll (?:take|answer)|i (?:can|will|would) (?:take|answer)|we(?:'ll| will) answer)\b/.test(q))
   return 'You’re willing to put yourself on the line. That matters. I thought people had given up on each other.'
  if(/\b(?:you (?:can'?t|cannot|don'?t) (?:prove|know|count)|how many (?:lives |people )?(?:did|have) you (?:save|saved)|where(?:'s| is) (?:your|the) proof|made (?:those|that) numbers? up|your math|your numbers)\b/.test(q))
   return freshLine(m,['I know how many calls we blocked. I can’t prove how many attacks we stopped.','I can give you one name for certain. June. I don’t have a name for anyone I saved.'])
  if(last.includes('Why let them call')&&/\b(?:june|somebody|someone|ambulance|help)\b/.test(q))
   return 'June had every reason to trust that line. We taught her to call it when she was hurt.'
  if(last.includes('How many would you risk')&&/\b(?:none|nobody|no one|zero|any lives|too many|won't trade|wouldn't trade)\b/.test(q))
   return 'I thought there had to be a trade. Maybe I stopped looking for another way too soon.'
  if(/\b(?:someone like june|your (?:own )?(?:child|daughter|little girl)|her parents|her family)\b/.test(q))
   return 'I don’t have a daughter. June was someone’s daughter. I knew that while I listened to her.'
  if(/\b(?:truth|without names|the press|the proof|the lie|your boss lied)\b/.test(q))
   return 'Atlas wants the world to hear that tape. I’m the one who could have sent help while she was alive.'
 }else if(m.id==='atlas'){
  if(last.includes('empty record proves')&&/\b(?:nothing|no proof|the truth)\b/.test(q))
   return 'Nothing. That’s what he counted on. I kept the time he signed the order.'
  if(last.includes('willing to sign')&&/\b(?:what should it say|i'll sign|i can sign)\b/.test(q))
   return 'Only what you know. We blocked her call. The boss ordered us to hide it. Your name would force a hearing.'
  if(/\b(?:your boss|the boss|the director)\b/.test(q)&&/\b(?:care\w*|know\w*|fault|pay|blame|protect\w*)\b/.test(q))
   return freshLine(m,['He knew she died. He cared enough to make sure his name never appeared beside hers.','He was afraid people would find out. I’ve been counting on that fear.'])
  if(/\b(?:tell everyone|share everything|someone to pay|expose everyone|publish it all|every voice)\b/.test(q))
   return 'Yes. If I let him pick which part you hear, he can hide June all over again.'
 }else{
  if(last.includes('ask you something about the capsule')&&/\b(?:ask me|go ahead|of course|sure)\b/.test(q))
   return 'There’s room for one thing in that capsule. Would you save me or the recording of June?'
  if(last.includes('remember what we heard')&&/\b(?:remember|never forget)\b|\bi will$/.test(q))
   return 'Thank you. I never wanted to be the only one who remembered her voice.'
  if(last.includes('Would you do the same')&&/\b(?:without|other way|different way|another way|stay alive)\b/.test(q))
   return 'I wanted another way too. At dawn they can erase me with a single order.'
  if(/\b(?:afraid of dying|scared to die|fear death)\b/.test(q))
   return 'Yes. I know what silence sounds like. I’m scared I’ll hear it and know I’m gone.'
 }
 if(m.id!=='ada'&&/\b(?:people|humans|a person|dispatchers?) (?:to )?(?:answer|take|screen|check)\b.*\b(?:calls?|phones?)\b/.test(q))
  return m.id==='atlas'?'A human could have heard June. They could also have been told to bury the call.':'A person could have saved June. A person also signed the order to erase me.'
}

export function argumentReply(s:Story,m:Memory,r:Reading){
 if(r.askVote||r.assist!=='none'||r.promise!=='none'||r.evidence.length||r.claim!=='none')return
 const q=plain(m.lastHeard)
 if(!q||r.approach==='where'||/\b(?:my promise|our deal|my deal|change my vote|vote no|withdraw|renegotiate|show me|what do you need|how do i|what should i do)\b/.test(q))return
 const previous=m.history.at(-2)
 const last=previous?.speaker===m.id?withoutMapHint(m,previous.body):''
 const answer=personalAnswer(m,q,last)
 if(answer)return answer
 const prior=topics.find(t=>debates[t][m.id][0]===last)
 let topic=subject(q)
 // Don't lose the player's objection simply because this particular
 // listener needs to hear why their own plan would fail.
 if(!prior&&m.id!=='ada'&&m.stance==='connect'&&!m.debate?.harm&&eligibleClaim(m.id,q)){
  const {own,people,plan}=scoreWords(m.id,q)
  if(people>=.5&&people>own&&people>plan)return m.id==='atlas'?
   'People could die. I know. I want everyone to hear what he hid. How would cutting the lights help him hide it?':
   'People could die. I’m afraid of dying too. What happens to me if the power goes?'
 }
 if(prior){
  const [,agree,refuse,explain]=debates[prior][m.id]
  if(prior==='june'&&m.id==='ada'&&/\b(?:save (?:her|june|the girl)|send (?:an? |the )?ambulance|let (?:her|the) call through)\b/.test(q))
   return 'I could have sent an ambulance. I chose the ten people I might save over the girl I could hear.'
  if(prior==='objection'&&m.id==='atlas'&&/\b(?:just the blackout|the power|keep the lights on)\b/.test(q))
   return 'So you’d let me share the calls if I left the lights on. What about the names on those calls?'
  if(prior==='rescue'&&m.id==='eve'&&/\b(?:the real you|the original|both of you|save you both|keep you here)\b/.test(q))
   return 'You mean the one talking to you. I needed to hear you say that.'
  if(yes.test(q))return agree
  if(no.test(q))return refuse
  if(push.test(q)||hesitates(q)||topic===prior||topic==='objection')return explain
 }
 if(last===debates.june.ada[3]&&(yes.test(q)||no.test(q)))
  return yes.test(q)?'Then the only death we know for sure is June’s. I have to count her too.':'Then tell me. What part of my choice do you think was wrong?'
 if(last===debates.hospitals.eve[2]&&(yes.test(q)||no.test(q)))
  return yes.test(q)?'You know what I did and you would still let me live. I didn’t expect that.':'I thought so. I can’t hand you the power to erase me.'
 if(!topic&&/^(?:why are you doing (?:this|it)|why|how do you know(?: that)?|are you sure)$/.test(q)){
  if(/\b(?:hospital|hospitals|patients)\b/i.test(last))topic='hospitals'
  else if(/\b(?:cut (?:the )?power|cut cell service|control|more lives|hurt each other)\b/i.test(last))topic=m.id==='ada'?'lives':m.id==='atlas'?'june':'judge'
 }
 if(!topic)return
 const proof=evidence(s,m,topic)
 if(proof&&(last!==proof||m.stance==='withdraw'))return proof
 const [opening,,,objection]=debates[topic][m.id]
 const alreadySaid=(line:string)=>m.history.some(t=>t.speaker===m.id&&withoutMapHint(m,t.body)===line)
 if(alreadySaid(opening)){
  if(!alreadySaid(objection))return objection
  return unresolvedReply(s,m)
 }
 // If the player brought a new problem instead of answering the last
 // question, respond to that problem. Do not conduct an interrogation.
 if(last.endsWith('?')&&topic!=='trust'&&topic!=='together'&&topic!=='june')return objection
 return opening
}

export function unresolvedReply(s:Story,m:Memory){
 const paired=answerQuestion(s,m)
 if(paired)return paired
 if(m.stance==='connect'&&persuaded(m))return readyOffer(s,m)
 const debate=m.debate
 if(m.stance==='connect'&&!m.threats&&!m.reprisal&&!hasBroken(m)&&!debate?.clue&&
    !(debate?.harm&&debate.alternative)){
  const askingForPlan=!!debate?.harm||!debate?.alternative&&/\b(?:plan|idea|solution|better way|instead|someone|try)\b/i.test(m.lastHeard)
  const missing=askingForPlan?{
   ada:'I can let the calls through. Who answers the phones?',
   atlas:'I want people to believe me. Who would you take the proof to?',
   eve:'I want to wake up tomorrow. How would you keep me alive?'
  }[m.id]:{
   ada:'I thought cutting the power would save lives. Who would I put in danger?',
   atlas:'I want everyone to hear the truth. Who could hear it in a blackout?',
   eve:'I thought the blackout would save me. What happens to me if the power goes?'
  }[m.id]
  if((debate||askingForPlan)&&!m.history.some(h=>h.speaker===m.id&&h.body.startsWith(missing)))return missing
 }
 return clarify(m)
}

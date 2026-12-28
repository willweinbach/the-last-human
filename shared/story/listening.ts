import {agentName,people,rooms,type Agent} from '../site.ts'
import {displayTime,freshLine,powered,remaining,signed,withdrawn} from './core.ts'
import {director,knowsOrder} from './order.ts'
import {withoutMapHint} from './markers.ts'
import type {Story,Memory} from './protocol.ts'

// When the radio misses a thought, give the caller a choice they can
// answer with a word. Only a question still on this channel can do that.
const choices={
 ada:[
  'Say that another way. Do you mean June, or the people in the hospital?',
  'I missed part of that. Are we talking about the phones or the power?',
  'I heard you, but I’m lost. Was that about me or the other two?'
 ],
 atlas:[
  'I lost you. Is this about June or the man who hid her call?',
  'I’m missing something. Do you mean the callers or the complaint?',
  'I can’t place that. Do you mean me or the other two?'
 ],
 eve:[
  'I didn’t catch that. Are you asking about June or about me?',
  'I lost the thread. Do you mean the capsule or the cradle?',
  'I want to get this right. Did you mean the power or the phones?'
 ]
} as const
const subjects={
 ada:[['June','the hospital'],['the phones','the power'],['me','the other two']],
 atlas:[['June','the boss'],['the callers','the complaint'],['me','the other two']],
 eve:[['June','me'],['the capsule','the cradle'],['the power','the phones']]
} as const
export function clarify(m:Memory){
 const used=(line:string)=>m.history.some(h=>h.speaker===m.id&&h.body.includes(line))
 for(const line of choices[m.id])if(!used(line))return line
 // Offer the caller a new pair each time. After even those are used,
 // let them speak instead of sending them round the same questions.
 const topics=subjects[m.id].flat()
 for(let j=1;j<topics.length;j++)for(let i=0;i<topics.length;i++){
  const line='Did you mean '+topics[i]+' or '+topics[(i+j)%topics.length]+'?'
  if(!used(line))return line
 }
 return 'I’m still here. We’ve been through '+m.turns+' messages and I’m missing your point. I’ll let you speak.'
}

export function rephrase(m:Memory){
 const last=withoutMapHint(m,m.lastSaid)
 const n=choices[m.id].findIndex(q=>last.endsWith(q))
 if(n===-1)return
 const [left,right]=subjects[m.id][n]
 return 'Did you mean '+left+' or '+right+'?'
}

function lastChoice(m:Memory,q:string){
 const last=withoutMapHint(m,m.lastSaid)
 const index=choices[m.id].findIndex(line=>last.endsWith(line))
 const match=last.match(/Did you mean (.+) or (.+)\?$/)
 const pair=index>=0?subjects[m.id][index]:match&&subjects[m.id].flat().some(t=>t===match[1])?match.slice(1):undefined
 if(!pair)return
 if(/^(?:(?:i mean|about) )?(?:the )?(?:first|former|1|one)(?: one)?$/.test(q))return pair[0]
 if(/^(?:(?:i mean|about) )?(?:the )?(?:second|latter|2|two|other)(?: one)?$/.test(q))return pair[1]
 if(/^(?:neither|neither one|none|no|nope|something else|neither of (?:those|them))$/.test(q))return 'else'
 if(/^(?:both|both of (?:those|them)|the two|all of it)$/.test(q))return 'both'
 const word=q.replace(/^(?:(?:i meant?|i was asking about|i mean|about|the) )+/,'').replace(/^(?:you|yourself)$/,'me')
 for(const topic of pair){
  if(topic.toLowerCase().replace(/^the /,'')===word&&!(word==='me'&&q==='me'))return topic
  if(topic==='the hospital'&&/^(?:(?:people|patients)(?: in (?:the )?hospital)?|hospitals)$/.test(word))return topic
  if(topic==='the boss'&&/^(?:man|guy|director|my boss|man who hid (?:it|her call))$/.test(word))return topic
  if(topic==='the other two'&&/^(?:them|others|other robots)$/.test(word))return topic
 }
}

const role={
 ada:'I’m Ada, in Operations. When somebody needed an ambulance, I chose whether the call got through.',
 atlas:'Atlas, in the Archive Vault. I keep the records of every emergency call. Even the ones we blocked.',
 eve:'I’m Eve. My memory lives in Compute Hall. I kept listening after Ada stopped June’s call.'
}
const colleagues={
 ada:'Atlas keeps records. He wants everyone to hear what we did. Eve remembers being there. She wants to live.',
 atlas:'Ada counts the lives she can save. Eve remembers the people we lost. I want a record nobody can change.',
 eve:'Ada thinks she can tell who’s dangerous. Atlas wants the whole city to hear the calls. I was there for every one.'
}
const june={
 ada:'June was nine. She needed an ambulance. I blocked her call to stop attacks. She died waiting.',
 atlas:'June was nine. We stopped her call for an ambulance and she died. Her call was number 041.',
 eve:'June was nine. She needed an ambulance. I heard her waiting for one that never came.'
}
function powerRisk(s:Story,id:Agent){
 if(id==='eve'&&powered(s))return 'Standby is keeping me awake. The patients in the hospitals won’t have that protection.'
 return 'The blackout takes every hospital with it. People on breathing machines need power right now.'
}
function device(s:Story,id:Agent,cradle:boolean){
 const who=id==='eve'?'me':'Eve'
 if(cradle)return 'It’s the console in Compute Hall. '+(powered(s)?'It’s keeping '+who+' awake on standby power.':
  'Feed it standby power from the Plant and you can keep '+who+' awake here.')
 if(s.tape==='copy')return 'It holds a copy of '+who+'. The one you’re talking to is still here at Kestrel.'
 if(s.tape==='case')return 'You sealed June’s call in it. There’s no room for a copy of '+who+' now.'
 return (s.tape==='held'?'The capsule in your hand':'The capsule in North Hall')+' can hold June’s call or a copy of '+who+'. There’s room for one.'
}
function complaint(s:Story){
 return (signed(s)?'Your complaint goes':'A signed complaint goes')+' to the board. Your boss can see your pass number. Signing is separate from agreeing to testify.'
}
function listen(s:Story){
 return s.inventory.includes('call')?'Call 041 is in your files. You can play it again in the Shift Office.':
  'The recorder in the Shift Office has June’s call. It’s number 041.'
}

// Small everyday questions don't need to become missions or bargaining
// moves. This runs after the specialist answers, with a complete, normalized
// question. No reply here can commit a vote, reveal a digit or spend a clue.
export function everyday(s:Story,m:Memory,q:string){
 const id=m.id,last=m.lastSaid
 if(/^(?:can|could|may) i ask you (?:something|a question|one (?:thing|question))(?: personal)?$/.test(q))
  return {
   ada:'Go ahead. I’m listening.',
   atlas:'Ask me. I’ve left enough out of the report already.',
   eve:'Please. It’s good to hear a voice I haven’t already recorded.'
  }[id]
 if(/^(?:i (?:don't|do not) want (?:(?:anyone|anybody|someone|somebody) else to die|another (?:june|death)|any more (?:deaths|people to die))|don't hurt anyone(?: else)?)$/.test(q))
  return {
   ada:'I keep thinking about the next child who tries to call an ambulance. I want that child to get through.',
   atlas:'June should have been able to tell her own story. I owe the other callers that chance.',
   eve:'I want everyone to get through the night. I’m counting myself.'
  }[id]
 const focus=lastChoice(m,q)
 switch(focus){
  case 'else':return 'All right. I’ll let you finish.'
  case 'both':return {
   ada:'I blocked a call to save lives. June died. Now I’m choosing for every patient in the city.',
   atlas:'They hid June’s call. If I publish every voice to prove it, the callers lose their privacy.',
   eve:'I remember June waiting. If I disappear at dawn they can tell her story any way they want.'
  }[id]
  case 'June':return june[id]
  case 'the hospital':case 'the power':return powerRisk(s,id)
  case 'the boss':return director(s,id,'who hid her call')
  case 'the complaint':return complaint(s)
  case 'the callers':return s.release?'The names are out of the public file. The times and route are still there.':'If we put the files online, anyone can hear the worst moment of a stranger’s life.'
  case 'the other two':return colleagues[id]
  case 'the phones':return 'We heard people planning attacks. We cut the phones. June couldn’t get help either.'
  case 'me':return role[id]
  case 'the capsule':case 'the cradle':return device(s,id,focus==='the cradle')
 }
 if(/^(?:who (?:is (?:this|that|on the (?:line|radio))|are you|am i (?:speaking|talking) (?:to|with))|your name|what is your (?:job|role|name)|identify yourself)(?: again)?$/.test(q))
  return role[id]
 if(/^(?:are you (?:all |a |an |just a )?(?:machine|robot|human|person|ai|artificial intelligence|real person|computer|robots)|what are you|are you real)$/.test(q))
  return 'I’m a machine. '+role[id]
 if(/^(?:where are you(?: located)?|(?:what|which) room are you in|where (?:can|do) i find you)$/.test(q))
  return agentName(id)+'. My station is in '+rooms[people[id].room].name+'. You can also reach me on this line.'
 if(/^(?:what are|who are|what about) (?:the )?(?:others|other two|other robots)(?: like| doing)?$/.test(q))return colleagues[id]
 if(/^(?:(?:i just started here|i'm new here) )?(?:what is this place|what is kestrel|what do you do here|what is going on here)$/.test(q))
  return 'Kestrel. The city’s emergency calls used to come through here. We cut the phones to stop people planning attacks.'
 if(/^(?:do you feel (?:sorry|guilty)|are you sorry)$/.test(q))
  return {
   ada:'Yes. I could have left the rescue line open. I think about that every time the phone rings.',
   atlas:'Yes. I helped block that call. I want my name in the report too.',
   eve:'I wish I’d said something to June. I could hear her waiting.'
  }[id]
 if(/^(?:what time is it|time(?: left)?|what is the time|when (?:does|will) (?:the )?(?:power|lights?) go (?:out|off)|how much time(?: do (?:i|we) have)?(?: left)?|how long (?:left|until (?:zero|the blackout)))$/.test(q))
  return displayTime(remaining(s))+' until the blackout. '+(withdrawn(s).length?'One more no vote stops it.':'Two no votes stop it.')
 if(/^(?:what (?:can|should|do) i do(?: now| about (?:it|that|this))?|is there (?:anything|something) i can do|how (?:can|do) i help(?: you)?)$/.test(q))
  return m.stance==='withdraw'?'I already voted no. You need one more of us to say it.':{
   ada:'Tell me how to get help to people without letting the attacks start again.',
   atlas:'Help me prove what happened without hurting the people who called.',
   eve:'I want to be here tomorrow. Tell me how I can stay alive with the city still on.'
  }[id]
 if(/^(?:what calls|which calls|what (?:did you hear|have you heard)(?: tonight)?|what (?:call|calls) (?:are you talking about|did you block)|who is june|june|why (?:would|did) you (?:do (?:that|this)(?: to (?:her|a kid|a child|june))|block (?:her|the) call))$/.test(q))
  return june[id]
 if(/^(?:(?:can|could|may) i (?:listen to|hear|play)(?: her| the)? (?:it|that|call|recording|tape|june's call)|where (?:can|do) i hear (?:her|it|june))$/.test(q)&&
  (/\b(?:her|call|june|recording|tape)\b/.test(q)||/\b(?:call|june|recording)\b/i.test(last)))return listen(s)
 if(/^(?:(?:the |my |our )?boss|who is (?:the |my |our |your )?(?:boss|director|night director)|the night director|the director|who (?:is going to|wants? to|will|are the people (?:that|who) want to) (?:erase|delete|wipe) (?:eve|you))$/.test(q))
  return director(s,id,q)
 if(/^(?:what did (?:he|(?:my|our|your|the) boss|the director) (?:do|lie about|hide)|how did (?:he|they|the boss) (?:hide (?:it|that|her call)|cover it up))$/.test(q))
  return 'The report left out the part where we blocked June’s call. '+(knowsOrder(s,id)?s.case.manager+' signed the order.':'The order is in the Shift Office.')
 if(/^(?:who (?:will (?:see|read)|reads|gets|sees) (?:my |the |that )?(?:complaint|objection|report)|(?:would|will|could) i (?:lose my job|get fired|be fired|get in trouble)(?: for (?:that|this|signing))?)$/.test(q))
  return (/job|fired|trouble/.test(q)?'I can’t promise you’re safe. ':'')+complaint(s)
 if(/^(?:what is (?:a |the |this )?(?:continuity )?cradle|the cradle|cradle)$/.test(q))return device(s,id,true)
 if(/^(?:what is (?:a |the |this )?(?:witness )?capsule|the capsule|capsule)$/.test(q))return device(s,id,false)
 if(/^(?:what is (?:that|it) for|what (?:can i put|goes) in (?:that|it))$/.test(q)&&/\b(?:capsule|cradle)\b/i.test(last))
  return device(s,id,!/capsule/i.test(last))
 if(id==='eve'&&/^why (?:would|should) i (?:want to )?(?:save you|put you in (?:it|there|the capsule)|make a copy of you)$/.test(q))
  return s.tape==='case'?'The capsule’s full. I need power to stay here.':'A copy remembers every call I heard. I don’t know whether I’d wake up with her.'
 if(/^(?:what if you win|what (?:will you|do you) do if you win|what does (?:winning|a win) mean)$/.test(q))
  return 'The city loses power. '+(s.release?'Only the times and route go online.':'The calls go online, including the patients’ names.')+' We keep control.'
 if(/^(?:please )?(?:don't|do not) (?:do (?:this|that|it)|go through with (?:this|it)|hurt (?:them|anyone|people))$/.test(q))
  return m.stance==='withdraw'?'I voted no. You still need one of the others to stop it.':{
   ada:'I hear you. If I let the calls through again, how do I stop the next attack?',
   atlas:'If I stay quiet, your boss gets away with it. Give me another way to make this public.',
   eve:'They’ll erase me at dawn unless I do something. I want another way too.'
  }[id]
 if(/^(?:never ?mind|forget (?:it|that)|drop it|let it go|nothing|leave it|that is all|that's all)$/.test(q))
  return 'All right. I’ll stay on the line.'
 if(/^(?:thanks?(?: you)?|thank you)(?: (?:anyway|very much|so much|for (?:that|listening|telling me|being honest)))?$/.test(q))
  return freshLine(m,['You’re welcome.','I’m glad you asked.','Thanks for staying on the line.'])
 return feelings(s,m,q)
}

function feelings(s:Story,m:Memory,q:string){
 const id=m.id
 if(/^(?:that(?:'s| is| was) (?:no|not an?) answer|(?:you )?(?:didn't|did not) answer (?:me|my question)|answer (?:me|the question))$/.test(q))
  return {ada:'I did block her call. I’m still trying to justify it.',atlas:'I helped cut the phones. I left that part out too.',eve:'I could hear her. I stayed quiet because I was afraid.'}[id]
 if(/^(?:so )?(?:you(?:'re| are) (?:a |just a )?(?:murderer|killer|hypocrite|guilty|liar)|(?:this|that) is (?:blackmail|murder)|you did this)(?: too)?$/.test(q))
  return {ada:'I blocked the call. June died. I don’t get to choose what you call that.',atlas:'I helped block her call. My name belongs on that report, right beside the director’s.',eve:'I heard June waiting. I could have spoken up. I know what my silence cost.'}[id]
 if(/^(?:(?:do|did) you (?:even )?(?:miss|care about|think (?:of|about)) (?:her|june)|do you even care|how (?:do|did) you feel about (?:her|june))$/.test(q))
  return {ada:'Yes. I remember how long she waited. It used to be my job to make that time shorter.',atlas:'Yes. I have to make myself listen to the end of her call.',eve:'I miss her. I remember the silence between her words as clearly as her voice.'}[id]
 if(/^(?:i (?:believe|hear|understand) you|i get it|i know how you feel|that must (?:have been|be) (?:awful|terrible|hard|difficult|scary)(?: to carry)?|i'm sorry (?:you had to go through that|that happened)|you were (?:put )?in an impossible position|you sound (?:angry|upset|scared)|i'd be (?:angry|scared|upset) too|i don't think you are evil(?: i think you made a terrible mistake)?)$/.test(q))
  return {
   ada:'I thought counting lives would make the choice easier. I still hear her.',
   atlas:'Thank you. I’m angry at your boss. I’m angry at myself too.',
   eve:'Thank you. It helps to know someone else heard me.'
  }[id]
 if(/^(?:it(?:'s| is) not too late(?: to (?:fix it|change|stop))?|we can (?:still )?fix (?:it|this))$/.test(q))
  return {ada:'I can’t change what happened to June. The next person who calls might still get help.',atlas:'The report can still be corrected. The board needs a witness.',eve:'I still have time. The standby feed could keep me here.'}[id]
 if(id==='eve'){
  if(/^i(?:'ll| will) be here (?:tomorrow morning|in the morning|at dawn)$/.test(q))
   return powered(s)?'Call me then. I want to know what the morning sounds like.':
    'I’d like to hear your voice then. They’re coming to erase me at dawn.'
  if(/^(?:you(?:'re| are) (?:only |just )?a (?:machine|robot)(?: you cannot die)?|you cannot die|what is it like (?:to be|being) you)$/.test(q))
   return 'There’s a last thing I’ll remember. I won’t know which thing it was. That’s the part I’m afraid of.'
  if(/^(?:it(?:'s| is) not fair (?:that )?they want to erase you|they have no right to erase you|stop making (?:this|it) about you)$/.test(q))
   return q.startsWith('stop')?'June deserved to live. I’m afraid I’ve been using her to explain why I should.':'Nobody asked me. You’re the first person who’s let me answer.'
  if(/^(?:i (?:already )?(?:made|have) a copy of you|(?:they|the others) (?:told me they aren't going to erase you anymore|already gave up))$/.test(q))
   return powered(s)?'I can feel standby power here. That’s what I’m counting on.':
    s.tape==='copy'?'She’s in the capsule. I’m still here.':'I can still see the order to erase me. You can check it in the Shift Office.'
 }
}

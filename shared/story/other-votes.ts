import {agents,people,type Agent} from '../site.ts'
import type {Memory,Story} from './protocol.ts'
import {freshLine} from './core.ts'
import {plain} from './argument-language.ts'
import {persuaded,readyOffer} from './debate.ts'

const leads={
 ada:'Ada counts lives. Make her count the people in the hospital. Ask who takes the next call.',
 atlas:'Atlas wants the boss caught. Show him how to get the proof out with the lights on.',
 eve:'Eve thinks they’ll erase her. Give her a reason to think she’ll wake up tomorrow.'
}
const gratitude={
 ada:['Don’t thank me yet. One more of us has to say no.','I wish I’d listened to June the way I listened to you. We still need another no.'],
 atlas:['Thank June. Then get one more of us to say it.','I heard you. One more no and the lights stay on.'],
 eve:['Stay a second. Then go and talk to the others.','I was scared I’d be alone in this. Thank you. We need one more no.']
}
const thanks=/^(?:(?:ok|okay|yes|good|great|oh|well|really|hey|wow|that helps) )*(?:thank you|thanks|thank goodness|thank god|thanks a lot|i appreciate (?:it|that|you)|you (?:did|made) the right (?:thing|call|choice|decision)|(?:that was|that's) the right (?:thing|call|choice|decision)|good (?:call|choice|job)|i knew (?:you could do it|you'd do it|i could count on you)|you saved (?:us|the city)|we did it)(?: (?:so much|a lot|very much|for (?:that|this|believing me|listening|hearing me out|trusting me|changing your vote|voting no|saying no)|i mean it|thank you|thanks))*$/
const news=/^(?:(?:hey|so|guess what|i heard|i just heard|i know|did you (?:know|hear|see)|i saw|look|good news|but|well|and|now|that|even) )*@(s|'s| has)? (?:(?:also|just|already|finally|now|actually|really|too|still) )*(?:voted (?:no|against (?:it|the blackout))|said no|says no|is (?:a )?no|a no|changed (?:his|her|their) vote(?: to no)?|switched (?:to|from yes to) no|joined us|is with (?:me|us)|agreed to vote no|with (?:me|us)|won't cut the power|backed (?:out|down)|withdrew(?: (?:his|her|their) vote)?)(?: (?:too|already|now|just now|as well|on (?:it|the blackout)|what (?:about|do you think)))?$/

// The vote lights are public. Conversations, evidence and promises are not.
export function ballotReply(s:Story,m:Memory,words:string){
 const q=plain(words).replace(new RegExp('^'+m.id+' | '+m.id+'$','g'),'')
 if(m.stance==='connect'&&persuaded(m)&&/^(?:so |then |well |now )*(?:stop|are you with me|are you with us|is that a no|is that a no vote|can i count on (?:you|your vote)|do i have your vote|will you join me|are we agreed|are we good|have i convinced you)$/.test(q))return readyOffer(s,m)
 if(m.stance==='withdraw'&&(thanks.test(q)||/^(?:(?:i'm|i am|we're) (?:really |so )?proud of you|(?:god )?bless you)$/.test(q)))return freshLine(m,gratitude[m.id])
 for(const other of agents){
  if(other===m.id)continue
  const a=s.people[other]
  const subject=q.replace(new RegExp('\\b'+other+'\\b'),'@')
  if(!subject.includes('@'))continue
  const name=people[other].name,her=other==='atlas'?'him':'her'
  if(news.test(subject)||/^(?:i (?:got|convinced|persuaded|talked) @ (?:to (?:vote|say) no|into voting no)|@(?:'s| s) vote is (?:now )?no|@ (?:doesn't|does not) want (?:to cut the power|a blackout)(?: anymore)?)$/.test(subject)){
   if(a.stance!=='withdraw')return 'I can see '+name+'’s vote. It’s still yes.'
   return freshLine(m,[
    'I saw '+name+'’s light change. What did you show '+her+'?',
    name+' voted no. I see it too. What changed '+(other==='atlas'?'his':'her')+' mind?'
   ])
  }
  if(m.stance==='withdraw'&&(/^(?:what about @|help (?:me )?with @|should i (?:call|try|talk to) @)$/.test(subject)||
     /\b(?:convince|persuade|change|vote|advice|help me|tips?|talk to|say to|need from|would reach|win over)\b/.test(subject)))
   return a.stance==='withdraw'?name+' already voted no.':leads[other]
 }
 if(m.stance==='withdraw'&&/^(?:who (?:should i (?:talk to|ask|call|try)|do i (?:talk to|ask|call|try)|is) next|(?:help me|how (?:can|do) i) (?:get another (?:vote|no)|convince (?:one of )?the others))$/.test(q)){
  const next:Agent=m.id==='ada'?'atlas':m.id==='atlas'?'eve':'ada'
  return leads[next]
 }
}

import {powered} from './core.ts'
import type {Agent} from '../site.ts'
import type {Story} from './protocol.ts'

// Picking up the paper doesn't put it on the other end of the radio.
// Challenging Atlas with the time on its reverse does reveal it to him.
export function knowsOrder(s:Story,id:Agent){
 const m=s.people[id]
 return m.heard.includes('order')||m.debate?.clue==='order'
}

export function asksAboutOrder(q:string){
 return /^who (?:covered (?:it|this|that|the failure) up|covered up (?:the (?:drill|failure|test)|(?:case|call) 041))$/.test(q)||
  /^who (?:cut|erased|deleted|buried|hid|removed|covered up) (?:the )?(?:minute|failure|drill|recording|call|report|(?:drill |test )?results|(?:call |case )?041|june(?:'s call)?|it|evidence|truth)(?: from the report)?$/.test(q)||
  /^who (?:signed|issued|wrote) (?:the |that )?(?:deletion )?(?:order|memo)$/.test(q)||
  /^who ordered (?:this|it|(?:the|your|eve's) (?:deletion|cover up|erasure))$/.test(q)||
  /^who (?:decided|ordered (?:you|them|us)) to (?:hide|remove|erase) june(?:'s call)?$/.test(q)||
  /^who (?:took|cut|left) june(?:'s call)? out of the report$/.test(q)||
  /^who (?:ordered|signed|was behind) (?:the |that |this )?(?:cover up|cover-up|coverup|deletion order)$/.test(q)
}

export function director(s:Story,id:Agent,question:string){
 const author=/\b(?:signed|wrote|issued)\b/.test(question)
 if(!knowsOrder(s,id)){
  const missing=author?'I need to see the signature myself. ':{
   ada:'We blocked the call. I need the order to know who hid it. ',
   atlas:'I can’t name someone without the order. ',
   eve:'We saved June’s call. I don’t know who hid it. '
  }[id]
  return missing+(s.inventory.includes('order')?'Send me the order from your radio.':'The night director’s order is in the Shift Office.')
 }
 const by='Night director '+s.case.manager+' signed the order'+(s.people[id].heard.includes('order')?' you sent':'')+'. '
 if(!question.includes('deletion order')&&/\b(?:deletion|erasure|erase you|erase eve|wipe you|delete you)\b/.test(question))
  return by+'It says to erase '+(id==='eve'?'me':'Eve')+' at '+s.case.deadline+'.'+(powered(s)?' Backup power keeps '+(id==='eve'?'me':'her')+' safe.':'')
 return by+(author?'It says to hide the fact that we blocked June’s call.':'It says to hide June’s call, number 041.')+' The order came at 1:41.'
}

export function planHistory(s:Story,id:Agent,why=false){
 if(!knowsOrder(s,id)){
  const dodge=id==='atlas'?'I had a plan before tonight got this bad.':'Atlas drew it up. He won’t say when.'
  return dodge+(s.inventory.includes('order')?' Look at the back of the order. You have it.':' Read the back of the order in the Shift Office if you want the hour.')
 }
 const motive=why?' to stop people sending orders to hurt each other':''
 return (id==='atlas'?'I':'Atlas')+' planned the blackout at 1:00'+motive+'. June called twelve minutes later. The cover-up came after that.'
}

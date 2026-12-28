import {notes} from '../room-notes.ts'
import {locations} from '../site.ts'
import type {Memory,Story} from './protocol.ts'

// Quoting a speaker or reading a posted question is not a concession.
// Compare only to words actually on this channel, or a note the player
// read. Explicit references to a written source can identify it too.
const filler=new Set(('a an the and or but so to of in on at for from with by is are was were be been am do does did not no yes it its this that these those there here i me my you your we our he she they them his her their what who when where why how if then than as like just okay ok well um uh yeah know really gonna going get got have has had will would can could should about out up all any some one').split(' '))
const plain=(text:string)=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()
const content=(text:string)=>plain(text).split(' ').map(w=>w.replace(/'(s|re|ll|ve|m|d|t)$/,''))
 .filter(w=>w.length>1&&!filler.has(w)).map(w=>w.replace(/(ing|ed|s)$/,''))
const paper=/\b(?:note|paper|sign says|poster|memo|it says|says here|this one says|who (?:wrote|write)|did you write|handwriting|wrote this)\b/
const echo=/\b(?:you said|you told me|you(?:'re| are) saying|so your boss|did you say|you want to remember even|which parts)\b/
const conclusion=/\b(?:(?:so|then|instead|but|therefore|that means) (?:maybe|leave|keep|you (?:could|can|should|need|don't|must)|we|let|just|please|vote|why|i\b|i'll|don't|stop|try)|i (?:can|will|promise|swear|disagree)|i'll|we'll|(?:vote|say) no|give me (?:the|your) (?:digit|code))\b/
export function quotation(s:Story,m:Memory,line:string){
 const q=plain(line)
 const reading=paper.test(q),citing=echo.test(q)
 if(conclusion.test(q)&&!/^(?:you said|the (?:note|paper) says) (?:i'll|i will|i can|we'll)/.test(q))return
 const words=content(q)
 if(words.length<3)return
 function repeats(source:string,cue:boolean){
  const known=new Set(content(source))
  const shared=words.filter(w=>known.has(w))
  if(new Set(shared).size<2)return false
  // Leave room for the player to propose an alternative using the same
  // nouns. Without attribution, require the quoted clause itself.
  const share=shared.length/words.length
  return cue?share>=.45:share>=.75&&plain(source).includes(q)
 }
 if(citing||words.length>=4&&!line.includes('?')){
  for(let i=m.history.length-1;i>=0;i--){
   const h=m.history[i]
   if(h.speaker===m.id&&repeats(h.body,citing))return 'voice'
  }
 }
 for(const room of reading?locations:s.notesRead??[]){
  const n=notes[room]
  if(repeats(n.title+' '+n.body+' '+n.aside,reading))return 'paper'
 }
}
// A quoted premise followed by the player's own conclusion can earn
// credit for that conclusion. Never import authority from the premise.
export function afterQuote(s:Story,m:Memory,line:string){
 const q=plain(line)
 if(!paper.test(q)&&!echo.test(q))return
 for(const join of line.matchAll(/(?:[,.?!…"”]\s*|\s+)(?:so|but|then|instead|therefore|that means)[, ]+\s*(?=\S)/gi)){
  const source=line.slice(0,join.index).trim()
  const own=line.slice(join.index!+join[0].length).trim()
  if(!quotation(s,m,source)||plain(own).length<2)continue
  return own
 }
}
export function quotedReply(m:Memory,type:'voice'|'paper',line:string){
 if(type==='paper')return {
  ada:/hospital|ventilator|power/i.test(line)?'I don’t know the handwriting. I know I left the hospitals on that list.':'I don’t recognise the handwriting. Tell me what you make of it.',
  atlas:'There’s no signature on that note. I can tell you what I put on the record.',
  eve:'I remember the words. I couldn’t see who was holding the pen.'
 }[m.id]
 return {
  ada:'I said it. I was sure then. Tell me what you think I missed.',
  atlas:'Those are my words. I want to know where you stand.',
  eve:'Yes. That’s what I told you. I’m listening.'
 }[m.id]
}


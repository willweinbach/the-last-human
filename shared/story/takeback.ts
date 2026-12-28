import type {Pledge} from './protocol.ts'
import {withoutQuotes} from './repairs.ts'

// People rarely take back a promise in one neat sentence. They give a
// reason, soften it or change their mind halfway. Read each clause: a
// clear "I take it back", or a refusal of the very thing they promised.
// Worry, questions and complaints are neither. A later "I'll do it" wins.
export type Target=Pledge|'dawn'
export type Taken={target:Target;sure:boolean}
const topic:Record<Target,RegExp>={
 testify:/\b(?:sign\w*|signature|report|complaint|forms?|statement|papers?|document|affidavit|objection|testif\w*|witness|my name)\b/,
 manual:/\b(?:phones?|calls?|people|team|crew|dispatch\w*|operators?|headsets?|lines?)\b/,
 fix:/\b(?:route|rescue|line|phones?|map|fix\w*|repair\w*|reopen\w*)\b/,
 proof:/\b(?:proof|seal\w*|recording|tape|original|evidence|case)\b/,
 privacy:/\b(?:names?|hid(?:e|ing)|mask\w*|voices?|private|addresses|filter\w*)\b/,
 copy:/\b(?:cop(?:y|ies|ying)|back(?:ing)? (?:you )?up|backup|capsule)\b/,
 power:/\b(?:power|cradle|awake|standby|lights|running)\b/,
 witness:/\b(?:story|statement|testimony|words)\b/,
 dawn:/\b(?:eras\w*|delet\w*|wip\w*|dawn|morning|stop(?:ping)? them|let(?:ting)? them|(?:on|by) your side|in the way|stand(?:ing)? up|speak(?:ing)? up|protect\w*|defend\w*|with you|there for you|remember\w*)\b/
}
// The verb that would keep each promise. "I can't find the form" is a
// problem to solve. "I can't sign the form" takes the promise back.
const action:Record<Target,RegExp>={
 testify:/^(?:sign|put|testif|be|have|go)/,manual:/^(?:get|put|bring|fix|staff|run|restore|connect|call|turn|answer)/,
 fix:/^(?:fix|repair|open|reopen|test|get|make)/,proof:/^(?:seal|sav|keep|protect|stor|take)/,privacy:/^(?:hid|mask|filter|protect|keep|cover)/,
 copy:/^(?:cop|mak|sav|back|tak|carry)/,power:/^(?:keep|giv|send|feed|leav|bridge|hold|power)/,witness:/^(?:tell|keep|sav|carry|tak)/,
 dawn:/^(?:be|stop|stand|protect|defend|stay|speak|fight|keep|let|remember|carry)/
}
const does=/^(?:do|doing|go through|keep|keeping|manage|help|commit|honou?r|follow|promise|make|go through)\b/
const again=/\b(?:take (?:it|that|this|my (?:word|promise|offer)|the promise|what i said) (?:back|off)|taking (?:it|that|this) back|take back (?:my|the|what|that)|(?:take|get|leave) my (?:name|promise) (?:off|out|back)|chang(?:e|ed|ing) my mind|(?:cancel|unmark|undo|cross out|strike|drop|erase|delete|take (?:out|off)|scratch) (?:that|the|my|this) (?:promise|mark|deal|offer|word|note)|call(?:ing)? it off|spoke too soon|talking too fast|shot my mouth|(?:the |our )?deal(?:'s| is) off|don't count on (?:me|it|that)|no longer (?:want|going|able|willing)|(?:back|pull)(?:ing)? out|count me out|leave me out|i'm out|not (?:gonna|going to) happen|without me|let you down on (?:it|that|this)|my name(?:'s| is)(?: not|n't) going)\b/
const slip=/\b(?:should(?:n't| not| never) have (?:said|told|promised|offered|agreed)|should never have|wish i (?:hadn't|had not|had never)|forget (?:about )?(?:it|that|what i (?:said|told|promised))|scratch that|i lied|was lying|(?:find|get|have to be|will be|will have to be|ask) (?:somebody|someone) else|(?:somebody|someone) else (?:will|has|must|can|should))\b/
const refusal=/\bi(?:'m| am|'d| would)?(?: (?:really|just|actually|definitely|honestly|also|still))* (?:can't|cannot|can not|won't|will not|rather not|refuse to|(?:don't|do not) (?:want to|wanna|want|think i(?:'m going to|'m gonna| am going to|'m| can| will|'ll| should))|don't|do not|not (?:going to|gonna|able to|willing to)|not)\b ?(.*)$/
const positive=/^(?:ever |just )?(?:let (?:them|you|anyone|anybody|it)|forget|leav|abandon|giv\w* up|los|quit|lie|lying|hurt|fail|hang|walk away|stop (?:try|fight|help))/
const generic=/^(?:\w+ )?(?:(?:with|through|to|for|of) )*(?:it|that|this|so|my (?:word|promise)|the promise|for you|you|anymore|after all)?$/
const doubt=/\b(?:(?:don't|do not)(?: even)? know|not sure|no idea|what if|might|scared|afraid|worried|in case|hope)\b/
const going=/\b(?:i(?:'m| am) (?:still |just )?(?:doing|getting|signing|making|copying|fixing|trying|on it|(?:going to|gonna) (?:do|try|sign|make|fix|get|copy|stop|be))|i(?:'ll| will) (?:still |just )?(?:do|try|sign|make|manage|get|fix|copy|keep|be|stop|find a way|figure)|still (?:doing|trying|going to|will|gonna|on it)|just (?:show|tell|give) me|(?:somebody|someone)(?:'s got| has got|'s| has) to|let them (?:come|try|fire)|past me|i meant (?:it|what i said))\b/
const question=/^(?:(?:and|so|but|well|ok|okay|wait|hey) )*(?:what|why|how|who|when|where|which|does|do|did|is|are|if|can|could|will|would|should)\b/
const elsewhere=/\b(?:vot(?:e|es|ing)|digit|switch|blackout|threat\w*)\b/


// Guard the speaker and scope of a refusal before matching a promise. A
// report, a question, or denying a withdrawal leaves the obligation intact.
const reported=/\b(?:(?:he|she|they|you|boss|director|ada|atlas|eve|kestrel) (?:told|said|says|asked|thinks|thought|made|wrote|claimed)|what if|suppose|imagine|if i|unless|on behalf of|for (?:someone|somebody|anyone) else)\b/
const keeping=/\b(?:(?:not|don't|won't|never|haven't|didn't|can't|wouldn't|couldn't|cannot|could not|do not|will not)(?: (?:really|ever|actually|going to|gonna|want to|mean to|intend to|just|trying to))? (?:take|taking|back|backing|pull|pulling|chang\w*|cancel|break|withdraw|forget|drop|erase|retract|give up|give in|give you up|let you down))\b/
const stuck=/\b(?:not yet|right now|yet|even find|where|how (?:can|do|to)|until|unless|for now|without your help|sign in|sign out|sign up|find|look for|see|locate|reach|access|open the door|understand|read|have to wait)\b/
const subjectChange=/\b(?:about|regarding|on) (.+)$/

export function takenBack(line:string,open:readonly Target[]):Taken|undefined{
 if(!open.length)return
 const speech=withoutQuotes(line).toLowerCase().replace(/[’‘]/g,"'")
  .replace(/\bi ain't\b/g,"i'm not").replace(/\b(do|ca|wo)nt\b/g,"$1n't").replace(/\bim\b/g,"i'm")
  .replace(/\bno way (?:am i|i'm|i am|i'll|will i)\b/g,"i'm not")
 const all=speech.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ')
 if(reported.test(all)||/\b(?:(?:doesn't|does not|don't|do not|didn't|did not) mean (?:that )?i|i (?:never|didn't|did not) (?:say|said|tell|told|claim|suggest)|sign (?:a new|a different|another) (?:deal|agreement|offer))\b/.test(all))return
 const about=open.filter(o=>topic[o].test(all))
 const change=subjectChange.exec(all)
 if(change&&!open.some(o=>topic[o].test(change[1]))&&!/\b(?:promise|offer|deal|word|it|that)\b/.test(change[1]))return
 let taken=false,exact:Target|undefined
 for(const sentence of speech.split(/(?<=[.!?;…])\s+/)){
  const asked=/\?\s*$/.test(sentence)
  for(const part of sentence.split(/[.!?;,–—…]+|\b(?:but|because|cause|cuz|so|and then)\b/)){
   const q=part.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()
   if(!q||question.test(q)||/\bif (?:i|you|we)\b/.test(q))continue
   if(asked||keeping.test(q)||reported.test(q))continue
   const said=refusal.exec(q)
   if(said&&positive.test(said[1]))continue
   if(!doubt.test(q)&&(again.test(q)||slip.test(q)&&(!/\b(?:wish|should)\b/.test(q)||/\b(?:promised|agreed|offered)\b/.test(q))&&(about.length||/\b(?:promise|word|deal|offer)\b/.test(all)))){taken=true;continue}
   if(!said){
    if(doubt.test(q))continue
    // "I can't copy you, but I'll sign it" keeps one and drops the other.
    if(going.test(q)&&!(exact&&open.some(o=>o!==exact&&topic[o].test(q))&&!topic[exact].test(q))){taken=false;exact=undefined}
    continue
   }
   if(doubt.test(q)||stuck.test(q))continue
   const words=said[1].split(' '),verbs=words.slice(0,1)
   const hit=open.filter(o=>topic[o].test(q)&&verbs.some(w=>action[o].test(w)))
   if(hit.length===1)exact=hit[0]
   else if(hit.length>1)taken=true
   else if(does.test(said[1])&&generic.test(words.slice(1).join(' ')||''))taken=true
  }
 }
 if(!taken&&!exact||!exact&&elsewhere.test(all))return
 // One promise, or one clearly named, needs no question. Otherwise ask.
 return {target:exact??about.at(-1)??open.at(-1)!,sure:!!exact||about.length===1||open.length===1}
}

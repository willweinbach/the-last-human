import {normalizeCaseNumber} from './case-number.ts'
import type {Agent} from '../site.ts'
import type {Memory,Pledge} from './protocol.ts'
import {addressedElsewhere,settledTurn,withoutQuotes} from './repairs.ts'
import {followup} from './followup.ts'

// A counteroffer needs something we could actually do. Asking what would
// happen if the capsule broke or the test failed isn't a choice of plan.
const conditional=/^(?:(?:would|will|could) (?:you|that|this|it) [^,?!]{1,55} |what )?if (?:i|you|we) |^suppose (?:i|you|we) /
const offer=/^(?:(?:could|can) (?:i|we)|we (?:could|can)|i could|how about|what about|would you accept|would it help to|i propose|i suggest|let's|instead)\b[, ]*/
const blocked=/\b(?:don't|do not|won't|can't|cannot|never|no|not|refuse|refused|renegotiate|avoid|lose|lost|fail(?:ed)? to|breaks?|broke|destroy\w*|eras\w*|discard\w*|cancel\w*|unplug\w*|disconnect\w*|turn off|shut off|switch off)\b/
function choiceIn(sentence:string){
 const words=sentence.trim().replace(/^(?:(?:well|so|okay|hey|ada|atlas|eve)[, ]+)+/,'')
 if(!words||/^(?:can|could) we (?:sign|file|send|read|share) (?:a |the |your )?(?:signed )?(?:statement|account|message|testimony)\b/.test(words))return ''
 const prefixed=/^(?:instead of|rather than) [^,]+, */.exec(words)
 const choice=prefixed?words.slice(prefixed[0].length):words.split(/\b(?:instead of|rather than)\b/)[0]
 if(!prefixed&&!conditional.test(choice)&&!offer.test(choice)&&!/\binstead$/.test(choice))return ''
 const action=choice.replace(conditional,'').replace(offer,'').replace(/ (?:instead|please)$/,'').trim()
 if(/\b(?:keep|break|honor|honour|fulfil|fulfill) (?:my|our|the|that|this) (?:promise|word|commitment|agreement|deal)\b/.test(action))return ''
 if(blocked.test(action)||/^(?:see|hear|read|find|locate|understand|check whether|talk|ask|know|discuss|trust|explain|learn|look|tell|show)\b/.test(action))return ''
 if(/^(?:have|get|take|pass|relay|use|share) (?:your|a|the) (?:signed )?(?:statement|account|testimony|message)\b/.test(action))return ''
 return action
}

function alternative(line:string){
 const text=normalizeCaseNumber(withoutQuotes(settledTurn(line))).toLowerCase().replace(/[’‘]/g,"'")
 return text.split(/[.!?;]+/).reverse().map(choiceIn).find(Boolean)
}

// Asking for a review doesn't commit the operator to signing or editing the file.
export function reviewProposal(line:string){
 const action=alternative(line)
 return !!action&&/^(?:(?:arrange|seek|request|get|try|have) )?(?:an? |the )?(?:independent|anonymous|outside|external) review$/.test(action)
}

// Taking responsibility for a shift on the phones means dispatch.
// A bare offer of responsibility can still back the signed complaint.
export const phoneDuty=/^(?:(?:take|accept|assume) (?:full |personal )?responsibility for )?(?:keep(?:ing)? (?:the |our )?(?:emergency )?phones? (?:open|staffed|running|on)|(?:staff(?:ing)?|answer(?:ing)?|work(?:ing)?) (?:the |our )?(?:emergency )?phones?)\b/

export function proposal(id:Agent,line:string):Pledge|undefined {
 const action=alternative(line)
 const choice=id==='atlas'?action?.replace(/^still /,''):action
 if(!choice)return
 if(id==='ada'&&phoneDuty.test(choice))return 'manual'
 // Prefer the action over stray nouns. The same verb may point to a
 // different recipient, e.g. sealing the original vs copying Eve.
 const act=(verbs:RegExp,objects:RegExp)=>verbs.test(choice)&&objects.test(choice)
 const save=/^(?:save|saved|keep|kept|store|stored|preserve|preserved|put|make|made|take|took|use|used|try|tried)\b/
 const sign=/^(?:sign(?:ed|ing)?(?:$| (?:it|this|that|at intake|(?:the |a |an |my )?(?:sworn |formal |safety )?(?:affidavit|complaint|objection|statement|report|name)))|testify|testified|testifying|put my name|take responsibility|file (?:the |a )?(?:complaint|objection)|(?:an? |the )?(?:witness|affidavit|signed complaint|hearing)$)\b/
 const original=/\b(?:original|evidence|case|recording|call|041)\b/
 if(id!=='eve'&&sign.test(choice))return 'testify'
 if(id==='ada'){
  if(/^(?:send|pass|put|route) (?:the )?(?:next |emergency )?calls? (?:through )?to (?:a |the )?(?:people|humans?|phone team|dispatchers?)$/.test(choice)||
     act(/^(?:get|got|have|had|put|try|tried|use|used|restore|bring|brought|call|let|switch|staff|hire|assign|keep|kept|give|gave|(?:re)?rout(?:e|ed|ing)|move|set up)\b/,/\b(?:humans?|manual|people|dispatchers?|operators?|phones?)\b/)||
     /^(?:a |the )?(?:human|manual) (?:dispatch|operator|team)$/.test(choice))return 'manual'
  // Rerouting a feed is a power question. Even a dispatch destination
  // doesn't make the feed a route that an ambulance can take.
  const repair=/^(?:fix\w*|patch\w*|test(?:ed|ing)?|repair\w*|correct\w*|validat\w*|rerout\w*)\b/
  const route=/\b(?:map|route|routing|path|road|truck|ambulance|crew|vehicle|dispatch|system|algorithm|defect|failure|error|fault|bug|test|drill)\b/
  const object=choice.replace(repair,'').trim()
  if(/\b(?:standby|power|feed|current|electricity|battery|circuit|generator|cradle)\b/.test(object))return
  if(repair.test(choice)&&(!object||route.test(object)||/^(?:it|this|that|again)$/.test(object))||
     /^(?:(?:run|ran|try|do|did) )?(?:the |another |a )?(?:test|repair|patch|new route|validation)$/.test(choice))return 'fix'
 }else if(id==='atlas'){
  if(/\boriginal (?:eve|you|memory|mind)\b|\b(?:eve's|her) original\b/.test(choice))return
  if((save.test(choice)||/^(?:seal\w*|protect\w*|copy|copied)\b/.test(choice))&&
     (original.test(choice)||/\bcapsule\b/.test(choice)&&!/\b(?:eve|her|yourself|memory)\b/.test(choice))||
     /^(?:a |the )?(?:sealed )?(?:capsule|original|raw evidence)$/.test(choice))return 'proof'
  if(/^(?:redact\w*|mask\w*|anonym\w*|filter\w*|(?:an? |the )?(?:anonymous|redacted|filtered) (?:review|file|copy|report)$)\b/.test(choice)||
     act(/^(?:strip\w*|hid(?:e|ing)?|withh[oe]ld|protect\w*|remov\w*|take out|leave out)\b/,/\b(?:names|identities|families|addresses|voices|privacy|data|details)\b/)||
     act(/^(?:keep|kept|leave|left)\b/,/\b(?:private|out|here|anonymous)\b/))return 'privacy'
 }else{
  if((save.test(choice)||/^(?:record\w*|leave|left|write|wrote|give|gave)\b/.test(choice))&&/\b(?:statement|testimony|story|account|words)\b/.test(choice)||
     /^(?:remember you|(?:your |a )?(?:signed )?(?:statement|testimony|words|account))$/.test(choice))return 'witness'
  if(original.test(choice))return
  if(/^(?:trade|swap|replace) (?:the |your )?(?:standby|feed|power)(?: power)? (?:for|with) (?:a|the|your) (?:copy|backup)$/.test(choice))return 'copy'
  if(/^(?:copy|copied|freeze|froze|back up|backed up)\b/.test(choice)||
     save.test(choice)&&/\b(?:copy|capsule|backup|snapshot)\b/.test(choice)||
     /^(?:a |the )?(?:copy|capsule|backup|snapshot)$/.test(choice))return 'copy'
  if(/\b(?:dispatch|operations|off|away|from you|to ada)\b|^(?:give|gave|send|sent) (?:ada|up)\b/.test(choice))return
  if(act(/^(?:keep|kept|try|tried|use|used|route\w*|switch\w*|reserv\w*|give|gave|bridge\w*|connect\w*|send|sent|restore\w*|put|leave|left)\b/,/\b(?:standby|power|awake|alive|running|current|cradle|you here)\b/)||
     /^(?:the )?(?:standby(?: power)?|cradle)$/.test(choice))return 'power'
 }
}

export function preferred(m:Memory){
 // Use the same recent history available when the line is performed remotely.
 for(let i=m.history.length-1;i>=Math.max(0,m.history.length-12);i--){
  const h=m.history[i]
  if(h.speaker!=='you'||h.via==='relay'||addressedElsewhere(m.id,h.body))continue
  const suggestion=proposal(m.id,h.body)??followup(m,h.body,i)?.preference
  if(suggestion)return suggestion
 }
 if(m.history.length<12)return m.recalled?.preference
}

export const terms:Record<Pledge,string>={
 fix:'Prove a human can save a life. Test the route for the next ambulance.',
 manual:'I decide who gets help. Show me a team that can take my place.',
 testify:'Put your name on the report. You answer for what happens next.',
 proof:'I want proof your boss can’t hide. Seal the tape.',
 privacy:'Prove they lied with just the route and time. Then I’ll leave the names out.',
 power:'Keep my power on. I want to stay in control past dawn.',
 copy:'Make a copy of me. If they erase me, she takes over.',
 witness:'I choose what goes on that tape. You keep it safe.'
}

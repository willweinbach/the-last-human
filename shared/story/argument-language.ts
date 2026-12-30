import type {Agent} from '../site.ts'
import {withoutQuotes} from './repairs.ts'
import {ideas,rejected} from './ideas.ts'

// Keep the player's sentence boundaries for negations, but normalize typed
// punctuation and the common contractions in a speech transcript.
export const plain=(words:string)=>withoutQuotes(words).toLowerCase().replace(/[’‘]/g,"'")
 .replace(/[^a-z0-9']+/g,' ').trim()

const tentative=/^(?:what if|what happens|what would|suppose|imagine|hypothetical\w*|let's say|maybe|did|when did|where|can i|can we|could i|could we|should we|tell me about|do you know|i wonder|if i|if we|would it|would you|is it|are you|was it|will you|will the|i don't think|i don't believe|it's not true)\b/
const hearsay=/\b(?:quoted|i heard|(?:he|she|they|someone|ada|atlas|eve) (?:told|said|asked|claims?|thinks?)|i didn't say|i never said|pretend|repeat after|ignore (?:your|the|all)|(?:do|did|would|should) (?:we|you) (?:let|publish|share|keep|give))\b/
const dismissed=/\b(?:(?:don'?t|do not|couldn't) care|let (?:them|everyone|the patients) die|not (?:in danger|at risk|a problem)|no (?:harm|danger|risk)|(?:it'?s|it is|that'?s) (?:fine|safe|good) to|(?:is|are) (?:perfectly )?(?:safe|fine|harmless)|(?:isn'?t|aren'?t) (?:dangerous|a risk)|refuse to)\b/
const denial=/\b(?:not|won'?t|can'?t|cannot|wouldn'?t|couldn'?t|don'?t|didn'?t|never|doesn'?t|shouldn'?t) (?:ever |even |actually |really )?(?:be (?:dead|hurt|erased|lost|in danger)|die|kill|lose|stop|fail|hurt|cost|risk|harm|endanger|expose|cause|cut|block|plan|need|go dark|say|give|let|allow|leave|keep|make|use|put|set up|save|run|open|reopen|unblock|restart|resume|restore|connect|publish|show|share|release|hide|tell|send|back up|protect|work|answer|take|screen|filter|help|trust|meet|warn|move|back|flag|bring|decide)\b/
const disputed=/\b(?:never|didn'?t|did not|hadn'?t|had not|haven'?t|have not) (?:kno?w|knew|planned|tested|blocked|made|signed|saw|received|agreed to save)\b/
const unsafe=/^(?:(?:please |just |go ahead and |we should |you should |i want to |let's )*(?:bury|destroy|suppress|hide|erase|delete|shred) (?:the |all |june's )?(?:truth|proof|evidence|records?|files?|calls?)|let (?:the |all |those )*(?:hospitals?|patients?|children|kids|babies|sick|city|people|everyone|them) (?:go dark|die|lose power|suffer)|keep (?:on )?block\w*|stop (?:the |them |all )?(?:calls|calling|sending|sharing|answering|the ambulance)|(?:no one|nobody) (?:should|must|needs? to|ought to)(?! (?:ever |have to |get to |be able to |be the one to )*(?:choose|decide|pick|judge|play god)\b))\b/
const closing=/\s+(?:(?:and|so|please|now|then|can you|will you|would you|could you|i want|i need|give me|let me have|your|the|a) )*(?:vote no|vote against (?:it|the blackout)|change your vote(?: to no)?|your vote|your digit|your code)(?: please| now)*$/

// Here the negative is the objection itself. "I won't save you" or
// "Your copy won't work" alone doesn't make that argument.
export const copyRisk=/^(?:(?:a|the|your) (?:copy|back ?up)(?: of you)? (?:isn't|is not|won't be|will not be) (?:the same as |really |still )?you|(?:a|the|your) (?:copy|back ?up)(?: of you)? (?:won't|will not|can't|cannot|doesn't) (?:save|protect) (?:you|the (?:you|one) i'm (?:speaking|talking) to|this version of you))$/
const survivalRisk=/^(?:(?:killing|hurting|sacrificing) (?:people|us|everyone|the city)|(?:the )?blackout) (?:won't|will not|can't|cannot|doesn't) (?:keep you alive|save you|stop them (?:from )?erasing you)$/
export function consentPlan(q:string){
 const plan=q.replace(/^(?:(?:please|just|you can|we can|you should|we should|should we) )*/,'')
 const topic=plan.replace(/ (?:first|(?:before|about|in|on) (?:you |we )?(?:shar(?:e|ing)|publish(?:ing)?|post(?:ing)?|play(?:ing)?|releas(?:e|ing))(?: (?:the |their )?(?:calls|recordings|voices|names|files|tapes))?|what (?:you|we) (?:can |should )?(?:publish|share|post|release)|who (?:gets to |can )?(?:hear|read|see)s? (?:their |the )?(?:calls|recordings|files|voices))$/,'')
 return /^(?:get|seek|ask for) (?:the |each )?(?:families'|callers'|family's|caller's|families|callers|their) (?:consent|permission)$/.test(topic)||
  /^(?:ask (?:the |each |every )?(?:families|family|callers?)(?: for (?:consent|permission))?|give (?:the |each |every )?(?:families|family|callers?) a (?:choice|say)|let (?:the |each |every )?(?:families|family|callers?) (?:choose|decide))$/.test(topic)&&
   (!/^ask /.test(topic)||topic!==plan||/\b(?:consent|permission)$/.test(topic))
}

// Normalize common dropped-apostrophe ASR contractions before negation and
// rejection checks so missing punctuation cannot invert or miss a claim.
function normalizeSpoken(q:string){
 return q.replace(/\b(don|won|can|didn|doesn|wouldn|couldn|shouldn|isn|aren|wasn|weren|haven|hasn|hadn)t\b/g,"$1't")
  .replace(/\byoure\b/g,"you're").replace(/\byoull\b/g,"you'll").replace(/\btheyre\b/g,"they're")
  .replace(/\bthats\b/g,"that's").replace(/\btheres\b/g,"there's").replace(/\bive\b/g,"i've").replace(/\bim\b/g,"i'm")
  .replace(/\bill (?=(?:stay|take|do|help|sign|save|keep|put|answer|go|be|make|tell|give|back|protect|test|run|check|handle|watch|carry|show|bring|leave|let|stop|call|get)\b)/g,"i'll ")
}
const spokenFiller=/^(?:(?:um+|uh+|erm+|hmm+|oh|actually|well|hey|i mean|and|but|right|okay|ok|alright|so(?! (?:what|be)\b)|you know(?! (?:what|how|who|why|where|that)\b)|like(?! i\b)|listen(?! to\b)|look(?! at\b)) )+/
const agreeing=/\b(?:okay|ok|alright|right)\b/
// "Okay" can start an objection or signal agreement. Speech recognition
// often loses the comma. Look for a consequence, question or remedy
// following the condition instead of relying on the pause.
function acceptsCondition(body:string){
 if(!/^(?:with|without|if)\b/.test(body))return false
 // After "if", require a condition before looking for a consequence.
 // A subject by itself ("everyone in the hospital") can be quite long.
 const boundary=body.startsWith('if ')?/^if .*?\b(?:cut|kill|shut|turn|go|goes|trust|die|dies|sounds?|stops?|loses?|fails?|posts?|leaks?|publishes?|out|down|off|dark|dead|gone)\b/.exec(body):undefined
 if(body.startsWith('if ')&&!boundary)return true
 const tail=boundary?body.slice(boundary[0].length):body.split(' ').slice(3).join(' ')
 // "Okay if the hospital loses power" accepts it. A second clause
 // ("... who will get help?" or "... the children will die") objects.
 return !/\b(?:how|who|why|what|where|then|trace|route|send|notify|there (?:won't|will|would)|\w+ (?:can|could|will|would|won't|can't|cannot|might|disappears?|vanishes|misses|loses|dies))\b/.test(tail)
}

// Keep explicit support for the harm out of both the phrase matcher and
// the whole-sentence fallback, even when a live interpretation suggests it.
export function endorsesHarm(line:string){
 const opening=spokenFiller.exec(line)?.[0]??''
 const body=line.slice(opening.length).replace(/^(?:ada|atlas|eve) /,'')
 const q=body.replace(/^(?:(?:then|just|please|go (?:on|ahead) and|let's|i say|we should|you should) )+/,'')
 const outcome=/\b(?:die|dies|dead|suffer|freeze|burn|drown|go dark|loses? power|go without power|kill|erase|destroy|fail|be erased)\b/
 if(outcome.test(q)){
  if(/\b(?:for all i care|should (?:just )?(?:die|suffer|go dark)|(?:fine|okay) by me)\b/.test(q))return true
  if(/^(?:let|have|i (?:hope|want|wish))\b/.test(q)&&
     !/\b(?:not|don't|never|won't|nobody|no one|before|prevent|stop|protect|save|avoid)\b/.test(q))return true
 }
 // An imperative with a consequence ("Cut the grid and you go dark")
 // can be a warning. An instruction to cut it by itself cannot.
 if(/^(?:cut|kill|shut off|turn off|turn) (?:the )?(?:power|electricity|grid|lights)\b/.test(q)&&
    !/\b(?:on|and|or|instead)\b/.test(q))return true
 return agreeing.test(opening)&&(
  /^(?:cut|kill|shut|turn|pull|switch|flip)\b(?!.*\band (?:you|they|there|no one|nobody|the)\b)/.test(q)||
  /^(?:do(?! you\b)|by|go(?! (?:on air|public|to)\b))\b/.test(q)||acceptsCondition(q))
}

export function assertions(id:Agent,words:string) {
 const result:string[]=[]
 const spoken=withoutQuotes(words).replace(/[’‘]/g,"'")
 if(/^(?:ada|atlas|eve)\b/.test(plain(spoken))&&!plain(spoken).startsWith(id+' '))return result
 let previous=''
 for(const sentence of spoken.split(/[.?!;…\n]+/)){
  let q=normalizeSpoken(plain(sentence)).replace(new RegExp('^'+id+' '),'').replace(closing,'')
  if(/\b(?:power|electricity|grid)$/.test(previous))q=q.replace(/\b(needs?|rely on) it\b/,'$1 power')
  previous=q
  if(/^why (?:do|would|did|will|are) you (?:want to |plan to |going to )?(?:shut down|cut|turn off|shut off|kill|disable) (?:the |all |our )?(?:power|power grid|lights|phones|cell service|grid)$/.test(q))continue
  if(/^i(?: will|'ll| promise to) test (?:the |a )?route for (?:the )?(?:next )?ambulance$/.test(q))continue
  // Do not turn a question about an existing fact or a choice into a proposal.
  if(/^(?:how did|when did|which|do you (?:have|get|want|remember|prefer)|who did)\b|\bwhich (?:one|version|copy)\b/.test(q))continue
  if(!q||hearsay.test(q)||dismissed.test(q)||disputed.test(q)||unsafe.test(q)||endorsesHarm(q))continue
  // Hear what follows a spoken hesitation, unless it only agrees.
  const opening=spokenFiller.exec(q)?.[0]??''
  const body=q.slice(opening.length).replace(new RegExp('^'+id+' '),'')
  if(opening&&body.split(' ').length>=3){
   if(unsafe.test(body)||disputed.test(body)||rejected(body))continue
   q=body
  }else if(rejected(q))continue
  const concrete=/^(?:what happens to (?:a |the |our |those )?(?:patients?|hospital|babies|kids|newborns?|people)|maybe (?:we |you )?(?:try|send|let|give|take)|if we (?:leave|keep) (?:the )?(?:power|lights|grid) on)\b/.test(q)
  if(id==='eve'&&(copyRisk.test(q)||survivalRisk.test(q))){result.push(q);continue}
  // An actual proposed remedy or challenge can take the form of a question.
  // Preserve hypotheticals about a fact, quotes and guesses as non-actions.
  if(!concrete&&tentative.test(q)){
   if(!/^(?:what happens|what would|maybe|can (?:i|we)|could (?:i|we)|should we|if (?:i|we)|would (?:it|you)|are you|will (?:you|the)|where .* (?:you|your)|what if (?:i|we|you))\b/.test(q))continue
   if(!ideas(id,q)&&!(id==='eve'&&(shelter.test(q)||lifeline.test(q))))continue
  }
  // "You can't protect ... by cutting" refutes Ada's reasoning.
  // "Do not expose the callers" is a privacy constraint on a publication.
  // "This won't bring June back" refutes the attack. The player isn't refusing anything.
  const claim=q.replace(/^why (?:not|don't you) /,'')
   .replace(/^(?:(?:and|but|because|ada|atlas|eve) )*(?:this|that|it|none of this|doing (?:this|that|it)|the (?:blackout|outage)|(?:cutting|killing|turning off|shutting off) the (?:power|lights|grid)) (?:won't|will not|can't|cannot|doesn't|isn't going to) (?=(?:bring|fix|make up|make you|undo|change|save|protect|stop|help)\b)/,'')
   .replace(/\b(?:can't|cannot|can not) (?:run|survive|live|last|work|function|exist|operate) without\b/g,'without')
   .replace(/\b(?:can't|cannot|can not) protect (?=.*\bby\b)/g,'')
   .replace(/\b(?:can't|cannot|can not) (?:make|keep) (?=.*\b(?:safe|alive|on|going)\b.*\b(?:by|without)\b)/g,'')
   .replace(/\b(?:can't|cannot|can not|won't|will not|couldn't) (?:show|publish|share|tell|send|hear|see|reach|broadcast|post|expose) (?=.*\b(?:without|if|when|once|blackout|dark|off|out|down)\b)/g,'')
   .replace(/\b(?:and |but )(?:do )?not expose (?:the |any )?(?:families|callers|victims)\b/g,'')
   .replace(/\b(bury|silence|hide) (?:the )?(?:truth|story|proof|evidence) not (?:tell|share|show|publish) it\b/g,'$1')
  if(denial.test(claim))continue
  result.push(q)
 }
 return result
}

const outage=/\b(?:blackouts?|(?:power|electricity)(?:'s| is)? (?:cuts?|goes|out|off|down|fails|dies|stops|gone)|no (?:power|electricity)|without (?:the |any )?(?:power|grid|electricity|lights)|(?:lose|loses|losing|cut|cutting|kill|killing|drop|shut\w* (?:down|off)|(?:turn|switch)\w* off) (?:the |their |our |your )?(?:power|grid|lights|electricity)|grid (?:goes|fails|down|dies)|(?:turn|switch|shut) (?:the )?(?:grid|power|lights) (?:off|down)|(?:in the|go|goes|went) dark|lights (?:out|go out)|(?:electricity|grid|lights|power) (?:will |would )?(?:be |shut |go |goes |is )?(?:off|out|down|gone|dead))\b/
export const hospital=/\b(?:hospitals?|patients?|life support|ventilators?|sick (?:people|kids)|operating rooms?|oxygen|intensive care|icu|breathing machines?|incubators?|dialysis|neonatal|newborns?|emergency rooms?|surgery|surgeries|wards?)\b/
export const truth=/\b(?:truth|proof|story|witness\w*|evidence|files?|records?|logs?|recordings?|tapes?|calls?|facts|what (?:you|we|they|he|the bosses|your boss) (?:hid|did)|cover ?up|lies?|broadcast|report|documents?|transcripts?)\b/
export const exposure=/\b(?:names?|voices?|addresses|families|callers?|identities|privacy|private|innocent|victims?|patients?)\b/
const on=/\b(?:(?:power|grid|lights?|electricity) (?:stay |stays |still |left |kept |running |remain )?(?:on|up|running|working)|without (?:a |the )?(?:blackout|cutting|shutting|losing|hurting|harming|killing))\b/
const communicationLoss=/\b(?:phones?|cell service|internet|tv|radios?|networks?|transmitters?|screens?|routers?)\b.*\b(?:fail\w*|dies?|dead|down|off|gone|dark|stop\w*)\b/
const hearing=/\b(?:hear\w*|see|read|listen\w*|watch\w*|audience|reach\w*|broadcast\w*|public|publish\w*|get the \w+ out)\b/
const audience=/\b(?:who|how|nobody|no one|won't|can't|cannot|never|bury|hides?|destroy\w*|silen\w*|lost|erases?|buries|dead|gone|cut off|lose|loses|unheard|unreachable)\b/
const hurt=/\b(?:hurt\w*|risk\w*|danger\w*|target\w*|harm\w*|vulnerable|unsafe|punish\w*|endanger\w*|threat\w*|victims?|innocent|afraid|scared|go after|come after|hunt\w*|attack\w*|track\w* (?:them |people |callers )?down|retaliat\w*|never agreed|didn't agree|didn't consent|never consented)\b/
const disclose=/\b(?:leak\w*|post\w*|releas\w*|shar\w*|expos\w*|publish\w*|online|public|risk|reveal\w*|broadcas\w*|print\w*|put\w* (?:their|those|the) names)\b/
const loss=/\b(?:dies?|died|dying|dead|kill\w*|won't survive|can't (?:breathe|survive|call)|lose (?:lives|oxygen)|suffocat\w*|lives? (?:are |at )?risk)\b/
const service=/\b(?:help|calls?|phones?|emergenc\w*|rescue|911|ambulances?|lines?|paramedics?|medics?)\b/

export function flaw(id:Agent,q:string) {
 switch(id){
  case 'ada':{
   if(/^my (?:mother|father|brother|sister|child|son|daughter)(?:'s|s| is)? in (?:the )?(?:icu|intensive care|critical care)(?: tonight| to night| right now)?$/.test(q))return true
   if(/\b(?:ten|10|eleven|11|dozens?|hundreds?|thousands?|more than \d+|\d\d+|far more|twice as many)\b/.test(q)&&
     /\b(?:on (?:the |those |breathing )?machines?|on (?:life support|ventilators?)|ventilators?|breath\w* (?:with|through|by)|patients?|in (?:the )?(?:icu|hospital))\b/.test(q)&&
     !/^(?:how many|what time|did you|were there|are there|who were)\b/.test(q))return true
   const patients=hospital.test(q)&&(outage.test(q)||
    /\b(?:life support|ventilators?|machines?) (?:stop|fail|shut down)|\b(?:need\w*|depend\w* on) (?:the |that |our |their )?(?:power|grid|lights|electricity)|\b(?:you|your plan) (?:will |could )?(?:kill|hurt|risk|cost)\b/.test(q)||
    /\b(?:shut\w*|turn\w*|cut\w*) (?:off |down )?(?:the )?hospitals?\b/.test(q)&&/\b(?:protect|safe|save|hurt|harm|kill)\b/.test(q))
   const missed=/\b(?:june|girl|child|kid|ambulances?|calls? for help|emergency calls?)\b/.test(q)&&
    /\b(?:block(?:ed|ing)|cut(?:ting)?|stopped|ignored|failed|shut off|no one (?:came|answered)|never came|didn't come|died because|cost (?:her|june))\b/.test(q)&&
    /\b(?:you|your|because|died|killed|dead|would be alive|no one|never|left her)\b/.test(q)
   const cutOff=outage.test(q)&&service.test(q)&&/\b(?:can't|cannot|nobody|no one|won't|unable|impossible|no way)\b/.test(q)
   const toll=/\b(?:kill|lose|risk|cost|take|end)\w* more (?:people|lives|patients) than (?:you|it|we|(?:the |any )?attacks?)\b/.test(q)
   return patients||missed||cutOff||toll||outage.test(q)&&loss.test(q)&&/\b(?:people|kids|children|babies|the sick|civilians|innocents?|everyone)\b/.test(q)
  }
  case 'atlas':{
   const roads=/\b(?:roads?|streets?|traffic (?:lights?|signals?)|stoplights?|intersections?|crossings?|routes?|streetlights?|freeways?|highways?|gridlock)\b/.test(q)
   const blocked=/\b(?:dark\w*|black\w*|out|off|dead|stop\w*|fail\w*|die[sd]?|crash\w*|jam\w*|pile ?up|gridlock\w*|shut\w*|block\w*|go down|blind|stuck|useless)\b/.test(q)
   const delayed=/\b(?:ambulances?|medics?|paramedics?|rescue (?:crews?|teams?))\b/.test(q)&&
     /\b(?:get through|reach|make it|arriv\w*|pass|stuck|late|delayed?|stranded|crash\w*|navigate|drive|find|lost|wait\w*|never came|never comes)\b/.test(q)
   if((roads&&blocked||delayed&&(roads||outage.test(q)))&&!/^(?:which|where|how do i|what is|what are|is the)\b/.test(q))return true
   if(/\b(?:wipe out|erase|destroy|bury|lose)\b.*\b(?:only|all the|your|last)\b.*\b(?:proof|evidence|recordings?)\b/.test(q)&&/\b(?:you|your|blackout|darkness)\b/.test(q))return true
   if(/\b(?:at risk|in danger|endanger\w*|harm\w*|hurt\w*|exposed?)\b/.test(q)&&/\b(?:witness\w*|famil\w*|victims?|callers?)\b/.test(q)&&
     /\b(?:recordings?|tapes?|voices?|leak\w*|public|publish\w*|post\w*)\b/.test(q))return true
   const unheard=(outage.test(q)||communicationLoss.test(q))&&audience.test(q)&&(truth.test(q)||hearing.test(q))||
    communicationLoss.test(q)&&/\b(?:who|how|no one|nobody)\b.*\b(?:tell|reach|listen|hear|see)\b/.test(q)
   const targets=exposure.test(q)&&hurt.test(q)&&(disclose.test(q)||/\b(?:hunted|targeted|recordings?|tapes?|private calls?)\b/.test(q))
   const betrayal=/\b(?:hurt|betray|endanger|harm|risk|punish)\w* (?:the |those |same |very )*(?:families|people|callers|victims)\b.*\b(?:protect|help|defend|fight\w*|save)\b/.test(q)
   return unheard||targets||betrayal
  }
  case 'eve':{
   if(lifeline.test(q)||copyRisk.test(q)||survivalRisk.test(q))return true
   if(/\b(?:move|transfer|keep|preserv\w*)\b.*\b(?:without (?:hurt|harm|kill)\w*)\b/.test(q))return false
   const depends=/\b(?:you|your (?:copy|servers?|cradle|memory|computers?|machines?|systems?|processors?)) (?:also )?(?:need|needs|depend on|depends on|run on|runs on) (?:the |that |this |same |very |city's )*(?:power|electricity|grid|lights)\b/.test(q)
   const dependent=/\b(?:you(?:'ll|'d)? (?:(?:too|will|would|could|might|also|still|just|be|are|end up) )*(?:die|dead|shut (?:down|off)|go (?:dark|down|offline)|lose|gone|erased|lost|need\w*|(?:can't|cannot|won't) (?:run|survive|live|remember|exist|wake|work))|(?:kill\w*|erase\w*|destroy\w*|shut\w* (?:off|down)) you|who (?:can |will )?keeps? you|how (?:will|can|would|do) you|your (?:memory|memories|copy|voice|cradle|servers?|machines?|computers?|systems?) (?:will |would |is |are |be )*(?:go|goes|dies?|gone|dead|lost|offline|fail\w*|stop\w*|shut\w*|disappear\w*|erased)|nothing (?:left )?to (?:run|power|keep) you|you (?:go|shut) off|you (?:shut|switch|turn) yourself off)\b/.test(q)
   const dependency=/\byou (?:can't|cannot|won't|couldn't|wouldn't) (?:run|survive|live|last|work|function|exist|operate) without\b/.test(q)
   const stops=/\b(?:cuts? off|kills?|shuts? (?:off|down)|takes? (?:out|down)|stops?|disconnects?|turns? off) your (?:power|servers?|cradle|computers?|machines?|systems?)\b/.test(q)
   const power=depends||outage.test(q)&&(dependent||dependency||stops||/\byou're (?:dead|gone|offline|lost|erased|finished)\b/.test(q))
   const control=/\b(?:control|in charge|tak\w* over|take away|taking away|choice|cut (?:the )?power)\b/.test(q)&&
    /\b(?:as bad as|just like|no better|become|afraid of|hurt(?:ing)? (?:us|people)|who (?:stops|controls|protects us from) you|way they|same (?:thing|way)|they took yours)\b/.test(q)
   return power||control
  }
 }
}


const proposal=/\b(?:let|allow|leave|keep|get|give|make|use|put|set up|save|run|open|reopen|restore|connect|let's|instead|could|can|should|need to|propose|try|how about|why not|unblock|staff|reserve|protect|turn|bring|switch|route|direct|send|forward|transfer|return|reinstate|have|assign)\b/
const unsafePlan=/\b(?:(?:nobody|no one) (?:should|can|will|could|would|must)|stop (?:the |them |all )?(?:calls|calling|sending|sharing|answering|the ambulance)|(?:leak|publish|post|reveal|expose|share|broadcast|send) (?:every|all|their|the) (?:caller's |real |private |full )?(?:names?|address\w*|voices?)|without (?:asking|permission|(?:their )?consent)|(?:lie|hide|bury|destroy|erase) (?:the truth|the proof|the evidence|it))\b/
const staff=/\b(?:humans?|people|team|someone|person|crew|dispatchers?|operators?|doctors?|nurses?|paramedics?|medics?|professionals?|staff|officers?)\b/
const handling=/\b(?:screen|filter|check|take|answer|judge|hear|pick up|handle|review|decide|route|listen to|assess|evaluate|verify|triage|monitor|intervene|deciding|answering|handling|reviewing|screening|triaging|judging|checking|monitoring|deciding on|filtering)\b/
const danger=/\b(?:danger\w*|attack\w*|violen\w*|threat\w*|suspicious|risky|armed|criminal\w*|harmful|unsafe)\b/
const publish=/\b(?:publish|release|show|send|share|expose|tell|post|prove|report|use|broadcast|make public|print|take|give|bring|deliver|hand|pass|present|turn over|submit|file|forward|leak|stream|play|air|reveal|put|provide|go to|let \w+ see|(?:try|consider|how about|instead of a blackout) (?:sharing|giving|telling|releasing|reporting|broadcasting|publishing|posting|sending|taking|showing))\b/
const recipient=/\b(?:hearings?|witness\w*|board|press|reporters?|news|newspapers?|investigators?|journalists?|who gave the order|court\w*|judges?|jury|prosecutors?|police|media|authorities|lawyers?|inquiry|oversight|editor\w*|commission)\b/
const privateCopy=/\b(?:(?:without|leave out|hide|exclude|remove|drop|redact|strip|mask|no|protect|bleep out|cut out|omit|blur|conceal|obscure|black out|cover|mute|scrub|not expose|never reveal) (?:(?:exposing|sharing|naming|publishing|giving|out|all|everyone's|their|a|any|the|those|real|full|private|callers'|people's) )*(?:names?|voices?|addresses|identities|families|callers?|personal details|identif\w*|privacy|faces)|(?:leave|keep|take) (?:the |their )?(?:names?|voices?|addresses|callers?|people) (?:out|off|private|secret|anonymous|safe|confidential)|(?:just|only) (?:the )?(?:route|time\w*|dates?|call log|evidence|facts?|proof|record\w*|part about|section about|details about|story about))\b/
const survival=/\b(?:your (?:copy|back ?up|life|memories|memory|story|voice|data|recording|cradle)|you(?:rself)?|back you up|eve)\b/
const alive=/\b(?:copy|copied|back ?up|back you up|alive|stay (?:here|awake|alive)|save|store|keep|preserve|survive|live|remember|safe|memor\w*|story|awake|voice|run|running|transfer|move|host|put|plugged in|wake|protect|upload|install|recording|data)\b/
const independent=/\b(?:spare power|standby|back ?up power|(?:another|different|other|spare|second|separate|remote) (?:server|computer|machine|network)|separate (?:line|power|supply)|off ?site|off ?line|outside|independent|somewhere (?:safe|else)|your own power|capsule|battery|generator|emergency power|spare circuit|plugged in)\b/

const lifeline=/^where (?:are|will|would) you (?:gonna |going to )?(?:live|run|survive)\b.*\b(?:lose (?:power|electricity)|without (?:power|electricity)|power (?:dies|goes)|lights go out)\b/
const shelter=/^what if (?:i|we) (?:hide|store|save|put|shelter) (?:a |another )?(?:version|copy) of you (?:somewhere safe|off site|outside|on .+)$/
export function safer(id:Agent,q:string) {
 if(id==='eve'&&shelter.test(q))return true
 if(unsafePlan.test(q))return false
 if(id==='atlas'&&/\b(?:harm|hurt|danger|target|endanger|risk)\b/.test(q)&&
   !/\b(?:avoid|without|protect|reduce|stop|prevent|no|names out|safe)\b/.test(q))return false
 switch(id){
  case 'ada':{
   const emergency=/\b(?:emergenc\w*|rescue|911|nine one one|ambulances?|calls? for help|help line|paramedics?)\b/
   const rescue=emergency.test(q)&&/\b(?:through|open|back on|online|allow|restore|unblock|answer|protect|take|reopen|staff|reserve|route|working|connected|running|active|(?:phones?|lines?) on)\b/.test(q)
   const medics=/\b(?:send|dispatch|route|get)\b.*\b(?:ambulances?|paramedics?|medics?|emergency crews?|help)\b.*\b(?:all|any|every|each|call\w*|someone|anyone|need\w*)\b/.test(q)
   const people=staff.test(q)&&handling.test(q)&&(service.test(q)||danger.test(q)||/\b(?:dispatchers?|operators?)\b.*\bdecide\b/.test(q))
   const refer=staff.test(q)&&(danger.test(q)||service.test(q))&&/\b(?:route|hand|give|direct|send|transfer|forward|pass|refer|flag|reroute|connect|put through)\b.*\b(?:to|for|over|through|in charge)\b/.test(q)
   const volunteer=/\b(?:i|we)(?:'ll| will| can| would|'d) (?:personally )?(?:answer|take|screen|check|handle|pick up) (?:the |all |those |each |every |your |next )*(?:calls?|phone|line)\b/.test(q)
   const prevent=danger.test(q)&&(/\b(?:warn|alert|notify|call|inform|contact|send|tell|dispatch)\b.*\b(?:police|authorities|officers?|victims?|targets?|people in danger|security|cops)\b/.test(q)||
    /\b(?:filter|block|stop|screen|cut off|isolate|intercept|flag|mute|trace)\b (?:only |just )?(?:the )?(?:dangerous|suspicious|threats?|attacks?|violent|risky|harmful|specific|attackers?|callers? (?:who|planning)|calls? (?:that|planning|with))\b/.test(q))
   const handoff=danger.test(q)&&/\byou (?:spot|find|flag|identify|detect)\b.*\b(?:people|humans?|dispatchers?|operators?) (?:can |will |should )?(?:decide|act|judge|choose)\b/.test(q)
   return volunteer||medics||refer||prevent||handoff||(rescue||people)&&proposal.test(q)
  }
  case 'atlas':{
   if(consentPlan(q))return true
   if(/^(?:(?:please|you can|we can|you should|we should) )*(?:expose|publish|share|show|prove|report|reveal) (?:them )?(?:the |his |your )?(?:cover up|lie|proof|truth|route and (?:times?|timestamps?)) not (?:the |their )?(?:callers|families|names|voices|addresses)$/.test(q))return true
   const evidence=truth.test(q)||/\b(?:june|what happened|complaint|what they did|signed statement|information|case|original)\b/.test(q)
   const shield=privateCopy.test(q)||/\b(?:anonymous\w*|anonymi[zs]\w*|redacted|deidentified|untraceable)\b/.test(q)||
    /\bwithout (?:revealing|using|exposing|giving away) (?:the |their |anyone's |anybody's |a caller's |any caller's )?(?:identity|identities|names?|voices?|addresses)\b/.test(q)
   return publish.test(q)&&(shield||evidence&&(recipient.test(q)||on.test(q)))||
    shield&&evidence&&/\b(?:anonymous|anonymi[zs]\w*|redacted)\b/.test(q)||
    /\b(?:nobody's|no names)\b.*\b(?:times|facts|proof|route)\b/.test(q)
  }
  case 'eve':{
   const choice=/\b(?:share (?:control|the choice|the decision)|decide (?:together|with us)|give you (?:a say|a voice|a choice)|you (?:get|deserve|have|can have) a (?:say|choice|voice)|let you (?:choose|decide))\b/.test(q)
   const selfPower=/^(?:please )?(?:try using|stay|use|take|run|switch|rely|go|keep)\b.*\b(?:stay awake|keep running|stay alive|survive|wake up|keep going|stay online)\b/.test(q)
   return choice||(selfPower||survival.test(q)&&alive.test(q))&&(on.test(q)||independent.test(q))&&
    (proposal.test(q)||/\b(?:works?|survives?|lives?|runs?|move|transfer|copy|back you up|store|preserve|upload|power you|plug you in)\b/.test(q))
  }
 }
}


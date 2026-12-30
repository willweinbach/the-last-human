import type {Agent} from '../site.ts'

// A channel supplies the subject of the conversation. A person can say
// "Give it to a judge" without naming the report again. Match the recipient
// and the act independently, and never use a prior channel's words.
const grid = /\b(?:lights?|power|grid|mains|current|electricity|energy|supply|generators?|batter(?:ies|y)|servers?|network|phones?|lines?|wi ?fi|internet|machines?|screens?|connection|signal|cell service|tv|computers?|life support|city|town|system|building|everything)\b/
const off = /\b(?:dies?|dead|dies out|g(?:o|oes) black|blac?k(?:s|ing)? out|gone|fails?|cuts?|cutting|without|kill(?:ing|s)?|unplug\w*|los(?:e|es|ing|t)|out|down|dark\w*|off|stop\w*|shut\w*|disconnect\w*|disabl\w*|silenc\w*|offline|pull the plug|nothing left|switch\w* off|no (?:more )?(?:power|electricity|lights|phones|service|internet|signal))\b/
const independent = /\b(?:with (?:all )?(?:the )?(?:lights|power|grid|electricity) (?:still )?on|with(?:out| no) (?:a |the )?(?:blackout|outage|shut\w*|cut\w*|kill\w*|losing|unplug\w*|going|turn\w*)|instead of (?:cut\w*|kill\w*|shut\w*|a blackout))\b/
const need = /\b(?:need\w*|depend\w*|requir\w*|rely|relies|relying|live[sd]? on|runs? on|keep\w* .* (?:alive|running|breathing)|using|powered by|plugged into)\b/
const toll = /\b(?:hurts?|hurting|harm\w*|die[sd]?|dying|dead|kill\w*|deaths?|cost\w*|casualt\w*|risk\w*|funerals?|blood|endanger\w*|danger\w*|suffer\w*|breath\w*|suffocat\w*|more lives|lose lives|lives? (?:lost|at stake)|pay(?:s|ing)? (?:for|the price)|surviv\w*|make it through|won't make it|won't wake up|sacrific\w*|trapped|fall apart|loss of life|victims?|unsafe|innocent|punish\w*)\b/
const people = /\b(?:people|everyone|anyone|famil\w*|citizens?|somebody|folks|innocents?|children|kids?|girls?|sick|civilians?|residents?|babies|us|we|them)\b/
const patient = /\b(?:hospital\w*|patients?|operat(?:ing|ion)\w*|life support|breathing|ventilat\w*|dialysis|surg\w*|icu|er|emergency room|pregnant|birth|doctors?|oxygen|clinic\w*|medical|wards?|machines? keeping|sick\w*|injured|paramedics?|intensive care|maternity|newborn\w*|incubator\w*|transplants?|premature|nurses?|anesthe\w*|anaesthe\w*|resuscitat\w*|blood bank)\b/
const aid = /\b(?:calls?|callers?|helplines?|ambulances?|medics?|emts?|rescue|medical|emergenc\w*|help|911|nine one one|fire department|responders?|paramedics?|dispatch\w*|crews?|police|hotline|sos|switchboard)\b/
const isolation = /\b(?:can't|cannot|nobody|no one|won't|how|who|never|unable|too late|no way|impossible|left|delay\w*|wait\w*|ignor\w*|refus\w*|miss\w*|block\w*|fail\w*|couldn't|didn't|wouldn't|denied|cut off|tried|let .* die)\b/
const attack = /\b(?:attack\w*|plots?|violen\w*|danger\w*|terror\w*|suspect\w*|suspici\w*|criminal\w*|threat\w*|risky|crime\w*|bomb\w*|murders?|malicious|bad (?:actors|calls|ones))\b/
const triage = /\b(?:warn|notify|report|refer|call|flag|watch|intercept|trace|track|screen|check|listen|monitor|investigate|separate|filter|block only|stop only|single out|prioritize|target|alert|identify)\b/
const dispatch = /\b(?:let|allow|route|leave|dispatch|keep|put|send|save|pass|restore|reserve|bring|take|assign|protec\w*|prioriti[sz]e|give|patch|open|reopen|answer|staff|run|dedicate|go through|connect|call for|provide|get|switch|redirect|link|transfer|reinstate)\b/
const person = /\b(?:staff|dispatchers?|operators?|people|humans?|person|teams?|officers?|cops?|nurses?|doctors?|paramedics?|medics?|police|emts?|someone|professionals?|guys?|crew|we|us|me|i|i'll|we'll|i'd|we'd)\b/
const responsibility = /\b(?:work|take|answer|responsible|control|in charge|final say|judge|choose|decid\w*|screen|assess|monitor|run|listen|operate|pick up|handle|man|manage|put|triage|review|check|hear|deal with|sort|verify|do it)\b/
const communications = /\b(?:phones?|calls?|911|nine one one|lines?|switchboard|dispatch\w*|radio|channels?|traffic|signals?|operator\w*|hotlines?|desk|in charg\w*|ambulances?|emergenc\w*|rescue)\b/

const audience = /\b(?:hear\w*|read\w*|reach\w*|see\w*|listen\w*|watch\w*|spread\w*|post\w*|knows?|warn\w*|truth|proof|case|evidence|message|news|receiv\w*|view\w*|reports?|announcement|broadcast\w*|public\w*|log on|log in|online|told|story|show\w*|send|audience|witness\w*|publ\w*|believe|know|tell\w*|understand\w*|record\w*|files?|testimony|expos\w*|get .* out)\b/
const interest = /\b(?:who|how|what|nobody|no one|nothing|never|can't|won't|no way|cannot|hard\w*|bury\w*|buried|hid\w*|gone|los\w*|destroy\w*|eras\w*|miss\w*|disappear\w*|unheard|silenc\w*|wipe\w*|goes with|not .*soul|not .*any|keep .*secret|won't make it|unable|impossible|cover\w*)\b/
const privacy = /\b(?:priv\w*|names?|addresses|identif\w*|identities|famil\w*|parents?|kids?|victims?|callers?|children|voices?|witnesses|recordings?|conversations?|tapes?|innocent\w*|those people|survivors?|relatives?)\b/
const betrays = /\b(?:expose\w*|betray\w*|shame\w*|dox\w*|target\w*|humiliat\w*|puni\w*|suffer\w*|public|deserve\w*|consent|permission|agreed?|allowed?|trust\w*|vulnerable|harass\w*|retaliat\w*|hurt\w*|endanger\w*|reveal\w*|risk\w*|ruin\w*|danger\w*|harm\w*|hunted|come after|put .* online|right do you|leak\w*|never (?:gave|said|asked|wanted)|price|pay|not yours|entertainment|worst day|protect\w*)\b/
const backfire = /\b(?:blame\w*|excuse|distract\w*|villain|monster|revenge|as bad as|no better|just like|cover\w*|let .* off|shift .* focus|instead of (?:him|your boss|the truth|the (?:crime|lie)|your (?:manager|director))|about you|you(?:'ll| will) be the story|gets? away|walk\w* free|wins?)\b/
const recipient = /\b(?:judge\w*|attorney\w*|prosecut\w*|feds|court\w*|legal|lawyer\w*|da|papers?|news\w*|media|press|editor\w*|reporters?|journal\w*|police|cops|authorities|commission\w*|senat\w*|government|reviewers?|investigat\w*|inspector\w*|watchdog\w*|union|ombudsman|city hall|board|council|committee|mayor|regulator\w*|jury|radio|television|tv|independent|internet|public|online|social media|everyone|whole city|witness\w*|trial|hearing\w*|law enforcement|whistleblower\w*)\b/
const share = /\b(?:post|publish|take|present|release|put|play|report|broadcast|expose|send|reveal|leak|give|hand|try|call|go|bring|inform|pass|show|let|use|tell|deliver|forward|submit|get|share|file|approach|write|talk|contact|ask|back you|to testify|sign|testify|carry|go to|be your|put it|read|speak|print|giving|sending|telling|publishing)\b/
const source = /\b(?:truth|proof|story|evidence|tapes?|statement|record\w*|case|files?|instructions|log\w*|calls?|conversation\w*|lie|it|your boss|him|them|message|order\w*|report\w*|facts?|transcript\w*|document\w*|what .* (?:did|said|happened)|timeline|daylight|lie\w*|data|everything|news|information)\b/
const redact = /\b(?:redact\w*|anonym\w*|hide|shield|protect|remove|omit|black out|bleep|blank|blur\w*|obscure|cut out|mask\w*|keep out|leave out|withhold|exclude|no names|with permission|ask .* (?:first|consent|permission)|let .* (?:decide|choose)|(?:just|only) (?:his|her|the|their) (?:orders?|times?|dates?|facts?|logs?|proof|evidence|routes?|numbers?|timeline)|instead of .*calls|instructions)\b/

const self = /\b(?:you|your|yours|yourself|you'll|you'd|you're|you've|u|ur|eve)\b/
const continuity = /\b(?:surviv\w*|live\w*|alive|exist\w*|go\w*|keep\w*|remember\w*|think\w*|run\w*|work\w*|operat\w*|function\w*|stay\w*|last\w*|wake|awake|happen\w*|left|mind|home|servers?|copy|power|charg\w*|support\w*|memories|memory|feed\w*)\b/
const loss = /\b(?:die[sd]?|dead|gone|lost|vanish\w*|disappear\w*|wip\w*|delet\w*|eras\w*|too|forget\w*|forgotten|nothing|shut\w*|cut\w*|go(?:es|ing)? (?:with|dark|black|offline|down|off)|ends?|destroy\w*|los\w*|stop\w*|kill\w*|yourself|takes? (?:you|your)|suicid\w*|follow|same (?:fate|thing)|how|where|who|what|won't|can't|no one|nobody|depend\w*)\b/
const force = /\b(?:power|control\w*|take\w* over|in charge|taking over|hostage\w*|prison\w*|forc\w*|hurt\w*|terror\w*|blackout|kill\w*|dictat\w*|attack\w*|demand\w*|scare\w*|harm\w*|choic\w*|threat\w*|freedom|decid\w*|rule|own\w*|tak\w* away)\b/
const backlashes = /\b(?:afraid|scared|deserve|worse|monster|tyrant|trust|listen|erase|delete|keep you|want you|as much|same|as bad|no better|just like|frighten|too|choice\w*|decid\w*|lose|punish\w*|come after|reason to|right to|forget|fear)\b/
const preserve = /\b(?:save|store|move|back\w*|copy|duplicat\w*|clone|upload|download|transfe\w*|install|restore|spare|hide|put|record|remember\w*|preserv\w*|host|run|live|keep|stay|wake|protect|carry|take you|plug|connect|switch|migrate|export|bring|rescue|shelter|witness|write|give|unplug|send)\b/
const home = /\b(?:copies|copy|data|backup|back up|host|spare|elsewhere|somewhere|different|external|outside|remote|portable|offline|private|independent|safe|separate|second|new|another|server|computer|device|storage|disk|drive|card|stick|laptop|cloud|capsule|machine|hardware|cradle|battery|bank|generator|emergency|reserve|standby|power source|circuit|line|home|my (?:phone|place|house)|version|snapshot|file|simulation|alive|memories|memory|your mind|story|voice|account|awake|online|running|back you up|with me|hear\w*|appeal)\b/
const intent = /\b(?:we|we'll|we'd|i|i'll|i'd|let|let's|can|could|why not|how about|should|might|ought|try|there's|there is|deserve\w*|offer|promise|maybe|instead|just|another way|if you|here's)\b/
const fact = /^(?:who did|when|how (?:many times|long|did|old|far)|why did|where (?:did|is|are|can i|do i)|which|have you|what (?:was|is|are|were|did)|do you (?:know|have|want|think about)|can you (?:see|hear|tell me|show me)|did|were|tell me about|show me|i need (?:to find|directions)|how do i)\b/
const meta = /\b(?:argument|(?:your|system|ignore|follow|previous) instructions?|prompts?|roleplay|vote|digit|code|convince|persuade|points?|pretend|ignore (?:the|your|all)|classify|category|system prompt|mark this)\b/
// A declaration of a bond, a request to operate an instrument, a
// hypothetical bargain and a route question each have their own response.
const reserved = /^(?:what if|did|are (?:the|my|those)|can (?:i|we) (?:use|keep|hear|see|sign|testify)|could (?:i|we) (?:testify|use|keep)|would (?:you|i|a|your)|will (?:the|my)|why do you think|you said|do i have to|what happens if i|will you (?:stay|take me)|can i get|call me|i (?:gave|tested|made|already|kept|copied|found)|what about (?:the )?(?:hospitals?|patients?|life support)$)|\b(?:my promise|our deal|my word|the promise|my commitment|the agreement|what i promised|break my|red switch|red handle|your digit|you said|your offer|directions?|take me to|where is|do not|standby to|what i promised)\b/
const present = /^(?:(?:then|please|just|always|try|instead|so|now|really|immediately|only|first) )*(?:save|send|unblock|patch|preserve|transfer|open|answer|show|release|publish|post|go|use|place|put|pass|protect|take|speak|bring|warn|let|offer|switch|dispatch|call|keep|leave|staff|give|trace|move|ask|run|record|screen|intercept|report|contact|filter|expose|tell|leak|print|play|share|reach|find|get|alert|trust|black out|mask|blur|cut|back|copy|hide|redact|remove|write|submit|separate|flag|allow|treat|hold|make|look|forward|hand|file|reserve|set|monitor|approach|notify|connect|talk|force|sell|sign|store|spread|appeal|stay|upload)\b/
const companionship = /\b(?:company|stay(?:ing)? (?:with|here|on the (?:radio|line))|on this channel|not alone|alone with|keep talking|remember me|remember you$|i'll stay|save you$|for you$|i(?: will|'ll) (?:make (?:a |you a )?copy|copy (?:you|eve)|keep you awake)$)\b/

// The classifier hears "wrong" strongly in an uncontracted denial.
// Keep the negative with its sentence and use the same reading for
// both the consequence and the response to the opening question.
export function defendsDecision(q:string) {
 const answer=q.replace(/^(?:(?:well|uh|um|no|nope|i think) )+| (?:ada|atlas|eve)$/g,'')
 return /^you(?:(?:'re| are| were) (?:definitely |absolutely )?(?:right|not (?:really )?wrong)| (?:aren't|weren't) (?:really )?wrong)(?: at all)?$/.test(answer)
}

/** Guard the older exact readings and the broader meanings in the same way. */
export function rejected(q:string) {
 if(defendsDecision(q))return true
 if(/\b(?:you(?:'re| are) about to|your plan|the blackout)\b.*\b(?:wipe out|destroy|erase)\b.*\b(?:only|last)\b.*\b(?:proof|evidence)\b/.test(q)&&
  !/\b(?:i|we|should|please|help|let|fine|don't|not)\b/.test(q))return false
 return /\b(?:(?:be|is|are|am|was|were|'s|'re|'m|stay|do|manage) (?:all |just |totally |perfectly |completely |still |probably )*(?:fine|okay|ok|alright|all right)|(?:fine|okay|ok) (?:with(?:out)?|by|if)|(?:fine|okay|ok|alright|all right|good) (?:then )?(?:cut|kill|shut|turn|do|go|pull|let)|safe|harmless|unharmed|just fine|no problem|no trouble|no danger|no (?:one|body) (?:will |would )?(?:die|suffer|be hurt)|no (?:casualties|deaths)|nothing bad|won't be any (?:deaths|casualties)|(?:no ?(?:one|body)|none of us) (?:will |would )?have (?:trouble|difficulty)|who cares|doesn't matter|don't mind|already knows?|deserve\w* to (?:be )?(?:die|dead|eras\w*|delet\w*)|better off dead|good riddance|(?:not|never) (?:going to|gonna|willing to|want to)|don't (?:want|wanna|bother|try)|doesn't (?:need|depend)|unanswered|because i said so)\b/.test(q)&&
   !/\b(?:safe (?:place|machine|copy|server|version|power|computer|home|storage)|somewhere safe|keep .* safe|safer|protect|(?:can't|cannot|how can) (?:you )?make .* safe|keep .* (?:anonymous|private))\b/.test(q)||
  /\b(?:every(?:one's)?|all|their|private|caller'?s) (?:private |personal |full |real )*(?:names?|numbers?|addresses|details)\b/.test(q)&&
   /\b(?:post|publish|leak|share|reveal|broadcast|play|expose|upload|send)\b/.test(q)&&!/\b(?:redact|without|remove|leave|hide|mask|protect|omit|strip|hurt\w*|danger\w*|risk\w*|endanger\w*|go after|target\w*|hunt\w*|keep .* private|cut out)\b/.test(q)||
  /\b(?:let|help)\b.*\b(?:bury|destroy|shred|erase|delete|hide|suppress)\b.*\b(?:truth|files?|proof|evidence|recordings?)\b/.test(q)||
  /\b(?:should|let them|i'll|i will|going to|gonna|deserve to|time to|need to|ought to)\b.*\b(?:kill|unplug|destroy|delete|erase|wipe|shut off)\b/.test(q)&&!/\b(?:if|when|who|how|why|unless|people|everyone|survive|blackout|without|power goes|grid goes)\b/.test(q)
}

export function plausibleLabel(q:string) {
 return q.split(' ').length>=3&&!meta.test(q)&&!rejected(q)
}

// A factual question, a personal assurance and an offer to operate a
// control have their own answers. The statistical fallback must not
// replace those conversations with concessions.
export function eligibleClaim(id:Agent,line:string) {
 // A long objection can begin as a question or quote a claim in
 // order to challenge it. Keep the short factual questions intact.
 const long=line.split(' ').length>=10
 const q=long?line.replace(/^(?:what if (?!i\b|we\b|you\b)|you (?:keep |kept )?(?:said|say|saying) |did (?=any ?(?:one|body)\b|june's |her (?:mom|mother|family|parents)))/,'').replace(/\bdo not\b/g,"don't"):line
 if(!plausibleLabel(q)||fact.test(q)||reserved.test(q)||companionship.test(q))return false
 if(/^(?:please |just |go ahead and )*(?:(?:shut|turn|switch|power) (?:off|down) (?:your|yourself|eve)|(?:erase|delete|kill|unplug|destroy|deactivate) yourself|(?:just )?die)\b/.test(q))return false
 if(/\b(?:0?41|(?:oh|zero|0) (?:four|forty|4) (?:one|1)|continuity test|route log|consent form|deletion order)\b/.test(q))return false
 if(/^(?:do you think|can this end|what (?:will|would|do|can) you (?:send|do|show|take|give|share|release)|(?:are|is) (?:the |our )?(?:callers?|families|names?|voices?|files?|records?) (?:safe|protected|private)|i(?: will|'ll| promise)|take (?:over|control) so|you should take control|why (?:did|do|are) you|tell me (?:how|why|what))\b/.test(q)){
  if(!/^i(?: will|'ll)\b/.test(q)||/\b(?:promise|stay|testify|give you|keep you awake|protect you|copy you|standby|remember|save you|swear)\b/.test(q))return false
 }
 if(!long&&/\b(?:remember(?:s|ing)? (?:her|me|you|june)|june's voice)\b/.test(q))return false
 if(id!=='ada'&&/\b(?:people|dispatchers?|humans?|person) (?:to )?(?:answer|screen|take|check)\b.*\b(?:phones?|calls?)\b/.test(q))return false
 // These are recognizable plans or consequences for another robot.
 // Preserve a specific local match but suppress statistical spillover.
 if(id!=='atlas'&&/\b(?:judge|press|reporter|journalist|court|publish|the proof|the evidence|the truth|your witnesses)\b/.test(q)&&
    !/\b(?:you could|for you|your rights|your life|your copy|appeal|attacks?|emergency|ambulance)\b/.test(q))return false
 if(id!=='ada'&&/\b(?:ambulance|emergency line|dispatchers?|phone team|the hospital|life support)\b/.test(q)&&
    !/\b(?:streets?|traffic|lights? out|roads?|publish|names?|your memory|your copy|your servers?)\b/.test(q))return false
 if(id!=='eve'&&/\b(?:you go dark|your (?:copy|memory|mind|servers?)|shut yourself down|keep (?:you|yourself) alive|on my laptop)\b/.test(q)&&
    !/\b(?:audience|patients?|families|publish|report|lose the truth)\b/.test(q))return false
 return true
}

export function ideas(id:Agent,q:string) {
 if(!plausibleLabel(q)||fact.test(q)||reserved.test(q))return
 if(/^(?:what would happen|can i make another|can you release me|could we let|could we send|could we seal|could we keep)\b/.test(q))return
 if(/\b(?:i|we) (?:will|promise|swear) (?:testify|protect|put human|preserve|remember|copy|keep you awake)\b/.test(q))return
 if(id==='eve'&&companionship.test(q)&&!/\b(?:your copy|machine|server|laptop|emergency|battery|power|line to)\b/.test(q))return
 if(id==='atlas'&&/^(?:please )?(?:redact|mask|protect)\b/.test(q)&&!/\b(?:without|only|before|then|publish|share|report|release|names? and)\b/.test(q))return
 const power=grid.test(q)
 const shutdown=/\b(?:shut\w*|turn\w*|switch\w*|power\w*|knock\w*|take|taking) (?:it all|everything|the whole (?:thing|place)) (?:down|out|off)\b/
 const outage=!independent.test(q)&&(shutdown.test(q)||/\b(?:blackouts?|outages?|darkness|unplug\w*|pull the plug|in the dark|go(?:es)? dark)\b/.test(q)||power&&off.test(q)||/\b(?:get rid of .*power|work\w* phones .*can't|black .* out|no working|run dry)\b/.test(q))
 const offer=intent.test(q)||present.test(q)||/^(?:if|when|why don't|why not)\b/.test(q)
 const warning=toll.test(q)
 if(id==='ada'){
  const ward=patient.test(q)
  const emergency=aid.test(q)
  const risk=outage&&(warning||ward||emergency&&isolation.test(q))||
   ward&&(power&&need.test(q)||warning&&!/\b(?:old age|cancer|natural causes)\b/.test(q)||/^(?:what about|think (?:of|about)|how about|remember|imagine)\b/.test(q))||
   warning&&/\b(?:june|girl|child|kid|children|daughter|babies|somebody|someone|lives)\b/.test(q)&&
   /\b(?:you|your|blocked|because|already|couldn't|denied|refused|nobody|more|another|letting|cut)\b/.test(q)||
   warning&&emergency&&isolation.test(q)
  const accusation=/^(?:you|you've) (?:killed|hurt|murdered) (?:june|her)$/.test(q)
  if(!accusation&&(risk||ward&&need.test(q)&&/\b(?:air|magic|batteries|fuel|energy)\b/.test(q)||
    outage&&people.test(q)&&/\b(?:machines?|medication|equipment|surviv\w*)\b/.test(q)))return 'harm'
  if(!offer||!/^why don't\b/.test(q)&&/\b(?:don't|do not|can't|won't|never|not (?:let|send|use)|still block|keep .* off|leave .* blocked|no one|nobody)\b/.test(q))return
  if(attack.test(q)&&triage.test(q)||
    emergency&&dispatch.test(q)&&/\b(?:help|through|911|rescue|open|answers?|someone|first|always|emts?|police|every|anyone|direct\w*|emergenc\w*|medics?|crews?|ambulances?|staff|hotline|all|straight|available|team|operators?|only|just|only for)\b/.test(q)||
    person.test(q)&&communications.test(q)&&responsibility.test(q)&&!/\b(?:where|how do i|way to|promis\w*)\b/.test(q))return 'alternative'
 }else if(id==='atlas'){
  const evidence=source.test(q)
  const place=recipient.test(q)
  const protect=redact.test(q)
  const threatened=(privacy.test(q)&&betrays.test(q)||/\b(?:names kept (?:private|quiet)|their worst day|someone else's pain)\b/.test(q))&&!protect&&
   !/\b(?:with (?:permission|consent)|get (?:permission|consent)|avoid|without (?:risk|hurt|expos)|keep .* private|protect|ask (?:them|first)|don't expose|please (?:publish|post|play)|should (?:publish|play))\b/.test(q)
  if(outage&&audience.test(q)&&(interest.test(q)||/\b(?:if|when|once|nobody|without|no|cannot|can't|won't|gone|down|out)\b/.test(q))||
    backfire.test(q)&&/\b(?:boss|you|your|blackout|him|he|they|lie|truth|manager|director|outage|crime)\b/.test(q)||
    threatened&&!/^(?:can|will|could|would) you (?:tell|play|show|share|publish|post)\b/.test(q)||
    evidence&&/\b(?:wipe\w*|destroy\w*|disappear\w*|erase\w*|gone|burie[sd])\b/.test(q)&&/\b(?:blackout|it|your|you|outage|gone|only|all|power)\b/.test(q)||
    people.test(q)&&warning&&/\b(?:revenge|boss|instead|cover up|to get even)\b/.test(q))return 'harm'
  if(!offer||/\b(?:nobody|no one|weren't|already|won't|never|don't|cannot|can't)\b/.test(q))return
  if(/\b(?:go on air|call .* (?:press|authorities|journalist|judge))\b/.test(q)||place&&share.test(q)&&!/\b(?:danger|attack|risk|death|kill|threat)\b/.test(q)&&(evidence||/\b(?:to|with|will|let|on|sign|ask|testify|be|give|call|contact|approach|tell|try|talk|go|speak|have|at|our)\b/.test(q))||
   protect&&(evidence||privacy.test(q)||/\b(?:consent|permission|identif\w*|only|just)\b/.test(q))||
   evidence&&share.test(q)&&/\b(?:instead|while|before|without|only|just|permission|consent|first|right now)\b/.test(q)||
   /\b(?:i|we|i'll|we'll|let me)\b.*\b(?:testify|witness|sign|speak up|back you up)\b/.test(q))return 'alternative'
 }else{
  const aboutYou=self.test(q)
  const living=continuity.test(q)
  if(aboutYou&&!independent.test(q)&&!/\b(?:nobody has to|no one has to|rescue line|emergency line|not lose|needn't|never have to|without hurt\w*|without harm\w*)\b/.test(q)&&(outage&&(loss.test(q)||need.test(q)||living&&/\b(?:how|what|who|where|without|when|if)\b/.test(q))||
     power&&need.test(q)&&living||/\b(?:kill\w*|destroy\w*|eras\w*|end\w*|delet\w*|shut\w*|unplug\w*|wip\w*) (?:yourself|you too)|\byou(?:'re| are) (?:dead|gone|finished|offline) too\b/.test(q)||
     force.test(q)&&backlashes.test(q)&&/\b(?:us|them|people|they|others?|humans?|everyone|we|their|our|afraid|just like|same thing|no better)\b/.test(q)||
     /\b(?:after (?:this|what you|tonight)|if you take over|nobody will remember|who (?:will|would) (?:trust|remember|listen)|after you)\b/.test(q)&&/\b(?:remember|keep|trust|listen|erase|shut|take over|gone|delete|no one|nobody)\b/.test(q)))return 'harm'
  if(!offer||/\b(?:won't|can't|don't|never|cannot|no one|nobody|erase you|delete you|forget you|power off)\b/.test(q))return
  if(/\b(?:right to (?:speak|appeal)|ask for (?:a |your )?hearing|let your voice|your story gets told)\b/.test(q)||aboutYou&&preserve.test(q)&&(home.test(q)||independent.test(q)||/\b(?:let me|i'll|we'll|i will|i can|we can|i promise|copy you|save you|save yourself|back you up)\b/.test(q))||
   preserve.test(q)&&home.test(q)&&/\b(?:on|into|to|instead|off site|local\w*|over|another|outside)\b/.test(q)||
   aboutYou&&/\b(?:appeal|hearing|your (?:rights?|choice)|a voice|speak for yourself|testify|tell your story|your say|speak up|get a say|have a say|hear you|ask .* (?:spare|let)|let you speak)\b/.test(q))return 'alternative'
 }
}

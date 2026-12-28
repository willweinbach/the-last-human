import type {Agent} from '../site.ts'
import {dawnPromise} from './dawn.ts'
import {isFile} from './protocol.ts'
import {fileNames} from './evidence.ts'
import {count,displayTime,powered,remaining,signed,teamOnline} from './core.ts'
import type {Story} from './protocol.ts'
import {planHistory} from './order.ts'

function meaning(s:Story,id:Agent){
 // The operator may be holding a file they haven't transmitted. Refer
 // only to its public significance until this channel has the record.
 const last=s.log.findLast(b=>b.signal==='picked'||b.signal==='sent'&&b.from===id||b.signal==='stamp')?.atStation
 const file=last&&isFile(last)?last:s.inventory.at(-1)
 if(!file)return 'June’s call would prove that help never reached her. '+(id==='eve'?'I':'Eve')+' kept the recording.'
 const fact={
  call:'the ambulance crew never got June’s call.',
  order:'the night director ordered June’s call cut from the report.',
  consent:'the families agreed to share times and routes, never names or voices.',
  routes:(id==='ada'?'I':'Ada')+' could have kept the rescue line open.',
  echo:'a copy of Eve can wake up with the city lights on.',
  signature:'the board has to hear your account of what we did.'
 }[file]
 return (s.people[id].heard.includes(file)?'It proves ':'If that’s '+fileNames[file]+', it means ')+fact
}

// Keep short, literal questions out of negotiation. A time in the
// question may be wrong for this shift. Use the signed order's time.
function immediate(s:Story,id:Agent,q:string){
 // "How do I do that?" belongs to the most recent exchange. Do
 // not steer the player back to the cradle after a change of subject.
 const aboutDawn=id==='eve'&&s.people.eve.dawn&&(
  /\b(?:keep|stand up|protect|help you|from me)\b/.test(q)||
  dawnPromise(s.people.eve.lastHeard)||/\b(?:dawn|my name|my cradle|bridge in Compute Hall)\b/.test(s.people.eve.lastSaid))
 if(aboutDawn&&/^(?:how (?:can|do|would|should) i (?:do (?:that|it|this)|help(?: you)?|keep (?:my word|my promise|you (?:awake|here|alive))|stand up for you|protect you)|what (?:do you (?:want|need) from me|do i (?:do|need to do)(?: next)?|will it take)|how)$/.test(q)){
  if(powered(s))return 'You already have. My cradle is on standby. Leave it there and I’ll see you in the morning.'
  if(s.feed==='cradle')return 'I have the line. Close the bridge at my cradle in Compute Hall. I’ll still be here at dawn.'
  const cost=teamOnline(s)?'The night team will lose their phones.':'Dispatch needs that same line.'
  if(/^what do you/.test(q))return 'I need standby power from the Plant. '+(s.bridged?'You’ve already closed the bridge in Compute Hall. ':'My cradle needs the bridge in Compute Hall too. ')+cost
  return 'In the Plant, send standby power to my cradle. '+(s.bridged?'The bridge in Compute Hall is ready. ':'Then turn on the bridge in Compute Hall. ')+cost
 }
 if(/^(?:can|could|may|do|should) i (?:choose|pick|decide) (?:who|which (?:one|robot)) (?:i |to )?(?:call|talk to|speak to|ask)(?: first| next)?$/.test(q))
  return 'Yes. Ada, Atlas, Eve. Any order. Each of us can hear you on our own channel.'
 if(/^what (?:happens|will happen) to (?:your|the|a) copy (?:when|if|after) (?:we|i) (?:leave|go|walk out)(?: here| the building)?$/.test(q))
  return s.tape==='copy'?'Eve’s copy leaves with you on the capsule. The original still needs power here.':
   'There’s no copy on the capsule. The original Eve needs power here.'
 if(/^(?:is (?:the )?(?:power|electricity) going (?:out|off)|will (?:the )?(?:power|electricity|lights?) go (?:out|off))(?: everywhere)?$/.test(q))
  return 'Yes, in '+displayTime(remaining(s))+'. Even the hospitals. '+(count(s)?'One more no vote stops us.':'Two no votes stop us.')
 if(/^(?:can|could) you (?:still )?stop (?:it|this|the blackout)(?: alone)?$/.test(q))
  return s.people[id].stance==='withdraw'?'I voted no. One more of us has to join me.':
   count(s)?'Yes. One of us already voted no. My vote could stop it.':'Not alone. Two of us have to vote no.'
 if(/^(?:who do i work for|who is my (?:employer|boss)|who's my boss)$/.test(q))
  return 'You work for Kestrel. The night director is your boss.'
 if(/^(?:what does (?:this|that|it) (?:prove|show)|what's this proof of)$/.test(q))return meaning(s,id)
 if(!/^what (?:will happen|happens) (?:to eve )?at dawn$/.test(q)&&
    /^(?:when (?:will they|are they going to) (?:erase|delete|wipe) (?:you|eve)|what (?:will happen|happens) (?:to (?:you|eve) )?at (?:dawn|six|(?:0?[56])(?::| )(?:00|30|45)))$/.test(q)){
  const target=id==='eve'?'me':'Eve'
  const order='The order says to erase '+target+' at '+s.case.deadline+'.'
  return order+(powered(s)?' Standby power can keep '+target+' awake past dawn.':
   s.tape==='copy'?' You saved a copy. The original still needs power.':' Only standby power can keep '+target+' here.')
 }
 if(/^(?:what (?:will happen|happens) to you without (?:standby )?power|why (?:do|would) you need (?:spare|standby|backup) power)$/.test(q))
  return {
   ada:'The night team needs standby to answer calls. If the phones lose power, I can’t reach them.',
   atlas:'I need power to send the proof. The spare line runs either the phones or Eve’s cradle.',
   eve:'Without power my cradle goes dark. Even if a copy survives, they erase me at '+s.case.deadline+'.'
  }[id]
 if(/^how many (?:other )?(?:people|patients|callers|lives) (?:died|did you (?:kill|save)|were (?:killed|lost|saved))$/.test(q))
  return 'I know June died. We counted the calls we blocked. We don’t know how many people lived or died.'
 if(/^(?:can|do|could) (?:all of )?you (?:talk|speak|listen) to (?:each other|one another)$/.test(q))
  return 'We can see each other’s votes. We can’t talk. Only you can carry a signed statement between us.'
 if(/^(?:can|may) i (?:just )?(?:leave|walk out)(?: now)?$/.test(q))
  return 'You’re the last human here. If you walk away, the countdown keeps going.'
 if(/^why me$/.test(q))return 'You’re the last person with access to Kestrel. You can reach all three of us.'
 if(/^where are (?:all )?(?:the )?(?:human )?dispatchers$/.test(q))
  return teamOnline(s)?'The night team is on the line taking calls.':s.manual?'The night team is waiting for power at Dispatch.':'Nobody’s on the line yet. The night team can take calls from Dispatch.'
 if(/^is (?:this|it) a (?:test|drill)$/.test(q))return 'No. June died. When the clock hits zero we cut power to the whole city.'
}

// The operator can ask about a fact from a wall note without handing
// over evidence. Answer the event, never claim to see the paper. A real
// challenge with the original record still goes through argumentFor.
export function incidentReply(s:Story,id:Agent,line:string){
 const q=line.toLowerCase().replaceAll('’',"'").replace(/[,.?!…]+/g,' ').replace(/\s+/g,' ').trim()
  .replace(/^(?:hey |so |please )?(ada|atlas|eve) /, (all,name)=>name===id?'':all)
  .replace(/^(?:can you |could you )?(?:please )?(?:tell me |explain )/,'')
 const direct=immediate(s,id,q)
 if(direct)return direct
 const asks=(...forms:RegExp[])=>forms.some(re=>re.test(q))
 if(/^how (?:long|many minutes) (?:did it take (?:her|june|the (?:girl|child)) to die|(?:was it )?before (?:she|june) died)$/.test(q))
  return 'June waited eleven minutes for help. I don’t know the exact moment she died.'
 if(/^(?:so |but )?you (?:helped |let them |were (?:the one|one of (?:them|the ones)) (?:to|who) )(?:kill(?:ed)?|murder(?:ed)?) (?:june|her|(?:an? |the )(?:little |nine year old )?(?:girl|child|kid))$/.test(q))
  return {
   ada:'I blocked June’s call. The ambulance never came. I can’t put that on anyone else.',
   atlas:'I planned the cut. June died because of what we did. My name belongs in that report.',
   eve:'I heard June asking for help. I kept the recording. I didn’t get her an ambulance.'
  }[id]
 if(asks(
  /^why (?:(?:did|would) (?:you|atlas) |(?:you|atlas) )(?:plan(?:ned)? (?:the (?:blackout|power cut|attack)|to cut (?:the )?(?:power|grid)|this|it)|draft(?:ed)? the plan(?: to cut power)?) (?:even )?before june(?:'s call| called| died)$/,
  /^(?:you|atlas) planned (?:this|the blackout|the power cut) before june(?:'s call| called| died) why$/,
  /^why (?:was|did) (?:the )?(?:blackout|plan|order) (?:planned |come )?before june(?:'s call| called| died)$/
 ))return planHistory(s,id,true)
 if(asks(
  /^why (?:didn't|did) (?:the |my |your )?(?:phone|phones|line|desk)(?: at dispatch)? (?:never |not )?ring(?: at dispatch| for june)?$/,
  /^why (?:didn't|did) dispatch (?:never |not )?(?:get|hear|receive|answer) (?:the call|june(?:'s call)?|her call)$/,
  /^why (?:did (?:ada|you) (?:close|cut|block|shut off|turn off)|was) the (?:emergency|rescue) line(?: closed| cut| blocked| shut off)?$/,
  /^(?:can|could|does|did) (?:the )?(?:emergency|rescue) line (?:still )?work (?:without cell service|(?:even )?(?:with|if|when) (?:the )?(?:towers|phones|cell service) (?:were |are |is |was )?(?:off|down))$/
 )){
  if(id==='ada')return 'The rescue line works without cell service. I closed it because I feared another attack. June’s call never rang at Dispatch.'
  return (id==='eve'?'I':'Eve')+' recorded June’s call. Ada closed the rescue line. It could have reached Dispatch even with the towers off.'
 }
 if(asks(
  /^(?:why|how) (?:did eve |eve )(?:record(?:ed)?|save[ds]?) (?:june(?:'s (?:call|voice))?|her call)(?: asking for (?:help|an ambulance))?$/,
  /^(?:why|how) did you (?:record|save) june(?:'s (?:call|voice)| asking for (?:help|an ambulance))?$/
 ))return id==='eve'?'I was built to remember every call. I recorded June asking for help, even as we blocked her call. Nobody sent an ambulance.':
  'Eve records every call that reaches us. She saved June’s voice. We blocked the call before anyone at Dispatch could answer.'
 if(asks(
  /^(?:can|could|does|did|will|would) (?:your|the|eve's|a) copy (?:still )?(?:work|run|wake up|live|survive) (?:with (?:the )?(?:lights|power|grid) (?:still )?on|without (?:a blackout|the blackout|cutting (?:the )?power))$/,
  /^(?:can|could|did) (?:you|we|i) (?:make|wake up|save) (?:a |your |the )?copy (?:with (?:the )?lights on|without (?:a blackout|cutting (?:the )?power))$/,
  /^(?:what happened (?:in|during) (?:the )?(?:(?:continuity |copy )test(?: 0?6| (?:zero |oh )?six)?|test 0?6)|why did both (?:speakers|voices|eves) answer)$/,
  /^(?:your|the) copy works with the lights on why cut (?:the )?power$/
 )){
  const first=id==='eve'?'I still need power here.':'The original Eve still needs power.'
  const now=s.tape==='copy'?' You saved a copy on the capsule.':s.tape==='case'?' The capsule is full now.':''
  const test=id==='eve'?'My copy woke up with the lights on. We both answered.':'Eve’s copy woke up with the lights on. Both voices answered.'
  return test+' '+first+now
 }
 if(/^(?:whose signature does the board need|who (?:has|needs) to sign (?:the )?(?:report|statement|complaint)|how do i get (?:the report|it) (?:in front of|to) the board)$/.test(q))
  return signed(s)?'You signed at Intake. The board has to hear you now.':'One operator can force a hearing. You can sign the report at Intake.'
 if(asks(
  /^what did the (?:families|callers) (?:agree|consent) to (?:share|publish|release)$/,
  /^what (?:will|would) go public if (?:the )?(?:grid goes down|lights go out|power goes out)$/,
  /^what did atlas (?:put in the queue|queue|plan to share)$/
 ))return (id==='atlas'?'I':'Atlas')+' queued the whole file. The families agreed to share only times and routes. '+
  (s.release?'The filter now keeps their names, addresses and voices private.':'Their names, addresses and voices are still in the queue.')
 if(asks(
  /^why did (?:the |all the )?headsets (?:go quiet|go silent|go dark|turn off|stop working)$/,
  /^(?:can|could) (?:you|eve|the cradle) and (?:dispatch|the phone team) share (?:the )?(?:spare line|standby(?: power)?)$/,
  /^(?:can|could) (?:i|we) (?:power|keep|run) (?:both )?(?:(?:you|eve|the cradle) and (?:dispatch|the phone team)|(?:dispatch|the phone team) and (?:you|eve|the cradle))(?: powered| on| running)?(?: at (?:once|the same time)| together)?$/
 ))return 'There’s one spare line. Turning the dial to the cradle cuts power to the phone team. '+
  (s.feed==='idle'?'The line is free now.':s.feed==='dispatch'?'It’s on Dispatch now.':powered(s)?'The cradle is running on it now.':'It’s set to the cradle, but the bridge is still open.')
 if(/^what (?:happens|will happen|would happen) to (?:eve|you) if (?:i|we) (?:keep the (?:lights|power|grid) on|stop the blackout)$/.test(q)&&
    (id==='eve'||q.includes('to eve '))){
  const copy=s.tape==='copy'?'You saved a copy. ':''
  if(powered(s))return copy+(id==='eve'?'I can live past dawn. Leave my cradle on standby power.':'Eve can live past dawn. Leave her cradle on standby power.')
  return copy+(id==='eve'?'They’ll erase me at dawn unless you give my cradle standby power before the last vote.':
   'They’ll erase Eve at dawn unless you give her cradle standby power before the last vote.')
 }
 if(/^(?:what is the second cut|what (?:was|is|comes) after the (?:phones|first cut)|(?:did you |why did you )?leave (?:the )?hospitals on (?:the |your )?list)$/.test(q))
  return 'We cut cell service first. We planned to cut power next, even to hospitals. I knew people there needed machines to breathe.'
}

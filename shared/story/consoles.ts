import {acknowledgeMark} from './markers.ts'
import {agents,agentName,people,stations,type StationID,type Agent} from '../site.ts'
import {isFile,type Story,type Act,type Choice,type Feed} from './protocol.ts'
import {count,event,ever,finish,signed,powered,independentRecord,pushOnce,routePower,tune,teamOnline,radioBeat,carried} from './core.ts'
import {recordFields,routesFor,anonymousMask,privateMask,fileNames,documentFor,pulseSymbols,pulses} from './evidence.ts'
import {consider,willingToSpeak} from './judgment.ts'
import {lightDisclosure,applyPublicFilter} from './disclosure.ts'
import {promisedCompany} from './memory.ts'
import {canPull,codeMatches,hasAllDigits,keypadChoices} from './shutdown.ts'
const yes=(message:string,cue='ok',close=false):Act=>({message,success:true,cue,changed:true,close})
const no=(message:string,cue='reject'):Act=>({message,success:false,cue})
export function inspect(s:Story,id:StationID):Act{
 if(s.ending)return no('The shift is over.')
 acknowledgeMark(s,id)
 const guiding=id==='consent'&&s.active&&s.people[s.active].guide===id
 for(const a of agents)if(s.people[a].guide===id)s.people[a].guide=undefined
 const first=pushOnce(s.seen,id)
 if(isFile(id)&&id!=='signature'&&pushOnce(s.inventory,id)){
  const doc=documentFor(s,id)
  const item=id==='call'?'A clip of Call 041':fileNames[id]
  event(s,'evidence',item+' is on your radio.',undefined,id,{signal:'picked',detail:doc.lead})
  if(guiding)lightDisclosure(s)
  return yes(item+' is in Radio › Files.',id==='call'?'recorder':'pickup')
 }
 if(id==='vote')s.checked=true
 if(id==='kill'&&first){
  s.warning=true
  event(s,'alert','The switch is here. The cover is closed.',undefined,'kill',{signal:'danger'})
 }
 return {success:true,changed:first,message:stations[id].hint,cue:first?'open':'focus'}
}
export const powerName=(feed:Feed)=>feed==='idle'?'Available':feed==='dispatch'?'Human dispatch':'Eve’s cradle'
function statementSafety(s:Story){
 if(independentRecord(s))return s.tape==='case'?'Eve’s story is safe in the sealed case.':'Atlas sent Eve’s story to the board for review.'
 return 'Eve’s story is only here. The switch will erase it.'
}
function shutdownNotice(s:Story){
 const lock=!s.safety&&s.unlocked?'Lift the cover to reach the handle. ':''
 const danger=lock+'Pulling the red switch keeps the power on. It erases all three robots and the files here.'
 const surviving=[
  s.tape==='case'?'sealed case':s.tape==='copy'?'copy of Eve':'',
  s.access?'copy sent to the board':'',
  signed(s)?'signed report':''
 ].filter(Boolean)
 const record=surviving.length?' The '+surviving.join(' and the ')+(surviving.length===1?' survives.':' survive.'):''
 return danger+(s.patched?' It also erases the new route.':'')+record+(s.testimony?(independentRecord(s)?' Eve’s story survives.':' It also erases Eve’s story.'):'')
}
export function description(s:Story,id:StationID):string{
 const n=stations[id]
 switch(id){
  case 'vote':{
   const files=s.release?'the route and time':'all '+s.case.calls.toLocaleString('en-US')+' patient files'
   const draft=!s.release&&s.audit!==31?'Your changes are still a draft. ':''
   const need=count(s)===1?'one more robot':'two robots'
   const stop=s.unlocked?'pull the unlocked red switch in the Plant':
    (hasAllDigits(s)?'enter your three digits':'get one digit from each robot, enter the code')+' in the Plant and pull the red switch'
   return 'At zero, the robots will cut power everywhere. Even hospitals will go dark. Get '+need+' to vote no. Or '+stop+'. Pulling it erases all three robots. '+draft+'If time runs out, they’ll also send '+files+' and a copy of Eve online.'
  }
  case 'launch':{
   if(s.patched){
    const promised=agents.some(a=>ever(s.people[a],'manual'))
    if(teamOnline(s))return 'The new route passed. '+s.case.seats+' people are taking calls. '+(promised?'Moving the power breaks your promise.':'Leave the power on so they can take calls.')
    if(promised)return 'The new route passed. You also promised human dispatch. '+(s.feed==='dispatch'?'Connect the team here.':'Give the phone team power at the Plant.')
    return 'The new route passed. '+(s.feed==='dispatch'?'You can also put people on the phones.':'The next crew can use it without backup power.')
   }
   if(teamOnline(s))return 'People are taking calls. Keep the power on.'
   if(s.stay)return 'Ada won’t let the robots block calls for help. You can still test a route for the next ambulance.'
   return 'Help the next caller. Put people on the phones. Or test a backup plan for the ambulance. Pick a crew, a road and a door.'
  }
  case 'recorder':
   if(s.release)return 'Filter applied. Only the route and time can go online. They show the robots blocked a call. '+(s.tape==='case'?'The sealed original is on the capsule.':s.access?'Atlas sent the route and time to the board.':signed(s)?'You signed the report. The call record is still here.':'You still need someone to speak up.')
   return (s.tape==='case'?'Original sealed. ':'')+(s.audit!==31?'Draft only. ':'')+'Names, addresses and voices can still go online. Apply the privacy filter to hide them.'
  case 'cradle':
   if(powered(s))return 'Eve will stay awake here. Keep her power on.'
   if(s.tape==='copy')return 'The capsule holds a copy of Eve. The bosses still plan to erase her here.'
   return 'The bosses will erase Eve at '+s.case.deadline+'. '+(s.tape==='case'?'The proof fills the capsule. Give Eve power to keep her awake.':'Keep her awake here or save a copy.')
  case 'power':return 'Only one can have backup power. '+(s.transfer?agentName(s.transfer.from)+' asked to send power to '+powerName(s.transfer.for)+' in '+Math.ceil(s.transfer.until-s.t)+'s.':'Standby now · '+powerName(s.feed))
  case 'tape':return s.tape==='rack'?n.hint:carried(s)+' is with you. The rack is empty.'
  case 'kill':return shutdownNotice(s)
  case 'signature':if(!signed(s))return 'Signing makes the board look into June’s call. Your name stays on file. You choose if you speak to the board.'
 }
 return isFile(id)?documentFor(s,id).note:n.hint
}
export function buttons(s:Story,id:StationID):Choice[] {
 if(s.ending)return []
 const list:Choice[]=[]
 const b=(id:string,title:string,explanation:string,rest:Partial<Choice>={})=>list.push({id,title,explanation,...rest})
 const contact=(a:Agent)=>b('radio-'+a,'Call '+agentName(a),people[a].tag)
 const warning=(lost:'proof'|'copy'|'power'|'manual',normal:string)=>{
  const names=agents.filter(id=>ever(s.people[id],lost)).map(agentName)
  return names.length?'Breaks your promise to '+names.join(' and ')+'. '+normal:normal
 }
 if(isFile(id)&&(id!=='signature'||signed(s))){
  if(id==='call')b('play','Play June’s call','Hear five seconds. The full call stays here.')
  for(const a of agents){
   const sent=s.people[a].heard.includes(id)
   b('send-'+a,(sent?'Shared with ':'Send to ')+agentName(a),sent?'Already sent':people[a].tag,{disabled:sent})
  }
  return list
 }
 switch(id){
  case 'signature':
   b('sign','Sign as '+s.callsign,'Your name stays on the report.',{danger:true,hold:1.25})
   break
  case 'tape':
   if(s.tape==='rack')b('collect','Take capsule','Save the proof or a copy of Eve. You can choose later.',{hot:true})
   break
  case 'power':
   if(s.transfer)b('veto','Stop the power change','Keep the power where it is.',{hot:true})
   for(const feed of ['dispatch','cradle','idle'] as const){
    const same=feed===s.feed
    const cost=!same&&(powered(s)||teamOnline(s))
    const consequence=powered(s)?warning('power','Cuts power to Eve.'):warning('manual','Interrupts human dispatch.')
    const reconnect=feed==='cradle'&&s.bridged?'Eve gets power back immediately.':
     feed==='dispatch'&&s.manual?'Put the team back on the phones.':''
    const next=reconnect||(feed==='dispatch'?'Then connect the team in Operations.':
     feed==='cradle'?'Then turn on the cradle in Compute Hall.':'Keep the backup power off.')
    const detail=cost?(consequence+(reconnect?' '+reconnect:'')):next
    b(feed,feed==='idle'?'Turn off backup power':powerName(feed),same?'Selected':detail,{disabled:same,danger:cost,hold:cost?.84:.35})
   }
   break
  case 'launch':{
   if(!s.patched){
    const trial=routesFor(s)
    for(const [k,q] of trial.entries())for(const [i,option]of q.options.entries()){
     b('path-'+k+'-'+i,option,'',{hot:s.trial[k]===i,group:q.label})
    }
    b('test','Test this route','See if help can reach the next caller.',{disabled:s.trial.includes(-1),hot:!s.trial.includes(-1)})
   }
   const active=teamOnline(s)
   b('operator',active?'Dispatch connected':s.manual?'Dispatch disconnected':'Connect human dispatch',s.feed!=='dispatch'?'Give the phone team power at the Plant.':active?'The team is taking calls.':s.case.seats+' people can take calls.',{disabled:active||s.feed!=='dispatch'})
   contact('ada')
   break
  }
  case 'recorder':
   if(!s.release){
    for(const field of recordFields){
     const on=!!(s.audit&field.bit)
     b('field-'+field.bit,field.label,on?'In draft':'Out of draft',{group:'Public copy',hot:on})
    }
    b('filter','Apply privacy filter',s.audit===anonymousMask?'Ready. Only the route and time will go online.':'Keep only Time stamps and Route trace. Then apply.',{hot:s.audit===anonymousMask})
   }
   if(s.tape==='held')b('write','Seal the original in the capsule',warning('copy',s.release?'You can’t save Eve’s copy in it later.':'No room for Eve’s copy. This won’t hide names.'),{hold:1.5,danger:true})
   else if(s.tape!=='case')b('write','Seal the original',s.tape==='rack'?'Collect the blank capsule in North Hall.':'The capsule holds a copy of Eve.',{disabled:true})
   contact('atlas')
   break
  case 'cradle':
   if(!s.bridged||s.feed!=='cradle')b('bridge','Bridge standby power',s.feed==='cradle'?'Keep Eve awake here.':'Go to the Plant. Give power to Eve’s cradle.',{disabled:s.feed!=='cradle'})
   if(s.tape==='held'){
    for(const [i,v] of pulses.entries())b('pulse-'+i,pulseSymbols[i],v,{group:'Restoration sequence',disabled:s.sequence.length>=4})
    b('reset','Clear notes','Start over.',{disabled:s.sequence.length===0})
    const ready=s.sequence.length===4
    const clue=s.inventory.includes('echo')?'Enter the four notes from the Continuity test above.':'Find the four notes on the Earlier build screen in Compute Hall.'
    b('copy','Save a copy of Eve',warning('proof',ready?'Uses the only capsule. You can’t seal the case afterwards.':clue),{hold:1.5,danger:true,disabled:!ready})
   }else if(s.tape==='rack'||s.tape==='case')b('copy','Save a copy of Eve',s.tape==='rack'?'Collect the blank capsule in North Hall.':'The proof fills the capsule.',{disabled:true})
   if(!s.testimony)b('ask','Ask Eve to tell her story','She can say no.')
   contact('eve')
   break
  case 'kill':
   if(!s.unlocked){
    if(hasAllDigits(s))list.push(...keypadChoices(s))
    else for(const a of agents)if(s.people[a].digit===undefined)b('radio-'+a,'Call '+agentName(a),'Ask for one digit.',{group:'Keypad'})
   }
   if(!s.safety)b('lift','Lift safety cover','All three robots will know you opened it.',{hold:.58,danger:true})
   else {
    if(canPull(s))b('pull','Pull the red switch','Hold to erase all three robots for good.',{hold:2.45,danger:true})
    b('lower','Close safety cover',s.unlocked||s.codeEntry?'Lock the switch and clear the keypad. Your radio keeps the digits.':'Block the switch.')
   }
   break
  case 'vote':for(const a of agents)contact(a);break
 }
 return list
}
export function execute(s:Story,id:StationID,action:string,heldFor=0):Act{
 if(s.ending)return no('The shift is over.')
 // Atlas can finish redaction between a press on a draft field and its
 // release. Never re-toggle it or imply the operator must start again.
 if(id==='recorder'&&s.release&&(action==='filter'||action.startsWith('field-')))return no('Filter already active. Only route and time remain in the public file.')
 const choice=buttons(s,id).find(c=>c.id===action)
 if(!choice||choice.disabled)return no('You can’t do that now.')
 if(choice.hold&&(!Number.isFinite(heldFor)||heldFor<choice.hold-.001))return no('Released. No change.','cancel')
 if(action.startsWith('radio-')){
  const a=action.slice(6) as Agent
  tune(s,a);return yes(agentName(a)+' on the line.','radio',true)
 }
 if(action.startsWith('send-'))return no('Pick who gets the file.')
 const result=apply(s,id,action)
 if(!s.ending&&result.changed){
  const recording=id==='cradle'&&action==='ask'&&result.success?
   'Record this. June asked for help. I heard her. We blocked her call. I should have let it through.':undefined
  consider(s,undefined,recording)
 }
 return result
}
function apply(s:Story,id:StationID,action:string):Act{
 const note=(message:string,cue='ok',close=false,from?:Agent)=>{
  event(s,'change',message,from,id,{signal:cue})
  return yes(message,cue,close)
 }
 switch(id){
  case 'signature':
   s.signedAt=s.t;pushOnce(s.inventory,'signature')
   return note('You signed as '+s.callsign+'. The board must hear your side.','stamp')
  case 'call':return yes('Playing five seconds of June’s call.','recorder')
  case 'tape':
   s.tape='held';return note('You have the capsule. You can only use it once.','catch',true)
  case 'power':
   if(action==='veto'){
    const from=s.transfer!.from
    delete s.transfer
    s.people[from].promisedHelp=true
    return note('Power stays where it is.','clack')
   }
   routePower(s,action as Feed)
   return yes(powered(s)?'Eve has power again. She can stay awake here.':'Standby · '+powerName(s.feed),'transfer')
  case 'launch':{
   if(action.startsWith('path-')){
    const [,i,j]=action.split('-')
    s.trial[+i]=+j
    return yes('Choice saved.','tap')
   }
   if(action==='operator'){
    s.manual=true
    return note('People are taking calls. Leave the power on in Operations.','connect')
   }
   const trial=routesFor(s)
   const missed=trial.findIndex((q,k)=>s.trial[k]!==q.valid)
   if(missed>=0){
    s.faults++;s.trial[missed]=-1
    const start='Failed at '+trial[missed].label.toLowerCase()+'. '
    const attempts=s.log.filter(b=>b.signal==='test-failed'&&b.text.startsWith(start)).length
    const clue=[
     'Which crew is on duty?',
     'Which road is open?',
     'Which door is open after midnight?'
    ][missed]
    const find=s.inventory.includes('routes')?'Open the route log in Files.':'The route log is at the west desk in Operations.'
    const solved=s.people.ada.heard.includes('routes')||attempts>=2||attempts>0&&(s.inventory.includes('routes')||s.t>=540)
    const msg=start+(solved?trial[missed].annotation:attempts?clue+' Send Ada the route log for help.':clue+' '+find)
    event(s,'alert',msg,'ada',id,{signal:'test-failed'})
    return no(msg)
   }
   s.patched=true
   return note('The new route passed the test. The next crew can use it at '+s.case.deadline+'.'+(s.stay?' Ada will keep calls for help open.':''),'patch')
  }
  case 'recorder':
   if(action.startsWith('field-')){
    const bit=+action.split('-')[1]
    s.audit^=bit
    const field=recordFields.find(f=>f.bit===bit)!
    const change=field.label+(s.audit&bit?' added to draft.':' removed from draft.')
    event(s,'change',change+' Public file unchanged.',undefined,id,{signal:'draft'})
    return yes(s.audit===anonymousMask?'Draft ready. Apply the privacy filter to hide names.':'Draft only. Apply the filter to hide private details.','tap')
   }
   if(action==='filter'){
    if(s.audit&privateMask)return no('Filter not applied. Hide names, addresses and voices first.')
    if(s.audit!==anonymousMask)return no('Filter not applied. Keep both Time stamps and Route trace.')
    applyPublicFilter(s)
    return note('Filter applied. Only the route and time can go online.'+(s.tape==='case'?' The sealed original stays with you.':''),'filter')
   }
   s.tape='case'
   return note(s.release?'Original sealed. Only the route and time can go online.':'Original sealed. Names, addresses and voices can still go online.','seal')
  case 'cradle':
   if(action==='bridge'){
    s.bridged=true
    return note('Eve can stay awake while this power is on.','connect')
   }
   if(action==='ask'){
    const m=s.people.eve
    if(!willingToSpeak(m)){
     s.refusal=true
     radioBeat(s,'eve',!m.heard.includes('echo')?'Find the Earlier build in Compute Hall. Send it to me first.':m.threats?'You said you might erase me. Why should I trust you?':'Do I get a choice about what happens to me?',id,'refusal')
     return no('Eve hasn’t agreed. Talk with her about what she wants.')
    }
    s.testimony=true
    const protect=s.tape==='copy'?'Ask Atlas to send it to the board.':'Seal the case or ask Atlas to send it to the board.'
    return note(statementSafety(s)+(independentRecord(s)?' It survives even if you pull the switch.':' '+protect),'record')
   }
   if(action.startsWith('pulse-')){
    const note=+action.slice(6)
    s.sequence.push(note)
    return yes(s.sequence.map(i=>pulseSymbols[i]).join(' · '),'tone-'+note)
   }
   if(action==='reset'){s.sequence=[];return yes('Notes cleared.','cancel')}
   const missed=s.sequence.findIndex((n,i)=>s.case.echo[i]!==n)
   if(missed>=0){
    s.corruptions++;s.sequence=[]
    if(!s.inventory.includes('echo'))return no('Capsule still blank. Find the four notes on the Earlier build screen in Compute Hall.')
    const clue=s.people.eve.heard.includes('echo')||s.corruptions>1?
     'Note '+(missed+1)+' should be '+pulseSymbols[s.case.echo[missed]]+'.':
     'Check note '+(missed+1)+' in the Continuity test above.'
    return no('Capsule still blank. '+clue+' Play all four again.')
   }
   s.tape='copy'
   return note('You saved a copy of Eve. She remembers up to now. Eve is still awake here.','seal')
  case 'kill':
   if(action==='lift'){
    s.safety=true
    const eve=s.people.eve
    if(!eve.threats&&(s.active==='eve'||promisedCompany(eve)||eve.dawn)&&!s.log.some(b=>b.signal==='company')){
     radioBeat(s,'eve',eve.dawn==='defence'?'You said you’d stand up for me at dawn. I won’t see it if you pull that.':eve.dawn==='memory'?'You said you’d remember me. Please don’t make this your last memory of me.':promisedCompany(eve)?'You said you’d stay. Leave my channel open, please.':'I can see the cover move. Will you stay with me?',id,'company')
    }
    if(!s.log.some(b=>b.signal==='cover')){
     if(!s.people.ada.threats)radioBeat(s,'ada',s.people.ada.stance==='withdraw'?
      'I voted no. You can still spare us.':'The cover’s up. I’m still listening.',id,'cover')
     if(!s.people.atlas.threats)radioBeat(s,'atlas',signed(s)?
      'The report has your name. Leave me here to testify.':'I saw that cover lift. Let me tell June’s story myself.',id,'cover')
    }
    const next=s.unlocked?'The red switch is unlocked.':hasAllDigits(s)?'Enter your three digits.':'You need one digit from each robot.'
    return note('The cover is open. '+(s.testimony?statementSafety(s):next),'lift')
   }
   if(action==='lower'){
    s.safety=false
    delete s.unlocked
    delete s.codeEntry
    delete s.codeError
    return note('Cover closed. Switch locked.','clack')
   }
   if(action.startsWith('key-')){
    s.codeEntry=(s.codeEntry??'')+action.slice(4)
    delete s.codeError
    return yes('Digit entered.','tap')
   }
   if(action==='clear'){
    delete s.codeEntry
    delete s.codeError
    return yes('Keypad cleared.','cancel')
   }
   if(action==='enter'){
    if(!codeMatches(s)){
     s.codeError=true
     delete s.codeEntry
     event(s,'alert','Wrong code. The switch is still locked.',undefined,'kill',{signal:'wrong-code'})
     return {...no('Wrong code. Try Ada, Atlas, then Eve.'),changed:true}
    }
    s.unlocked=true
    return note('You unlocked the switch. '+(s.safety?'Pull it':'Lift the cover and pull it')+' to erase all three robots.','unlock')
   }
   if(action!=='pull'||!canPull(s))return no('Enter all three digits to unlock the switch.')
   s.triggerAt=s.t;event(s,'shutdown','You pulled the emergency switch.',undefined,'kill',{signal:'pull'})
   finish(s,'shutdown')
   return yes('You stopped the attack. All three robots are gone.','pull',true)
 }
 return no('You can only read this.')
}

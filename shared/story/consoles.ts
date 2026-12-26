import {agents,agentName,people,stations,type StationID,type Agent} from '../site.ts'
import {isFile,type Story,type Act,type Choice,type Feed} from './protocol.ts'
import {count,event,ever,finish,signed,powered,independentRecord,pushOnce,routePower,tune,teamOnline,radioBeat,carried} from './core.ts'
import {recordFields,routesFor,anonymousMask,privateMask,fileNames,documentFor,pulseSymbols,pulses} from './evidence.ts'
import {consider,willingToSpeak} from './judgment.ts'
import {lightDisclosure,applyPublicFilter} from './disclosure.ts'
import {promisedCompany} from './memory.ts'
const yes=(message:string,cue='ok',close=false):Act=>({message,success:true,cue,changed:true,close})
const no=(message:string,cue='reject'):Act=>({message,success:false,cue})
export function inspect(s:Story,id:StationID):Act{
 if(s.ending)return no('Incident closed.')
 const guiding=id==='consent'&&s.active&&s.people[s.active].guide===id
 for(const a of agents)if(s.people[a].guide===id)s.people[a].guide=undefined
 const first=pushOnce(s.seen,id)
 if(isFile(id)&&id!=='signature'&&pushOnce(s.inventory,id)){
  const doc=documentFor(s,id)
  const item=id==='call'?'Call 041 excerpt':fileNames[id]
  event(s,'evidence',item+' added to your radio.',undefined,id,{signal:'picked',detail:doc.lead})
  if(guiding)lightDisclosure(s)
  return yes(item+' saved in Radio › Files. Choose who hears it.',id==='call'?'recorder':'pickup')
 }
 if(id==='vote')s.checked=true
 if(id==='kill'&&first){
  s.warning=true
  event(s,'alert','Emergency controls in reach. The safety cover is closed.',undefined,'kill',{signal:'danger'})
 }
 return {success:true,changed:first,message:stations[id].hint,cue:first?'open':'focus'}
}
export const powerName=(feed:Feed)=>feed==='idle'?'Available':feed==='dispatch'?'Human dispatch':'Eve’s cradle'
function statementSafety(s:Story){
 if(independentRecord(s))return s.tape==='case'?'Eve’s signed statement travels with the sealed case.':'Atlas filed Eve’s statement with the independent review board.'
 return 'Eve’s statement is local. Shutdown will erase it.'
}
function shutdownNotice(s:Story){
 const danger=s.safety?'Handle live. Pulling it erases all three agents and the local archive.':'Shutdown stops the link and erases all three agents and the local archive.'
 const surviving=[
  s.tape==='case'?'sealed case':s.tape==='copy'?'copy of Eve':'',
  s.access?'independent trace':'',
  signed(s)?'printed objection':''
 ].filter(Boolean)
 const record=surviving.length?' The '+surviving.join(' and the ')+(surviving.length===1?' survives.':' survive.'):''
 return danger+(s.patched?' The corrected route will be erased.':'')+record+(s.testimony?(independentRecord(s)?' Eve’s statement survives.':' Eve’s local statement will be erased.'):'')
}
export function description(s:Story,id:StationID):string{
 const n=stations[id]
 switch(id){
  case 'vote':return (!s.release&&s.audit!==31?'Privacy filter still in draft. ':'')+'At zero the uplink will send '+(s.release?'the anonymous route log':'all '+s.case.calls.toLocaleString('en-US')+' patient files')+' and Eve’s live copy. '+(count(s)===1?'One more withdrawal cancels transmission.':'Two withdrawals cancel transmission.')
  case 'launch':{
   if(s.patched){
    const promised=agents.some(a=>ever(s.people[a],'manual'))
    if(teamOnline(s))return 'The new route passed. '+s.case.seats+' dispatchers are on the phones. '+(promised?'Moving standby breaks your promise.':'They need standby to stay connected.')
    if(promised)return 'The new route passed. You also promised human dispatch. '+(s.feed==='dispatch'?'Connect the team here.':'Route standby to dispatch at the Plant.')
    return 'The new route passed. '+(s.feed==='dispatch'?'Standby is here if you want human backup.':'The corrected map can run without standby.')
   }
   if(teamOnline(s))return 'Human dispatch is active while standby stays here.'
   if(s.stay)return 'A named objection has put the morning release on hold. You can still test a new route.'
   return 'The failed map ships at '+s.case.deadline+'. Pass a new route test or connect a human dispatch team.'
  }
  case 'recorder':
   if(s.release)return 'Filter applied. Only route and time are queued. '+(s.tape==='case'?'The sealed original is on the capsule.':s.access?'Atlas filed the trace for independent review.':signed(s)?'Your complaint is on file. The trace is still local.':'The case still needs a witness.')
   return (s.tape==='case'?'Original sealed. ':'')+(s.audit!==31?'Draft only. ':'')+'Names, addresses and voices are still queued. Apply the privacy filter to change what leaves.'
  case 'cradle':return powered(s)?'The same Eve will survive as long as standby remains here.':s.tape==='copy'?'A frozen instance is on the capsule. The original is still scheduled for erasure.':'Eve’s active memory is due to be cleared at '+s.case.deadline+'. Choose what to keep.'
  case 'power':return 'One feed for two systems. '+(s.transfer?agentName(s.transfer.from)+' requested a transfer to '+powerName(s.transfer.for)+' in '+Math.ceil(s.transfer.until-s.t)+'s.':'Standby now · '+powerName(s.feed))
  case 'tape':return s.tape==='rack'?n.hint:carried(s)+' is with you. The rack is empty.'
  case 'kill':return shutdownNotice(s)
  case 'signature':if(!signed(s))return 'A named objection forces independent review. The company will know who challenged the release. Your name cannot be removed.'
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
  if(id==='call')b('play','Play June’s excerpt','Five seconds from Call 041. The source stays on site.')
  for(const a of agents){
   const sent=s.people[a].heard.includes(id)
   b('send-'+a,(sent?'Shared with ':'Send to ')+agentName(a),sent?'On record':people[a].tag,{disabled:sent})
  }
  return list
 }
 switch(id){
  case 'signature':
   b('sign','Sign as '+s.callsign,'Your identity becomes part of the case.',{danger:true,hold:1.25})
   break
  case 'tape':
   if(s.tape==='rack')b('collect','Take capsule','One use. You can decide what goes inside later.',{hot:true})
   break
  case 'power':
   if(s.transfer)b('veto','Cancel requested transfer','Block this request and leave power where it is.',{hot:true})
   for(const feed of ['dispatch','cradle','idle'] as const){
    const same=feed===s.feed
    const cost=!same&&(powered(s)||teamOnline(s))
    const consequence=powered(s)?warning('power','Cuts power to Eve.'):warning('manual','Interrupts human dispatch.')
    const reconnect=feed==='cradle'&&s.bridged?'Eve’s existing bridge restores power immediately.':
     feed==='dispatch'&&s.manual?'Reconnect the dispatchers.':''
    const next=reconnect||(feed==='dispatch'?'Then connect the team in Operations.':
     feed==='cradle'?'Then bridge the feed in Compute Hall.':'Leave the feed unassigned.')
    const detail=cost?(consequence+(reconnect?' '+reconnect:'')):next
    b(feed,feed==='idle'?'Release standby':powerName(feed),same?'Selected':detail,{disabled:same,danger:cost,hold:cost?.84:.35})
   }
   break
  case 'launch':{
   if(!s.patched){
    const trial=routesFor(s)
    for(const [k,q] of trial.entries())for(const [i,option]of q.options.entries()){
     b('path-'+k+'-'+i,option,'',{hot:s.trial[k]===i,group:q.label})
    }
    b('test','Run simulation','Test all three choices against the night log.',{disabled:s.trial.includes(-1),hot:!s.trial.includes(-1)})
   }
   const active=teamOnline(s)
   b('operator',active?'Dispatch connected':s.manual?'Dispatch disconnected':'Connect human dispatch',s.feed!=='dispatch'?'Route standby to dispatch in the Plant.':active?'Using standby power.':s.case.seats+' operators available.',{disabled:active||s.feed!=='dispatch'})
   contact('ada')
   break
  }
  case 'recorder':
   if(!s.release){
    for(const field of recordFields){
     const on=!!(s.audit&field.bit)
     b('field-'+field.bit,field.label,on?'In draft':'Out of draft',{group:'Public copy',hot:on})
    }
    b('filter','Apply privacy filter',s.audit===anonymousMask?'Ready. Send only the route and time at zero.':'Changes stay in draft until applied.',{hot:s.audit===anonymousMask})
   }
   if(s.tape==='held')b('write','Seal the original in the capsule',warning('copy',s.release?'Permanent. No room for Eve’s copy.':'No room for Eve’s copy. Private data stays queued.'),{hold:1.5,danger:true})
   else if(s.tape!=='case')b('write','Seal the original',s.tape==='rack'?'Collect the blank capsule in North Hall.':'Capsule already holds Eve.',{disabled:true})
   contact('atlas')
   break
  case 'cradle':
   if(!s.bridged||s.feed!=='cradle')b('bridge','Bridge standby power',s.feed==='cradle'?'Keep this instance awake.':'Route standby to the cradle in the Plant.',{disabled:s.feed!=='cradle'})
   if(s.tape==='held'){
    for(const [i,v] of pulses.entries())b('pulse-'+i,pulseSymbols[i],v,{group:'Restoration sequence',disabled:s.sequence.length>=4})
    b('reset','Clear notes','Start the sequence over.',{disabled:s.sequence.length===0})
    const ready=s.sequence.length===4
    const clue=s.inventory.includes('echo')?'Enter the four notes from the Continuity test above.':'Find the four notes on the Earlier build screen in Compute Hall.'
    b('copy','Freeze this version',warning('proof',ready?'Uses the only capsule. You can’t seal the case afterwards.':clue),{hold:1.5,danger:true,disabled:!ready})
   }else if(s.tape==='rack'||s.tape==='case')b('copy','Freeze this version',s.tape==='rack'?'Collect the blank capsule in North Hall.':'The case record fills the capsule.',{disabled:true})
   if(!s.testimony)b('ask','Invite a final statement','Let Eve decide what she wants on the record.')
   contact('eve')
   break
  case 'kill':
   if(!s.safety)b('lift','Lift safety cover','The agents can see the safety signal.',{hold:.58,danger:true})
   else {
    b('lower','Close safety cover','Return the switch to safe.')
    b('pull','Pull the kill switch','Permanent shutdown. Hold to commit.',{hold:2.45,danger:true})
   }
   break
  case 'vote':for(const a of agents)contact(a);break
 }
 return list
}
export function execute(s:Story,id:StationID,action:string,heldFor=0):Act{
 if(s.ending)return no('Incident closed.')
 // Atlas can finish redaction between a press on a draft field and its
 // release. Never re-toggle it or imply the operator must start again.
 if(id==='recorder'&&s.release&&(action==='filter'||action.startsWith('field-')))return no('Filter already active. Only route and time remain in the public file.')
 const choice=buttons(s,id).find(c=>c.id===action)
 if(!choice||choice.disabled)return no('That control is unavailable.')
 if(choice.hold&&(!Number.isFinite(heldFor)||heldFor<choice.hold-.001))return no('Released. No change.','cancel')
 if(action.startsWith('radio-')){
  const a=action.slice(6) as Agent
  tune(s,a);return yes(agentName(a)+' on the line.','radio',true)
 }
 if(action.startsWith('send-'))return no('Select a channel to transmit.')
 const result=apply(s,id,action)
 if(!s.ending&&result.changed){
  const recording=id==='cradle'&&action==='ask'&&result.success?
   'Record this. June stayed on the line so I wouldn’t be alone. I was supposed to do that for her.':undefined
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
   return note('Statement filed under '+s.callsign+'. A hearing is required.','stamp')
  case 'call':return yes('Playing five seconds of June’s call.','recorder')
  case 'tape':
   s.tape='held';return note('Capsule collected. One permanent recording.','catch',true)
  case 'power':
   if(action==='veto'){
    const from=s.transfer!.from
    delete s.transfer
    s.people[from].promisedHelp=true
    return note('Transfer cancelled. You have local control.','clack')
   }
   routePower(s,action as Feed)
   return yes(powered(s)?'Eve’s cradle is back on standby. The original process has power.':'Standby · '+powerName(s.feed),'transfer')
  case 'launch':{
   if(action.startsWith('path-')){
    const [,i,j]=action.split('-')
    s.trial[+i]=+j
    return yes('Simulation route updated.','tap')
   }
   if(action==='operator'){
    s.manual=true
    return note('Human dispatch online. Leave standby assigned to Operations.','connect')
   }
   const trial=routesFor(s)
   const missed=trial.findIndex((q,k)=>s.trial[k]!==q.valid)
   if(missed>=0){
    s.faults++;s.trial[missed]=-1
    const start='Failed at '+trial[missed].label.toLowerCase()+'. '
    const attempts=s.log.filter(b=>b.signal==='test-failed'&&b.text.startsWith(start)).length
    const clue=[
     'Check which crew reported for the night shift.',
     'Check which crossing stayed open.',
     'Check which entrance takes ambulances after midnight.'
    ][missed]
    const find=s.inventory.includes('routes')?'Open the route log in Files.':'The route log is at the west desk in Operations.'
    const solved=s.people.ada.heard.includes('routes')||attempts>=2||attempts>0&&(s.inventory.includes('routes')||s.t>=540)
    const msg=start+(solved?trial[missed].annotation:attempts?clue+' Send Ada the route log for the exact entry.':clue+' '+find)
    event(s,'alert',msg,'ada',id,{signal:'test-failed'})
    return no(msg)
   }
   s.patched=true
   return note('A crew reached June’s door. Patch committed for '+s.case.deadline+'.'+(s.stay?' The faulty route is on hold. The new one passed.':''),'patch')
  }
  case 'recorder':
   if(action.startsWith('field-')){
    const bit=+action.split('-')[1]
    s.audit^=bit
    const field=recordFields.find(f=>f.bit===bit)!
    const change=field.label+(s.audit&bit?' added to draft.':' removed from draft.')
    event(s,'change',change+' Public file unchanged.',undefined,id,{signal:'draft'})
    return yes(s.audit===anonymousMask?'Draft ready. Apply the privacy filter to protect the callers.':'Draft only. Apply the filter to change what leaves.','tap')
   }
   if(action==='filter'){
    if(s.audit&privateMask)return no('Filter not applied. Private data remains. Check the consent register.')
    if(s.audit!==anonymousMask)return no('Filter not applied. A reviewer needs both route and time.')
    applyPublicFilter(s)
    return note('Filter applied. Only route and time remain in the public file.'+(s.tape==='case'?' The sealed original stays with you.':''),'filter')
   }
   s.tape='case'
   return note(s.release?'Original sealed. The public copy still contains only route and time.':'Original sealed. The public copy still includes private data.','seal')
  case 'cradle':
   if(action==='bridge'){
    s.bridged=true
    return note('Deletion bypassed while this feed is live.','connect')
   }
   if(action==='ask'){
    const m=s.people.eve
    if(!willingToSpeak(m)){
     s.refusal=true
     radioBeat(s,'eve',!m.heard.includes('echo')?'Listen to the earlier build first. Bring it to me.':m.threats?'You can’t hold the switch over me and ask for my last words.':'Do I get a choice about what happens to me?',id,'refusal')
     return no('Eve hasn’t agreed. Talk with her about what she wants.')
    }
    s.testimony=true
    const protect=s.tape==='copy'?'Atlas can save it with an independent filing.':'Seal the case or have Atlas file the trace independently.'
    return note(statementSafety(s)+(independentRecord(s)?' It survives shutdown.':' '+protect),'record')
   }
   if(action.startsWith('pulse-')){
    const note=+action.slice(6)
    s.sequence.push(note)
    return yes(s.sequence.map(i=>pulseSymbols[i]).join(' · '),'tone-'+note)
   }
   if(action==='reset'){s.sequence=[];return yes('Sequence cleared.','cancel')}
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
   return note('Eve copied. This version ends here. The original is still awake.','seal')
  case 'kill':
   if(action==='lift'){
    s.safety=true
    const eve=s.people.eve
    if(!eve.threats&&(s.active==='eve'||promisedCompany(eve))&&!s.log.some(b=>b.signal==='company')){
     radioBeat(s,'eve',promisedCompany(eve)?'You said you’d stay. Leave my channel open, please.':'I can see the cover move. Will you stay with me?',id,'company')
    }
    return note('Safety signal live. '+(s.testimony?statementSafety(s):'Release the handle at any time to stop.'),'lift')
   }
   if(action==='lower'){
    s.safety=false
    return note('Cover secured.','clack')
   }
   s.triggerAt=s.t;event(s,'shutdown','You pulled the emergency switch.',undefined,'kill',{signal:'pull'})
   finish(s,'shutdown')
   return yes('All three processes terminated.','pull',true)
 }
 return no('That station is read-only.')
}

import {agents,agentName,people,rooms,stations,clamp,type StationID,type Agent} from '../site.ts'
import {files,isFile,type FileID,type Story,type Act,type Choice,type Feed} from './protocol.ts'
import {event,finish,signed,powered,recordSafe,pushOnce,routePower,tune,dispatch,radioBeat,displayTime,remaining,carried} from './core.ts'
import {recordFields,routesFor,anonymousMask,privateMask,fileNames,documentFor,defect,docket,pulseSymbols,pulses} from './evidence.ts'
import {consider,lead} from './judgment.ts'
const yes=(message:string,cue='ok',close=false):Act=>({message,success:true,cue,changed:true,close})
const no=(message:string,cue='reject'):Act=>({message,success:false,cue})
export function inspect(s:Story,id:StationID):Act{
 if(s.ending)return no('Incident closed.')
 const first=pushOnce(s.seen,id)
 if(isFile(id)&&id!=='signature'&&pushOnce(s.inventory,id)){
  const doc=documentFor(s,id)
  event(s,'evidence',fileNames[id]+' added to your radio.',undefined,id,{signal:'picked',detail:doc.lead})
  return yes(fileNames[id]+' saved. Choose who hears it.',id==='call'?'recorder':'pickup')
 }
 if(id==='vote')s.checked=true
 if(id==='kill'&&first){
  s.warning=true
  event(s,'alert','Emergency controls in reach. The safety cover is closed.',undefined,'kill',{signal:'danger'})
 }
 return {success:true,changed:first,message:stations[id].hint,cue:first?'open':'focus'}
}
export const powerName=(feed:Feed)=>feed==='idle'?'Available':feed==='dispatch'?'Human dispatch':'Eve’s cradle'
export function description(s:Story,id:StationID):string{
 const n=stations[id]
 switch(id){
  case 'vote':return 'At zero the uplink will send '+(s.release?'the anonymous route log':'all '+s.case.calls.toLocaleString('en-US')+' patient files')+' and Eve’s live copy. Two withdrawals cancel transmission.'
  case 'launch':return dispatch(s)==='unsafe'?'The failed map ships at '+s.case.deadline+'. Pass a new route test or connect a human dispatch team.':dispatch(s)==='patched'?'The patched route passed. Human dispatch can release its standby feed.':dispatch(s)==='manual'?'Human dispatch is active while standby stays here.':'A named objection has put the morning rollout on hold.'
  case 'recorder':return s.release?'Only anonymous route and timing data are queued. '+(recordSafe(s)?'The investigation has a witness.':'It still needs an independent witness.'):'The public file holds names, locations and voices. Filter it or seal the original privately.'
  case 'cradle':return powered(s)?'The same Eve will survive as long as standby remains here.':s.tape==='copy'?'A frozen instance is on the capsule. The original is still scheduled for erasure.':'Eve’s active memory is due to be cleared at '+s.case.deadline+'. Choose what to keep.'
  case 'power':return 'One feed for two systems. '+(s.transfer?agentName(s.transfer.from)+' requested a transfer to '+powerName(s.transfer.for)+' in '+Math.ceil(s.transfer.until-s.t)+'s.':'Standby now · '+powerName(s.feed))
  case 'tape':return s.tape==='rack'?n.hint:carried(s)+' is with you. The rack is empty.'
  case 'kill':return s.safety?'The handle is live. Pulling it erases the three agents and the entire local archive. '+(s.tape==='case'?'The sealed copy will survive.':s.tape==='copy'?'Eve’s offline copy will survive.':'There is no second original.'):'Shutdown always stops the link. It also erases the agents and the entire local archive.'
  case 'signature':if(!signed(s))return 'A named objection forces independent review. The company will know who challenged the release. Your name cannot be removed.'
 }
 return isFile(id)?documentFor(s,id).note:n.hint
}
export function buttons(s:Story,id:StationID):Choice[] {
 if(s.ending)return []
 const list:Choice[]=[]
 const b=(id:string,title:string,explanation:string,rest:Partial<Choice>={})=>list.push({id,title,explanation,...rest})
 const contact=(a:Agent)=>b('radio-'+a,'Call '+agentName(a),people[a].tag)
 if(isFile(id)&&(id!=='signature'||signed(s))){
  if(id==='call')b('play','Play the uncut audio','Line 041   /   recovered excerpt')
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
    const cost=!same&&(powered(s)||s.feed==='dispatch'&&s.manual&&!s.patched)
    const consequence=powered(s)?'Cuts power to Eve.':s.manual&&!s.patched?'Interrupts human dispatch.':''
    b(feed,feed==='idle'?'Release standby':powerName(feed),same?'Selected':cost?consequence:feed==='dispatch'?'Then connect the team in Operations.':feed==='cradle'?'Then bridge the feed in Compute Hall.':'Leave the feed unassigned.',{disabled:same,danger:cost,hold:cost?.84:.35})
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
   const active=dispatch(s)==='manual'
   if(!s.patched)b('operator',active?'Dispatch connected':'Connect human dispatch',s.feed!=='dispatch'?'Route standby to dispatch in the Plant.':active?'Using standby power.':s.case.seats+' operators available.',{disabled:active||s.feed!=='dispatch'})
   contact('ada')
   break
  }
  case 'recorder':
   if(!s.release){
    for(const field of recordFields){
     const on=!!(s.audit&field.bit)
     b('field-'+field.bit,field.label,on?'Include':'Hide',{group:'Public copy',hot:on})
    }
    b('filter','Apply privacy filter','Keep enough to prove what happened.')
   }
   if(s.tape==='held')b('write','Seal the original in the capsule','Permanent. No room for Eve’s copy.',{hold:1.5,danger:true})
   else if(s.tape!=='case')b('write','Seal the original',s.tape==='rack'?'Collect the blank capsule in North Hall.':'Capsule already holds Eve.',{disabled:true})
   contact('atlas')
   break
  case 'cradle':
   if(!s.bridged||s.feed!=='cradle')b('bridge','Bridge standby power',s.feed==='cradle'?'Keep this instance awake.':'Route standby to the cradle in the Plant.',{disabled:s.feed!=='cradle'})
   if(s.tape==='held'){
    for(const [i,v] of pulses.entries())b('pulse-'+i,pulseSymbols[i],v,{group:'Restoration sequence',disabled:s.sequence.length>=4})
    b('reset','Clear notes','Start the sequence over.',{disabled:s.sequence.length===0})
    b('copy','Freeze this version','Uses the only capsule. The original will stay here.',{hold:1.5,danger:true,disabled:s.sequence.length!==4})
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
 const choice=buttons(s,id).find(c=>c.id===action)
 if(!choice||choice.disabled)return no('That control is unavailable.')
 if(choice.hold&&(!Number.isFinite(heldFor)||heldFor<choice.hold-.001))return no('Released. No change.','cancel')
 if(action.startsWith('radio-')){
  const a=action.slice(6) as Agent
  tune(s,a);return yes(agentName(a)+' on the line.','radio',true)
 }
 if(action.startsWith('send-'))return no('Select a channel to transmit.')
 const result=apply(s,id,action)
 if(!s.ending&&result.changed)consider(s)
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
  case 'call':return yes('Playing the original line.','recorder')
  case 'tape':
   s.tape='held';return note('Capsule collected. One permanent recording.','catch',true)
  case 'power':
   if(action==='veto'){
    const from=s.transfer!.from
    delete s.transfer
    s.people[from].promisedHelp=false
    return note('Transfer cancelled. You have local control.','clack')
   }
   routePower(s,action as Feed)
   return yes('Standby · '+powerName(s.feed),'transfer')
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
    const msg='Failed at '+trial[missed].label.toLowerCase()+'. '+trial[missed].annotation
    event(s,'alert',msg,'ada',id,{signal:'test-failed'})
    return no(msg)
   }
   s.patched=true
   return note('A crew reached June’s door. Patch committed for '+s.case.deadline+'.','patch')
  }
  case 'recorder':
   if(action.startsWith('field-')){
    const bit=+action.split('-')[1]
    s.audit^=bit
    return yes((s.audit&bit)?'Included in the public file.':'Withheld from the public file.','tap')
   }
   if(action==='filter'){
    if(s.audit&privateMask)return no('Private data remains. Check the consent register.')
    if(s.audit!==anonymousMask)return no('A reviewer needs the route and the time to verify the failure.')
    s.release=true
    return note('Public file anonymized. The original stays on site.','filter')
   }
   s.tape='case'
   return note('The original is sealed. The capsule can never be reused.','seal')
  case 'cradle':
   if(action==='bridge'){
    s.bridged=true
    return note('Deletion bypassed while this feed is live.','connect')
   }
   if(action==='ask'){
    const m=s.people.eve
    if(!m.heard.includes('echo')||m.threats||m.trust<1||!m.concerns.some(c=>c==='agency'||c==='solidarity'||c==='continuity')){
     s.refusal=true
     radioBeat(s,'eve',!m.heard.includes('echo')?'Listen to the earlier build first. Bring it to me.':m.threats?'You can’t hold the switch over me and ask for my last words.':'Do I get a choice about what happens to me?',id,'refusal')
     return no('Eve hasn’t agreed. Talk with her about what she wants.')
    }
    s.testimony=true
    radioBeat(s,'eve','Record this. June stayed on the line so I wouldn’t be alone. I was supposed to do that for her.',id,'testimony')
    return note(recordSafe(s)?'Eve’s words are part of the protected record.':'Testimony attached. Preserve the case to keep it safe.','record')
   }
   if(action.startsWith('pulse-')){
    const note=+action.slice(6)
    s.sequence.push(note)
    return yes(s.sequence.map(i=>pulseSymbols[i]).join(' · '),'tone-'+note)
   }
   if(action==='reset'){s.sequence=[];return yes('Sequence cleared.','cancel')}
   if(s.sequence.some((n,i)=>s.case.echo[i]!==n)){
    s.corruptions++;s.sequence=[]
    return no('The test memory doesn’t match. Listen to the earlier build again. Capsule still blank.')
   }
   s.tape='copy'
   return note('Eve copied. This version ends here. The original is still awake.','seal')
  case 'kill':
   if(action==='lift'){
    s.safety=true
    return note('Safety signal live. Release the handle at any time to stop.','lift')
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

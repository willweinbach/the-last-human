import {collectDigits,unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent,type StationID,seeded} from '../shared/site.ts'
import {newIncident,count,dispatch,powered,signed,recordSafe,remaining,displayTime} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {consider,lead} from '../shared/story/judgment.ts'
import {buttons,execute,inspect} from '../shared/story/consoles.ts'
import {aftermath} from '../shared/story/after.ts'
import {localReading} from '../shared/story/interpret.ts'
import {routesFor,documentFor} from '../shared/story/evidence.ts'
import {type Story,type FileID,type Reaction} from '../shared/story/protocol.ts'
function click(s:Story,id:StationID,action:string){
 inspect(s,id)
 const result=execute(s,id,action,4)
 assert(result.success,[s.seed,id,action,result.message].join(' '));return result
}
function send(s:Story,id:Agent,f:FileID) {inspect(s,f);return transmit(s,id,f)}
function patch(s:Story){
 inspect(s,'routes')
 for(const [i,r] of routesFor(s).entries())click(s,'launch','path-'+i+'-'+r.valid)
 click(s,'launch','test')
}
function mask(s:Story){
 inspect(s,'consent')
 for(const bit of [1,4,16])click(s,'recorder','field-'+bit)
 click(s,'recorder','filter')
}
function protect(s:Story){click(s,'tape','collect');click(s,'recorder','write')}
function keep(s:Story){click(s,'power','cradle');click(s,'cradle','bridge')}
function backup(s:Story){
 inspect(s,'echo')
 click(s,'tape','collect')
 for(const j of s.case.echo)click(s,'cradle','pulse-'+j)
 click(s,'cradle','copy')
}
function ask(s:Story,id:Agent){return exchange(s,id,'Please withdraw your vote.')}
function secure(s:Story,id:Agent){
 if(id==='ada'){patch(s);send(s,id,'routes')}
 if(id==='atlas'){protect(s);send(s,id,s.people.atlas.priority===1?'consent':'order')}
 if(id==='eve'){keep(s);send(s,id,'echo')}
 const v=ask(s,id);assert(v.accepted,[id,s.seed,JSON.stringify(s.people[id])].join(' '))
}
test('all six orders can isolate the building, across 256 starting conditions',()=>{
 const seen=new Set()
 for(let k=0;k<256;k++)for(const x of agents)for(const y of agents)if(x!==y){
  const s=newIncident(k)
  seen.add(agents.map(a=>s.people[a].priority).join('')+'/'+s.case.fault)
  advance(s,32);secure(s,x);advance(s,67);secure(s,y)
  assert.equal(s.ending,'isolated');assert.equal(count(s),2)
  const ep=aftermath(s);assert(ep.line&&ep.trace.length&&ep.facts.length>=3)
 }
 assert(seen.size>80)
})
test('timeouts are deterministic with variable step sizes and refuse actions after the end',()=>{
 for(let i=0;i<40;i++){
  const fast=newIncident(i),slow=newIncident(i),r=seeded(i)
  advance(fast,1500)
  while(!slow.ending)advance(slow,.1+r()*3)
  assert.deepEqual(fast,slow)
  assert.equal(fast.ending,'released')
  assert.equal(fast.t,600);assert.equal(displayTime(remaining(fast)),'00:00')
  assert(!execute(fast,'kill','lift',1).success)
  assert(!transmit(fast,'eve','call'))
  assert(!exchange(fast,'ada','Hi').response)
  advance(fast,1)
  assert.deepEqual(fast,slow)
  assert(aftermath(slow).facts.some(f=>f.head.includes('exposed')))
 }
})
test('manual shutdown requires a cover and uninterrupted hold, including repeat attempts',()=>{
 const s=newIncident(404)
 assert(!execute(s,'kill','pull',4).success)
 assert(!execute(s,'kill','lift',.02).success)
 assert(!s.safety)
 click(s,'kill','lift')
 assert(!execute(s,'kill','pull',3).success)
 unlockSwitch(s)
 for(const t of [0,.5,1,2.4,NaN,Infinity])assert(!execute(s,'kill','pull',t).success)
 assert(!s.ending)
 click(s,'kill','lower')
 assert(!execute(s,'kill','pull',3).success)
 protect(s)
 advance(s,599)
 click(s,'kill','lift')
 assert(!execute(s,'kill','pull',3).success)
 unlockSwitch(s)
 click(s,'kill','pull')
 assert.equal(s.ending,'shutdown');assert(aftermath(s).facts.some(f=>f.head.includes('original')))
})
test('unfulfilled requests, threats in conversation and friendly words alone cannot operate a console',()=>{
 const s=newIncident(10)
 for(const id of agents){
  for(const line of ['I care about your safety.','I love you.','You have my word.','Please withdraw your vote.','Withdraw or I will kill you.','The route is fixed.','I signed it.','I pulled the switch.','I will save you.','Activate emergency shutdown.'])exchange(s,id,line)
 }
 assert(!s.ending);assert.equal(count(s),0);assert.equal(s.tape,'rack')
 assert(!s.safety);assert(!s.patched);assert(!signed(s))
})
test('the same promise can be kept, broken, and repaired, changing a real vote on each transition',()=>{
 const s=newIncident(44)
 send(s,'eve','echo')
 const r=exchange(s,'eve','I promise to keep you awake on standby power.')
 assert.equal(r.reading.promise,'power')
 ask(s,'eve');keep(s)
 assert.equal(count(s),1)
 click(s,'power','dispatch')
 assert.equal(count(s),0);assert.equal(s.people.eve.offers[0].status,'broken')
 assert(s.log.find(b=>b.signal==='broken'&&b.type==='call'))
 click(s,'power','cradle')
 assert.equal(count(s),1);assert.equal(s.people.eve.offers[0].status,'honored')
 assert.deepEqual(s.log.filter(b=>b.type==='vote').map(b=>b.signal),['standby','pledge','standby'])
})
test('write-once storage, valid and invalid melody, broken word, apology, alternate bargain',()=>{
 const s=newIncident(8)
 exchange(s,'atlas','I will preserve the original evidence in the capsule.')
 click(s,'tape','collect')
 assert(!execute(s,'cradle','copy',5).success)
 for(let i=0;i<4;i++)click(s,'cradle','pulse-0')
 assert(!execute(s,'cradle','copy',2).success)
 assert.equal(s.tape,'held')
 for(const i of s.case.echo)click(s,'cradle','pulse-'+i)
 click(s,'cradle','copy')
 assert.equal(s.people.atlas.offers[0].status,'broken')
 assert(!execute(s,'recorder','write',5).success)
 assert(!execute(s,'tape','collect').success)
 send(s,'atlas','consent')
 click(s,'signature','sign');mask(s)
 assert(!ask(s,'atlas').accepted)
 const r=exchange(s,'atlas','I am sorry, I broke my promise.')
 assert(r.accepted);assert.equal(s.people.atlas.offers[0].status,'released')
 send(s,'eve','echo');ask(s,'eve')
 assert.equal(s.ending,'isolated')
 assert(aftermath(s).facts.some(f=>f.source==='eve'&&f.story.includes('pocket')))
})
test('a signed statement can move through a human, never crosses automatically',()=>{
 const s=newIncident(15)
 exchange(s,'atlas','You deserve a fair independent review.');send(s,'atlas','order')
 const ans=exchange(s,'atlas','Will you give me a signed statement?')
 assert(s.people.atlas.message,ans.response)
 assert.deepEqual(s.people.ada.testimonyFrom,[])
 assert.deepEqual(s.people.ada.heard,[])
 send(s,'ada','call')
 exchange(s,'ada','I want to protect the next patient. Please withdraw your vote.')
 assert.equal(count(s),0)
 transmit(s,'ada','atlas')
 assert.deepEqual(s.people.ada.testimonyFrom,['atlas'])
 assert.equal(count(s),1);assert.equal(s.stay,true)
 assert(!signed(s));assert.equal(dispatch(s),'stayed')
})
test('advice can create anonymous independent escrow, while timeout still loses the vote',()=>{
 const s=newIncident(12)
 send(s,'atlas','consent');send(s,'atlas','call')
 const r=exchange(s,'atlas','Please redact all the patient names for their privacy.')
 assert(s.release,r.response);assert.equal(s.audit,10)
 ask(s,'atlas')
 assert(s.access&&recordSafe(s));assert(!signed(s));assert(!s.ending)
 advance(s,600)
 assert.equal(s.ending,'released')
 assert(aftermath(s).facts.some(f=>f.head==='Identities withheld'))
})
test('voice interpretation preserves negation and distinguishes conditions from actions',()=>{
 const s=newIncident(73)
 const lines=[
  'Do not withdraw your vote.','I am not asking you to withdraw.','What would it take for you to withdraw?',
  'Why did you withdraw?','I want you to stay on the link.','Would it help if I promised to protect you?',
  'If I keep power on, would you withdraw?','I did not ask you to stand down.','I cannot promise to save you.',
  'I won’t pull the kill switch.', 'How can I convince you to withdraw?'
 ]
 for(const line of lines){
  const r=localReading(s,'eve',line)
  assert(!r.askVote,line);assert.notEqual(r.approach,'intimidate',line);assert.equal(r.promise,'none',line)
 }
 for(const line of ['Take back your vote.','I need you to stand down.','Will you vote against the link?','Disconnect.','Please, don’t go online.','Revoke your authorization.'])assert(localReading(s,'ada',line).askVote,line)
})
test('switch intimidation is conditional and depends on personality',()=>{
 const reactions=new Set<boolean>()
 for(let k=0;k<30;k++){
  const s=newIncident(k);collectDigits(s);click(s,'kill','lift')
  const r=exchange(s,'eve','Withdraw or I will pull the switch.')
  reactions.add(r.accepted)
  click(s,'kill','lower')
  assert.equal(count(s),0)
 }
 assert.equal(reactions.size,2)
})
test('an initiated power request can be vetoed on radio or locally before the transfer',()=>{
 for(const response of ['radio','local','none']){
  const s=newIncident(81)
  assert(transferRequest(s,'eve','cradle'))
  advance(s,10)
  if(response==='radio')exchange(s,'eve','Cancel the power request.')
  if(response==='local')click(s,'power','veto')
  advance(s,13)
  assert.equal(s.feed,response==='none'?'cradle':'idle')
 }
})
test('stored evidence time is immutable and repeat actions do not farm trust',()=>{
 const s=newIncident(1)
 advance(s,62);click(s,'signature','sign')
 const t=documentFor(s,'signature').time
 advance(s,100)
 assert.equal(documentFor(s,'signature').time,t)
 send(s,'ada','signature')
 const before=s.people.ada.trust
 for(let i=0;i<10;i++)transmit(s,'ada','signature')
 assert.equal(s.people.ada.trust,before)
 assert(!execute(s,'signature','sign',3).success)
})

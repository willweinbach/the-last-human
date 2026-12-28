import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident,moveRoom} from '../shared/story/core.ts'
import {execute,buttons,description,inspect} from '../shared/story/consoles.ts'
import {advance} from '../shared/story/clock.ts'
import {aftermath} from '../shared/story/after.ts'
import {anonymousMask,recordFields,documentFor} from '../shared/story/evidence.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'

test('every set of public fields is a draft until an explicit valid application',()=>{
 for(let mask=0;mask<32;mask++){
  const s=newIncident(41)
  inspect(s,'consent')
  moveRoom(s,'archive')
  for(const f of recordFields)if(!(f.bit&mask)){
   const edit=execute(s,'recorder','field-'+f.bit)
   assert.match(edit.message,/Draft.*Apply/)
   assert(!s.release)
   assert.equal(s.log.at(-1)?.signal,'draft')
   assert.match(s.log.at(-1)!.text,/Public file unchanged/)
   assert.match(buttons(s,'recorder').find(b=>b.id==='field-'+f.bit)!.explanation,/draft/)
  }
  assert.equal(s.audit,mask)
  assert.match(description(s,'vote'),/patient files/)
  assert.match(description(s,'recorder'),/Names, addresses and voices can still go online.*Apply/)
  const applied=execute(s,'recorder','filter')
  assert.equal(applied.success,mask===anonymousMask)
  assert.equal(s.release,mask===anonymousMask)
  if(s.release){
   assert.match(description(s,'vote'),/the route and time and a copy of Eve online/)
   assert.match(documentFor(s,'consent').note,/filter applied/)
   assert.match(description(s,'recorder'),/robots blocked a call/)
   assert.match(applied.message,/Filter applied/)
  }else assert.match(applied.message,/not applied/)
 }
})
test('walking away from a draft warns once per change, with an accurate account at timeout',()=>{
 for(const seal of [false,true]){
  const s=newIncident(41)
  if(seal)execute(s,'tape','collect')
  moveRoom(s,'archive')
  inspect(s,'consent')
  for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
  if(seal){
   assert.match(execute(s,'recorder','write',2).message,/sealed.*Names, addresses and voices can still go online/)
   assert.match(description(s,'recorder'),/sealed.*Draft only/)
   assert.equal(s.tape,'case')
  }
  const warnings=()=>s.log.filter(b=>b.signal==='draft-left')
  moveRoom(s,'spine')
  moveRoom(s,'archive')
  moveRoom(s,'spine')
  assert.equal(warnings().length,1)
  assert.match(warnings()[0].text,/changes aren’t saved.*Case recorder.*hide the names/)
  moveRoom(s,'archive')
  execute(s,'recorder','field-4')
  moveRoom(s,'spine')
  assert.equal(warnings().length,2)
  advance(s,600)
  const report=aftermath(s)
  assert.equal(report.title,'BROADCAST')
  assert.match(report.facts[0].story,/still a draft.*addresses/)
  assert.equal(report.facts.some(f=>f.head==='The original survived'),seal)
 }
})
test('applying before or after sealing and asking Atlas to apply each protect both records',()=>{
 for(const mode of ['before','after','remote']){
  const s=newIncident(41)
  execute(s,'tape','collect')
  moveRoom(s,'archive')
  inspect(s,'consent')
  for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
  if(mode==='before')execute(s,'recorder','filter')
  const seal=execute(s,'recorder','write',2)
  assert.match(seal.message,mode==='before'?/Only the route and time/:/Names, addresses and voices/)
  if(mode==='after')assert.match(execute(s,'recorder','filter').message,/sealed original stays with you/)
  if(mode==='remote'){
   transmit(s,'atlas','consent')
   exchange(s,'atlas','Please redact the names.')
  }
  moveRoom(s,'spine')
  assert(!s.log.some(b=>b.signal==='draft-left'))
  assert(s.release&&s.tape==='case')
  assert.match(description(s,'recorder'),/Filter applied.*sealed original/)
  advance(s,600)
  assert.equal(aftermath(s).title,'OPEN LINE')
  assert.match(aftermath(s).facts[0].head,/Identities withheld/)
 }
})

test('a draft press arriving after Atlas finishes cannot reintroduce identifying details',()=>{
 const s=newIncident(41)
 execute(s,'signature','sign',2)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 exchange(s,'atlas','I will protect the families’ privacy.')
 assert(execute(s,'recorder','field-1').success)
 assert(!s.release)
 advance(s,350)
 assert(s.release)
 assert(s.log.some(b=>b.signal==='filter'&&b.from==='atlas'))
 for(const leftover of ['field-4','field-16','filter']){
  const before=structuredClone(s)
  const late=execute(s,'recorder',leftover)
  assert(!late.success)
  assert.match(late.message,/already active.*route and time/)
  assert.equal(s.audit,anonymousMask)
  assert.deepEqual(s,before)
 }
})

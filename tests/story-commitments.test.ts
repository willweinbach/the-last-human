import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange} from '../shared/story/conversation.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {localReading} from '../shared/story/interpret.ts'
import {promisedCompany} from '../shared/story/memory.ts'

test('only the speaker’s own commitment supplies the subject of a pledge',()=>{
 const s=newIncident(17)
 const lines=[
  ['I will stay with you. My name is Juniper.','none'],
  ['I promise to save you in the capsule. My name is Juniper.','copy'],
  ['My name is Mai. I will keep you awake on standby.','power'],
  ['My name is Ren and I will keep human dispatch running.','manual'],
  ['I will keep you awake. Would you sign a statement?','power'],
  ['I don’t know how yet. I will fix the route.','fix'],
  ['I’ll put my name on the report.','testify'],
  ['I will sign the affidavit. My name is Juniper.','testify'],
  ['I haven’t said I will save you.','none'],
  ['I never said I will copy you.','none'],
  ['She asked if I will save the case.','none'],
  ['She told me “I will save you.”','none'],
  ['Did I promise to save you?','none'],
  ['They said I will protect the evidence.','none'],
  ['What if I promise to save you?', 'none'],
  ['I’ll take the order to the case recorder.','none'],
  ['I’ll take the empty capsule to the cradle.','none'],
  ['I promise you a backup.','copy'],
  ['I will record what you heard.','witness'],
  ['I will keep you alive in the capsule.','copy'],
  ['I will go on the record.','testify'],
  ['I will give my testimony.','testify'],
  ['I’ll use the capsule for 041.','proof'],
  ['I’ll save a copy of Eve in the archive.','copy'],
  ['I’ll make a backup of the original record.','proof'],
  ['I will turn off the power and leave.','none'],
  ['I’ll share the recording with Atlas.','none'],
  ['I’ll send the consent form.','none'],
  ['I will take the empty capsule.','none'],
  ['I’ll go to the cradle.','none'],
  ['I will ask Eve about the capsule.','none'],
  ['I will ask Ada for a backup.','none'],
  ['I will stop the backup.','none'],
  ['I will talk to the dispatchers.','none'],
  ['I will listen to the record.','none'],
  ['I’ll go read your testimony.','none'],
  ['I’ll pull the power.','none'],
  ['I’ll check the power.','none'],
  ['I will cancel the standby transfer.','none'],
  ['I will speak to dispatch about power.','none'],
  ['I will explain the bridge to Eve.','none'],
  ['I will go to the cradle to save you.','copy'],
  ['I’ll get you a backup.','copy'],
  ['I’ll burn a copy of you to tape.','copy'],
  ['I’ll give you the standby feed.','power'],
  ['I will bridge the cradle.','power'],
  ['I’ll keep the line powered.','power'],
  ['I promise to get a human on the phones.','manual'],
  ['I’ll route power to human dispatch.','manual'],
  ['I will preserve your voice in the record.','witness'],
  ['I promise to tell them your story.','witness'],
  ['I’ll make a copy of the case.','proof'],
  ['I will never give them your names.','privacy'],
  ['I will publish all the names.','none'],
  ['I won’t publish their names.','privacy'],
  ['I will never release the caller audio.','privacy'],
  ['I promise to protect the families’ privacy.','privacy'],
  ['I promise not to release patient names.','privacy']
 ]
 for(const [line,want] of lines)assert.equal(localReading(s,'eve',line).promise,want,line)
})

test('an introduction remains personal to the listener and is never a signature',()=>{
 const s=newIncident(83)
 exchange(s,'eve','I’ll stay on the line with you. My name is Juniper.')
 assert(promisedCompany(s.people.eve))
 assert(!s.people.eve.offers.length)
 assert(!s.people.eve.concerns.includes('accountability'))
 assert.match(exchange(s,'eve','What is my name?').response,/Juniper/)
 assert.doesNotMatch(exchange(s,'ada','What is my name?').response,/Juniper/)
 assert(!s.inventory.includes('signature'))
})

test('a request to keep a reservation is distinct from a veto and cannot accelerate a transfer',()=>{
 const keep=['Please don’t cancel your request for power.', 'Don’t let them take the line away from you.',
  'Never release the feed.', 'Leave your request in place.', 'Don’t stop the power transfer.',
  'I never asked you to cancel the transfer.', 'Can I cancel the standby request?', 'Keep the power for yourself.',
  'I do not want you to release standby.', 'Please do not drop your reservation.', 'What if I canceled the request?',
  'She asked you to cancel the transfer.', 'I heard “Cancel it.”', 'I will cancel the request myself.',
  'Do you want me to stop the transfer?', 'Please tell me how to release the feed.']
 const stop=['Cancel the standby request.', 'Please cancel your request for power.', 'Do not take the standby feed.',
  'Stop the transfer.', 'Leave the feed alone.', 'No.', 'Can you cancel it?', 'Please release the line.',
  'Don’t reserve standby.', 'Hold off on the power request.', 'Veto the transfer.', 'Stop.', 'Withdraw the power request.']
 for(const id of agents){
  if(id==='atlas')continue
  const feed=id==='eve'?'cradle':'dispatch'
  for(const line of [...keep,...stop]){
   const s=newIncident(11)
   transferRequest(s,id,feed)
   advance(s,14)
   const reaction=exchange(s,id,line)
   const allow=keep.includes(line)
   assert.equal(reaction.reading.assist,allow?'none':'stop',line)
   assert.equal(!!s.transfer,allow,line)
   assert.equal(s.feed,'idle',line)
   advance(s,8)
   assert.equal(s.feed,allow?feed:'idle',id+' '+line)
  }
 }
})

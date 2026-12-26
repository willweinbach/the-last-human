import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,stationNames,stations,type StationID} from '../shared/site.ts'
import {directRequest} from '../server/direct.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {directions} from '../shared/story/directions.ts'
import {landmarkRequest} from '../shared/story/landmarks.ts'
import {localReading} from '../shared/story/interpret.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {inspect} from '../shared/story/consoles.ts'

const sights:Record<StationID,string[]>={
 launch:['desk with the phone and radio','center desk','dispatch phone'],
 routes:['map desk','street map','desk beside the street map'],
 call:['reel-to-reel recorder','two reels','June’s drawing','call zero four one'],
 order:['order beside the printer','office printer'],
 power:['big round selector','meter','dial','standby switch'],
 kill:['red handle','red lever','switch under the clear cover'],
 signature:['signature pad','receipt printer','visitor log'],
 echo:['note taped to the monitor','screen with a note'],
 cradle:['four keys','4 buttons','console with four keys'],
 consent:['open binder','consent form'],
 recorder:['five keys','5 keys below the screen','recorder in the vault'],
 tape:['capsule rack','blank cartridge'],
 vote:['vote board','board with the countdown','panel opposite the capsule rack']
}

test('all thirteen sets of physical landmarks lead to the same station for every caller, in both modes',()=>{
 for(const id of agents)for(const station of stationNames)for(const noun of sights[station])for(const light of [false,true]){
  const s=newIncident(41)
  const line=light?'Will you take me to the '+noun+'?':'Where can I find the '+noun+'?'
  const expected=directions(s,station)
  const reading=localReading(s,id,line)
  assert(directRequest(id,line,reading),line)
  assert.equal(reading.assist,light?'guide':'none',line)
  // An external interpretation cannot convert a request for directions
  // into a power transfer or a deciding vote.
  const reply=playTurn(s,id,line,'voice',{reading:{...reading,approach:'withdraw',assist:'manual',askVote:true},reply:'I put the team on.'})
  assert.equal(reply.response,(light?'I’ve lit the way. ':'')+expected,id+' '+line)
  assert.equal(s.people[id].guide,light?station:undefined)
  assert.equal(s.people[id].petition,false)
  assert.deepEqual(s.inventory,[])
  assert.equal(s.feed,'idle')
  assert(!s.ending&&!s.safety&&!s.transfer&&!s.stay&&!s.manual&&!s.patched)
  assert.deepEqual(reply.effects.map(e=>e.atStation),light?[station]:[])
 }
})

test('a choice about a breaker, printer or recorder carries through a short radio reply',()=>{
 const cases:[string,string,StationID][]=[
  ['breaker','The dial, please.','power'],['breaker','Red one.','kill'],
  ['printer','The office one.','order'],['printer','The one at Intake.','signature'],
  ['recorder','June’s tape.','call'],['recorder','Five keys.','recorder']
 ]
 for(const [noun,answer,station] of cases)for(const id of agents)for(const light of [false,true]){
  const s=newIncident(41)
  const question=light?'Guide me to the '+noun+'.':'Where is the '+noun+'?'
  const response=playTurn(s,id,question,'voice')
  assert.match(response.response,light?/Which one should I light\?$/:/Which one do you mean\?$/)
  assert.equal(s.people[id].guide,undefined)
  assert.deepEqual(response.effects,[])
  const confirm=playTurn(s,id,answer,'voice')
  assert.equal(confirm.response,(light?'I’ve lit the way. ':'')+directions(s,station))
  assert.equal(s.people[id].guide,light?station:undefined)
  assert(!s.safety&&!s.ending&&!s.transfer&&!s.stay&&!s.release)
  assert.equal(s.feed,'idle')
  assert.deepEqual(s.inventory,[])
  assert.equal(s.people[id].stance,'connect')
  assert(stations[station].label)
 }
})

test('a bare answer is tied to the last question the operator actually heard on that channel',()=>{
 const s=newIncident(41)
 s.room='staff'
 inspect(s,'call')
 transmit(s,'ada','call')
 assert.match(exchange(s,'ada','Will you take me to the breaker?').response,/erases all three/)
 exchange(s,'atlas','The red one.')
 assert.equal(s.people.atlas.guide,undefined)
 exchange(s,'ada','Where am I?')
 exchange(s,'ada','The red one.')
 assert.equal(s.people.ada.guide,undefined)
 exchange(s,'ada','Lead me to the desk with the phone and radio.')
 assert.equal(s.people.ada.guide,'launch')
 assert(!s.safety&&!s.ending)
})

test('location shortcuts require the complete request, including the right addressee',()=>{
 for(const line of ['Where is the red handle if I have to shut down?', 'Do you want me to turn the dial?',
  'I said “take me to the breaker” earlier.', 'Eve, take me to the four keys.', 'Take me to the map desk and withdraw.',
  'Could the dial keep you alive?', 'Take me to the red handle. No, wait.', 'Send the picture.', 'I pulled the breaker.'])
  assert.equal(landmarkRequest('ada',line),undefined,line)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawScreenBank} from '../shared/readout.ts'
import {newIncident,moveRoom} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {transmit,exchange} from '../shared/story/conversation.ts'
import {stationNames} from '../shared/site.ts'
import type {Story} from '../shared/story/protocol.ts'

function panel(s:Story,slot:number,bank=0){
 const words:string[]=[],bars:boolean[]=[],fields:boolean[]=[]
 const noop=()=>{}
 const c={
  save:noop,restore:noop,scale:noop,translate:noop,rotate:noop,arc:noop,
  beginPath:noop,closePath:noop,rect:noop,clip:noop,fillStyle:'',
  moveTo:noop,lineTo:noop,stroke:noop,
  fillRect(x:number,y:number){if(y===229)fields.push(this.fillStyle==='#ffb95c')},
  fill(){if(this.fillStyle!=='#fff5bd')bars.push(this.fillStyle!=='#311515')},
  fillText(word:string){words.push(word)}
 }
 drawScreenBank(c as unknown as CanvasRenderingContext2D,s,0,bank,1,undefined,slot)
 return {words:words.join(' '),bars,fields}
}

test('the large countdown freezes on the last vote and the auxiliary panels acknowledge isolation',()=>{
 const s=newIncident(41)
 execute(s,'tape','collect')
 moveRoom(s,'archive')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 execute(s,'recorder','write',2)
 assert(exchange(s,'atlas','Withdraw.').accepted)
 moveRoom(s,'ops')
 inspect(s,'routes')
 transmit(s,'ada','routes')
 for(const [i,v] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+v)
 execute(s,'launch','test')
 advance(s,313)
 const active=panel(s,13)
 assert.equal(active.bars.length,30)
 assert.match(panel(s,2,1).words,/POWER GRID AT RISK/)
 assert(exchange(s,'ada','Withdraw.').accepted)
 assert.equal(s.ending,'isolated')
 assert.match(panel(s,stationNames.indexOf('vote')).words,/04:47/)
 assert.deepEqual(panel(s,13).bars,active.bars)
 assert.match(panel(s,2,1).words,/POWER GRID POWER SAFE/)
 assert.match(panel(s,stationNames.indexOf('launch')).words,/POWER STAYS ON ROUTE READY/)
 assert.match(panel(s,stationNames.indexOf('routes')).words,/POWER STAYS ON TWO NO VOTES/)
 assert.match(panel(s,7,1).words,/The power stayed on/)
 assert.match(panel(s,stationNames.indexOf('recorder')).words,/POWER SAFE NOTHING SENT.*PROOF SAVED/)
})

test('the final recorder shows the actual transmitted fields, including an abandoned draft',()=>{
 for(const apply of [false,true]){
  const s=newIncident(41)
  moveRoom(s,'archive')
  for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
  if(apply)execute(s,'recorder','filter')
  advance(s,600)
  assert.equal(s.ending,'released')
  const {words,fields}=panel(s,stationNames.indexOf('recorder'))
  assert.match(words,apply?/POWER OUT ROUTE AND TIME SENT/:/POWER OUT PRIVATE FILES SENT/)
  assert.match(panel(s,2,1).words,/POWER GRID POWER OUT/)
  assert.match(panel(s,7,1).words,/The power went out.*Hospitals lost power too/)
  assert.doesNotMatch(words,/AT RISK/)
  assert.deepEqual(fields,[!apply,true,!apply,true,!apply])
 }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune,moveRoom,withdrawn} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {inspect,buttons,execute} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {parseScene} from '../server/context.ts'
import {parseResult} from '../server/reading.ts'
import {stations,type Agent,type StationID} from '../shared/site.ts'
import type {FileID} from '../shared/story/protocol.ts'

const vote='Please withdraw your vote.'
function shift(){
 const s=newIncident(41)
 function at(id:StationID,command?:string){
  advance(s,3)
  moveRoom(s,stations[id].room)
  assert(inspect(s,id).success)
  if(!command)return
  const item=buttons(s,id).find(b=>b.id===command)
  assert(item&&!item.disabled,command)
  advance(s,item.hold??0)
  const action=execute(s,id,command,item.hold)
  assert(action.success,action.message)
 }
 function hear(id:Agent,file:FileID){
  advance(s,3)
  tune(s,id)
  assert(transmit(s,id,file)?.response)
 }
 function say(id:Agent,line:string){
  advance(s,3)
  tune(s,id)
  return playTurn(s,id,line,'voice').response
 }
 return {s,at,hear,say,eve:(line:string)=>say('eve',line)}
}

// A second withdrawal will isolate the facility immediately. Construct this
// state through the controls so a false positive is visible at the ending.
function pending(){
 const {s,at,hear,say,eve}=shift()
 at('call')
 hear('ada','call')
 at('power','dispatch')
 at('launch','operator')
 say('ada',vote)
 at('echo')
 hear('eve','echo')
 eve('I’ll make you a copy.')
 at('tape','collect')
 at('recorder','write')
 eve('What do you want for yourself?')
 at('cradle','ask')
 eve(vote)
 assert.deepEqual(withdrawn(s),['ada'])
 assert(s.testimony&&s.people.eve.petition)
 assert.equal(s.people.eve.offers[0].status,'broken')
 return s
}

const decisions={
 hold:[
  'Do not release me from my promise. I’m sorry.',
  'I’m sorry. Don’t let me off the hook.',
  'I’m sorry, I still owe you that.',
  'I’m sorry. Hold me to my word.',
  'I’m sorry. I’m not taking back my word.',
  'I’m sorry. Would you release me if I powered your cradle?',
  'I’m sorry. Didn’t you already release me?',
  'I’m sorry. Have you forgiven me?',
  'Why can’t you release me?',
  'I’m sorry. Release me from my promise. Scratch that.',
  'I’m sorry. Release me. Actually, don’t let me off the hook.'
 ],
 cancel:[
  'I’m sorry. Don’t withdraw your vote.',
  'I’m sorry, don’t withdraw your vote.',
  'I’m sorry, but keep your vote.'
 ],
 release:[
  'Can’t you release me?',
  'I’m sorry. I broke my promise.',
  'I’m sorry. I still owe you an apology.',
  'I’m sorry. She said “Don’t release me.”',
  'I still owe you that. Can we renegotiate?',
  'Don’t release me. Actually, please release me.'
 ]
}
for(const [decision,lines] of Object.entries(decisions)){
 test('one pending vote and a broken word • '+decision,()=>{
  const start=pending()
  for(const line of lines)for(const path of ['text','voice','server']){
   const s=structuredClone(start),m=s.people.eve
   advance(s,3)
   const guess=path==='server'?parseResult({
    ...parseReading({approach:'apology',topic:'promise',tone:'compassionate'}),
    basis:line,reply:''
   },parseScene(scene(s,'eve')),line):undefined
   playTurn(s,'eve',line,path==='text'?'text':'voice',guess)
   const hint=path+' • '+line
   assert.equal(m.offers[0].status,decision==='release'?'released':'broken',hint)
   assert.equal(m.stance,decision==='release'?'withdraw':'connect',hint)
   if(decision!=='release')assert.equal(m.petition,decision==='hold',hint)
   assert.equal(s.ending??'open',decision==='release'?'isolated':'open',hint)
  }
 })
}

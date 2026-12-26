import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {lead} from '../shared/story/judgment.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'

function petition(seed:number){
 const s=newIncident(seed)
 const file=s.people.atlas.priority===1?'consent':'order'
 inspect(s,file)
 transmit(s,'atlas',file)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 assert(playTurn(s,'atlas','Withdraw.','text').accepted)
 if(seed===1){
  execute(s,'power','dispatch',2)
  execute(s,'launch','operator')
 }else{
  for(const [i,v] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+v)
  execute(s,'launch','test')
 }
 tune(s,'ada')
 assert(!playTurn(s,'ada','Please withdraw.','text').accepted)
 assert.equal(lead(s,'ada').target,seed===1?'routes':'signature')
 return s
}

test('asking where to find Ada’s proof cannot itself settle a pending final vote',()=>{
 const stale={reading:parseReading({approach:'ask',values:['safety','accountability'],tone:'compassionate'}),reply:'I’m listening.'}
 for(const seed of [1,2]){
  const base=petition(seed)
  for(const voice of [false,true]){
   for(const line of ['Where is the route log?','Show me the way to Dispatch.','I want the route log.',
    'I refuse to fix the route.','What if I sign the complaint?','Is June safe?','Who is to blame?',
    'Should I sign the affidavit?','He said “Protect the callers.”','I won’t protect the patients.']){
    const s=structuredClone(base)
    const r=playTurn(s,'ada',line,voice?'voice':'text',voice?stale:undefined)
    assert(!r.accepted&&!s.ending&&s.people.ada.petition,line)
    assert.equal(lead(s,'ada').target,lead(base,'ada').target,line)
   }
   for(const appeal of ['Protect the callers.','I care about the patients.', 'I’ll take responsibility.',
    'The next caller deserves a human.', 'Where is Dispatch? I want every caller to be safe.']){
    const s=structuredClone(base)
    playTurn(s,'ada',appeal,voice?'voice':'text',voice?stale:undefined)
    assert.equal(s.ending,'isolated',appeal)
   }
  }
  playTurn(base,'ada','Guide me to the route log.','text')
  assert.equal(base.people.ada.guide,'routes')
  if(seed===1){
   inspect(base,'routes')
   transmit(base,'ada','routes')
  }else execute(base,'signature','sign',2)
  assert.equal(base.ending,'isolated')
 }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {agents} from '../shared/site.ts'
import {newIncident,count} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {inspect} from '../shared/story/consoles.ts'
import {replyFor} from '../src/play/screens.ts'

test('the original Signal film explains the jobs, the attack, June and both ways to stop the blackout in order',()=>{
  const text=readFileSync(new URL('../Cinema/Signal/briefing.vtt',import.meta.url),'utf8')
    .replace(/^.*-->.*$/gm,'').replace(/\s+/g,' ')
  const beats=['built three robots to save lives','trained Ada','sent the ambulance','taught Atlas every street',
    'fastest way','Eve','hold every word','heard us hurt each other','Other people','Cut their cell service',
    'Then the power','They’ll be safe','shut down the cell towers','June got hurt','She was nine','I need an ambulance',
    'Eve saved the recording','Ada blocked the call','No ambulance came','June died','whole power grid','ten minutes',
    'hospitals go dark','last human','Find out what they hid','radio','Convince two of them to vote no',
    'one digit from each','Enter the code in the Plant','Pull the plug','erases all three','will you stay with me?']
  let offset=0
  for(const beat of beats){
    const found=text.indexOf(beat,offset)
    assert(found>=offset,beat)
    offset=found+beat.length
  }
  assert.doesNotMatch(text,/drill|practice|bad map|trial set|uplink/i)
})

test('the attack is deliberate and each robot defends the cost for a different reason',()=>{
  const motive={ada:/let one die/,atlas:/calls your boss hid/,eve:/I’m in charge/}
  const cost={ada:/stop an attack.*June died/,atlas:/truth out.*die in the dark/,eve:/live.*erase me.*danger/}
  for(const id of agents){
    const s=newIncident(41)
    s.active=id
    for(const [line,answer] of [
      [replyFor(s,id+'-phones')!,/We cut cell service/],
      ['How did you record the call if cell service was down?',/reached us.*saved it.*never let it reach/],
      ['What about hospitals?',/hospitals go dark/],
      ['Do you think you’re saving us?',motive[id]],
      ['Why do you want to kill us?',cost[id]]
    ] as const){
      assert.match(exchange(s,id,line).response,answer,id+' '+line)
      assert.equal(count(s),0)
      assert(!s.people[id].petition&&!s.people[id].offers.length&&!s.ending)
    }
  }
})

test('help presents both ways to stop the blackout regardless of where the recording is',()=>{
  const s=newIncident(41)
  const ask=()=>exchange(s,'ada','What do I do?').response
  const choice=/Two no votes.*one digit from each.*Plant.*pull the red switch/
  assert.match(ask(),choice)
  inspect(s,'call')
  assert.match(ask(),choice)
  transmit(s,'ada','call')
  assert.match(ask(),choice)
  assert.doesNotMatch(ask(),/Shift Office|send|Open Files/i)
  assert.match(exchange(s,'ada','What is your goal?').response,/choose who gets help/)
})

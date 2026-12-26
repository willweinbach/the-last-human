import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,dispatch} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {advance} from '../shared/story/clock.ts'
import {routesFor,documentFor,defect} from '../shared/story/evidence.ts'

test('a route can be inferred from the log, while a crew or road that worked last time can be wrong',()=>{
 const answers=new Set<string>(),traps=new Set<string>(),good=new Set<string>(),positions=new Set<string>()
 for(let seed=0;seed<512;seed++){
  const s=newIncident(seed)
  const log=documentFor(s,'routes'),trial=routesFor(s)
  const selected=trial.map(r=>r.options[r.valid])
  assert.equal(selected[0],s.case.duty)
  assert.equal(trial.length,3)
  for(const [row,q] of trial.entries()){
   assert.equal(q.options.length,3)
   assert.equal(q.valid,s.case.patch[row])
   assert.equal(new Set(q.options).size,3)
   assert(log.body.includes(q.annotation))
   assert(q.annotation.toLowerCase().includes(q.options[q.valid].toLowerCase()),q.annotation)
   for(const [n,v] of q.options.entries())(q.valid===n?good:traps).add(v)
  }
  assert(!selected.join(' ').toLowerCase().includes(defect(s).avoid))
  answers.add(selected.join('/'))
  positions.add(trial.map(q=>q.valid).join(''))
  advance(s,305)
  assert.deepEqual(routesFor(s),trial)
 }
 assert(answers.size>=36)
 assert(positions.size>=20)
 assert([...good].every(a=>traps.has(a)))
})

test('the copy trial follows the eleven minute wait and precedes the order to erase Eve',()=>{
 const s=newIncident(19)
 const time=(f:'call'|'order'|'echo')=>documentFor(s,f).time.split(':').reduce((t,n)=>60*t+Number(n),0)
 assert(time('echo')>=time('call')+11*60)
 assert(time('echo')<time('order'))
})

test('a failed simulation preserves the other choices, offers a specific correction, and allows another attempt',()=>{
 for(let seed=0;seed<24;seed++){
  const s=newIncident(seed)
  inspect(s,'routes')
  transmit(s,'ada','routes')
  const trial=routesFor(s),bad=seed%3
  for(const [k,q] of trial.entries())execute(s,'launch','path-'+k+'-'+((q.valid+Number(k===bad))%3))
  const fault=execute(s,'launch','test')
  assert(!fault.success)
  assert(fault.message.includes(trial[bad].annotation))
  assert.equal(s.trial[bad],-1)
  assert.equal(s.trial.filter(v=>v>=0).length,2)
  assert.equal(s.faults,1)
  assert.equal(dispatch(s),'unsafe')
  execute(s,'launch','path-'+bad+'-'+trial[bad].valid)
  assert(execute(s,'launch','test').success)
  assert.equal(dispatch(s),'patched')
  assert(exchange(s,'ada','Please withdraw your vote.').accepted)
 }
})

test('a safety objection remains effective when manual dispatch loses power',()=>{
 const s=newIncident(45)
 inspect(s,'call')
 transmit(s,'ada','call')
 execute(s,'signature','sign',2)
 exchange(s,'ada','I take responsibility for the next caller. Please withdraw your vote.')
 assert(s.stay)
 execute(s,'power','dispatch',2)
 execute(s,'launch','operator')
 execute(s,'power','cradle',2)
 assert.equal(dispatch(s),'stayed')
 assert(!s.log.some(b=>b.type==='alert'&&b.text.includes('armed again')))
})

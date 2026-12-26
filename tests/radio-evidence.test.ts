import test from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {files,type FileID} from '../shared/story/protocol.ts'
import {newIncident} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {transmit} from '../shared/story/conversation.ts'
import {parseResult,request} from '../server/reading.ts'
import {brief} from '../server/cast.ts'
import {committed} from '../server/bridge.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'

const label:Record<FileID,string>={
 call:'recording',order:'deletion order',routes:'route log',
 consent:'consent form',echo:'continuity test',signature:'affidavit',
}
function holdingFiles(){
 const s=newIncident(33)
 for(const f of files)if(f!=='signature')inspect(s,f)
 execute(s,'signature','sign',4)
 assert.deepEqual(s.inventory,[...files])
 return s
}
const wrong=parseReading({approach:'personal',topic:'identity',evidence:files})
const reply='Thanks for sending me that file.'

test('a late pickup cannot be attached by a mixed request, a spoken correction or a new server frame',()=>{
 for(const id of agents)for(const via of ['text','voice'] as const)for(const result of [undefined,{reading:wrong,reply}]){
  for(const [line,received] of [
   ['Read the order and the route log.',['routes']],
   ['Read the route log. Wait, read the order.',[]],
   ['Read the order. Wait, read the route log.',['routes']],
   ['Could you send me the order?',[]],
  ] as const){
   const s=newIncident(8)
   inspect(s,'routes')
   const start=scene(s,id)
   inspect(s,'order')
   const reaction=playTurn(s,id,line,via,result,start.inventory)
   assert.deepEqual(s.people[id].heard,received,line)
   const after=scene(s,id)
   assert.equal(committed(start,after,line,via),reaction.response)
   assert.throws(()=>committed(start,{...after,heard:[...after.heard,'order']},line,via))
  }
 }
})

test('the remote interpreter cannot select or inspect the unshared files on the operator radio',()=>{
 const s=newIncident(33)
 const plain=request(scene(s,'eve'),'Are you still there?')
 for(const file of files)if(file!=='signature')inspect(s,file)
 const full=request(scene(s,'eve'),'Are you still there?')
 assert.deepEqual(JSON.parse(full.input),JSON.parse(plain.input))
 assert(!Object.hasOwn(full.text.format.schema.properties,'evidence'))
 assert(!full.text.format.schema.required.includes('evidence'))
 const raw:Record<string,unknown>={...wrong,reply:'',basis:''}
 delete raw.evidence
 const v=scene(s,'eve')
 assert.deepEqual(parseResult(raw,v,'Are you still there?').reading.evidence,[])
 assert.throws(()=>parseResult({...raw,evidence:['not-a-file']},v,'Read the order.'))
 assert.deepEqual(brief(v).received,[])
 transmit(s,'eve','order')
 assert.deepEqual(brief(scene(s,'eve')).received.map(f=>f.id),['order'])
 assert.deepEqual(brief(scene(s,'atlas')).received,[])
})

test('a reference, a question or a request to send a file back never gives a character that file',()=>{
 const original=holdingFiles()
 for(const id of agents)for(const file of files){
  const item=label[file]
  for(const line of [
   'Did you read the '+item+'?', 'Have you read the '+item+'?', 'Could you send me the '+item+'?',
   'Listen, the '+item+' is private.', 'I read the '+item+'.', 'Please don’t send the '+item+'.',
   'I might share the '+item+'.', 'I said “Send the '+item+'.”', 'I need to read the '+item+'.',
   'Read the '+item+'. Wait, don’t.',
  ]){
   const v=scene(original,id)
   const checked=parseResult({...wrong,reply,basis:line},v,line)
   assert.deepEqual(checked.reading.evidence,[],line)
   for(const via of ['text','voice'] as const)for(const result of [
    checked,{reading:wrong,reply},{reading:{...wrong,evidence:[]},reply}
   ]){
    const s=structuredClone(original)
    const reaction=playTurn(s,id,line,via,result)
    assert.notEqual(reaction.response,reply,line)
    assert(!s.log.some(e=>e.signal==='sent'),line)
    for(const target of agents)assert.deepEqual(s.people[target].heard,[],line)
   }
  }
 }
})

test('an explicit attachment survives a model omission, excludes incidental names and goes only to its addressee',()=>{
 const original=holdingFiles()
 for(const id of agents)for(const [index,file] of files.entries()){
  const other=files[(index+1)%files.length]
  const line='Here is the '+label[file]+'. Have you read the '+label[other]+'?'
  const raw={...wrong,evidence:[],reply:'',basis:''}
  const checked=parseResult(raw,scene(original,id),line)
  assert.deepEqual(checked.reading.evidence,[file],line)
  for(const via of ['text','voice'] as const)for(const reading of [checked.reading,wrong,{...wrong,evidence:[]}]){
   const s=structuredClone(original)
   const result={reading,reply}
   const reaction=playTurn(s,id,line,via,result)
   assert.notEqual(reaction.response,reply,line)
   playTurn(s,id,line,via,result)
   for(const target of agents)assert.deepEqual(s.people[target].heard,target===id?[file]:[],line)
   assert.equal(s.log.filter(e=>e.signal==='sent').length,1,line)
   assert.deepEqual(brief(scene(s,id)).received.map(f=>f.id),[file])
  }
  const direct=structuredClone(original)
  assert(transmit(direct,id,file))
  assert.deepEqual(direct.people[id].heard,[file])
 }
})

test('a private answer can acknowledge feelings without implying invented deliveries',()=>{
 const reading=parseReading({approach:'personal',topic:'identity'})
 for(const via of ['voice','text'] as const){
  for(const reply of [
   'I have the deletion order right here.', 'I sent it to you.', 'I received the order.',
   'The recording came through.', 'Thanks for sharing the order.', 'I’ve forwarded it to Ada.'
  ]){
   const s=holdingFiles()
   const reaction=playTurn(s,'eve','Could you send me the order?',via,{reading,reply})
   assert.notEqual(reaction.response,reply,reply)
   assert.deepEqual(s.people.eve.heard,[])
  }
  for(const reply of ['I saw the alert and thought about June.', 'I got it. I just need a minute.']){
   const reaction=playTurn(newIncident(8),'eve','How did you feel?',via,{reading,reply})
   assert.equal(reaction.response,reply)
  }
 }
})

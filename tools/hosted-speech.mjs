// Prepare the private function bundle, never the browser/public directory.
// Run from a clean game root after npm ci and npm ci --prefix hosting.
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {parseSync} from 'vite'
import {clipKey,speechEngine} from '../hosting/engine.mjs'
import {phraseId,phrases} from '../shared/radio/phrases.ts'
import {agents,stations,stationNames} from '../shared/site.ts'
import {hospitalGreeting,initialLine} from '../shared/story/conversation.ts'
import {newIncident,tune,radioBeat} from '../shared/story/core.ts'
import {markReply,hintFor} from '../shared/story/markers.ts'
import {playTurn,unchangedPin} from '../shared/radio/turn.ts'
import {argumentExamples,checkVote} from '../shared/story/debate.ts'
import {clockRate,reprisalReply,resolveReprisals,warn} from '../shared/story/reprisal.ts'

const models=[
 ['asr','sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27','9ec31b342d8fa3240c3b81b8f82e1cf7e3ac467c93ca5a999b741d5887164f8d','listen',
  ['encoder_model.ort','decoder_model_merged.ort','tokens.txt','LICENSE']],
 ['tts','kitten-nano-en-v0_8-int8','6fa5be852612ce761094ba74ee6123b4fc4acfefa79bf64dc63acae4a83af2fd','speak',
  ['model.int8.onnx','tokens.txt','voices.bin','espeak-ng-data','LICENSE']]
]
const dir='hosting/runtime'
function prepareModels(){
 const cache='.local/speech-models'
 mkdirSync(cache,{recursive:true})
 for(const [kind,name,sha,out,files] of models){
  const archive=join(cache,name+'.tar.bz2')
  if(!existsSync(archive))execFileSync('curl',['-fsSL','--retry','3','-o',archive,
   'https://github.com/k2-fsa/sherpa-onnx/releases/download/'+kind+'-models/'+name+'.tar.bz2'])
  assert.equal(createHash('sha256').update(readFileSync(archive)).digest('hex'),sha,name)
  execFileSync('tar',['-xjf',archive,'-C',cache])
  mkdirSync(join(dir,out),{recursive:true})
  for(const file of files)cpSync(join(cache,name,file),join(dir,out,file),{recursive:true})
 }
}

// The story assembles these sentences from fragments. Generate just the
// fixed remedies and integer countdowns, never dialogue from a real shift.
function addReprisals(actor,add){
 // An insult takes effect immediately. A lie leaves the full warning
 // window intact. Both paths have unique countdowns and remedies.
 for(const cause of ['insult','lie']){
  const s=newIncident(41),m=s.people[actor]
  add(warn(s,m,cause))
  for(const phase of ['warning','active']){
   assert.equal(m.reprisal.phase,phase)
   if(phase==='active')m.debate={alternative:argumentExamples[actor].alternative}
   for(;s.t<m.reprisal.until;s.t+=clockRate(s)){
    add(reprisalReply(s,m,'Would an apology help?'))
    add(reprisalReply(s,m,'How do I stop this?'))
    if(actor==='eve')add(reprisalReply(s,m,'How much time did I lose?')??'')
   }
   resolveReprisals(s)
  }
 }
}

// Restrict speech to complete, authored sentences and finite variants
// produced by the story itself. No free-text prompt or custom voice.
export async function catalogue(){
 const lines=new Set(),hot=new Map()
 function add(text,actor){
  for(const part of phrases(text))if(/^[A-Z0-9][^{}<>\\]*[.!?…]$/u.test(part)&&part.length<=320)lines.add(part)
  if(actor)hot.set(clipKey(actor,text),[actor,text])
 }
 function collect(node){
  if(!node||typeof node!=='object')return
  if(node.type==='Literal'){
   if(typeof node.value==='string')add(node.value)
   return
  }
  for(const child of Object.values(node))collect(child)
 }
 const story=readdirSync('shared/story').filter(f=>f.endsWith('.ts')&&!f.startsWith('word-')).map(f=>'shared/story/'+f)
 for(const file of [...story,'src/radio/arrival.ts','src/radio/index.ts']){
  const tree=parseSync(file,readFileSync(file,'utf8'))
  assert(!tree.errors.length)
  collect(tree.program)
 }
 for(let digit=0;digit<10;digit++)for(const place of ['first','second','third']){
  add('My digit is '+digit+'. It goes '+place+'.')
  add('The '+place+' digit is '+digit+'.')
 }
 add(hospitalGreeting,'ada')
 for(const actor of agents){
  const s=newIncident(41)
  tune(s,actor)
  for(const p of [0,1,2]){
   s.people[actor].priority=p
   if(actor!=='ada')add(initialLine(s,actor),actor)
  }
  for(const file of ['call','routes','order','echo','consent'])add(hintFor(actor,file))
  for(const station of stationNames)add(markReply(s,s.people[actor],stations[station].label.toLowerCase()))
  for(const name of ['red switch','backup power','capsule','order','June’s call','consent form','vote panel','route log','dispatch','cradle','case recorder','signing desk','earlier build'])
   add(markReply(s,s.people[actor],name.toLowerCase()))
  add(checkVote,actor)
  const argument=Object.values(argumentExamples[actor])
  // Include the common first questions and the two possible stakes on
  // a follow-up call. Other combinations use the same voice on demand.
  for(const path of [argument,...(actor==='ada'?[['Yes','Me'],['No','Patients','Us'],['Why?'],['I don’t know'],
   ['Yes','Let people answer emergency calls.'],['Can you hear me?'],['Why did you block her call?']]:[])]){
   const one=newIncident(41)
   tune(one,actor)
   if(actor==='ada')radioBeat(one,actor,hospitalGreeting,undefined,'contact')
   for(const words of path)add(playTurn(one,actor,words,'voice').response,actor)
   if(path.length>=2)add(playTurn(one,actor,'Vote no','voice').response,actor)
  }
  // These are natural first-minute questions, including the third-turn
  // private lead. Pre-render long, consequential answers on the build Mac.
  for(const path of [['Who are you?'],['What happened to June?'],['Why?'],['Yes'],['No'],['What can I do?'],
   ['Can you hear me?','Why did you block the call?','What happened to June?'],['How can I help?'],
   ['Why are you doing this?'],['How do I stop you?'],['Mark the red switch on my map.'],['Where am I?']]){
   const one=newIncident(41)
   tune(one,actor)
   radioBeat(one,actor,actor==='ada'?hospitalGreeting:initialLine(one,actor),undefined,'contact')
   for(const words of path)add(playTurn(one,actor,words,'voice').response,actor)
  }
  for(const other of agents){
   const about=newIncident(41)
   tune(about,actor)
   add(playTurn(about,actor,'Who is '+other+'?','text').response)
  }
  for(const seed of [6,12,41,70]){
   const shift=newIncident(seed)
   const first=actor==='ada'?'atlas':'ada'
   for(const who of [first,actor]){
    tune(shift,who)
    radioBeat(shift,who,who==='ada'?hospitalGreeting:initialLine(shift,who),undefined,'contact')
    for(const line of [...Object.values(argumentExamples[who]),'Please vote no.'])
     add(playTurn(shift,who,line,'voice').response,who)
   }
  }
 }
 // The bridge can correct an invented map pin even when no clue was
 // earned. This line lives outside the story and arrival scripts above.
 add(unchangedPin)
 for(const actor of agents)addReprisals(actor,add)
 const table={}
 for(const sentence of lines)table[await phraseId(sentence)]=sentence
 return {table,hot}
}
if(import.meta.main){
 prepareModels()
 const {table,hot}=await catalogue()
 writeFileSync(join(dir,'lines.json'),JSON.stringify(table))
 const engine=speechEngine(dir)
 assert(engine.ready)
 mkdirSync(join(dir,'clips'),{recursive:true})
 for(const [key,[actor,text]] of hot){
  const clip=join(dir,'clips',key+'.pcm')
  for(const part of phrases(text))assert.equal(engine.sentence(await phraseId(part)),part)
  if(!existsSync(clip))writeFileSync(clip,await engine.speak(actor,text))
 }
 console.log(Object.keys(table).length,'authored sentences and',hot.size,'warm clips')
}

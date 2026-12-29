// Run after hosted-speech.mjs. Keep the generated audio entirely outside
// public/ and Git. An interrupted build can resume at the next sentence.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {agents} from '../shared/site.ts'
import {clipKey,speechEngine} from '../hosting/engine.mjs'
import {format,lengthOf,rate} from '../hosting/library.mjs'

const root='hosting/runtime',cache='.local/speech-library/v1'
const checksum=bytes=>createHash('sha256').update(bytes).digest('hex')
const script=(actor,table)=>checksum(JSON.stringify(Object.entries(table).map(([key,text])=>[key,clipKey(actor,text)])))
const file=(dir,actor,text)=>join(dir,clipKey(actor,text)+'.bin')

export function encode(pcm){
 assert(pcm.length>=4800&&pcm.length<=40*rate&&pcm.length%2===0)
 const data=execFileSync('ffmpeg',['-loglevel','error','-nostdin','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0',
  '-map','0:a','-c:a','libopus','-frame_duration','40','-application','voip','-vbr','off','-b:a','16k','-f','data','pipe:1'],{input:pcm})
 const clip=Buffer.alloc(4+data.length)
 clip.writeUInt32LE(pcm.length/2)
 data.copy(clip,4)
 assert.equal(lengthOf(clip),pcm.length/2)
 return clip
}

export function pack(table,dir,out){
 mkdirSync(out,{recursive:true})
 const voices={}
 for(const actor of agents){
  const entries={},clips=[]
  let offset=0
  for(const [key,text] of Object.entries(table)){
   const data=readFileSync(file(dir,actor,text))
   assert(lengthOf(data)>0,'Invalid recording '+key)
   entries[key]=[offset,data.length]
   offset+=data.length
   clips.push(data)
  }
  const blob=Buffer.concat(clips)
  const name=join(out,actor+'.bin')
  writeFileSync(name+'.part',blob)
  renameSync(name+'.part',name)
  voices[actor]={entries,script:script(actor,table),sha256:checksum(blob)}
 }
 const index=join(out,'index.json')
 writeFileSync(index+'.part',JSON.stringify({format,voices}))
 renameSync(index+'.part',index)
}

export function verifyLibrary(table,dir){
 const index=JSON.parse(readFileSync(join(dir,'index.json'),'utf8'))
 assert.equal(index.format,format)
 assert.deepEqual(Object.keys(index.voices),agents)
 for(const actor of agents){
  const voice=index.voices[actor]
  assert.equal(voice.script,script(actor,table),'Stale voice library')
  assert.deepEqual(Object.keys(voice.entries),Object.keys(table))
  const data=readFileSync(join(dir,actor+'.bin'))
  assert.equal(checksum(data),voice.sha256,'Inconsistent audio file')
  let at=0
  for(const [offset,size] of Object.values(voice.entries)){
   assert.equal(offset,at)
   assert(Number.isSafeInteger(size)&&size>4&&lengthOf(data.subarray(offset,offset+size))>0)
   at+=size
  }
  assert.equal(at,data.length)
 }
}

if(import.meta.main){
 const engine=speechEngine(root)
 assert(engine.ready)
 const table=JSON.parse(readFileSync(join(root,'lines.json'),'utf8'))
 mkdirSync(cache,{recursive:true})
 let made=0
 for(const text of Object.values(table))for(const actor of agents){
  const path=file(cache,actor,text)
  if(existsSync(path)&&lengthOf(readFileSync(path)))continue
  const data=encode(await engine.speak(actor,text))
  writeFileSync(path+'.part',data)
  renameSync(path+'.part',path)
  if(++made%100===0)console.log('Prepared',made)
 }
 const dir=join(root,'voices')
 pack(table,cache,dir)
 verifyLibrary(table,dir)
 console.log('Verified',agents.length*Object.keys(table).length,'recordings including',made,'new')
}

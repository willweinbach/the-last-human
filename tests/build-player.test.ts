import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,utimesSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {buildPlayer} from '../tools/build.ts'

function fixture(t:TestContext){
 const root=mkdtempSync(join(tmpdir(),'player-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 function put(name:string,data:string,seconds=0){
  const file=join(root,name)
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,data)
  if(seconds)utimesSync(file,seconds,seconds)
 }
 const pair=['briefing.mp4','briefing-hd.mp4']
 for(const file of pair){
  put('public/film/'+file,'archive',100)
  put('dist/film/'+file,'local',150)
 }
 put('dist/film/ambulance-4k.mp4','ambulance')
 put('dist/film/review/assets/still.png','still')
 put('dist/film/dispatch.mp4','old')
 put('dist/index.html','running')
 put('dist/assets/former.js','previous')
 const read=(name:string)=>readFileSync(join(root,name),'utf8')
 const compile=async (out:string)=>{
  assert.equal(read('dist/index.html'),'running')
  mkdirSync(join(out,'film'),{recursive:true})
  writeFileSync(join(out,'index.html'),'updated')
  writeFileSync(join(out,'film/dispatch.mp4'),'active')
  for(const file of pair)writeFileSync(join(out,'film',file),read('public/film/'+file))
 }
 return {root,read,put,compile,pair}
}

test('a local build keeps newer screenings and the review folder, and updates Dispatch',async t=>{
 const {root,read,compile,pair}=fixture(t)
 await buildPlayer(root,compile)
 for(const file of pair){
  assert.equal(read('dist/film/'+file),'local')
  assert.equal(read('public/film/'+file),'archive')
 }
 assert.equal(read('dist/film/dispatch.mp4'),'active')
 assert.equal(read('dist/film/ambulance-4k.mp4'),'ambulance')
 assert.equal(read('dist/film/review/assets/still.png'),'still')
 assert.equal(read('dist/index.html'),'updated')
 assert.deepEqual(readdirSync(join(root,'.local')),[])
})

test('a deliberate newer pair in public supersedes both prior prints',async t=>{
 const {root,read,put,compile,pair}=fixture(t)
 for(const file of pair)put('public/film/'+file,'revised',200)
 await buildPlayer(root,compile)
 for(const file of pair)assert.equal(read('dist/film/'+file),'revised')
})

test('a failed build and a new local render racing the build both leave the running player intact',async t=>{
 const {root,read,put,compile}=fixture(t)
 await assert.rejects(buildPlayer(root,async out=>{await compile(out);throw Error('failed')}),/failed/)
 await assert.rejects(buildPlayer(root,async out=>{
  await compile(out)
  put('dist/film/review/assets/still.png','changed concurrently')
 }),/changed during build/)
 assert.equal(read('dist/film/review/assets/still.png'),'changed concurrently')
 assert.equal(read('dist/film/briefing.mp4'),'local')
 assert.equal(read('dist/index.html'),'running')
 assert.deepEqual(readdirSync(join(root,'.local')),[])
})

test('the review copy never follows a link outside the installed game',async t=>{
 const {root,read,compile}=fixture(t)
 symlinkSync(join(root,'public'),join(root,'dist/film/review/other'),'dir')
 await assert.rejects(buildPlayer(root,compile),/Unexpected link/)
 assert.equal(read('dist/index.html'),'running')
})

test('a clean build needs no prior game or local media directory',async t=>{
 const {root}=fixture(t)
 rmSync(join(root,'dist'),{recursive:true})
 await buildPlayer(root,async dir=>{
  mkdirSync(dir)
  writeFileSync(join(dir,'index.html'),'first')
 })
 assert.equal(readFileSync(join(root,'dist/index.html'),'utf8'),'first')
})

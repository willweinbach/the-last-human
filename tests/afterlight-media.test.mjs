import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,readFileSync,existsSync,cpSync,symlinkSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {verifyCut,media,prints} from '../tools/first-call.mjs'

const program=fileURLToPath(new URL('../tools/first-call.mjs',import.meta.url))
const hash=buffer=>createHash('sha256').update(buffer).digest('hex')
const archive='runtime-04.tar'

function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'case-041-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const write=(file,content)=>{
    const path=join(dir,file)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,content)
  }
  const read=path=>readFileSync(join(dir,path),'utf8')
  const checks=[]
  let index=''
  for(const key of media) {
    const body='fixture '+key
    const digest=hash(body)
    write('source/public/'+key,body)
    checks.push(digest+'  public/'+key)
    if (prints.includes(key)) index+='<a href="/'+key+'?cut='+digest.slice(0,16)+'"></a>\n'
    if (key.endsWith('.vtt')) write('Cinema/Afterlight/'+key.slice(5),body)
  }
  execFileSync('tar',['-cf',join(dir,archive),...media.map(p=>'public/'+p)],{cwd:join(dir,'source')})
  checks.push(hash(readFileSync(join(dir,archive)))+'  '+archive,hash('sources')+'  afterlight-stages.tar')
  write('tools/game-04.sha256',checks.join('\n')+'\n')
  write('index.html',index)
  for(const folder of ['public/film','public/audio']) mkdirSync(join(dir,folder),{recursive:true})
  const run=()=>spawnSync(process.execPath,[program,'--upgrade'],{
    cwd:dir,encoding:'utf8',env:{...process.env,STUDIO_CACHE:dir}
  })
  return {dir,write,read,run}
}

test('a local media upgrade checks the complete set before installing and is repeatable',t=>{
  const {dir,run,write,read}=fixture(t)
  for(let i=0;i<2;i++){
    const result=run()
    assert.equal(result.status,0,result.stderr)
    for(const file of media)assert.equal(read('public/'+file),'fixture '+file)
  }
  cpSync(join(dir,'public'),join(dir,'dist'),{recursive:true})
  const valid=read('index.html')
  write('dist/index.html',valid)
  verifyCut(join(dir,'dist'),dir)
  write('dist/index.html',valid.replace('blackout.mp4?cut=', 'blackout.mp4?old='))
  assert.throws(()=>verifyCut(join(dir,'dist'),dir),/Check URL/)
  write('dist/index.html',valid)
  write('dist/film/daybreak-hd.mp4','older fallback')
  assert.throws(()=>verifyCut(join(dir,'dist'),dir),/Stale media/)
  write('dist/film/daybreak-hd.mp4','fixture film/daybreak-hd.mp4')
  write('Cinema/Afterlight/blackout.vtt','the wrong script')
  assert.throws(()=>verifyCut(join(dir,'dist'),dir),/Stale subtitles/)
})

test('a damaged download or modified witness recording leaves the film directory alone',t=>{
  const {dir,run,write,read}=fixture(t)
  const first=join(dir,'public/film/first-call.mp4')
  write('public/audio/witness.mp3','work in progress')
  const modified=run()
  assert.notEqual(modified.status,0)
  assert.match(modified.stderr,/Preserve local edit/)
  assert.equal(read('public/audio/witness.mp3'),'work in progress')
  assert(!existsSync(first))
  rmSync(join(dir,'public/audio/witness.mp3'))
  write(archive,'damaged download')
  const damaged=run()
  assert.notEqual(damaged.status,0)
  assert.match(damaged.stderr,/Wrong game archive/)
  assert(!existsSync(first))
})

test('a local link is never overwritten, even if the target file is missing',t=>{
  const {dir,run}=fixture(t)
  symlinkSync('unavailable-original',join(dir,'public/film/blackout.mp4'))
  const result=run()
  assert.notEqual(result.status,0)
  assert.match(result.stderr,/Not a regular file/)
  assert(!existsSync(join(dir,'public/film/first-call.mp4')))
})

test('editor restore verifies every archive and leaves the game and existing artists’ files alone',t=>{
  const {dir,write,read}=fixture(t)
  cpSync(new URL('../tools/restore-media.sh',import.meta.url),join(dir,'tools/restore-media.sh'))
  const studio='Cinema/work/afterlight/Studio'
  const reels=['first-call','daybreak','terrace','blackout']
  const checks=[]
  for(const reel of reels){
    const asset='edit-'+reel+'.tar'
    const path=studio+'/Cameras/'+reel+' take.blend'
    write('stage/'+path,reel)
    execFileSync('tar',['-cf',join(dir,asset),path],{cwd:join(dir,'stage')})
    checks.push(hash(readFileSync(join(dir,asset)))+'  '+asset)
  }
  write('tools/afterlight-edits.sha256',checks.join('\n')+'\n')
  const unpack=()=>spawnSync('bash',['tools/restore-media.sh','--edits'],{
    cwd:dir,env:{...process.env,STUDIO_CACHE:dir},encoding:'utf8'
  })
  const last='edit-blackout.tar',bytes=readFileSync(join(dir,last))
  write(last,'incomplete')
  assert.notEqual(unpack().status,0)
  assert(!existsSync(join(dir,studio)))
  write(last,bytes)
  const ready=unpack()
  assert.equal(ready.status,0,ready.stderr)
  for(const reel of reels)assert.equal(read(studio+'/Cameras/'+reel+' take.blend'),reel)
  assert(!existsSync(join(dir,'public/film/first-call.mp4')))
  const changed=studio+'/Cameras/first-call take.blend'
  write(changed,'new lighting')
  assert.notEqual(unpack().status,0)
  assert.equal(read(changed),'new lighting')
})

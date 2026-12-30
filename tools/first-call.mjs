// The films are complete Blender camera cuts, restored alongside the game.
// No FFmpeg, editor package or local render is required on the player's Mac.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'

export const films=['first-call','daybreak','blackout']
export const versions=['.mp4','-hd.mp4','.vtt']
export const prints=films.flatMap(id=>versions.map(ext=>'film/'+id+ext))
export const endingPrints=prints.slice(versions.length)
export const media=[...prints,'audio/witness.mp3']
const tag='game-04', archive='runtime-04.tar'
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const read=file=>readFileSync(file,'utf8')
function manifest(base){
  const rows=read(join(base,'tools',tag+'.sha256')).trim().split(/\r?\n/).map(row=>{
    const [sha,path]=row.split(/\s+/)
    assert.match(sha,/^[\da-f]{64}$/)
    return [path,sha]
  })
  assert.deepEqual(rows.map(([name])=>name).sort(),[archive,'afterlight-stages.tar',...media.map(name=>'public/'+name)].sort())
  return Object.fromEntries(rows)
}

export function verifyCut(folder,base='.'){
  inspect(folder,base,true)
}
function inspect(folder,base,comparePublic){
  const hashes=manifest(base)
  const index=read(join(resolve(folder)===resolve(base,'public')?base:folder,'index.html'))
  for(const key of media){
    const expected=hashes['public/'+key]
    for(const dir of new Set(comparePublic?[resolve(base,'public'),resolve(folder)]:[resolve(folder)])){
      const file=join(dir,key)
      assert(lstatSync(file).isFile(),'Missing '+key)
      assert.equal(digest(file),expected,'Stale media '+file)
    }
    if(prints.includes(key))
      assert(index.includes('/'+key+'?cut='+expected.slice(0,16)+'"'),'Check URL for '+key)
    if(key.endsWith('.vtt'))
      assert.equal(digest(join(base,'Cinema/Afterlight',key.slice(5))),expected,'Stale subtitles '+key)
  }
}

// Upgrade a restored game without replacing work in progress. Only the
// previous game's exact known bytes or empty destinations are eligible.
const legacy={
  'film/first-call-hd.mp4':'cf8c7d53d37af6f2ee0f26d28543b95a5bfa613dc1fef46a2c1143d4ae1f36fd',
  'film/first-call.mp4':'bce7501e77e6c97ef72e5a7734156500adb1f0949a7d4936ba222ce7e14c7bb5',
  'film/first-call.vtt':'b08c857925936a66cc4e0b3ba6ef0dfafd4f6c5e5f760dbb1916c278f2893f34',
  'audio/witness.mp3':'84f5d07a2cd6dfd8d7511af40181ade5d3b732ebd2967dfc4fa353678190725b'
}
export function upgrade(){
  const hashes=manifest('.')
  const check=path=>{
    const stat=lstatSync(path,{throwIfNoEntry:false})
    if(!stat)return
    assert(stat.isFile(),'Not a regular file '+path)
    const current=digest(path)
    assert([legacy[path.slice(7)],hashes[path]].includes(current),'Preserve local edit '+path)
  }
  for(const folder of ['public','public/film','public/audio'])
    assert(lstatSync(folder).isDirectory(),'Restore the base game first')
  const paths=media.map(file=>'public/'+file)
  for(const path of paths)check(path)
  mkdirSync('.local',{recursive:true})
  const tmp=mkdtempSync('.local/films-')
  try{
    const tar=join(tmp,archive)
    if(process.env.STUDIO_CACHE&&existsSync(join(process.env.STUDIO_CACHE,archive)))
      copyFileSync(join(process.env.STUDIO_CACHE,archive),tar)
    else execFileSync('gh',['release','download',tag,'--repo','willweinbach/the-last-human','--pattern',archive,'--dir',tmp])
    assert.equal(digest(tar),hashes[archive],'Wrong game archive')
    execFileSync('tar',['-xf',tar,'-C',tmp,...paths])
    for(const path of paths){
      const src=join(tmp,path)
      assert(lstatSync(src).isFile()&&digest(src)===hashes[path],path)
    }
    copyFileSync('index.html',join(tmp,'public/index.html'))
    inspect(join(tmp,'public'),'.',false)
    for(const path of paths){
      check(path)
      renameSync(join(tmp,path),path)
    }
  }finally{rmSync(tmp,{recursive:true,force:true})}
}
if(import.meta.main){
  if(process.argv[2]==='--upgrade')upgrade()
  try{verifyCut('public')}
  catch(error){
    console.error('Fresh checkout? Run bash tools/restore-media.sh --game. For a game-03 installation, run node tools/first-call.mjs --upgrade.')
    throw error
  }
}

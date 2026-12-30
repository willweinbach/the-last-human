/** Read-only installation check. No browser, microphone or external requests. */
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import {existsSync,lstatSync,readFileSync,readdirSync,realpathSync} from 'node:fs'
import {join,sep} from 'node:path'
import {parseArgs} from 'node:util'
import {checkSurfaces,finalFilm,matchArtwork,openingFiles,sceneFiles,shellAssets} from './build.mjs'

import {endingPrints} from '../first-call.mjs'

const {values,positionals}=parseArgs({allowPositionals:true,options:{preview:{type:'boolean'},all:{type:'boolean'}}})
assert.equal(positionals.length,1)
const root=realpathSync(positionals[0]),dist=join(root,'dist')
const preview=!!values.preview
assert.equal(existsSync(join(root,'PREVIEW.txt')),preview,'Unexpected preview or release')
if(!preview)await finalFilm(dist)
const names=readdirSync(root,{recursive:true})
for(const name of names){
  const safe=name.split(sep).join('/')
  assert(!/(?:^|\/)(?:\.|credential\.|start\.ts|.*\.(?:pem|key|map)$)/.test(safe),'Review package inventory')
  assert(!lstatSync(join(root,name)).isSymbolicLink(),'The game must survive relocation')
  if(safe.startsWith('node_modules/'))assert(/^node_modules\/ws(?:\/|$)/.test(safe))
}
const catalog=JSON.parse(readFileSync(join(dist,'surfaces/manifest.json')))
await sceneFiles(dist,catalog)
if(!preview)matchArtwork(dist,catalog)
const summary=checkSurfaces(dist)
const launch=['--permission','--allow-fs-read='+root,'--no-global-search-paths',join(root,'play.mjs')]
const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}
const absent=spawnSync(process.execPath,[...launch,'--radio-env'],{env,encoding:'utf8',timeout:8000})
assert.equal(absent.status,1)
assert.match(absent.stderr,/needs OPENAI_API_KEY/)
// The relocated offline server binds an ephemeral loopback port. Newer
// Node permission modes also gate listen(), even on 127.0.0.1.
const network=process.allowedNodeEnvironmentFlags.has('--allow-net')?['--allow-net']:[]
const child=spawn(process.execPath,[...network,...launch,'--port','0'],{env:{...env,OPENAI_API_KEY:'unused-offline-fixture'}})
const ended=once(child,'exit')
const timer=setTimeout(()=>child.kill(),30000)
try{
  let out=''
  for await(const chunk of child.stdout){
    out+=chunk
    if(out.includes('Offline dialogue'))break
  }
  const url=/http:\/\/127\.0\.0\.1:\d+\//.exec(out)?.[0]
  assert(url,'The relocated copy did not start in offline mode')
  assert(!out.includes('unused-offline-fixture'))
  clearTimeout(timer)
  async function get(path,init={},status=200){
    const result=await fetch(url+path,{redirect:'error',signal:AbortSignal.timeout(10000),...init})
    assert.equal(result.status,status,path)
    return result
  }
  const html=await (await get('')).text()
  assert.match(html,/<title>The Last Human<\/title>/)
  const modules=shellAssets(html)
  assert(modules.length>=2)
  const scripts=new Set(modules.filter(name=>name.endsWith('.js')))
  for(const file of scripts){
    const source=await (await get(file)).text()
    for(const asset of shellAssets(source))if(asset.endsWith('.js'))scripts.add(asset)
  }
  for(const chunk of ['camera','scene-worker','page-worker'])
    assert([...scripts].some(s=>s.startsWith('assets/'+chunk+'-')),'Missing game module '+chunk)
  const film=openingFiles(html)
  const outcomes=film.name==='first-call'?endingPrints:[]
  const test=[film.captions,...outcomes.filter(p=>p.endsWith('.vtt')),'site/kestrel.lh','site/corners.lh','surfaces/manifest.json',...modules]
  for(const name of test)await get(name,{method:'HEAD'})
  const movies=[film.movie,...outcomes.filter(p=>p.endsWith('.mp4'))]
  if(!preview||existsSync(join(dist,film.hd.split('?')[0])))movies.push(film.hd)
  if(modules.some(name=>name.startsWith('assets/shift-'))){
    const clips=modules.filter(f=>f.endsWith('.js')).flatMap(f=>shellAssets(readFileSync(join(dist,f),'utf8')))
      .filter(f=>f.endsWith('.mp4'))
    const cameras=['assets/shift','assets/shift-portrait']
    const names=files=>[...new Set(files)].map(f=>f.replace(/-[\w-]{8}\.(webp|mp4)$/,'')).sort()
    assert.deepEqual(names(modules.filter(f=>f.startsWith('assets/shift-'))),cameras)
    assert.deepEqual(names(clips),cameras)
    movies.push(...new Set(clips))
  }
  for(const movie of movies){
    const clip=await get(movie,{headers:{range:'bytes=0-15'}},206)
    const size=lstatSync(join(dist,movie.split('?')[0])).size
    assert.equal(clip.headers.get('content-range'),'bytes 0-15/'+size)
    assert.equal(Buffer.from(await clip.arrayBuffer()).toString('ascii',4,8),'ftyp')
  }
  const radio=await get('api/radio',{headers:{'x-kestrel-radio':'kestrel.radio.1','x-kestrel-connect':'1'}})
  assert.deepEqual(await radio.json(),{online:false})
  let fetched=0
  for(const id of Object.keys(catalog.entries)){
    for(let i=0;i<24;i+=values.all?1:24){
      const file='surfaces/'+id+'/'+i+'.bin'
      const reply=await get(file,{method:'HEAD'})
      assert.equal(Number(reply.headers.get('content-length')),lstatSync(join(dist,file)).size)
      fetched++
    }
  }
  console.log({...summary,preview,httpPages:fetched,server:'offline',filmRange:'passed'})
}finally{
  clearTimeout(timer)
  child.kill('SIGTERM')
  await ended
}

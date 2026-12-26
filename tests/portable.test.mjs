import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {assemble,checkSurfaces,finalFilm,sceneFiles,portableModules} from '../tools/portable/build.mjs'

function scratch(t){
  // On macOS /var is an alias for /private/var. Check the physical file path.
  const folder=mkdtempSync(join(realpathSync(tmpdir()),'Kestrel 07 guest '))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  return folder
}

test('a portable export never replaces an existing player folder',async t=>{
  const root=scratch(t),save=join(root,'note.txt')
  writeFileSync(save,'remain')
  await assert.rejects(assemble(root,true),/new output folder/)
  assert.equal(readFileSync(save,'utf8'),'remain')
})

test('the portable radio includes its runtime imports and leaves the local credential reader behind',()=>{
  // Run the real loader in a fresh process. No connections or captures.
  const script=`
    import {registerHooks} from 'node:module'
    import {relative,sep} from 'node:path'
    import {fileURLToPath} from 'node:url'
    const paths=new Set()
    const hook=registerHooks({resolve(spec,ctx,next){
      const r=next(spec,ctx)
      if(r.url.startsWith('file:')){
        const path=relative(process.cwd(),fileURLToPath(r.url)).split(sep).join('/')
        if(!path.startsWith('node_modules/'))paths.add(path)
      }
      return r
    }})
    await import('./server/game.ts')
    await import('./server/bridge.ts')
    hook.deregister()
    console.log(JSON.stringify([...paths].sort()))
  `
  const check=spawnSync(process.execPath,['--input-type=module','--eval',script],{
    cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8',env:{},timeout:8000
  })
  assert.equal(check.status,0,check.stderr)
  assert.deepEqual([...portableModules].sort(),JSON.parse(check.stdout))
  assert(!portableModules.some(path=>path.includes('credential')||path.endsWith('/start.ts')))
})

test('packing refuses an HD print from a different cut and a stale alternate in the browser bundle',async t=>{
  const root=scratch(t),folder=join(root,'dist'),conform=join(root,'Cinema/work/conform')
  const digest=value=>createHash('sha256').update(value).digest('hex')
  for(const dir of ['public/film','dist/film','Cinema/work/conform','Cinema/src'])mkdirSync(join(root,dir),{recursive:true})
  const pair={frames:2160,cuts:[0,56],master:digest('master'),hd:digest('small'),audio:digest('sound')}
  writeFileSync(join(conform,'The Last Human HD.mp4.json'),JSON.stringify(pair))
  writeFileSync(join(root,'Cinema/edit.json'),JSON.stringify({shots:pair.cuts.map(start=>({start}))}))
  for(const [name,content,file] of [
    ['briefing.mp4','master','work/conform/The Last Human.mp4'],
    ['briefing-hd.mp4','small','work/conform/The Last Human HD.mp4'],
    ['briefing.vtt','text','src/dialogue.vtt']
  ]){
    writeFileSync(join(root,'Cinema',file),content)
    for(const dir of ['public','dist'])writeFileSync(join(root,dir,'film',name),content)
  }
  await finalFilm(folder,root)
  writeFileSync(join(folder,'film/briefing-hd.mp4'),'older')
  await assert.rejects(finalFilm(folder,root),/Stale opening/)
  writeFileSync(join(conform,'The Last Human.mp4'),'re-cut')
  await assert.rejects(finalFilm(folder,root),/different print/)
})

test('a same-length 4K page swap cannot pass the original surface manifest',t=>{
  const root=scratch(t),dir=join(root,'surfaces','enamel')
  mkdirSync(dir,{recursive:true})
  const hash=createHash('sha256')
  for(let i=0;i<24;i++){
    const page=Buffer.from([i])
    writeFileSync(join(dir,i+'.bin'),page)
    hash.update(page)
  }
  const index={
    version:1,width:640,height:540,gutter:16,columns:6,rows:4,images:{},
    entry:{stage:'1234567890abcdef'},entries:{enamel:{bytes:24,outputDigest:hash.digest('hex')}}
  }
  writeFileSync(join(root,'surfaces','manifest.json'),JSON.stringify(index))
  assert.equal(checkSurfaces(root).pages,24)
  writeFileSync(join(dir,'17.bin'),Buffer.from([18]))
  assert.throws(()=>checkSurfaces(root),/enamel content/)
})

test('the mesh, corner lighting and startup pack must describe the same assembly',async t=>{
  const root=scratch(t),manifest='0123456789abcdef'
  mkdirSync(join(root,'site'))
  const json=Buffer.from(JSON.stringify({manifest,prints:'ledger',schema:'enamel'}))
  const first=Buffer.alloc(16)
  first.writeUInt32LE(json.length,4)
  writeFileSync(join(root,'site','kestrel.lh'),gzipSync(Buffer.concat([first,json])))
  const light=hex=>writeFileSync(join(root,'site','corners.lh'),gzipSync(Buffer.from(hex,'hex')))
  const catalog={entry:{stage:manifest},entries:{enamel:{},ledger:{}},images:{}}
  light('deadbeef12345678')
  await assert.rejects(sceneFiles(root,catalog),/Stale lighting/)
  light(manifest)
  catalog.entry.stage='1234567890abcdef'
  await assert.rejects(sceneFiles(root,catalog),/Stale surface/)
  catalog.entry.stage=manifest
  await assert.rejects(sceneFiles(root,catalog),/Incomplete launch images/)
})

test('the launcher accepts only explicit environment opt-in and never echoes extra arguments',()=>{
  const play=fileURLToPath(new URL('../tools/portable/play.mjs',import.meta.url))
  const start=args=>spawnSync(process.execPath,[play,...args],{env:{},encoding:'utf8',timeout:3000})
  const missing=start(['--radio-env'])
  assert.equal(missing.status,1)
  assert.match(missing.stderr,/needs OPENAI_API_KEY/)
  const value=start(['--radio-env=must-stay-private'])
  assert.equal(value.status,1)
  assert.doesNotMatch(value.stderr+value.stdout,/must-stay-private/)
})

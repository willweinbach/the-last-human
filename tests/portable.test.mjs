import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {assemble,checkSurfaces,finalFilm,matchArtwork,openingFiles,sceneFiles,portableModules,shellAssets} from '../tools/portable/build.mjs'

test('the portable menu follows both cameras, excluding unrelated footage',()=>{
  const references=[
    'assets/index-98fd7654.js','assets/shift-abc_DEF5.webp','assets/shift-portrait-1a2b3c4d.webp',
    'assets/shift-1920cx-0.mp4','assets/shift-portrait-AB1_5398.mp4'
  ]
  const scripts=[...references,'assets/unused-film-01234567.mp4','assets/shift-draft.mp4','assets/../shift-01234567.mp4']
  assert.deepEqual(shellAssets(JSON.stringify(scripts.map(f=>'/'+f))),references)
})

test('packaging follows hashed sibling modules, including lazy imports, without copying arbitrary JS',()=>{
  const script=[
    'import{a}from"./preload-helper-aBC56e_z.js"',
    "import('./camera-1234abcd.js')",
    'import(`./analytics-_Fa36adZ.js`)',
    'import("./../outside-12345678.js")',
    'import("./draft.js")',
    'const unrelated="./unreferenced-12345678.js"'
  ].join('\n')
  assert.deepEqual(shellAssets(script),['assets/preload-helper-aBC56e_z.js',
    'assets/camera-1234abcd.js','assets/analytics-_Fa36adZ.js'])
  assert.deepEqual(shellAssets('new Worker("/assets/scene-worker-abcdef12.js")'),
    ['assets/scene-worker-abcdef12.js'])
})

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
  const recut={...pair,edition:'recut',cuts:[0,25,56]}
  writeFileSync(join(root,'Cinema/recut.json'),JSON.stringify({shots:recut.cuts.map(start=>({start}))}))
  writeFileSync(join(conform,'The Last Human HD.mp4.json'),JSON.stringify(recut))
  writeFileSync(join(root,'Cinema/src/blackout.vtt'),'new captions')
  await assert.rejects(finalFilm(folder,root),/Stale opening/)
  for(const dir of ['public','dist'])writeFileSync(join(root,dir,'film/briefing.vtt'),'new captions')
  await finalFilm(folder,root)
  writeFileSync(join(conform,'The Last Human HD.mp4.json'),JSON.stringify({...recut,cuts:pair.cuts}))
  await assert.rejects(finalFilm(folder,root),{code:'ERR_ASSERTION'})
  const signal={...pair,edition:'signal',cuts:[0,96,156]}
  mkdirSync(join(root,'Cinema/Signal'))
  writeFileSync(join(root,'Cinema/Signal/edit.json'),JSON.stringify({shots:signal.cuts.map(start=>({start}))}))
  writeFileSync(join(root,'Cinema/Signal/briefing.vtt'),'Signal captions')
  writeFileSync(join(conform,'The Last Human HD.mp4.json'),JSON.stringify(signal))
  await assert.rejects(finalFilm(folder,root),/Stale opening/)
  for(const dir of ['public','dist'])writeFileSync(join(root,dir,'film/briefing.vtt'),'Signal captions')
  await finalFilm(folder,root)
  writeFileSync(join(conform,'The Last Human HD.mp4.json'),JSON.stringify({...signal,edition:'unknown'}))
  await assert.rejects(finalFilm(folder,root),/Unknown opening/)
  writeFileSync(join(conform,'The Last Human HD.mp4.json'),JSON.stringify(pair))
  writeFileSync(join(folder,'film/briefing-hd.mp4'),'older')
  await assert.rejects(finalFilm(folder,root),/Stale opening/)
  writeFileSync(join(conform,'The Last Human.mp4'),'re-cut')
  await assert.rejects(finalFilm(folder,root),/different print/)
})

test('the built game selects the 75-second dispatch print, HD and captions as one set',async t=>{
  const root=scratch(t),folder=join(root,'dist'),conform=join(root,'Cinema/work/conform')
  const html=`<source src="/film/dispatch.mp4?cut=aa" type="video/mp4" data-hd="/film/dispatch-hd.mp4?cut=bb">
    <track label="English" kind="captions" src="/film/dispatch.vtt?cut=cc">`
  assert.deepEqual(openingFiles(html),{name:'dispatch',movie:'film/dispatch.mp4?cut=aa',
    hd:'film/dispatch-hd.mp4?cut=bb',captions:'film/dispatch.vtt?cut=cc'})
  assert.equal(openingFiles(html.replaceAll('dispatch','briefing')).name,'briefing')
  assert.throws(()=>openingFiles(html.replace('dispatch-hd','briefing-hd')),/Mismatched HD/)
  assert.throws(()=>openingFiles(html.replace('dispatch.vtt','briefing.vtt')),/Mismatched opening captions/)
  for(const dir of ['public/film','dist/film','Cinema/work/conform','Cinema/Signal/short'])
    mkdirSync(join(root,dir),{recursive:true})
  writeFileSync(join(folder,'index.html'),html)
  const digest=value=>createHash('sha256').update(value).digest('hex')
  const pair={edition:'dispatch',frames:1800,cuts:[0,40,90],master:digest('master'),hd:digest('small'),audio:digest('sound')}
  const proof=join(conform,'Dispatch HD.mp4.json')
  writeFileSync(join(root,'Cinema/Signal/short/edit.json'),JSON.stringify({shots:pair.cuts.map(start=>({start}))}))
  for(const [name,content,file] of [
    ['dispatch.mp4','master','work/conform/Dispatch.mp4'],
    ['dispatch-hd.mp4','small','work/conform/Dispatch HD.mp4'],
    ['dispatch.vtt','text','Signal/short/dispatch.vtt']
  ]){
    writeFileSync(join(root,'Cinema',file),content)
    for(const dir of ['public','dist'])writeFileSync(join(root,dir,'film',name),content)
  }
  for(const mismatch of [{frames:2160},{edition:'signal'},{cuts:[0,50,90]}]){
    writeFileSync(proof,JSON.stringify({...pair,...mismatch}))
    await assert.rejects(finalFilm(folder,root),{code:'ERR_ASSERTION'})
  }
  writeFileSync(proof,JSON.stringify(pair))
  await finalFilm(folder,root)
  writeFileSync(join(folder,'film/dispatch.vtt'),'old captions')
  await assert.rejects(finalFilm(folder,root),/Stale opening/)
})

test('an intact previous release cannot substitute its artwork for the current game',t=>{
  const base=scratch(t),dist=join(base,'dist')
  for(const dir of ['design','dist/materials','dist/plates'])mkdirSync(join(base,dir),{recursive:true})
  const steel={id:'steel',width:3840,height:2160,sourceDigest:'a'.repeat(64),colorBytes:2,detailBytes:3}
  const order={id:'order041',width:2160,height:3840,sourceDigest:'b'.repeat(64),bytes:4}
  writeFileSync(join(base,'design/materials.json'),JSON.stringify({surfaces:[steel]}))
  writeFileSync(join(base,'design/plates.json'),JSON.stringify({plates:[order]}))
  writeFileSync(join(dist,'materials/steel.color.webp'),'ab')
  writeFileSync(join(dist,'materials/steel.detail.webp'),'abc')
  writeFileSync(join(dist,'plates/order041.webp'),'abcd')
  const entries={order041:{sourceDigest:order.sourceDigest,portrait:true},steel:{sourceDigest:steel.sourceDigest,portrait:false}}
  const check=()=>matchArtwork(dist,{entries},base)
  check()
  entries.order041.sourceDigest='c'.repeat(64)
  assert.throws(check,/Stale artwork for order041/)
  entries.order041.sourceDigest=order.sourceDigest
  entries.order041.portrait=false
  assert.throws(check,/Wrong orientation/)
  entries.order041.portrait=true
  writeFileSync(join(dist,'materials/steel.detail.webp'),'old copy')
  assert.throws(check,/Stale finish for steel/)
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

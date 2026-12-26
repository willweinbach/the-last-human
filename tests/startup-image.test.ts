import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {assetCache} from '../server/http.ts'
import {stampImages} from '../tools/stamp-images.ts'

test('only revisioned production image paths enter the one-hour cache',()=>{
 const tag='?v=0123456789abcde'
 for(const path of ['/materials/abs.color.webp','/materials/abs.detail.webp','/materials/forest.sky.webp',
     '/site/gloss.webp','/site/irradiance.webp','/site/irradiance-half.webp','/site/lettering.webp',
     '/instruments/studio.webp','/instruments/relay.webp','/surfaces/abs/base.webp','/surfaces/abs/23.bin']){
  assert.match(assetCache(path+tag,false),/^private, max-age=3600, immutable$/)
  assert.equal(assetCache(path+tag,true),'no-store')
  for(const bad of ['',tag+'&old','?v=wrong','?extra='+tag,tag+'a'])assert.equal(assetCache(path+bad,false),'private, no-cache')
 }
 for(const path of ['/materials/abs.master.webp','/surfaces/manifest.json','/instruments/atlas.mp4',
     '/film/briefing.mp4','/site/kestrel.lh','/site/corners.lh','/interface/operator.webp','/audio/plant.mp3',
     '/radio','/materials/sub/abs.color.webp','/materials/x.color.webp?again']){
  assert.equal(assetCache(path+tag,false),'private, no-cache')
 }
})

test('catalog stamping preserves native pages and follows same-length byte changes in either image',t=>{
 const root=mkdtempSync(join(tmpdir(),'startup-images-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 const path=join(root,'surfaces','manifest.json')
 const source=join(root,'materials','iron.color.webp')
 const detail=join(root,'materials','iron.detail.webp')
 const file=()=>JSON.parse(readFileSync(path,'utf8'))
 assert.equal(stampImages(root),0)
 for(const name of ['surfaces','materials'])mkdirSync(join(root,name))
 const entries={iron:{hash:'a'.repeat(64)}}
 writeFileSync(path,JSON.stringify({version:1,entries}))
 writeFileSync(source,'A')
 writeFileSync(detail,'B')
 writeFileSync(join(root,'materials','iron.master.webp'),'C')
 assert.equal(stampImages(root),2)
 const {images}=file()
 assert.deepEqual(file().entries,entries)
 assert.match(images['/materials/iron.color.webp'],/^[0-9a-f]{15}$/)
 assert.notEqual(images['/materials/iron.color.webp'],images['/materials/iron.detail.webp'])
 assert.equal(stampImages(root),2)
 assert.deepEqual(file().images,images)
 writeFileSync(source,'D')
 stampImages(root)
 assert.notEqual(file().images['/materials/iron.color.webp'],images['/materials/iron.color.webp'])
 assert.equal(file().images['/materials/iron.detail.webp'],images['/materials/iron.detail.webp'])
})

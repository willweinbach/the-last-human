/** Build a local, offline inspection gallery. The hero and 1:1 detail
 * are the actual browser PNG. Only navigation thumbnails are resized.
 * WIDTH=3840 HEIGHT=2160 TAG=lenses EXTRA='&poster&fourK=1' NATIVE=1 node tools/scout.mjs field
 * node tools/field-gallery.mjs lenses-chromium
 */
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fieldViews,verifyField} from './field.ts'
import {Walking} from '../shared/walk.ts'
import sharp from 'sharp'
sharp.concurrency(2)
const tag=process.argv[2]
assert(/^[a-z][a-z0-9_-]*$/i.test(tag))
const read=async path=>JSON.parse(await readFile(path,'utf8'))
const src=resolve('.local/scout',tag),out=resolve('.local/inspection',tag)
const report=await read(join(src,'log.json'))
const {engine,W,H,q,render,errors,plates}=report
const high=W===3840&&H===2160
assert.deepEqual(errors,[])
assert.equal(q,'high')
assert(['chromium','webkit'].includes(engine))
assert(render.width===W&&render.height===H)
const site=await read('.local/site/site.json')
assert.deepEqual(verifyField(new Walking(site.solids)),[])
const views=fieldViews(W,H)
await mkdir(out,{recursive:true})
const images=[]
for(const {room,place,name,subject,camera,distance} of views){
 const plate=plates[name]
 assert(plate,'No '+name)
 const {stats}=plate
 assert.deepEqual(plate.camera,camera)
 assert.equal(stats.room,room,name+' room')
 assert(stats.tris>1000&&stats.gl===0&&stats.width===W&&stats.height===H,name)
 if(stats.stream){
  assert.equal(stats.stream.failed,0,name)
  if(high)assert(!stats.stream.busy&&stats.stream.pages>0,name+' waiting for a texture')
 }
 const file=join(src,name+'.png')
 const data=await readFile(file)
 const meta=await sharp(data).metadata()
 assert.equal(meta.format,'png')
 assert.deepEqual([meta.width,meta.height],[W,H])
 const thumb=name+'.webp'
 await sharp(data).resize(448,252,{fit:'inside'}).webp({quality:87}).toFile(join(out,thumb))
 const sha256=createHash('sha256').update(data).digest('hex')
 images.push({room,place,subject,name,distance,camera,thumb,file:relative(out,file),sha256,triangles:stats.tris,draws:stats.draws})
}
const sheet=await Promise.all(images.map(async ({thumb},i)=>({
 input:await readFile(join(out,thumb)),left:3+i%4*451,top:Math.floor(i/4)*255+3
})))
await sharp({create:{width:1807,height:1788,channels:3,background:'#090a0c'}}).composite(sheet).jpeg({quality:94}).toFile(join(out,'overview.jpg'))
await writeFile(join(out,'index.json'),JSON.stringify({tag,engine,W,H,q,manifest:site.manifest,images},null,1))
const html=await readFile(new URL('./field-gallery.html',import.meta.url),'utf8')
const data={W,H,engine,images:images.map(({place,name,subject,file,thumb,distance,camera})=>({place,name,subject,file,thumb,distance,fov:camera[6]}))}
assert(html.includes('/*PLATES*/null'))
await writeFile(join(out,'index.html'),html.replace('/*PLATES*/null',JSON.stringify(data).replace(/</g,'\\u003c')))
console.log(images.length+' views',W+'×'+H,engine,relative(process.cwd(),out)+'/index.html')

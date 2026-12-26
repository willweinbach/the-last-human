/** Build an offline, unmodified comparison of the full-size film camera
 * negatives against WebGL. It links local sources, so keep the tree intact.
 *
 * WIDTH=4096 HEIGHT=2160 EXTRA='&poster&fourK=1' NATIVE=1 TAG=lenses node tools/scout.mjs interiors
 * node tools/compare-optics.mjs lenses-chromium
 */
import {readFileSync,existsSync,writeFileSync,mkdirSync,renameSync} from 'node:fs'
import {resolve,relative,basename} from 'node:path'
import {strict as assert} from 'node:assert'
import sharp from 'sharp'
import {interiors} from './film-lenses.ts'
import {rooms} from '../shared/site.ts'
const tag=process.argv[2]||'lenses-chromium',out=resolve('.local/inspection')
assert(/^[\w-]+$/.test(tag))
const src=resolve('.local/scout',tag)
const masters=resolve(process.env.NEGATIVES||'Cinema/work/master')
const screening=JSON.parse(readFileSync(src+'/log.json','utf8'))
const {width,height,rate,safe,shots}=JSON.parse(readFileSync('Cinema/edit.json','utf8'))
assert.equal(screening.errors.length,0)
assert.deepEqual([width,height,safe,rate],[4096,2160,1844,24])
const link=p=>relative(out,p).split('/').map(encodeURIComponent).join('/')
const slate=[],pad=x=>String(x).padStart(2,'0')
for(const {name,frame,cutFrame,room,camera} of interiors()){
 const id=name.slice(5),shot=shots.find(s=>s.name===id)
 const plate=screening.plates[name],negative=resolve(masters,id,String(frame).padStart(4,'0')+'.png')
 if(!existsSync(negative))continue
 assert.deepEqual(plate.camera,camera,'Camera mismatch for '+id)
 assert(!plate.stats.gl&&!plate.stats.stream?.failed,'Incomplete browser frame '+id)
 const image=resolve(src,name+'.png')
 for(const file of [image,negative]){
  const info=await sharp(file).metadata()
  assert.deepEqual([info.width,info.height,info.depth],[width,height,file===negative?'ushort':'uchar'],file)
 }
 const time=[Math.floor(cutFrame/(rate*60)),Math.floor(cutFrame/rate)%60,cutFrame%rate].map(pad).join(':')
 slate.push({id,room:rooms[room].name,cut:id[0].toUpperCase()+id.slice(1),time,lens:shot.lens,film:link(negative),game:link(image),frame})
}
assert(slate.length,'No matching 4K frames')
mkdirSync(out,{recursive:true})
const file=process.env.PROOF||'comparison.html'
assert(basename(file)===file&&/^[\w-]+\.html$/.test(file))
const template=readFileSync(new URL('./optical-stage.html',import.meta.url),'utf8')
const html=template.replace('/* SLATE */[]',JSON.stringify(slate).replaceAll('<','\\u003c'))
const temp=out+'/'+file+'.tmp-'+process.pid
writeFileSync(temp,html)
renameSync(temp,out+'/'+file)
console.log(slate.length+' matched setups · '+out+'/'+file)

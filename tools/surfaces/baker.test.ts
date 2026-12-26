// nice -n 15 node --test tools/surfaces/baker.test.ts
import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {sheets} from '../../shared/library.ts'
import {plates} from '../../shared/plates.ts'
import {reconcile} from './relief.ts'
import {materialMaps,treatment} from './maps.ts'
import {count,encode,extract,layout,nativeH,nativeW,pack,sheetCodec,tileH,tileW} from './tiles.ts'

const {width,height,gutter,columns}=layout
function target(w:number,h:number,lum:(x:number,y:number)=>number){
 const rgb=Buffer.alloc(w*h*3)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const j=3*(y*w+x)
  rgb[j]=rgb[j+1]=rgb[j+2]=lum(x,y)
 }
 return rgb
}

test('one encoding for every registered name including the additional 11-bit layers',()=>{
 const names=[...plates,...sheets]
 assert.equal(new Set(names).size,names.length)
 for(const n of plates){
  const t=treatment(n)
  assert.ok(!t.sheet&&!t.blend&&!t.neutral)
 }
 for(const n of sheets)assert.equal(treatment(n).sheet,true)
 assert.equal(treatment('groundSlate').blend,true)
 assert.equal(treatment('patchRear').blend,false)
 assert.equal(treatment('rain').blend,false)
})

test('UV-to-storage permutation, gutters and source addressing across every tile',()=>{
 // 24 bits hold a unique sample address for every original texel.
 const data=Buffer.allocUnsafe(nativeW*nativeH*3)
 for(let i=0;i<data.length/3;i++){
  data[i*3]=i&255;data[i*3+1]=i>>>8&255;data[i*3+2]=i>>>16
 }
 const pick=(v:number,n:number,wrap:boolean)=>wrap?(v+n)%n:Math.max(0,Math.min(n-1,v))
 for(const portrait of [false,true])for(const wrap of [false,true])for(let i=0;i<count;i++){
  const tile=extract(data,i,portrait,wrap)
  assert.equal(tile.length,tileW*tileH*3)
  const xs=[0,1,gutter-1,gutter,gutter+1,width/2,width+gutter-1,width+gutter,tileW-1]
  const ys=[0,1,gutter-1,gutter,gutter+1,height/2,height+gutter-1,height+gutter,tileH-1]
  for(const y of ys)for(const x of xs){
   const u=pick((i%columns)*width+x-gutter,nativeW,wrap)
   const v=pick(Math.floor(i/columns)*height+y-gutter,nativeH,wrap)
   assert.equal(tile.readUIntLE((y*tileW+x)*3,3),portrait?v+u*nativeH:u+v*nativeW)
  }
 }
 for(const n of [-1,count,1.3])assert.throws(()=>extract(data,n,false,true))
 assert.throws(()=>extract(data.subarray(0,100),1,false,false))
})

test('fitted photographs retain color and have a conservative registered tangent field',()=>{
 const w=25,h=29
 const data=target(w,h,(x,y)=>x*5+60)
 for(let i=2;i<data.length;i+=3)data[i]+=37
 const {rgb,detail}=materialMaps(Buffer.from(data),w,h,treatment('tapeSpines'))
 assert.deepEqual(rgb,data)
 for(let k=0;k<detail.length;k+=3){
  assert.ok(detail[k]<=128&&detail[k]>=118)
  assert.equal(detail[k+1],128)
  assert.ok(detail[k+2]>=112&&detail[k+2]<=144)
 }
 const sample=3*(w*10+11)
 assert.ok(detail[sample]<128)
 assert.ok(detail[sample+2]>detail[sample+2+3*8])
 const vertical=materialMaps(target(w,h,(x,y)=>y*5),w,h,treatment('hubPlate')).detail
 assert.equal(vertical[sample],128)
 assert.ok(vertical[sample+1]<128)
})

test('sheet gradients wrap and plate gradients clamp before subdivision',()=>{
 const w=24,h=32
 const flat=target(w,h,(x,y)=>x===w-1||y===h-1?183:99)
 const photo=treatment('dutyCard')
 const clamped=materialMaps(Buffer.from(flat),w,h,photo).detail
 const wrapped=materialMaps(Buffer.from(flat),w,h,{...photo,sheet:true}).detail
 assert.deepEqual([...clamped.subarray(0,2)],[128,128])
 assert.ok(wrapped[0]>128&&wrapped[1]>128)
})

test('seam treatment reconciles both axes and a neutral finish keeps its dye headroom',()=>{
 const w=117,h=73
 const data=target(w,h,(x,y)=>x+y+31)
 const {rgb}=materialMaps(data,w,h,treatment('relayPBT'))
 for(let i=0;i<w;i++)assert.ok(Math.abs(rgb[3*i]-rgb[3*((h-1)*w+i)])<=1)
 for(let i=0;i<h;i++)assert.ok(Math.abs(rgb[i*w*3]-rgb[(i*w+w-1)*3])<=1)
 const dyed=materialMaps(target(w,h,(x,y)=>x+y+25),w,h,treatment('lead')).rgb
 const values=new Set(dyed)
 assert.ok(values.size>30)
 const mean=dyed.reduce((a,b)=>a+b,0)/dyed.length
 assert.ok(Math.abs(mean-187)<.5)
 assert.throws(()=>materialMaps(Buffer.alloc(432,66),12,12,treatment('foil')),/Flat/)
})

test('packed network frame is two independently decodable WebPs with a little-endian length',async()=>{
 const bytes=tileW*tileH*3
 const color=await encode(Buffer.alloc(bytes,35)),detail=await encode(Buffer.alloc(bytes,147))
 const file=pack(color,detail),split=4+file.readUInt32LE(0)
 assert.equal(split,4+color.length)
 assert.deepEqual(file.subarray(4,split),color)
 assert.deepEqual(file.subarray(split),detail)
 for(const webp of [file.subarray(4,split),file.subarray(split)]){
  const {data,info}=await sharp(webp).raw().toBuffer({resolveWithObject:true})
  assert.equal(info.width,672);assert.equal(info.height,572)
  assert.ok(Math.abs(data[0]-(webp.byteOffset===file.byteOffset+4?35:147))<=1)
 }
})

test('detail storage preserves opposing one-texel normal slopes and independent roughness',async()=>{
 const pixels=tileW*tileH
 const rgb=Buffer.allocUnsafe(3*pixels)
 for(let j=0;j<pixels;j++){
  const x=j%tileW,y=Math.floor(j/tileW)
  rgb[j*3]=x%2?103:153
  rgb[j*3+1]=y%2?90:166
  rgb[j*3+2]=124+4*((x+y)%3)
 }
 const image=await encode(rgb,sheetCodec)
 const decoded=await sharp(image).raw().toBuffer()
 let mse=0
 for(let j=0;j<rgb.length;j++)mse+=(rgb[j]-decoded[j])**2
 assert.ok(Math.sqrt(mse/rgb.length)<3.5)
})

test('matching broad relief preserves native grain, both UV axes and the tangent bound',()=>{
 const n=6,w=17,h=23
 const data=Buffer.alloc(3*w*h,128)
 for(let i=0;i<w*h;i++)data[3*i]+=i%2?12:-12
 const coarse=Buffer.alloc(3*n*n,128)
 for(let i=0;i<n*n;i++){
  coarse[3*i]=138;coarse[3*i+1]=114;coarse[3*i+2]=136
 }
 const low=Buffer.alloc(3*n*n,128)
 const identical=Buffer.from(data)
 reconcile(identical,w,h,low,low,n,.25)
 assert.deepEqual(identical,data)
 reconcile(data,w,h,coarse,low,n,.25)
 for(let i=0;i<w*h;i++){
  assert.equal(data[3*i],137+(i%2?12:-12))
  assert.equal(data[3*i+1],116)
  assert.equal(data[3*i+2],135)
 }
 const steep=Buffer.alloc(3*w*h,178)
 reconcile(steep,w,h,Buffer.alloc(3*n*n,255),Buffer.alloc(3*n*n),n,1.78)
 for(let k=0;k<steep.length;k+=3){
  assert.ok(Math.hypot(steep[k]-128,steep[k+1]-128)<127)
  assert.equal(steep[k+2],255)
 }
})

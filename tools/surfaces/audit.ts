/**
 * Read-only acceptance test for authored pages. Decode each payload, verify
 * its native certificate and digest, then sample both the interior and all
 * four aprons in original UV space. Deliberately do not use the baker's tile
 * extractor to compute the expected sample positions.
 *
 *   nice -n 15 node tools/surfaces/audit.ts [groundSlate tapeSpines ...]
 */
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {dir,records,recipe,original,selection} from './registry.ts'
import type {Name} from './maps.ts'
import {mapsFromSource} from './relief.ts'
import {count,layout,tileW,tileH} from './tiles.ts'

const {gutter,width,height,columns}=layout
const index=records(),names=selection(process.argv.slice(2))
const square=(n:number)=>n*n
class Difference{
 n=0;rgb=0;lum=0;bias=0
 compare(a:Uint8Array,i:number,b:Uint8Array,j:number){
  const r=a[i]-b[j],g=a[i+1]-b[j+1],z=a[i+2]-b[j+2]
  const y=.2126*r+.7152*g+.0722*z
  this.rgb+=r*r+g*g+z*z
  this.lum+=square(y);this.bias+=y;this.n++
 }
 get rms(){return Math.sqrt(this.rgb/(3*this.n))}
 get yrms(){return Math.sqrt(this.lum/this.n)}
 get shift(){return this.bias/this.n}
}
async function decode(data:Buffer,w:number,h:number){
 assert.equal(data.toString('ascii',0,4),'RIFF')
 assert.equal(data.readUInt32LE(4)+8,data.length)
 assert.equal(data.toString('ascii',8,12),'WEBP')
 const image=await sharp(data).raw().toBuffer({resolveWithObject:true})
 assert.equal(image.info.width,w);assert.equal(image.info.height,h)
 assert.equal(image.info.channels,3)
 return image.data
}
function address(x:number,n:number,wrap:boolean){
 if(x<0)return wrap?n+x:0
 if(x>=n)return wrap?x-n:n-1
 return x
}
async function audit(name:Name){
 const entry=index[name]
 assert.ok(entry,'Missing '+name)
 const ref=await original(name)
 assert.equal(entry.sourceDigest,ref.sourceDigest,name+' certificate')
 assert.equal(entry.hash,ref.hash,name+' recipe')
 assert.equal(entry.portrait,ref.portrait,name+' orientation')
 const hash=createHash('sha256')
 let bytes=0,albedo=0,normal=0,base=0
 function file(path:string){
  const data=readFileSync(join(dir,name,path))
  hash.update(data);bytes+=data.length
  return data
 }
 const {rgb,detail}=await mapsFromSource(ref.source,ref.width,ref.height,ref.t)
 const color=new Difference(),apron=new Difference(),fields=new Difference(),proxy=new Difference()
 for(let i=0;i<count;i++){
  const data=file(i+'.bin'),split=4+data.readUInt32LE(0)
  assert.ok(split>4&&split<data.length,name+' tile split '+i)
  albedo+=split-4;normal+=data.length-split
  const a=await decode(data.subarray(4,split),tileW,tileH)
  const b=await decode(data.subarray(split),tileW,tileH)
  const x0=(i%columns)*width-gutter,y0=Math.floor(i/columns)*height-gutter
  for(let y=0;y<tileH;y+=3)for(let x=0;x<tileW;x+=3){
   const u=address(ref.portrait?y0+y:x0+x,ref.width,ref.t.sheet)
   const v=address(ref.portrait?x0+x:y0+y,ref.height,ref.t.sheet)
   const k=3*(y*tileW+x),j=3*(v*ref.width+u)
   const edge=x<gutter||y<gutter||x>=tileW-gutter||y>=tileH-gutter
   const bucket=edge?apron:color
   bucket.compare(a,k,rgb,j)
   fields.compare(b,k,detail,j)
  }
 }
 if(!ref.t.sheet){
  const n=recipe.proxy
  const proxyBytes=file('base.webp')
  base+=proxyBytes.length
  const image=await decode(proxyBytes,n,n)
  // Plates preserve the decoded, unassociated RGB values. If removeAlpha
  // and resize share one libvips pipeline, resizing can premultiply first.
  // That changes dark edge samples on RGBA plates such as vaultGpuA.
  const target=await sharp(rgb,{raw:{width:ref.width,height:ref.height,channels:3}})
   .resize(n,n,{fit:'fill',kernel:sharp.kernel.lanczos3}).raw().toBuffer()
  for(let i=0;i<image.length;i+=3)proxy.compare(image,i,target,i)
 }
 assert.equal(bytes,entry.bytes,name+' lengths')
 assert.equal(hash.digest('hex'),entry.outputDigest,name+' package hash')
 // Bound error in 8-bit code values. A malformed transform or a surface
 // responding to a different image must fail even if the file hashes match.
 assert.ok(color.yrms<6&&apron.yrms<7,name+' color registration')
 assert.ok(fields.rms<5,name+' physical channel registration')
 assert.ok(!proxy.n||proxy.yrms<6,name+' proxy orientation')
 return {bytes,albedo,normal,base,portrait:ref.portrait,samples:color.n+apron.n+fields.n+proxy.n,
  rms:color.rms,luma:color.yrms,bias:Math.abs(color.shift),edge:apron.yrms,detail:fields.rms,proxy:proxy.n?proxy.yrms:0}
}

sharp.cache(false);sharp.concurrency(1)
const metrics=['rms','luma','bias','edge','detail','proxy'] as const
const worst=new Map<string,{value:number;name:string}>()
let bytes=0,samples=0,portrait=0,albedo=0,normal=0,base=0
for(const name of names){
 const result=await audit(name)
 albedo+=result.albedo;normal+=result.normal;base+=result.base
 bytes+=result.bytes;samples+=result.samples;portrait+=+result.portrait
 for(const key of metrics)if((worst.get(key)?.value??-1)<result[key])worst.set(key,{value:result[key],name})
 if(names.length<=20||process.env.VERBOSE)console.log(name,metrics.map(k=>k+' '+result[k].toFixed(3)).join('  '))
}
console.log('Checked',names.length,'originals,',portrait,'portrait,',names.length*count,'page pairs,',samples,'samples,',bytes,'bytes')
console.log('Albedo',albedo,'bytes, detail',normal,'bytes, resident plates',base,'bytes')
for(const [key,row] of worst)console.log('Peak',key,row.value.toFixed(3),row.name)

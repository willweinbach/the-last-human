/**
 * Bake source color, tangent slope and micro-roughness for WebGL.
 * Always start with the original GPT-Image-2.6 surface. No substitute solid colors.
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync,statSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {sourceReference} from './source-registry.ts'
import {scans, sheets,type Sheet} from '../shared/library.ts'
const folder='public/materials',original='output/imagegen'
mkdirSync(folder,{recursive:true})
const source=(id:string)=>original+'/'+id+'.png'
const panels:Sheet[]=['servers','accelerators','switches','rackback','drives','distribution','transformer','heatexchanger','vaultDrives','patchframe','powerShelf','cooling','busbar','circuitBoard','airBank','patchRear']
const clamp=(x:number,l=0,h=255)=>Math.min(h,Math.max(l,x))
const lerp=(a:number,b:number,u:number)=>a+(b-a)*u
const hash=(file:string)=>createHash('sha256').update(readFileSync(file)).digest('hex')
const file=(id:string,layer:string)=>folder+'/'+id+'.'+layer+'.webp'
// Screen seams at tile boundaries using a low-frequency blend toward the opposite value.
// Do this in material space. Labels, actual panels and glass beads need their own boundaries.
function matchEdges(rgb:Uint8Array,n:number) {
 const guard=Math.max(6,n>>>5)
 for(const axis of [1,n]){
  const pitch=axis===1?n:1
  for(let line=0;line<n;line++)for(let c=0;c<3;c++) {
   const left=line*pitch*3+c, right=left+(n-1)*3*axis
   let diff=0;for(let j=0;j<3;j++)diff+=(rgb[right-3*j*axis]-rgb[left+3*j*axis])/3
   for(let j=0;j<guard;j++){
    const x=j*axis*3,u=j/guard,w=.5*(1-u)*(1-u)*(1+2*u)
    const delta=(rgb[right-x]-rgb[left+x])
    let v=lerp(diff,delta,Math.exp(-j*.49))*w
    rgb[left+x]=clamp(Math.round(rgb[left+x]+v))
    rgb[right-x]=clamp(Math.round(rgb[right-x]-v))
   }
  }
 }
}
function gray(rgb:Uint8Array,n:number){
 const out=new Float32Array(n*n)
 for(let j=0;j<out.length;j++)out[j]=(rgb[j*3]*.2126+rgb[j*3+1]*.7152+rgb[j*3+2]*.0722)/255
 return out
}
function stats(arr:Float32Array){
 let mean=0,m2=0;for(const x of arr){mean+=x;m2+=x*x}
 mean/=arr.length
 return [mean,Math.sqrt(Math.max(0,m2/arr.length-mean*mean))]
}
async function bake(id:Sheet,n=1024) {
 const [size,slope,variation,neutral]=scans[id]
 const src=source(id)
 if(id==='groundSlate')await sharp(src).removeAlpha().webp({quality:96,effort:5,smartSubsample:true}).toFile(file(id,'master'))
 const rgb=await sharp(src).removeAlpha().resize(n,n,{fit:'fill',kernel:sharp.kernel.lanczos3}).toColourspace('srgb').raw().toBuffer()
 if(!panels.includes(id)&&id!=='rain')matchEdges(rgb,n)
 const luma=gray(rgb,n)
 const [mean,std]=stats(luma)
 if(std<.001)throw Error('No information in '+id)
 const roughRange=Math.max(std,.021)
 // Leave space for highlights in dyed substrates. The shader restores the reference mean.
 if(neutral)for(let i=0;i<luma.length;i++){
  const v=clamp(Math.round(187+Math.min(23,Math.max(13,440*std))*clamp((luma[i]-mean)/roughRange,-5,3)))
  rgb[3*i]=rgb[3*i+1]=rgb[3*i+2]=v
 }
 const bytes=Buffer.alloc(n*n*3)
 const sample=(x:number,y:number)=>luma[((x+n)%n)+n*((y+n)%n)]
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  // Two bands, the first for grain and the second for larger brushed features.
  const j=x+n*y,h=luma[j]
  const ratio=slope/Math.max(.02,std)
  const dx=(sample(x-1,y)-sample(x+1,y))*.32+(sample(x-3,y)-sample(x+3,y))*.098
  const dy=(sample(x,y-1)-sample(x,y+1))*.32+(sample(x,y-3)-sample(x,y+3))*.098
  const scale=ratio/Math.sqrt(1+ratio*ratio*(dx*dx+dy*dy))
  bytes[j*3]=Math.round(128+clamp(dx*scale*126,-126,126))
  bytes[j*3+1]=Math.round(128+clamp(dy*scale*126,-126,126))
  bytes[j*3+2]=clamp(Math.round(128-variation*80*clamp((h-mean)/roughRange,-4,4)))
 }
 const props={raw:{width:n,height:n,channels:3 as const}}
 const [a,detail]=await Promise.all([
  sharp(rgb,props).webp({quality:panels.includes(id)?95:92,effort:5,smartSubsample:true}).toFile(file(id,'color')),
  sharp(bytes,props).resize(512,512).webp({quality:94,effort:5,smartSubsample:true}).toFile(file(id,'detail'))
 ])
 const {width,height}=await sharp(src).metadata()
 const row={id,metres:size,...sourceReference(id,hash(src),width,height),colorBytes:a.size,detailBytes:detail.size,neutral,meanLuma:+mean.toFixed(4),lumaSD:+std.toFixed(4)}
 console.log(id,(a.size+detail.size)/1e3,'kB')
 return row
}
const piece=process.argv.slice(2)
const selection=piece.length?sheets.filter(i=>piece.includes(i)):sheets
const results=[]
for(let i=0;i<selection.length;i+=3)results.push(...await Promise.all(selection.slice(i,i+3).map(id=>bake(id))))
if(!piece.length){
 for(let id of ['forest','horizon','clouds'])await sharp(source(id)).webp({quality:95,effort:6}).toFile(file(id,'sky'))
 const allFiles=readdirSync(original).filter(n=>n.endsWith('.png')).sort()
 let src=new Map<string,string>()
 for(let file of readdirSync('design').filter(v=>v.endsWith('.jsonl'))){
  for(let row of readFileSync('design/'+file,'utf-8').trim().split('\n'))src.set(JSON.parse(row).out,file)
 }
 for(let name of allFiles)if(!src.has(name))throw Error('Missing prompt: '+name)
 const manifest=results
 writeFileSync('design/materials.json',JSON.stringify({model:'gpt-image-2.6-sunburst',surfaces:manifest,sky:['forest','horizon','clouds']},null,2))
 console.log('verified',manifest.length,'material pairs.',results.reduce((s,r)=>s+r.colorBytes+r.detailBytes,0)/1e6,'MB')
}

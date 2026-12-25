import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {type LevelIndex,STRIDE,LEVEL_VERSION} from '../../shared/level.ts'
import {PRINT,plates} from '../../shared/plates.ts'
import {scans,sheets,type Sheet} from '../../shared/library.ts'
import {SCREEN_W,SCREEN_H,drawScreenBank} from '../../shared/readout.ts'
import {type Story} from '../../shared/story/protocol.ts'
export type GL=WebGL2RenderingContext
export type Quality='compact'|'standard'|'high'
export type Progress=(n:number,stage:string)=>void
export type Bundle={level:LevelIndex;vertices:Uint8Array;indices:Uint32Array;corners:Uint8Array;used:Set<number>}
export async function fetchLocal(path:string){
 const r=await fetch(path)
 if(!r.ok)throw Error('Asset unavailable  '+path+' ('+r.status+')')
 return r
}
async function unpack(path:string){
 const data=await(await fetchLocal(path)).arrayBuffer()
 if(new DataView(data).getUint16(0)!==0x1f8b)return data
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).arrayBuffer()
}
export async function building():Promise<Bundle>{
 const [raw,extra]=await Promise.all([unpack('/site/kestrel.lh'),unpack('/site/corners.lh'),MeshoptDecoder.ready])
 const view=new DataView(raw)
 if(view.getUint32(0,true)!==0x3037484c)throw Error('Bad building package')
 const header=view.getUint32(4,true),v=view.getUint32(8,true),i=view.getUint32(12,true)
 if(16+header+v+i!==raw.byteLength)throw Error('Incomplete building package')
 const level:LevelIndex=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,16,header)))
 const lightID=Array.from(new Uint8Array(extra,0,8),v=>v.toString(16).padStart(2,'0')).join('')
 if(level.version!==LEVEL_VERSION||level.schema!==sheets.join(',')||level.prints!==plates.join(',')||level.stride!==STRIDE||level.manifest!==lightID)throw Error('The light and building versions differ. Reload the game.')
 const vertices=new Uint8Array(level.nVerts*STRIDE),indices=new Uint32Array(level.nIndices)
 MeshoptDecoder.decodeVertexBuffer(vertices,level.nVerts,STRIDE,new Uint8Array(raw,16+header,v))
 MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),level.nIndices,4,new Uint8Array(raw,16+header+v,i))
 const corners=new Uint8Array(extra,8)
 if(corners.length!==level.nVerts*4)throw Error('Missing light samples')
 const used=new Set<number>()
 for(let j=15;j<vertices.length;j+=STRIDE)used.add(vertices[j])
 for(const name of ['vinyl','screen','glass','rain','grime','pigment','frost','optical','charcoal','swirls','fingerprint','scuff','ventDust'] as Sheet[])used.add(sheets.indexOf(name)+1)
 return {level,vertices,indices,corners,used}
}
export function required<T>(o:T|null|undefined,what:string):T{
 if(o===null||o===undefined)throw Error('Allocation failed for '+what)
 return o
}
export function handle(gl:GL){return required(gl.createTexture(),'texture')}
export function filtering(gl:GL,t:number,mip:boolean,repeat=false,aniso=0){
 gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
 gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texParameteri(t,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
 gl.texParameteri(t,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
 if(aniso>0){
  const e=gl.getExtension('EXT_texture_filter_anisotropic')
  if(e)gl.texParameterf(t,e.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 }
}
export async function bitmap(path:string,size?:number){
 const file=await (await fetchLocal(path)).blob()
 const options:ImageBitmapOptions={premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'}
 if(size)Object.assign(options,{resizeWidth:size,resizeHeight:size,resizeQuality:'high'})
 const image=await createImageBitmap(file,options)
 if(size&&(image.width!==size||image.height!==size)){
  const c=document.createElement('canvas');c.width=c.height=size
  const p=c.getContext('2d')!;p.drawImage(image,0,0,size,size)
  image.close();return createImageBitmap(c)
 }
 return image
}
async function flat(gl:GL,url:string,mips=true,repeat=false,aniso=0){
 const img=await bitmap(url)
 const tex=handle(gl)
 gl.bindTexture(gl.TEXTURE_2D,tex)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img)
 filtering(gl,gl.TEXTURE_2D,mips,repeat,aniso)
 if(mips)gl.generateMipmap(gl.TEXTURE_2D)
 img.close();return tex
}
export type Textures={stack:WebGLTexture[];layers:Float32Array;ids:Float32Array;displays:MonitorPair;photoIDs:Float32Array}
function banks(gl:GL,q:Quality,used:Set<number>){
 const active=sheets.filter((n,i)=>used.has(i+1))
 const layers=new Float32Array(112).fill(0),ids=new Float32Array(112).fill(0)
 const plans=[q==='high'?1024:q==='standard'?768:512,q==='compact'?256:512]
 const textures=plans.map((size,k)=>{
  const tex=handle(gl),t=gl.TEXTURE_2D_ARRAY
  gl.bindTexture(t,tex)
  gl.texStorage3D(t,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,active.length)
  filtering(gl,t,true,true,q==='high'?(k?3:6):q==='standard'?3:1)
  return tex
 })
 const items:Array<()=>Promise<void>>=[]
 for(const [j,name] of active.entries()){
  const sheet=sheets.indexOf(name)+1
  layers[sheet]=scans[name][3]?255/187:1
  ids[sheet]=j
  for(const [k,size] of plans.entries()){
   items.push(async()=>{
    const img=await bitmap('/materials/'+name+(k?'.detail':'.color')+'.webp',size)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,textures[k])
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,j,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,img)
    img.close()
   })
  }
 }
 // One mip chain per photograph avoids cross-bleed between unrelated signs.
 const photos=plates.filter((n,i)=>used.has(PRINT+i))
 const photoIDs=new Float32Array(128)
 const size=q==='high'?1024:q==='standard'?768:512
 const page=handle(gl),t=gl.TEXTURE_2D_ARRAY
 gl.bindTexture(t,page)
 gl.texStorage3D(t,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,Math.max(1,photos.length))
 filtering(gl,t,true,false,q==='high'?8:4)
 for(const [slot,name] of photos.entries()){
  photoIDs[plates.indexOf(name)]=slot
  items.push(async()=>{
   const img=await bitmap('/plates/'+name+'.webp',size)
   gl.bindTexture(t,page)
   gl.texSubImage3D(t,0,0,0,slot,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,img)
   img.close()
  })
 }
 return {items,textures,layers,ids,page,photoIDs}
}
class MonitorPair{
 canvas:HTMLCanvasElement[]=[]
 textures:WebGLTexture[]=[]
 gl:GL
 last=[-1,-1]
 revision=-1;status=''
 constructor(gl:GL){
  this.gl=gl
  for(let i=0;i<2;i++){
   const c=document.createElement('canvas');c.width=SCREEN_W*4;c.height=SCREEN_H*4
   this.canvas.push(c)
   const tex=handle(gl)
   this.textures.push(tex)
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(c.width)),gl.RGBA8,c.width,c.height)
   filtering(gl,gl.TEXTURE_2D,true,false,4)
  }
 }
 update(s:Story,time:number,force=false){
  const key=[s.log.length,s.trial,s.audit,s.sequence,s.safety,s.ending].join('/')
  for(let k=0;k<2;k++){
   const now=k===0?Math.ceil(600-s.t):Math.floor(time/3)
   if(now===this.last[k]&&!force&&(k===1||key===this.status))continue
   this.last[k]=now
   if(k===0)this.status=key
   const c=this.canvas[k],gl=this.gl
   drawScreenBank(c.getContext('2d',{alpha:false})!,s,time,k)
   gl.bindTexture(gl.TEXTURE_2D,this.textures[k])
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c)
   gl.generateMipmap(gl.TEXTURE_2D)
  }
 }
}
export async function prepare(gl:GL,q:Quality,b:Bundle,on:Progress):Promise<Textures>{
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
 const {items,textures,layers,ids,page,photoIDs}=banks(gl,q,b.used)
 const supplementary=[
  flat(gl,'/site/lettering.webp',true,false,4),
  flat(gl,q==='compact'?'/site/irradiance-half.webp':'/site/irradiance.webp',false),
  flat(gl,'/materials/forest.sky.webp',true,true)
 ]
 const n=items.length
 let done=0,idx=0
 async function run(){
  while(idx<n){
   const i=idx++
   await items[i]()
   done++;on(.16+.71*done/n,'Loading physical surfaces')
  }
 }
 await Promise.all(Array.from({length:6},run))
 for(const texture of [...textures,page]){
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
 }
 const extras=await Promise.all(supplementary)
 const gloss=await flat(gl,'/site/gloss.webp',true)
 const displays=new MonitorPair(gl)
 return {stack:[...textures,...extras,...displays.textures,gloss,page],layers,ids,displays,photoIDs}
}

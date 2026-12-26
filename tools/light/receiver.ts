import {readFileSync,openSync,closeSync,writeFileSync,readSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {stations,type Vec} from '../../shared/site.ts'
import {ATTR,STRIDE,type LevelIndex,sheets} from '../../shared/level.ts'
import {surfaceID,sheetID} from '../../shared/surface-id.ts'

type Address={corners:number[],texels:number[],fallback:Map<number,number>,matte:Set<number>}

// Metallic surfaces reflect the illuminating aperture separately from the
// baked diffuse response. Use a full conductor/dielectric split in a socket,
// where the exposed machined faces shallowly reflect a large rectangular lamp.
export function residualDiffuse(metal:number){
 return (1-metal)/(1-.71*metal)
}

// Each target carries a world-space point, the original sample's seed,
// its geometric normal and a dielectric fraction. Four RGBA bytes return.
function targets(){
 const fields:number[]=[],seeds:number[]=[]
 return {
  add(p:Vec,n:Vec,seed:number,metal=0){
   fields.push(...p,0,...n,residualDiffuse(metal))
   seeds.push(seed)
  },
  pack(){
   const values=new Float32Array(fields),u=new Uint32Array(values.buffer)
   for(const [i,seed] of seeds.entries())u[8*i+3]=seed
   return values
  }
 }
}

// Same spacing and clamped edge gutters as texel() in archive.metal.
function texel(q:Float32Array,x:number,y:number):Vec{
 const u=Math.min(1,Math.max(0,(x-1)/(q[2]-3)))-.5
 const v=Math.min(1,Math.max(0,(y-1)/(q[3]-3)))-.5
 const pad=(j:number,t:number)=>{
  const margin=.5-.00035/Math.max(.02,Math.hypot(q[j],q[j+1],q[j+2]))
  return Math.max(-margin,Math.min(margin,t))
 }
 const s=pad(8,q[7]>.5?v:u),t=pad(12,q[7]>.5?-u:-v)
 return [0,1,2].map(j=>q[4+j]+q[8+j]*s+q[12+j]*t) as Vec
}

const copper=sheetID(sheets.indexOf('drawnCopper')),spun=sheetID(sheets.indexOf('induction'))
export function stageReceivers(root:string,d:LevelIndex,tmp:string):Address{
 if(d.stride!==STRIDE)throw Error('Bad receiver stride')
 const corners:number[]=[],texels:number[]=[],fallback=new Map<number,number>()
 const pads=targets(),charts=targets(),exclude:[number,number][]=[],matte=new Set<number>()
 const array=readFileSync(root+'charts.bin')
 const islands=new Float32Array(array.buffer,array.byteOffset,array.byteLength/4)
 const v=openSync(root+'vertices.bin','r')
 try{
  for(const [j,a] of d.actors.entries()){
   if(a.spec.type!=='station'||a.spec.part!=='cassette')continue
   const yaw=stations[a.spec.id].yaw,s=Math.sin(yaw),c=Math.cos(yaw)
   // The raised frame, foil and dark insert sit 32.6 to 38.6 mm
   // behind the cartridge at rest. Discard the moving label and back.
   const surface=new Set<number>()
   for(let k=0;k<islands.length;k+=20){
    const q=islands.subarray(k,k+20)
    const dx=q[4]-a.p[0],dy=q[5]-a.p[1],dz=q[6]-a.p[2]
    const depth=dx*s+dz*c
    if(depth<-.0395||depth>-.0275||Math.abs(dx*c-dz*s)>.004||Math.abs(dy)>.004||q[16]*s+q[18]*c<.99)continue
    for(let y=0;y<q[3];y++)for(let x=0;x<q[2];x++){
     const index=(q[1]+y)*d.lightWidth+q[0]+x
     texels.push(index);surface.add(index)
     charts.add(texel(q,x,y),[q[16],q[17],q[18]],index)
    }
   }
   for(const b of d.batches){
    if(b.actor===j)exclude.push([b.start,b.start+b.vertices])
    if(b.actor!==undefined||b.mode!=='surface'||b.room!==a.room)continue
    if(a.p.some((x,k)=>x<b.bounds[0][k]-.17||x>b.bounds[1][k]+.17))continue
    const bytes=Buffer.allocUnsafe(STRIDE*b.vertices)
    if(readSync(v,bytes,0,bytes.length,b.start*STRIDE)!==bytes.length)throw Error('Short receiver batch')
    for(let i=0;i<b.vertices;i++){
     const k=i*STRIDE,lu=bytes.readUInt16LE(k+ATTR.light)
     if(lu){
      const x=Math.floor(lu*d.lightWidth/65535)
      const y=Math.floor(bytes.readUInt16LE(k+ATTR.light+2)*d.lightHeight/65535)
      if(surface.has(x+y*d.lightWidth))fallback.set(b.start+i,x+y*d.lightWidth)
      continue
     }
     if(bytes[k+ATTR.properties+1])continue
     const p:Vec=[bytes.readFloatLE(k),bytes.readFloatLE(k+4),bytes.readFloatLE(k+8)]
     const dx=p[0]-a.p[0],dy=p[1]-a.p[1],dz=p[2]-a.p[2]
     const depth=dx*s+dz*c,across=Math.abs(dx*c-dz*s)
     // Inner hardware and the 24 contacts in the 239 × 173 mm socket.
     const inside=across<.108&&Math.abs(dy+.001)<.079&&depth>=-.0395&&depth<-.0275
     const layer=surfaceID(bytes[k+ATTR.layer],bytes[k+ATTR.properties+2])
     const pad=across<.055&&Math.abs(dy+.08)<.0011&&Math.abs(depth+.006)<.0014&&layer===copper
     if(!inside&&!pad)continue
     const t=k+ATTR.normal
     const n:Vec=[bytes.readInt8(t),bytes.readInt8(t+1),bytes.readInt8(t+2)]
     corners.push(b.start+i)
     if(!pad&&layer!==spun)matte.add(b.start+i)
     // The submillimetre contact fingers occupy a pixel or less. Their
     // unresolved highlights still use the renderer’s broad response.
     pads.add(p,n,b.start+i,pad?0:bytes[k+ATTR.properties]/255)
    }
   }
  }
 }finally{closeSync(v)}
 const result={corners,texels,fallback,matte}
 const n=corners.length+texels.length
 if(!n)return result
 // An alternate acceleration structure with the removable cartridges
 // omitted. Keep every other triangle in its original order.
 const src=readFileSync(root+'static.bin')
 const list=new Uint32Array(src.buffer,src.byteOffset,src.length/4)
 let to=0
 for(let k=0;k<list.length;k+=3){
  let skip=false
  for(const [a,b] of exclude)if(list[k]>=a&&list[k]<b){skip=true;break}
  if(!skip){list[to++]=list[k];list[to++]=list[k+1];list[to++]=list[k+2]}
 }
 mkdirSync(tmp,{recursive:true})
 // Mirror the Swift transport header. Its offset field divides vertex
 // samples from texels during this last, single-dispatch pass.
 const header=Buffer.alloc(52)
 const rays=Math.max(1,Number(process.env.SHADOW??96)),indirect=Math.max(8,Number(process.env.BOUNCE??256))
 new Uint32Array(header.buffer,header.byteOffset,8).set([d.lightWidth,d.lightHeight,0,d.nVerts,corners.length,n,rays,indirect])
 // The close-range socket retake is exposed separately from the main
 // pass. Its 1.0 white and .31 occlusion are matched to the Cycles cut.
 new Float32Array(header.buffer,header.byteOffset+32,4).set([Number(process.env.GAIN??1.35),Number(process.env.WHITE??1),Number(process.env.OCCLUSION??.31),0])
 writeFileSync(tmp+'input.bin',header)
 writeFileSync(tmp+'targets.bin',Buffer.concat([Buffer.from(pads.pack().buffer),Buffer.from(charts.pack().buffer)]))
 writeFileSync(tmp+'open.bin',list.subarray(0,to))
 return result
}

// Match the measured black point of the recessed housing. A one-stop
// adjustment to the diffuse field leaves the exposed spun metal and gold
// contacts alone. With q = sqrt(E/(1+E)), q/sqrt(2-q²) encodes E/2.
// Keep the visibility channel independent of this exposure correction.
function shadeHousing(target:Uint8Array,k:number){
 for(let j=k;j<k+3;j++)target[j]=Math.round(target[j]/Math.sqrt(2-(target[j]/255)**2))
}

export function applyReceivers({corners,texels,fallback,matte}:Address,samples:Uint8Array,rgba:Uint8Array,atlas:Uint8Array){
 if(samples.length!==(corners.length+texels.length)*4)throw Error('Truncated socket pass')
 for(const [i,j] of corners.entries()){
  rgba.set(samples.subarray(4*i,4*i+4),4*j)
  if(matte.has(j))shadeHousing(rgba,4*j)
 }
 for(const [i,j] of texels.entries()){
  const k=4*(i+corners.length)
  atlas.set(samples.subarray(k,k+4),4*j)
  shadeHousing(atlas,4*j)
 }
 for(const [i,j] of fallback)rgba.set(atlas.subarray(4*j,4*j+4),4*i)
}

// The moving cartridge keeps its self-shadow. Empty sockets receive a
// separate pass using the first solve for the surrounding light field.
export function receiverLight(root:string,d:LevelIndex,rgba:Uint8Array,atlas:Uint8Array,tmp='.local/site/receiver/',exe='.local/bin/receiver'){
 const address=stageReceivers(root,d,tmp)
 if(!address.corners.length&&!address.texels.length)return
 execFileSync(exe,[fileURLToPath(new URL('.',import.meta.url)),root,tmp],{stdio:'inherit'})
 applyReceivers(address,readFileSync(tmp+'samples.raw'),rgba,atlas)
}

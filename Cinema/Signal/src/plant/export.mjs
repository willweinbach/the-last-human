// Build the film's station from the game's actual geometry, including each
// movable component. No render, baked lighting, or game camera is involved.
import {mkdirSync,writeFileSync} from 'node:fs'
import {Model} from '../../../../tools/level/geometry.ts'
import {shutdown} from '../../../../tools/level/services/shutdown.ts'
import {stations} from '../../../../shared/site.ts'
import {sheets,STRIDE} from '../../../../shared/level.ts'
import {surfaceID,isSheet,sheetIndex} from '../../../../shared/surface-id.ts'

const folder = new URL('cache/',import.meta.url)
mkdirSync(folder,{recursive:true})
const base=stations.kill.p
const model=new Model()
shutdown(model)
const transform=([x,y,z])=>[z-base[2],x-base[0],y]
const parts=[]
const actors=model.actors.map(a=>({...a,p:transform(a.p)}))
const labels=[]
for(const [key,s] of model.sections){
 const verts=new Float32Array(s.vertices*3), normals=new Float32Array(s.vertices*3)
 const materialIds=new Int16Array(s.count/3)
 const materials=[],ids=new Map()
 for(let i=0;i<s.vertices;i++){
  const j=i*STRIDE
  verts.set(transform([s.data.getFloat32(j,true),s.data.getFloat32(j+4,true),s.data.getFloat32(j+8,true)]),3*i)
  normals.set([s.data.getInt8(j+14),s.data.getInt8(j+12),s.data.getInt8(j+13)].map(n=>n/127),3*i)
 }
 for(let i=0;i<s.count;i+=3){
  const j=s.ids[i]*STRIDE
  const slot=surfaceID(s.data.getUint8(j+15),s.data.getUint8(j+30))
  const name=isSheet(slot)?sheets[sheetIndex(slot)]:'plate-'+slot
  const color=(s.data.getUint32(j+24,false)>>>8).toString(16).padStart(6,'0')
  const rough=s.data.getUint8(j+27)/255, metal=s.data.getUint8(j+28)/255
  const glow=s.data.getUint8(j+29)*16/255
  const id=[name,color,rough,metal,glow].join('_')
  if(!ids.has(id)){
   ids.set(id,materials.length)
   materials.push({name,color,rough,metal,glow})
  }
  materialIds[i/3]=ids.get(id)
 }
 if(s.mode==='decal'){
  for(const st of s.stamps){
   const idx=st.v*3
   const p=[0,1,2].map(n=>(verts[idx+n]+verts[idx+3+n]+verts[idx+6+n]+verts[idx+9+n])*.25)
   labels.push({p,w:st.w,h:st.h,normal:[...normals.slice(idx,idx+3)],value:st.sign.text,actor:s.actor})
  }
  continue
 }
 const filename='equipment-'+parts.length+'.bin'
 const data=[verts,normals,s.ids.subarray(0,s.count),materialIds]
 writeFileSync(new URL(filename,folder),Buffer.concat(data.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))))
 parts.push({key,vertices:s.vertices,triangles:s.count/3,materials,filename,actor:s.actor})
}
writeFileSync(new URL('station.json',folder),JSON.stringify({actors,parts,labels}))
console.log(parts.length,'meshes,',parts.reduce((n,s)=>n+s.triangles,0),'triangles')

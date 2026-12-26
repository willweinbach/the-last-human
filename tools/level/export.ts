import {surfaceID,isPrint,sheetIndex} from '../../shared/surface-id.ts'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {MeshoptEncoder} from 'meshoptimizer'
import {plates,PRINT} from '../../shared/plates.ts'
import {sheets} from '../../shared/library.ts'
import {LEVEL_VERSION,STRIDE,LETTERS,DISPLAY,WINDOW,AMBIENT,ACTOR,SKY,TAPE,type Batch,type LevelIndex} from '../../shared/level.ts'
import {type Model} from './geometry.ts'
import {lightAtlas,labels} from './pack.ts'
import {finish} from '../../shared/finish.ts'
import {vFixed} from './frame.ts'
export async function exportSite(m:Model){
 const dir='.local/site'
 mkdirSync(dir,{recursive:true});mkdirSync('public/site',{recursive:true})
 const labelDim=+(process.env.LABEL_DIM??4096),target=+(process.env.PITCH??30)
 const map=lightAtlas(m,4096,target,6144,dir)
 await labels(m,labelDim,dir)
 const parts=[...m.sections.values()].filter(v=>v.count>0).sort((a,b)=>a.mode.localeCompare(b.mode)||a.room.localeCompare(b.room)||a.distance-b.distance)
 const nVerts=parts.reduce((s,p)=>s+p.vertices,0),nIndices=parts.reduce((s,p)=>s+p.count,0)
 const batches:Batch[]=[]
 const vertices=Buffer.alloc(nVerts*STRIDE),indices=Buffer.alloc(nIndices*4)
 const ints=new Uint32Array(indices.buffer,indices.byteOffset,nIndices)
 let first=0,start=0
 const used=new Map<number,number>()
 for(const p of parts){
  const {room,actor,vertices:count,mode,distance:fade}=p
  batches.push({room,actor,first,start,vertices:count,count:p.count,mode,fade,bounds:[vFixed(p.west),vFixed(p.east)]})
  vertices.set(new Uint8Array(p.buffer,0,count*STRIDE),start*STRIDE)
  for(let i=0;i<p.count;i++){
   if(p.ids[i]>=count)throw Error('Bad index in '+room)
   ints[first+i]=start+p.ids[i]
  }
  for(let j=0;j<count;j++){
   const k=STRIDE*j
   for(let d=0;d<3;d++)if(!Number.isFinite(p.data.getFloat32(k+d*4,true)))throw Error('Non-finite vertex: '+room)
   const id=surfaceID(p.data.getUint8(k+15),p.data.getUint8(k+30))
   used.set(id,(used.get(id)??0)+1)
  }
  start+=count;first+=p.count
 }
 const semantic=new Map([[LETTERS,'applied type'],[DISPLAY,'instruments'],[AMBIENT,'working displays'],[WINDOW,'rain'],[SKY,'forest'],[ACTOR,'portrait'],[TAPE,'hardware']])
 const layers=[...used.keys()].sort((a,b)=>a-b).map(id=>{
  let name=isPrint(id)?plates[id-PRINT]:semantic.get(id)??sheets[sheetIndex(id)]
  if(!name||!semantic.has(id)&&!existsSync('output/imagegen/'+name+'.png'))throw Error('Missing texture '+name+' at layer '+id)
  const treatment=finish(id)
  if(!existsSync('output/imagegen/'+treatment.image+'.png'))throw Error('Missing second texture for '+name)
  return {id,name,vertices:used.get(id),finish:treatment}
 })
 const manifest=createHash('sha256').update(vertices).update(indices).digest('hex').slice(0,16)
 const data:LevelIndex={version:LEVEL_VERSION,nVerts,nIndices,stride:STRIDE,atlasDim:1024,labelDim,pages:1, ...map,batches,actors:m.actors,solids:m.solids,lamps:m.lamps,schema:sheets.join(','),prints:plates.join(','),manifest}
 const meta=Buffer.from(JSON.stringify(data))
 writeFileSync(dir+'/site.json',meta)
 writeFileSync(dir+'/vertices.bin',vertices);writeFileSync(dir+'/indices.bin',indices)
 writeFileSync(dir+'/layers.json',JSON.stringify({sheets,plates,semantic:Object.fromEntries(semantic),layers},null,1))
 console.log(nVerts.toLocaleString(),'vertices,',(nIndices/3).toLocaleString(),'triangles,',parts.length,'draws across all rooms')
 console.log(m.actors.length,'actors,',m.solids.length,'colliders,',m.lamps.length,'lights,',layers.length,'image layers and display banks.')
 console.log('Wiring',m.leads,'paths,',Math.round(m.leadMetres),'metres')
 if(process.env.RAW_ONLY)return
 await MeshoptEncoder.ready
 const v=MeshoptEncoder.encodeVertexBuffer(vertices,nVerts,STRIDE),i=MeshoptEncoder.encodeIndexBuffer(indices,nIndices,4)
 const header=Buffer.alloc(16);header.writeUInt32LE(0x3037484c,0)
 header.writeUInt32LE(meta.length,4);header.writeUInt32LE(v.length,8);header.writeUInt32LE(i.length,12)
 const out=gzipSync(Buffer.concat([header,meta,v,i]),{level:6})
 writeFileSync(dir+'/kestrel.lh',out)
 writeFileSync(dir+'/encoded',manifest)
 console.log('Level ID',manifest,'·',Math.round((nVerts*STRIDE+nIndices*4)/1e5)/10,'MB raw ·',(out.length/1e6).toFixed(3),'MB on wire')
}

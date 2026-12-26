import {ATTR,STRIDE,sheets,type LevelIndex} from '../../shared/level.ts'
import {sheetID,surfaceID} from '../../shared/surface-id.ts'

type Light=[number,number,number,number]
type Mesh={level:LevelIndex,vertices:Uint8Array,corners:Uint8Array}
const aluminum=sheetID(sheets.indexOf('aluminum'))

// The statement is baked inside the printer. Its seven spring fingers are
// 1.15 mm below the exposed sheet, in the same pool of light. Sample their
// tops and upper flanks once. New lighting bakes then carry through to the
// moving page without a second map, a new shader sampler, or extra draws.
export function trayLight({level,vertices:v,corners}:Mesh){
 const actor=level.actors.findIndex(({spec})=>spec.type==='station'&&spec.id==='signature'&&spec.part==='paper')
 if(actor<0)return
 const {p:[x,y,z],room}=level.actors[actor]
 const p=new Float32Array(v.buffer,v.byteOffset,v.byteLength>>2)
 const face:Light=[0,0,0,0],edge:Light=[0,0,0,0]
 let top=0,side=0
 for(const b of level.batches){
  if(b.actor!==undefined||b.mode!=='surface'||b.room!==room)continue
  const [lo,hi]=b.bounds
  if(lo[0]>x+.065||hi[0]<x-.065||lo[1]>y||hi[1]<y-.003||lo[2]>z+.24||hi[2]<z+.15)continue
  for(let i=b.start;i<b.start+b.vertices;i++){
   const k=i*STRIDE
   if(surfaceID(v[k+ATTR.layer],v[k+ATTR.properties+2])!==aluminum)continue
   const w=k>>2,dy=y-p[w+1],dz=p[w+2]-z
   if(Math.abs(p[w]-x)>.065||dy<0||dy>.003||dz<.15||dz>.24)continue
   const ny=v[k+ATTR.normal+1]
   if(ny!==127&&ny!==0)continue
   const light=ny?face:edge
   for(let c=0;c<4;c++)light[c]+=corners[4*i+c]
   if(ny)top++
   else side++
  }
 }
 if(!top||!side)return
 for(let c=0;c<4;c++){face[c]/=255*top;edge[c]/=255*side}
 return {actor,roller:z+.095,face,edge}
}

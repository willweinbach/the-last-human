/** Keep the scarce specular slots for fixtures with a path into the
 * receiving cell. The CPU excludes only complete walls. Half-open leaves,
 * desks and partial shadows are resolved at the actual surface sample. */
import {roomAt,walls,type Vec} from '../../shared/site.ts'
import type {Light} from '../../shared/level.ts'
const partitions=walls.filter(w=>w.low&&w.high&&!w.gate)
const span=1.003

export function behindWall(p:Vec,l:Light){
 if(p[1]+span>3.36||l.p[1]>3.36)return false
 const radius=Math.hypot(...l.size)*.5+.006
 for(const wall of partitions){
  const i=wall.axis==='x'?0:2,j=2-i
  const a=l.p[i]-wall.fixed,b=p[i]-wall.fixed
  if(a*b>=0||Math.abs(b)<=span||Math.abs(a)<=radius)continue
  // Bound every possible intersection of the full emitting rectangle
  // with this two-metre cube. Include the shallowest ray on each side.
  const source=Math.abs(a),destination=Math.abs(b)
  const t0=(source-radius)/(source-radius+destination+span)
  const t1=(source+radius)/(source+radius+destination-span)
  const low=l.p[j]-radius,hi=l.p[j]+radius
  const u=p[j]-span-low,v=p[j]+span-hi
  if(low+u*(u<0?t1:t0)>wall.start&&hi+v*(v>0?t1:t0)<wall.end)return true
 }
 return false
}

export function fixtureCells(lamps:Light[],diffuseOnly:Uint8Array){
 const keys=new Uint16Array(24*4*25*12).fill(65535)
 let candidates=0,blocked=0,limited=0,crowded=0
 for(let j=0;j<keys.length/12;j++){
  const x=(j%24)*2-22,y=Math.floor(j/24)%4*2,z=Math.floor(j/96)*2-25
  const room=roomAt(x,z),p:Vec=[x,y,z]
  const scores=[]
  let count=0
  for(let i=0;i<lamps.length;i++){
   const l=lamps[i],X=x-l.p[0],Y=y-l.p[1],Z=z-l.p[2],l2=X*X+Y*Y+Z*Z
   if(l2>(l.range+2)**2||l.n[0]*X+l.n[1]*Y+l.n[2]*Z< -2)continue
   count++
   if(diffuseOnly[i])continue
   candidates++
   if(room!==l.room&&behindWall(p,l)){blocked++;continue}
   const reach=1-Math.max(0,Math.min(1,(Math.sqrt(l2)-1.735-.7*l.range)/(.3*l.range)))
   if(reach<=0)continue
   const power=l.watts*(room===l.room||!room?1:.14)
   scores.push({i,score:power*reach*reach*(3-2*reach)/(l2+.45)})
  }
  if(count>12)crowded++
  if(scores.length>12)limited++
  scores.sort((a,b)=>b.score-a.score)
  for(let k=0;k<Math.min(12,scores.length);k++)keys[j*12+k]=scores[k].i
 }
 return {keys,candidates,blocked,limited,crowded}
}


/** A blower cartridge viewed from its fixed guide-vane side. The 1280×720
 * sampling grid is the same one as register.ts. Angles are measured from
 * the broad glint on each rib of bladeMesh, in radians of blade pitch. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {TAU,Z,unit} from '../frame.ts'
import * as M from '../material.ts'
import {guide} from './hardware.ts'

const plates=[
 [[220,185,-1.80],[500,185,-2.09],[778,184,-1.77],[1054,187,-2.05]],
 [[222,545,-1.63],[501,545,-1.33],[781,546,-2.16],[1058,545,-1.87]]
]
const wall=M.surface('#303134',.453,.159,'grip')
const diffuser=M.surface('#393939',.543,.082,'toughCase')
const graphite=M.photograph('bladeMesh','#c8c7c4',.472,.094)
const rear=M.surface('#0d0e0f',.844,.021,'ventDust')

/** Coordinates in the manufactured plate, with the actual 19-inch
 * face dimensions supplied by the caller. The well is open at the
 * front. A dark textured baffle is seated five millimetres behind it. */
export function stator(b:Model,face:M.Paint,imgX:(u:number)=>number,imgY:(v:number)=>number,
 u:number,v:number,r:number,d:number,z:number,depth:number,index:number){
 const [cx,cy,roll]=plates[v>360?1:0][index]
 const x=imgX(cx),y=imgY(cy),dx=imgX(cx+1)-x,dy=y-imgY(cy+1)
 const full=z+depth
 b.box([imgX((u+r)/2),imgY((v+d)/2),z+depth*.5],[dx*(r-u),dy*(d-v),depth],guide,0,15)
 b.disc([x,y,z+.00014],Z,.03462,rear,28)
 const {s,style}=b.patchData(face),side=b.patchData(wall),guideRib=b.patchData(graphite)
 const point=(a:number,h:number,at:number):Vec=>b.frame.world([x+dx*a,y+dy*h,at])
 const count=32,start=s.vertices
 s.reserve(count*4,count*12)
 // Keep the corners of the flange exactly on the housing. Each quadrant
 // runs between the true corner bearings of this particular cartridge.
 const corners=[[r-cx,cy-v],[u-cx,cy-v],[u-cx,cy-d],[r-cx,cy-d]]
 const angles=corners.map(([a,h])=>(Math.atan2(h,a)+TAU)%TAU)
 angles.push(angles[0]+TAU)
 for(let i=0;i<count;i++){
  const k=i>>3,t=(i%8)/8
  const a=angles[k]+(angles[k+1]-angles[k])*t
  const A=Math.cos(a),B=Math.sin(a)
  const R=k%2===0?corners[k][1]/B:corners[k][0]/A
  const faceUV=(radius:number,normal:Vec)=>{
   s.put(point(A*radius,B*radius,full),normal,(cx+A*radius)/1280,(cy-B*radius)/720,style)
  }
  faceUV(R,b.frame.n)
  faceUV(92,b.frame.axis(unit([-.24*A,-.24*B,1])))
  const N=b.frame.axis(unit([-A,-B,.224]))
  const stamp=(radius:number,at:number,w:number)=>{
   s.put(point(A*radius,B*radius,at),N,.4+w*A,.55-w*B,side.style)
  }
  stamp(92,full,.15)
  stamp(89,z+.00018,.122)
  const j=start+i*4,k2=start+((i+1)%count)*4
  s.quad(j,k2,k2+1,j+1)
  s.quad(j+2,k2+2,k2+3,j+3)
 }
 // The fixed impeller guard has 23 swept dividers. Carry the measured
 // brightness field around the curved crown, with solid webs down to
 // the dust-loaded baffle. All vanes share the cabinet's single batch.
 const blades=23
 s.reserve(blades*12,blades*36)
 for(let k=0;k<blades;k++){
  const pivot=s.vertices
  for(const R of [48,69,90]){
   const phi=(k*TAU+roll+.098*(R-60))/blades
   for(const h of [-2,-1,1,2]){
    const root=Math.abs(h)===2,sign=Math.sign(h)
    const theta=phi+h*.037
    const A=Math.cos(theta),B=Math.sin(theta),q=root?.84:.42
    const n=b.frame.axis(unit([-B*q*sign,A*q*sign,root?.26:1]))
    const at=z+(root?.00018:depth-.00076)
    s.put(point(A*R,B*R,at),n,(cx+A*R)/1280,(cy-B*R)/720,guideRib.style)
   }
  }
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){
   const a=pivot+j*4+i
   s.quad(a,a+4,a+5,a+1)
  }
 }
 const hub=M.portion(face,(cx-47)/1280,(cy-47)/720,94/1280,94/720)
 b.cylinder([x,y,z+.0001],[x,y,full+.00036],.01972,diffuser,24,false,.01892)
 b.disc([x,y,full+.00036],Z,.01892,hub,24)
}

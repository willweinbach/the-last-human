import {props,readables,isNote,type Readable} from '../../shared/room-notes.ts'
import type {Vec} from '../../shared/site.ts'

// Every object has local axes across, up the label and away from the
// supporting surface. Bake these small static models once into one VBO.
export const recordStride=13
export type Piece={id:Readable;first:number;count:number}

const black=0x161d24, rubber=0x090d11, silver=0xa9adb0, paper=0xe8dbbf
const steel=.76

export function recordMesh(){
 const vertices:number[]=[],indices:number[]=[],pieces:Piece[]=[]
 for(const id of readables){
  const {p,yaw,flat,width:w,height:h,depth:d}=props[id]
  const first=indices.length
  const a=Math.sin(yaw),b=Math.cos(yaw)
  const rotate=(x:number,y:number,z:number):Vec=>flat?[b*x-a*y,z,-a*x-b*y]:[b*x+a*z,y,-a*x+b*z]
  function vertex(x:number,y:number,z:number,n:Vec,u:number,v:number,color:number,coat:number,map:number){
   const [X,Y,Z]=rotate(x,y,z)
   const i=vertices.length/recordStride
   vertices.push(p[0]+X,p[1]+Y,p[2]+Z,...rotate(...n),u,v,
    ((color>>16)/255)**2.2,(((color>>8)&255)/255)**2.2,((color&255)/255)**2.2,coat,map)
   return i
  }
  // Rounded extrusions with a chamfered lip. A positive map picks the
  // printed front face. Negative map values are soft contact shadows.
  function plate(x:number,y:number,z:number,width:number,height:number,depth:number,r:number,
   color:number,coat=0,map=0) {
   const W=width*.5,H=height*.5
   const bevel=Math.min(depth*.3,r*.48,.0016)
   const corners=r>.003&&Math.abs(W-r)<.0001&&Math.abs(H-r)<.0001?10:r>.003?4:r>.0009?2:1
   const face=vertex(x,y,z,[0,0,1],.5,.5,color,coat,map)
   const back=vertex(x,y,z-depth,[0,0,-1],.5,.5,color,coat,0)
   for(let j=0;j<4*(corners+1);j++){
    const i=Math.floor(j/(corners+1))
    const turn=(i+j%(corners+1)/corners)*Math.PI/2
    const nx=Math.cos(turn),ny=Math.sin(turn)
    const u=(i===0||i===3?W-r:r-W)+r*nx
    const v=(i===0||i===1?H-r:r-H)+r*ny
    const U=u-bevel*nx,V=v-bevel*ny
    const f=vertex(x+U,y+V,z,[0,0,1],U/width+.5,.5-V/height,color,coat,map)
    vertex(x+U,y+V,z,[nx*.38,ny*.38,.925],0,0,color,coat,0)
    vertex(x+u,y+v,z-bevel,[nx,ny,.12],0,0,color,coat,0)
    vertex(x+u,y+v,z-depth,[nx,ny,0],0,0,color,coat,0)
    vertex(x+u,y+v,z-depth,[0,0,-1],0,0,color,coat,0)
    const k=j<4*(corners+1)-1?f+5:face+2
    indices.push(face,f,k,back,k+4,f+4)
    if(depth)indices.push(f+1,f+2,k+2,f+1,k+2,k+1,f+2,f+3,k+3,f+2,k+3,k+2)
   }
  }
  function screw(x:number,y:number,z:number){
   plate(x,y,z,.006,.006,.0016,.003,silver,steel)
   plate(x,y,z+.00024,.004,.001,.0004,.0003,rubber)
  }
  if(flat){
   plate(0,0,-d+.00023,w+.042,h+.042,0,.013,0,0,-1)
  }else if(!isNote(id)){
   // Fold the steel clip around the return cart's 45 mm rubber grip.
   for(const side of [-1,1]){
    const x=side*.032
    plate(x,h/2+.028,-d,.011,.009,.061,.002,silver,steel)
    plate(x,h/2+.012,-d-.053,.011,.035,.008,.002,silver,steel)
    plate(x,h/2+.004,.006,.011,.05,d+.008,.002,silver,steel)
   }
   plate(0,h/2-.021,.009,.105,.024,.011,.004,silver,steel)
   plate(0,h/2-.028,.011,.088,.012,.004,.003,black)
   for(const side of [-1,1])screw(side*.038,h/2-.018,.011)
  }
  if(isNote(id)){
   // Pin a sheet of cream stock to the panel. The two rubber caps
   // stand proud of the printed face and catch the corridor lighting.
   // Keep the paper and its backing thin. A bent hanger and small
   // rubber buffers span the recesses around vents and rack handles.
   const thick=Math.min(.004,d)
   plate(0,0,-.001,w+.008,h+.008,thick-.001,.002,black,.24)
   if(d>thick){
    for(const s of [-1,1]){
     plate(s*.122,-h*.39,-thick,.023,.021,d-thick+.0007,.004,rubber)
     plate(s*.048,h/2-.007,-thick,.016,.019,d-thick+.0007,.002,silver,steel)
    }
   }
   plate(0,h/2-.006,.002,.119,.021,.006,.003,silver,steel)
   plate(0,h/2-.014,.0033,.109,.006,.002,.001,rubber)
   plate(0,0,0,w,h,.001,.001,paper,0,1)
   for(const side of [-1,1]){
    const x=side*(w/2-.017),y=h/2-.014
    plate(x,y,.002,.014,.014,.002,.007,silver,steel)
    plate(x,y,.006,.009,.009,.005,.0045,0xa43021,.34)
   }
  }else if(id==='call'){
   // Die-cast recorder, split housing, separate keys and a record jewel.
   plate(0,0,-.002,w,h,d-.002,.012,black,.45)
   plate(0,0,-.016,w+.001,h+.001,.003,.012,silver,steel)
   plate(0,0,0,w-.007,h-.007,.004,.009,0x353f45,.4)
   plate(0,0,.0004,w-.016,h-.018,.0008,.005,black,.3,1)
   for(const side of [-1,1]){
    for(const end of [-1,1])screw(.051*side,.093*end,.0017)
    plate(.033*side,-.012,.004,.019,.031,.004,.003,rubber)
    plate(.033*side,-.012,.0055,.01,.0024,.002,.001,silver,steel)
    if(side===1)plate(.033,-.012,.0059,.0024,.01,.002,.001,silver,steel)
   }
   plate(0,-.012,.005,.036,.036,.005,.018,silver,steel)
   plate(0,-.012,.007,.03,.03,.003,.015,rubber)
   plate(0,-.012,.008,.019,.019,.002,.0095,0xff1420,2.2)
   plate(.043,.089,.003,.009,.009,.003,.0045,0xff911a,5.2)
   // Knurled gain wheel in the upper right return of the housing.
   plate(.024,.102,-.006,.024,.024,.011,.012,silver,steel)
   plate(.024,.102,-.0048,.019,.019,.003,.0095,rubber)
   for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24
    plate(.024+.0116*Math.cos(a),.102+.0116*Math.sin(a),-.006,.0016,.0016,.01,.0008,black,.34)
   }
   plate(.024,.107,-.0037,.0016,.007,.002,.0006,silver,steel)
   for(let i=0;i<5;i++)plate(-.059,.026-i*.009,-.008,.005,.005,.013,.001,black,.5)
  }else if(id==='order'){
   plate(-.002,-.002,-.002,w,h,d-.002,.001,0xcabc9b)
   plate(.001,.001,-.001,w,h,.001,.001,paper)
   plate(0,0,0,w,h,.001,.001,paper,0,1)
   // A bent wire paperclip, catching the edge of a folded stack.
   for(const x of [.082,.096])plate(x,.117,.0016,.0017,.043,.0017,.0008,silver,steel)
   for(const y of [.096,.138])plate(.089,y,.0016,.014,.0017,.0017,.0008,silver,steel)
  }else if(id==='routes'){
   plate(0,0,0,w,h,d,.009,0xe79e22,.1,1)
   plate(.017,.045,.0006,.035,.01,.001,.005,rubber,.4)
   plate(.017,.047,.0008,.03,.004,.001,.002,silver,steel)
  }else if(id==='consent'){
   plate(0,0,0,w,h,d,.012,black,.27)
   plate(0,-.004,.001,w-.021,h-.036,.001,.003,paper)
   plate(0,-.002,.002,w-.026,h-.03,.001,.002,paper,0,1)
  }else{
   // A removable cartridge with a latched back, cooling ribs and a
   // recessed gold edge connector under the printed identification.
   plate(0,0,-.002,w,h,d-.002,.009,black,.45)
   plate(0,0,0,w-.006,h-.007,.004,.007,0x44535e,.57)
   plate(0,-.006,.001,w-.031,h-.103,.001,.003,rubber,.2,1)
   plate(0,-.069,.003,w-.018,.006,.003,.002,0x4cfbff,2.4)
   plate(0,-.085,.002,w-.03,.018,.002,.002,rubber)
   for(let i=-7;i<=7;i++)plate(i*.007,-.086,.003,.004,.013,.001,.001,0xedbe54,.64)
   for(const side of [-1,1]){
    for(let i=0;i<9;i++)plate(.062*side,.037-i*.011,.002,.007,.003,.003,.001,rubber)
    screw(.059*side,-.093,.0016)
   }
  }
  pieces.push({id,first,count:indices.length-first})
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),pieces}
}

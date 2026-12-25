/** Rack loom construction. A patch has a real pin position, captive boot,
 * bend radius, service slack and a destination in the vertical wire manager. */
import type {Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import {X,Y,Z,O,TAU,deg,bezier,fillet} from './frame.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {powerStack,elevated} from './carriers.ts'
export const cable=(s:string)=>M.surface(s,.493,.012,'lead')
export const cords=[cable('#235992'),cable('#1c3b65'),cable('#3778b7'),cable('#ce9c24'),cable('#33333a'),cable('#1c1b1d'),cable('#b5b8b4'),cable('#9f302c'),cable('#238c85'),cable('#d6923b'),cable('#74628b')]
const jacket=cords.map(m=>M.surface(m.color,.5,.08,'abs'))
const switchPanel=M.area('switches','#e7e2de',.417,.308)
const sheath=M.surface('#252627',.59,.16,'grip')
const hatch=M.surface('#303237',.45,.43,'iron')
const optic=M.surface('#135ea1',.42,.05,'abs')
const glass=M.surface('#8f9b9d',.202,.228,'plexi')
const plate=M.surface('#36383b',.47,.45,'varnish')
const busy=M.bright('#80fdb6',2.87,'blink'),slow=M.bright('#f7ad53',2.2,'chase')
type Rand=()=>number
export function link(b:Model,p:Vec,target:Vec,shade:number,rnd:Rand,r=.00354,d=.09,boot=0,tag=false){
 const [x,y,z]=p,[tx,ty,tz]=target
 const a:Vec=[x,y,z+.032]
 const head=boot===0?glass:boot===1?optic:M.abs
 const length=d+.05*Math.abs(x-tx)
 const slack=(.013+.15*Math.abs(tx-x))*(.69+.62*rnd())
 const j=boot===2?.019:boot===1?.0096:.012
 b.box([x,y,z+.006],[j,j*.822,.014],head,0,31)
 b.box([x,y,z+.016],[j*.905,j*.77,.008],jacket[shade],0,31)
 b.cylinder([x,y,z+.019],a,r*1.34,jacket[shade],6,false,r*1.13)
 if(boot===0&&rnd()<.68)b.box([x,y+.005,z+.011],[.004,.0015,.013],glass)
 if(tag)b.cylinder([x,y,z+.023],[x,y,z+.031],r*1.51,M.labelWhite,6,false)
 const bend=bezier(a,[x,y,z+length],[tx,Math.min(ty,y)-slack*.83,tz+length*.91],target,8)
 b.cable(bend,r,cords[shade],5)
}
export function vertical(b:Model,side:number,colors:number[],start=.177,end=2.184) {
 const x=side*.261
 for(let i=0;i<colors.length;i++){
  const z=.066+(i%3)*.012
  const u=x+side*(Math.floor(i/3)-.84)*.012
  const long:Vec[]=[]
  for(let j=0;j<=10;j++){
   const t=j/10
   long.push([u+.0031*Math.sin(5.83*t+4*i)+.006*Math.sin(t*17),start+t*(end-start),z+.007*(j%2)])
  }
  b.cable(long,.0067,cords[colors[i]],6)
 }
 for(let j=0;j<6;j++){
  const y=start+(end-start)*(.109+j*.164)
  b.box([x,y,.104],[.064,.023,.008],M.loomTape)
  for(const k of [-1,1])b.box([x+.032*k,y,.065],[.006,.022,.083],M.loomTape)
  b.box([x+side*.019,y,.111],[.011,.018,.007],hatch)
 }
}
export function switches(b:Model,rnd:Rand,n:number,style:'switch'|'fiber'|'patch'){
 const glass=style==='fiber',patch=style==='patch'
 const palette=glass?[3,3,8,8,9,3,8,6,2]:patch?[5,4,5,5,5,5,4,4,3]:[1,0,2,4,2,2,6,0,0]
 for(const side of [-1,1])vertical(b,side,palette)
 for(let i=0;i<4;i++){
  const y=.425+i*.4975
  if(i===0&&!patch&&n%3===0){powerStack(b,y);continue}
  const channel=glass||!patch&&i===1&&n%2===1
  const material=channel?M.fiberShelf:patch?M.ports:switchPanel
  const layers=channel?8:10
  const pitch=.488/layers
  for(let j=0;j<layers;j++){
   const t=y+.244-(j+.5)*pitch
   const a=channel?j*.125:j*.1
   elevated(b,[0,t,.024],.48,pitch-.0016,.016,hatch,M.portion(material,0,a,1,1/layers))
   if(!patch&&!channel){
    b.face([.2044,t+.0104,.0251],.0036,.0036,M.pilot)
    if(rnd()<.64)b.face([.2044,t+.0029,.025],.0036,.0036,busy)
   }
   b.near(6.5,()=>{
    for(const x of [-.231,.232])K.bolt(b,[x,t+(channel?-.003:-.014),.024],.00339,M.ferrule)
   })
  }
  b.box([0,y-.248,.034],[.498,.009,.033],plate,.002)
  // Patches remain in adjacent groups, with empty ports and blank runs between them.
  b.near(10.5,()=>{
   for(const side of [-1,1]){
    const times=channel?2+(n+i)%2:patch?3:2
    for(let k=0;k<times;k++){
     const row=Math.min(layers-1,Math.floor((k+.25+rnd()*.5)*layers/times))
     const t=y+.244-(row+.5)*pitch
     const l=palette[Math.floor(rnd()*palette.length)]
     const count=2+Math.floor(3*rnd())
     const first=Math.floor(rnd()*(11-count))+(side===1?12:0)
     for(let a=0;a<count;a++){
      const index=side===-1?first+a:first+count-a-1
      const x=channel?((69+39.37*index)/1024-.5)*.48:patch?
       (side===-1?-.166+Math.min(1,a)*.0774:.137+.0165*a):((203+31.07*index)/1024-.5)*.48
      const dy=channel?-.0057:patch?0:row%2?.0083:-.0062
      if(patch&&side<0&&a>1)break
      const back=patch&&side<0
      const dest:Vec=[side*(.248+.008*rnd()),t+(row%3-.68)*.0985-.008*a,.07+.006*a]
      const shade=back?5:a===2&&row%3===2?3:l
      link(b,[x,t+dy,.025],dest,shade,rnd,back?.005:channel?.00282:.00342,.084+.011*a+.017*rnd(),back?2:channel?1:0,a===0)
      if(!channel&&!back)b.face([x+.0055,t+dy+.0054,.028],.0027,.002,rnd()<.18?slow:busy)
     }
    }
   }
   // Long patch between shelves with a pronounced slack loop.
   if(i>0&&i<3&&n%2===0&&!patch){
    const x=.149,z=.027,u=y+.211,v=y-.21
    b.box([x,u,.037],[.012,.012,.023],jacket[3])
    b.box([x-.078,v,.037],[.012,.012,.023],jacket[3])
    const a=bezier([x,u,.045],[x,u,.246],[.032,v-.138,.229],[-.067,v-.139,.177],14)
    const d=bezier(a.at(-1)!,[-.18,v-.138,.104],[x-.078,v,.145],[x-.078,v,.045],12)
    b.cable([...a,...d.slice(1)],.0037,cords[3],6)
   }
  })
 }
}
export function rise(b:Model,seed:number,w:number,title:string,kind:string,H:number,rnd:Rand){
 const punch=M.surface('#22252a',.37,.57,'mesh')
 const heavy=kind==='liquid'||kind==='gpu'
 b.box([0,H-.012,0],[w-.127,.058,.904],punch,.005)
 const p=title.charCodeAt(0)+seed
 const total=5+(p%5)
 const group=Math.ceil(total/2)
 const palette=kind==='fiber'?[3,9,8,3,4,3]:heavy?[4,5,4,3,0,4]:[4,5,0,1,2,3]
 for(let j=0;j<total;j++){
  const col=palette[(p+j)%palette.length]
  const x=(j%group-(group-1)*.5)*.061,z=j>=group?-.114:.091
  const height=.46+.23*rnd()
  const fin:Vec=[x*.51+.08*Math.sin(p),3.047,(j>=group?-.098:.105)+.065*Math.sin(p*.17)]
  const r=(j<2&&heavy?.021:.011)+.003*rnd()
  const a:Vec=[x,H+.031,z]
  b.cylinder([x,H+.014,z],[x,H+.038,z],r+.007,M.ferrule,8,false)
  b.cylinder([x,H+.037,z],[x,H+.058,z],r+.004,M.rubber,8,false)
  // Each cable enters a cable gland. Stagger the shoulders to prevent identical silhouettes.
  const arm=(j%group<2?-1:1)*.067+.026*(rnd()-.5)
  const pts=bezier(a,[x,H+height*.74,z],[fin[0]+arm,H+height+.09,z+.039],fin,9)
  b.cable(pts,r,cords[col],6)
  if(j%4===0)b.cylinder(pts[1],pts[2],r+.00118,j===0?M.labelWhite:M.loomTape,7,false)
 }
 if(seed%4===1){
  const z=.29,side=p%3===0?1:-1
  const a:Vec=[-.128,H+.03,z],f:Vec=[.107,H+.031,z+.067]
  const c=bezier(a,[-.127,H+.402,z+side*.118],[.209,H+.307,z+.07],f,16)
  b.cable(c,.0062,cords[3],6)
 }
}

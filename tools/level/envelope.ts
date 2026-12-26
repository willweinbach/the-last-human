import {airflow,pressurePanel} from './access-floor.ts'
import {core,slidingGate} from './access.ts'
import {facade} from './fenestration/windows.ts'
import {partition} from './partition.ts'
import {gates,locations,rooms,seeded,walls,agents,agentAt,type Wall,type Room,type Vec,type GateID,type Gate} from '../../shared/site.ts'
import {type Circuit} from '../../shared/level.ts'
import { X,Y,Z,nX,nY,nZ,O,TAU,deg,add,offset,vFixed } from './frame.ts'
import {Model} from './geometry.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
export const deck:Record<Room,number>={spine:4.65,ops:4.15,plant:4.85,archive:3.76,staff:3.43,lobby:4.4,compute:4.65}
const pitch=1.2
const darkFloor=M.surface('#79838a',.28,.13,'epoxy',.55)
const ceiling=M.surface('#bdc1c0',.88,.13,'ceiling')
const aluminumTile=M.surface('#c3c5c3',.35,.16,'pebble')
const wallSkin:Record<Room,M.Paint>={spine:M.service,ops:M.paint,plant:M.concrete,archive:M.bluePaint,staff:M.paint,lobby:M.concrete,compute:M.service}
const floorSkin:Record<Room,M.Paint>={spine:M.surface('#eceff2',.282,.071,'groundSlate'),ops:M.esd,plant:M.epoxy,archive:darkFloor,staff:M.esd,lobby:M.epoxy,compute:aluminumTile}
const skirtHeight=.108
const dash=M.surface('#643345',.38,.22,'enamel')
const guide=M.surface('#8c9ba0',.45,.08,'vinyl')
const stair=M.surface('#dee6e6',.4,.59,'diamond')
const chrome=M.surface('#a1b6c7',.31,.89,'chrome')
export function skin(b:Model){
 for(const r of locations){
  b.room=r
  b.part('floor',()=>floor(b,r))
  b.part('ceiling',()=>roof(b,r))
 }
 for(const w of walls)wall(b,w)
}
function floor(b:Model,r:Room){
 const [x,z,X2,Z2]=rooms[r].bounds
 const w=X2-x,h=Z2-z,cx=x+w/2,cz=z+h/2
 const rand=seeded(44+Number(rooms[r].number))
 const m=floorSkin[r]
 const side=r==='lobby'||r==='plant'?3.6:r==='staff'||r==='ops'?1.2:.6
 const nx=Math.round(w/side),nz=Math.round(h/side)
 const a=w/nx,d=h/nz
 // Retain actual gasket depth. On cast floors the expansion cuts are much narrower.
 b.bake(0,()=>b.top([cx,r==='spine'?-.043:-.011,cz],w+.004,h+.004,M.rubber))
 const gap=side>.9?.004:.0027
 const row=[-1,1]
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const u=x+a*(.5+i),v=z+d*(.5+j)
  if(r==='spine'&&pressurePanel(i,j)){
   b.part('airflow '+j,()=>b.bake(0,()=>airflow(b,u,v,j)))
   continue
  }
  const color=parseInt(m.color.slice(1),16)
  const nu=rand(),off=Math.floor((nu-.5)*6)
  const tone=M.tint(m,'#'+(color+off*0x10101).toString(16).padStart(6,'0'))
  tone.rough+=(rand()-.4)*.049; tone.tile=gap
  if(r==='spine'){
   // Sample an actual 597 mm from a 2200 by 1238 mm HPL sheet. Stagger the
   // cuts and turn alternate panels rather than repeating one square photograph.
   const cw=(a-gap)/2.2,ch=(d-gap)/1.2375,flip=rand()>.52
   const U=.004+rand()*(.992-cw),V=.004+rand()*(.992-ch)
   tone.uv=flip?[U+cw,V+ch,-cw,-ch]:[U,V,cw,ch]
   b.bake(0,()=>b.box([u,-.021,v],[a-gap,.04,d-gap],M.iron,0,51))
  }
  b.bake(r==='spine'?1.37:1,()=>{
   b.box([u,-.021,v],[a-gap,.042,d-gap],tone,0,4)
  })
  if((r==='spine'||r==='compute')&&i%4===0&&j%5===0)b.near(5,()=>{
   for(const dx of row)for(const dz of row){
    b.disc([u+dx*(a/2-.017),.00035,v+dz*(d/2-.017)],Y,.0046,M.darkSteel,6)
   }
  })
 }
 if(r==='spine'){
  for(const i of row){
   for(const dz of [-1,1]){
    const z0=dz*3.2
    b.top([i*1.251,.001,z0],.032,3.56,K.line)
    b.top([i*1.251,.001,dz*10.5],.032,4.99,K.line)
   }
   b.top([i*1.251,.001,0],.032,2.82,K.line)
  }
  for(const z0 of [-6.6,6.6])for(const i of row){
   b.top([i*2.121,.001,z0-1.13],1.735,.035,K.line)
   b.top([i*2.121,.001,z0+1.13],1.735,.035,K.line)
  }
 }
 if(r==='plant'||r==='archive'){
  for(let sign of row){
   const mid=sign*1.28+(r==='plant'?6.6:-6.6)
   b.top([cx,.002,mid],w-.58,.04,r==='plant'?K.line:guide)
  }
 }
}
function roof(b:Model,r:Room){
 const [x,z,X2,Z2]=rooms[r].bounds,w=X2-x,h=Z2-z,cx=x+w/2,cz=z+h/2,H=deck[r]
 const drop=r==='staff'||r==='archive'||r==='ops'
 const mat=drop?ceiling:r==='lobby'?M.concrete:M.graphite
 b.bake(.46,()=>b.plane([cx,H,cz],[w,0,0],[0,0,h],mat))
 const sx=drop?.6:1.2,sz=1.2
 if(drop){
  for(let j=z+.6;j<Z2-.1;j+=sz)b.box([cx,H-.009,j],[w,.016,.023],M.patina)
  for(let i=x+.6;i<X2-.1;i+=sx)b.box([i,H-.012,cz],[.022,.013,h],M.satin)
  for(let j=z+2.4;j<Z2-.4;j+=4.8)for(let u=x+1.5;u<X2-.2;u+=4.8){
   b.at([u,H-.031,j+.6],0,()=>K.grille(b,O,.51,.49),Math.PI/2)
  }
 }else{
  const across=r==='spine'
  const dist=across?h:w,other=across?w:h
  const count=Math.ceil(dist/3.66),inc=dist/count
  b.at([cx,H,cz],across?0:Math.PI/2,()=>{
   b.bake(.52,()=>{
    for(let j=0;j<count;j++){
     const v=-dist/2+inc*(.52+j)
     b.box([0,-.11,v],[other,.22,.045],M.darkSteel)
     for(const yy of [-.012,-.217])b.box([0,yy,v],[other,.035,.164],M.patina,.003)
     for(let a=-other/2+.36;a<other/2;a+=2.4)b.box([a,-.104,v],[.012,.195,.143],M.zinc)
    }
   })
   for(let u=-other/2+.19;u<other/2;u+=.38)b.box([u,-.025,0],[.115,.05,dist],K.graphite)
  })
 }
}
function wall(b:Model,w:Wall){
 const mid=(w.start+w.end)/2,width=w.end-w.start
 const center:Vec=w.axis==='x'?[w.fixed,0,mid]:[mid,0,w.fixed]
 const a=w.axis==='x'?Math.PI/2:0
 const H=Math.max(w.low?deck[w.low]:0,w.high?deck[w.high]:0)
 const any=(w.low??w.high)!
 b.room=any
 b.at(center,a,()=>{
  if(w.gate){
   gate(b,w.gate,H);return
  }
  const exposed=!(w.high&&w.low)
  const glazed=exposed&&(any==='lobby'&&w.axis==='z'||any==='ops'&&w.axis==='z'||any==='staff'&&w.axis==='x'||any==='plant'&&w.axis==='x')
  if(glazed){
   b.at(O,w.high?0:Math.PI,()=>windows(b,any,width,H))
   return
  }
  b.part('wall',()=>{
   b.bake(0,()=>core(b,w,H))
   for(const hand of [1,-1]){
    const side=hand>0?w.high:w.low
    if(!side)continue
    b.room=side
    b.at(O,hand>0?0:Math.PI,()=>{
     wallPanels(b,side,width,deck[side])
    })
   }
  })
 })
}
function wallPanels(b:Model,r:Room,width:number,h:number) {
 const metal=r==='archive'||r==='compute'||r==='spine'
 if(metal){partition(b,r,width,h);return}
 const mat=wallSkin[r]
 const pitch=3.6,count=Math.max(1,Math.round(width/pitch)),w=width/count
 const lower=r==='plant'
 const part=lower?1.13:.58
 for(let j=0;j<count;j++){
  const x=w*(.5+j)-width/2
  b.face([x,(h+part)/2,.1003],w-.004,h-part-.004,mat)
  b.face([x,part/2,.1004],w-.004,part-.002,r==='plant'?M.blueWall:r==='lobby'?M.wood:mat)
 }
 b.box([0,skirtHeight*.5,.108],[width,skirtHeight,.026],M.ebony)
 b.box([0,skirtHeight+.007,.11],[width,.015,.03],M.patina)
 if(r==='plant'){
  b.box([0,1.117,.112],[width,.043,.038],M.darkSteel,.005)
  b.box([0,1.124,.134],[width,.022,.014],M.surface(K.zoneTone(r),.42,.04,'vinyl'))
  b.box([0,h-.074,.139],[width,.148,.096],M.graphite)
 }
 if(width>4.1){
  b.near(9,()=>{
   for(let x=-width/2+1.5;x<width/2-.66;x+=3.6)K.outlet(b,[x,.36,.115])
  })
 }
 if(r!=='lobby'&&width>2.5)for(let x=-width/2+.26;x<width/2;x+=4.8){
  b.box([x,h/2,.126],[.096,h,.063],M.satin,.004)
  b.box([x,h/2,.157],[.076,h,.01],M.service)
 }
}
function windows(b:Model,r:Room,w:number,h:number){
 facade(b,r,w,h,wallSkin[r])
}
function gate(b:Model,id:GateID,H:number){
 slidingGate(b,id,H,deck,wallSkin)
}

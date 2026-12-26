import {Vector2} from 'three'
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {X,Y,Z,nX,bezier,TAU} from '../frame.ts'
import * as M from '../material.ts'
import {fabric} from '../humans/shape.ts'
import {pressed,wall} from './press.ts'
import {press,circle,round} from '../formed.ts'
import {bed,edge,cast,nickel,rubber,resin,soot,fastener,sides,lower,deck,bench} from './stock.ts'

const tread=M.surface('#27292d',.65,.021,'grip',14.5)
const tyre=M.photograph('repairGrip','#b0afb1',.691,.024)
const plate=M.surface('#b8bbbd',.46,.517,'zinc',7.73)
const hub=M.surface('#798286',.431,.122,'abs',8.5)
const iron=M.surface('#464e56',.474,.651,'iron')
const ground=M.surface('#4b6c43',.59,.04,'lead')
const sleeve=M.surface('#d3ad32',.566,.033,'conduit')
const worn=M.photograph('repairGrip','#dedde0',.51,.022)
const coating=M.photograph('repairSkin','#edefef',.463,.132)
const floor=M.photograph('repairFloor','#eeeef2',.536,.11)
const rail=M.surface('#b3b5b6',.429,.21,'enamel',5.61)

/** Pressed-steel swivel fork. The cheeks flare into the shoulder above
 * the wheel. The offset hub, pedal pivot and foot share one side profile. */
function fork(b:Model,s:number,brake:boolean){
 const shape=[[-.019,.1295],[.027,.1295],[.032,.1235],[.0546,.0679]]
 for(let i=1;i<12;i++){
  const a=.355-i*.262
  shape.push([.04+.01555*Math.cos(a),.0625+.01555*Math.sin(a)])
 }
 shape.push([-.016,.109],[-.019,.117])
 b.at([0,0,0],s*TAU/4,()=>{
  for(const k of sides){
   const path=shape.map(([z,y])=>new Vector2(-z*s*k,y))
   const holes=[circle(-.04*s*k,.0625,.00648,12)]
   if(brake)holes.push(circle(-.001*s*k,.119,.00462,14))
   const depth=k===1?.02165:-.01865
   b.at([0,0,0],k>0?0:Math.PI,()=>press(b,path,holes,depth,.0015,plate,cast,.00056,.00027))
  }
  // Shallow drawn stiffener along the centre line of the stamped cheek.
  b.at([-.0235*s,.102,.0229],0,()=>pressed(b,[0,0,0],.008,.039,.00125,.0037,edge,cast,.00061,3),0,-.512*s)
 })
}

function pedal(b:Model){
 const iron=M.surface('#545b60',.5,.478,'iron')
 b.cylinder([-.0223,.119,.001],[.0223,.119,.001],.0043,nickel,14)
 for(const s of sides)b.disc([s*.02237,.119,.001],[s,0,0],.0027,iron,8)
 b.at([0,.119,.001],0,()=>{
  // The pressed tongue narrows toward the pivot.
  b.at([0,.00185,0],0,()=>{
   const path=round(0,.033,.024,.074,.004)
   for(const p of path)p.x*=.69+Math.max(p.y,0)*8
   for(const s of sides)b.at([0,0,0],s>0?0:Math.PI,()=>{
    press(b,path,[round(0,.0203,.008,.014,.0037,2)],s>0?0:.0037,.00185,iron,cast,.00048,.00029)
   })
  },-TAU/4)
  b.at([0,.00535,-.054],0,()=>{
   pressed(b,[0,0,0],.041,.035,.0035,.0048,tread,rubber,.0013,3)
   for(let i=0;i<6;i++)pressed(b,[0,-.013+i*.0052,.00099],.033,.00189,.00099,.00077,resin,resin,.00036,2)
  },-TAU/4)
 },-.25)
 // At the stop the underside of the shoe is tangent to the tread.
 const a=-.56,c=Math.cos(a),d=Math.sin(a)
 b.at([0,.0625+.0637*c,.04+.0637*d],0,()=>{
  b.box([0,0,0],[.019,.0024,.0116],iron,.00039)
 },a)
}

function swivel(b:Model,brake:boolean){
 // 57 mm plated top plate, double race and kingpin.
 b.lathe([0,.1335,0],[0,.158,0],[
  [0,.024],[.073,.0268],[.168,.0268],[.212,.0246],[.33,.0246],[.377,.0241],
  [.69,.0241],[.788,.0278],[.864,.0285],[.962,.0285],[1,.0276]
 ],cast,22)
 b.cylinder([0,.143,0],[0,.1461,0],.02435,iron,22,false)
 b.cylinder([0,.158,0],[0,.176,0],.006,nickel,12,false)
 b.at([0,.1335,.009],0,()=>pressed(b,[0,0,0],.0433,.061,.004,.0037,cast,edge,.00089,3,cast),-TAU/4)
 const cy=.0625,z=.04
 const end=(x:number):Vec=>[x,cy,z]
 // Uniform cover over the entire tire. Its wall runs along the actual
 // profile length, including radial faces where axial depth is constant.
 const sections=[
  [-.0125,.0435],[-.0125,.047],[-.01218,.049],[-.01241,.051],[-.0125,.057],
  [-.01172,.0595],[-.00958,.0616],[-.00615,.0625],[.00615,.0625],[.00958,.0616],
  [.01172,.0595],[.0125,.057],[.01241,.051],[.01218,.049],[.0125,.047],[.0125,.0435]
 ]
 fabric(b,44,sections.length-1,(u,v)=>{
  const [x,r]=sections[Math.round(v*(sections.length-1))]
  return [x,cy+r*Math.cos(u*TAU),z+r*Math.sin(u*TAU)]
 },M.portion(tyre,brake?.006:.994,.347,brake?.988:-.988,.282),true)
 b.lathe(end(-.0144),end(.0144),[[0,.039],[.026,.0422],[.06598,.0435],[.93402,.0435],[.974,.0422],[1,.039]],hub,44)
 for(const s of sides){
  const ax=s>0?X:nX
  b.disc(end(.0145*s),ax,.037,iron,24)
  b.lathe(end(.01455*s),end(.0159*s),[[0,.022],[.51,.021],[1,.0177]],hub,16)
  b.cylinder(end(.0159*s),end(.01865*s),.0122,nickel,14,false)
  b.cylinder(end(.01865*s),end(.02165*s),.006,nickel,12,false)
  fork(b,s,brake)
  fastener(b,end(.02165*s),ax,.00923)
 }
 if(brake)pedal(b)
}

function shelf(b:Model,y:number){
 // Separate inclined shoulders, crown and turned-under flanges reproduce
 // a 28 mm deep folded steel tray. Each lip meets a 14 mm radius corner.
 b.at([0,y,0],0,()=>{
  b.bake(y===lower?2.44:1,()=>pressed(b,[0,0,0],.8,.53,.0028,.014,y===lower?floor:coating,bed,.00127,5,rail))
  wall(b,[[-.028,.779,.509,.0035],[-.028,.796,.526,.012],[-.0274,.7989,.5289,.01345],[-.026,.80,.53,.014]],edge,5)
  wall(b,[[-.026,.7956,.5256,.0118],[-.0028,.7956,.5256,.0118]],bed,5,true)
 },-TAU/4)
 for(const s of sides){
  const start=s===-1?.002:.07
  const width=s===-1?.969:.93
  b.plane([0,y-.0144,.265*s],[s*.772,0,0],[0,.0232,0],M.portion(coating,start,y===lower?.916:.931,width,.061))
  b.plane([s*.4,y-.0144,0],[0,0,-s*.502],[0,.0232,0],M.portion(coating,.101,.894,.873,.078))
  for(const t of sides){
   fabric(b,5,1,(u,v):Vec=>{
    const a=(s*t===1?u:1-u)*TAU/4
    return [s*(.386+.014*Math.cos(a)),y-.0028-v*.0232,t*(.251+.014*Math.sin(a))]
   },M.portion(coating,t>0?.246:.795,.928,.041,.068))
  }
  for(const t of sides){
   b.box([.4007*s,y-.015,.234*t],[.0042,.026,.038],cast,.0012)
   const x=.416*s,v=.234*t
   // Split collet with bright top and bottom shoulders and a clamp seam.
   b.lathe([x,y-.033,v],[x,y+.002,v],[[0,.014],[.052,.0164],[.11,.0164],[.12,.01574],[.91,.01574],[.92,.0164],[.97,.0164],[1,.0148]],edge,18)
   b.cylinder([x,y-.02821,v],[x,y-.00163,v],.0173,bed,18,false)
   b.box([x,y-.015,v+t*.01716],[.0022,.0265,.0013],resin,.00058)
   fastener(b,[x+.0173*s,y-.015,v],s===1?X:nX,.0068)
  }
  // Beaded reinforcement beneath the thin top, with a gap under the lip.
  b.box([0,y-.0125,.156*s],[.791,.0194,.022],bed,.0007)
 }
}
function mat(b:Model){
 // Two layers of rubber, 1.52 mm nominal, snaps crimped through both.
 const blue=M.surface('#568495',.596,.012,'rubberBoot')
 b.at([0,bench,0],0,()=>{
  pressed(b,[0,0,-.00072],.7858,.5072,.00088,.0118,rubber,rubber,.00016,6)
  b.bake(6,()=>pressed(b,[0,0,0],.78572,.5071,.00072,.01176,M.photograph('repairBlue','#f5f9fd',.523,.018),blue,.00022,6))
 },-TAU/4)
 for(const s of sides){
  const x=.374*s,z=-.234
  b.cylinder([x,bench,z],[x,bench+.0016,z],.0069,nickel,16)
  b.cylinder([x,bench+.0016,z],[x,bench+.0039,z],.005,cast,14,false)
  b.disc([x,bench+.004,z],Y,.005,edge,14)
  b.disc([x,bench+.0041,z],Y,.0034,soot,14)
 }
 // Snap to a ring lug bonded to the upright. Ground path continues through
 // the conductive casters. The second snap is deliberately vacant.
 const x=-.374,z=-.234
 b.cylinder([x,bench+.0017,z],[x,bench+.014,z],.0102,rubber,18)
 b.disc([x,bench+.0141,z],Y,.0047,cast,14)
 b.cylinder([x,bench+.008,z+.007],[x,bench+.008,z+.025],.0045,resin,12,true,.0027)
 const start:Vec=[x,bench+.008,z+.025],turn:Vec=[-.406,.896,-.159],lug:Vec=[-.416,.826,-.215]
 b.cable([...bezier(start,[-.374,.899,-.178],[-.381,.893,-.148],turn,9),...bezier(turn,[-.445,.893,-.167],[-.416,.808,-.185],lug,11).slice(1)],.00146,ground,7)
 b.cylinder(lug,[-.416,.826,-.204],.00247,sleeve,9)
 b.cylinder([-.416,.826,-.2215],lug,.0036,nickel,10)
 fastener(b,[-.416,.826,-.215],Z,.0045)
}
export function trolley(b:Model){
 for(const s of sides){
  const x=s*.416
  const y0=.167,y1=.9535,R=.054,r=.0125
  const leg=(t:number)=>fabric(b,7,20,(u,v)=>{
   const a=v*TAU
   return [x+r*t*Math.sin(a),y0+u*(y1-y0),.234*t+r*Math.cos(a)]
  },M.portion(coating,s>0?.073:.001,.759,.924,.143),false,t>0)
  for(const t of sides)leg(t)
  // The two bends have constant centerline radius. Keep the inside and
  // outside radii concentric through the entire shoulder.
  for(const t of sides){
   fabric(b,11,20,(u,v)=>{
    const a=(t<0?u:2-u)*TAU/4,phi=v*TAU
    const radius=R+r*Math.cos(phi)
    return [x+r*Math.sin(phi),y1+radius*Math.sin(a),t*.18-radius*Math.cos(a)]
   },M.portion(coating,t>0?.085:.39,.383,.337,.563),false,t>0)
  }
  fabric(b,6,20,(u,v)=>[x+r*Math.sin(v*TAU),1.0075+r*Math.cos(v*TAU),-.18+.36*u],M.portion(coating,s<0?.002:.281,.588,.701,.295))
  for(const t of sides){
   const z=.234*t
   b.cylinder([x,.158,z],[x,.176,z],.0144,edge,14)
   b.cylinder([x,.176,z],[x,.181,z],.0131,resin,14)
   b.at([x,0,z],s*(t>0?-.926:-1.721)+(s>0?.09:.251),()=>swivel(b,t>0))
  }
  b.cylinder([x,.191,-.234],[x,.191,.234],.0104,bed,12,false)
 }
 shelf(b,lower)
 shelf(b,deck)
 mat(b)
 // Replacement push sleeve. Keep its wall thicker than the difference
 // between the two polygonal sections, even at glancing angles.
 const gripAt=(z:number):Vec=>[.416,1.0075,z]
 b.lathe(gripAt(-.083),gripAt(.126),[[0,.013],[.008,.0158],[.024,.0158],[.041,.0149]],rubber,24,false)
 b.lathe(gripAt(-.083),gripAt(.126),[[.948,.0149],[.971,.0158],[.992,.0158],[1,.013]],rubber,24,false)
 for(const t of sides)b.disc(gripAt(t>0?.126:-.083),[0,0,t],.013,rubber,24)
 fabric(b,5,24,(u,v)=>{
  const r=.0149+.00048*Math.sin(u*Math.PI)**2
  return [.416-r*Math.sin(TAU*v),1.0075-r*Math.cos(TAU*v),-.083+.209*(.041+u*.907)]
 },worn)
 for(const z of [-.076,.118])b.cylinder(gripAt(z),gripAt(z+.0017),.01583,rubber,24,false)
}

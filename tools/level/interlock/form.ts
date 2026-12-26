/** Field kit for the two interlock consoles. Coordinates in metres, Z positive
 * towards the aisle. All joints have a seat, a return or a mating part. */
import {Vector2} from 'three'
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {round,circle,press,type Path} from '../formed.ts'
import {Z,O,nY,TAU} from '../frame.ts'
import {cap} from '../chassis/hardware.ts'

export const hands=[-1,1] as const
export const grey=M.surface('#eeeeeb',.413,.079,'relayPBT')
export const dark=M.surface('#bebcb9',.36,.062,'latchBakelite')
export const gas=M.surface('#a7a8a7',.725,.018,'hubSeal')
export const copper=M.surface('#f4dfd2',.304,.89,'hubGold')
export const turns=M.surface('#ffffff',.281,.61,'hubCoil')
export const screw=M.surface('#c0c4c4',.281,.805,'swirls',7.3)
export const zinc=M.surface('#bbbfbc',.427,.61,'zinc',2.515)
export const casting=M.surface('#787b7b',.477,.32,'casting',3.65)
export const panel=M.photograph('hubPlate','#f6f3f1',.397,.46)
export const rail=M.photograph('hubRails','#fdfbfd',.319,.74)
export const enamel=M.photograph('hubEnamel','#f0efee',.518,.125)
export const baked=M.surface('#6b7a85',.498,.124,'powder',2.41)
export const ash=M.surface('#33373b',.447,.288,'enamel')
export const orange=M.photograph('hubLaminate','#efeedf',.391,.056)
export const phonon=M.surface('#283439',.33,.302,'varnish')
export const pad=M.surface('#ccd4d7',.465,.24,'enamel')
export const wire=(s:string)=>M.surface(s,.479,.061,'lead',8.4)

export function rim(b:Model,p:Vec,w:number,h:number,edge:number,depth:number,r:number,m:M.Paint,trim=m){
 const lip=Math.min(depth*.25,edge*.265,.0017)
 const [x,y,z]=p
 press(b,round(x,y,w,h,r),[round(x,y,w-edge*2,h-edge*2,Math.max(.001,r-edge))],z,depth,m,trim,lip,lip*.7)
}
export function port(b:Model,p:Vec,w:number,h:number,edge=.02){
 const [x,y,z]=p
 rim(b,[x,y,z],w,h,edge,.037,.029,panel,ash)
 rim(b,[x,y,z-.003],w-edge*2,h-edge*2,.005,.014,.009,gas)
 b.face([x,y,z-.005],w-2*edge-.007,h-2*edge-.007,{...M.clear,rough:.168,metal:.063})
 for(const sign of hands)for(const a of hands)cap(b,x+sign*(w*.5-edge*.86),y+a*(h*.5-edge*.92),z,screw,true,.0043)
}
/** Cylindrical escutcheon with an actual recessed keyway, rolled lip and
 * dust shutter. The inner blank is deliberately set behind the opening. */
export function lock(b:Model,p:Vec,angle=0){
 b.at(p,0,()=>{
  b.cylinder([0,0,-.001],[0,0,.0024],.0233,gas,24)
  b.lathe([0,0,.0024],[0,0,.0103],[[0,.0215],[.18,.0217],[.72,.0205],[.94,.0188],[1,.0173]],screw,28)
  b.cylinder([0,0,.01031],[0,0,.0108],.0142,M.iron,26)
  const hole=[[-.0022,.009],[-.0022,.0013],[-.003,.0013],[-.003,-.0029],[-.0012,-.0029],[-.0012,-.0088],[.0023,-.0088],[.0023,.00035],[.00135,.00035],[.00135,.009]]
  const path:Path=hole.map(([x,y])=>new Vector2(x,y))
  press(b,circle(0,0,.0131,26),[path],.0127,.0019,M.ferrule,M.iron,.00034,.00016)
  b.face([-.0075,0,.01286],.00055,.0098,M.polished)
 },0,angle)
}
export function knuckle(b:Model,x:number,y:number,z:number,side:number){
 b.at([x,y,z],0,()=>{
  for(const i of hands){
   const a=.0205*i*side,t=.028*i
   b.box([a,t,.0025],[.04,.0451,.006],casting,.0024)
   for(const d of hands)cap(b,a*1.26,t+.012*d,.00556,screw,true,.0034)
   b.box([a*.396,t,.0117],[.0191,.033,.014],casting,.0024)
   b.cylinder([0,t-.018,.015],[0,t+.018,.015],.0112,screw,12)
   b.cylinder([0,t-.019,.015],[0,t-.0179,.015],.0108,gas,12)
  }
  b.cylinder([0,-.049,.015],[0,.049,.015],.0062,zinc,12)
  b.cylinder([0,-.009,.015],[0,.009,.015],.0106,ash,12)
 })
}
export function grab(b:Model,p:Vec,h:number){
 b.at(p,0,()=>{
  for(const i of hands){
   const y=i*h*.5
   b.cylinder([0,y,-.001],[0,y,.007],.0265,gas,18)
   b.lathe([0,y,.006],[0,y,.037],[[0,.024],[.15,.024],[.61,.016],[1,.014]],zinc,18)
   b.cylinder([0,y,.035],[0,y,.05],.0132,screw,14,false)
  }
  b.tube([[0,-h*.5,.041],[0,-h*.5,.077],[0,h*.5,.077],[0,h*.5,.041]],.0124,screw,14,.029)
  b.lathe([0,-h*.33,.077],[0,h*.33,.077],[[0,.014],[.05,.017],[.19,.0174],[.5,.016],[.81,.0174],[.95,.017],[1,.014]],dark,18)
  for(const y of [-.31,-.285,.285,.31])b.cylinder([0,h*y-.0007,.077],[0,h*y+.0007,.077],.0176,M.rubber,18,false)
 })
}
/** Captured indicator. Recesses are dark when the internal bulb loses power. */
export function lens(b:Model,p:Vec,lit:M.Paint,r=.011){
 b.at(p,0,()=>{
  b.cylinder([0,0,-.002],[0,0,.0015],r*1.29,gas,18)
  b.lathe([0,0,.0015],[0,0,.0071],[[0,r*1.236],[.71,r*1.2],[1,r*1.04]],screw,18)
  b.cylinder([0,0,.00711],[0,0,.0083],r*.983,ash,18)
  b.lathe([0,0,.0083],[0,0,.0135],[[0,r*.922],[.717,r*.89],[.908,r*.76],[1,r*.69]],lit,18)
  b.disc([0,0,.01362],Z,r*.7,{...M.clear,rough:.127},18)
 })
}
/** Split snap-out filter frames. The rolled edge of each blade catches
 * light from the strips above. The surface behind them is pleated media.
 * No material is emissive here. */
function fanCover(b:Model,x:number,y:number,z:number,w:number,h:number,n:number,service:boolean,aged:boolean){
 const edge=service?.018:.01
 const open=w-2*edge
 const aperture=h-2*edge
 const pitch=aperture/n
 const trim=M.surface(service?(aged?'#a4a5a2':'#b2b7b8'):'#58616c',.427,.034,'abs',4.875)
 const air=M.surface(service?(aged?'#a9aba5':'#b6bcbc'):'#747d83',.492,.037,'ventDust',3.74)
 const rimHeight=service?.014:.009
 b.at([x,y,z],0,()=>{
  const media=M.surface(aged?'#beb8a4':'#dedfdc',.821,.036,'filter',5.46)
  b.box([0,0,-.053],[w-.02,h-.018,.009],gas,.0013)
  // A continuous corrugated strip. Fold edges share endpoints so that
  // no light can pass through a synthetic seam in a corner.
  const count=service?32:48
  for(let k=0;k<count;k++){
   const xx=(k+.5-count*.5)*open/count
   const j=k%2?1:-1
   b.plane([xx,0,-.0441],[open/count,0,.008*j],[0,aperture,0],media)
  }
  rim(b,[0,0,-.002],w,h,.006,.031,.012,gas,ash)
  rim(b,[0,0,rimHeight],w-.002,h-.002,edge-.001,.049,.012,trim,trim)
  rim(b,[0,0,.003],open+.003,aperture+.003,.002,.051,.004,ash,dark)
  for(const j of hands){
   b.box([open*.322*j,0,-.0315],[.0042,aperture,.018],dark,.00077)
   b.box([open*.482*j,0,-.028],[.003,aperture,.021],trim,.00068)
  }
  // The depth of the rear vane and its moulded leading return are
  // independent of the face angle. Upper and lower surfaces meet at a nose.
  const profile=[
   [.0253,.46],[.012,.41],[.003,.192],[-.0041,-.077],
   [-.0087,-.287],[-.0092,-.349],[-.0091,-.419],[-.0085,-.469],
   [-.0072,-.479],[-.0068,-.396],[-.003,-.218],[.004,.055],
   [.0126,.289],[.0253,.331]
  ].map(([x,y])=>new Vector2(x,pitch*y))
  for(let i=0;i<n;i++){
   const yc=(i+.5-n*.5)*pitch
   b.at([0,yc,.0007],TAU/4,()=>{
    press(b,profile,[],open*.5,open,trim,air,.00036,.00016)
   })
  }
  if(service){
   const t=h*.5-edge*.51
   press(b,round(0,t,.046,.012,.003),[],rimHeight+.00024,.0015,dark,gas,.0004)
   press(b,round(0,t,.044,.011,.0028),[],rimHeight+.00161,.0027,trim,trim,.00058)
   for(const dy of [-.002,0,.002])b.box([0,t+dy,rimHeight+.0018],[.036,.001,.00094],air,.00041)
   for(const j of hands){
    b.box([.063*j,-t,.0146],[.016,.009,.0021],gas,.00078)
    b.cylinder([.063*j-.0065,-t,.0153],[.063*j+.0065,-t,.0153],.0032,trim,12)
   }
   for(const j of hands)for(let k=0;k<5;k++){
    b.box([j*(w/2-.0086),-.019+k*.009,rimHeight+.00021],[.006,.0018,.00068],air,.00028)
   }
  }else{
   for(const j of hands)cap(b,j*(w/2-.0053),0,rimHeight+.00024,screw,true,.0033)
  }
 })
}
export function louvers(b:Model,x:number,y:number,z:number,w:number,h:number,n:number){
 if(h<.132){fanCover(b,x,y,z,w,h,n,false,x<0);return}
 const split=w*.5
 b.box([x,y,z-.034],[.027,h-.005,.067],ash,.003)
 for(const sign of hands)fanCover(b,x+sign*split*.5,y,z,split-.002,h,n,true,x<0&&sign<0)
}

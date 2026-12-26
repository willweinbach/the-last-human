/** Locked south public entrance. Registration follows Cinema/src/outside/
 * structure.py. The finished floor here is 180 mm above the forecourt. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {O,bezier} from '../frame.ts'
import {fixing,mould,section} from './profiles.ts'
import {lite,member,sight} from './curtain.ts'

const dark=M.surface('#3b4046',.409,.487,'varnish',1.128)
const silver=M.surface('#babdbf',.351,.776,'aluminum',1.526)
const mill=M.surface('#a4a6a7',.369,.711,'swirls',3.692)
const grip=M.surface('#b2b6b2',.309,.816,'chrome',4.034)
const bronze=M.surface('#928261',.385,.573,'brassPull')
const rubber=M.surface('#262727',.811,.018,'rubberBoot')
const pushWear=M.photograph('walkPlate','#b9babb',.421,.543)
const casing=M.surface('#777c80',.571,.302,'casting')
const hinges=M.surface('#909296',.325,.762,'swirls')
const bolt=M.surface('#a9a9a2',.316,.726,'chrome')
const step=M.surface('#a6a8a5',.422,.635,'aluminum')
const stop=.0445
const rise=.016,foot=.1651,lintel=2.641,crown=.0889
const near=.004,far=1.079
const height=lintel-rise
const top=lintel-crown,bottom=rise+foot
const mid=(near+far)*.5,width=far-near

// Radius the long die edges only. The cut end stays square against its
// mating rail, preventing pinholes at the four corners of a compression
// joint. A rounded box at each member left a tiny triangle of daylight.
function rail(b:Model,p:Vec,w:number,h:number,depth:number,paint:M.Paint,upright=false){
 const a=(upright?w:h)*.5,c=depth*.5,s=.0021
 b.at(p,0,()=>section(b,O,upright?h:w,[
  [-a+s,-c],[a-s,-c],[a,-c+s],[a,c-s],[a-s,c],[-a+s,c],[-a,c-s],[-a,-c+s]
 ],paint,paint),0,upright?-Math.PI/2:0)
}
function hinge(b:Model,sign:number,y:number){
 // Alternating leaves on a common spindle, four polished bearing rings.
 b.at([sign*(far+.003),y,-.0932],0,()=>{
  b.box([-sign*.022,0,.02095],[.036,.1143,.0365],dark,.0011)
  for(const d of [-1,1]){
   b.box([.020*d,0,.001],[.037,.1143,.0034],hinges,.0008)
   for(const j of [-1,1])b.at([.026*d,j*.040,-.0007],Math.PI,()=>fixing(b,O,.00422,d*j+.17))
  }
  for(let j=0;j<5;j++){
   const a=-.056+j*.0228
   b.cylinder([0,a,-.009],[0,a+.0208,-.009],.0093,j%2?silver:hinges,16,false)
   if(j<4)b.cylinder([0,a+.0208,-.009],[0,a+.0228,-.009],.0096,bolt,16,false)
  }
  for(const s of [-1,1])b.cylinder([0,.056*s,-.009],[0,.059*s,-.009],.0093,bolt,16,true,.0075)
 })
}

function pushbar(b:Model,sign:number){
 // Exit device fitted to the inside face. The mechanism floats clear of
 // the glazing and is supported by the pair of aluminium stiles.
 const y=1.029,span=width-2*stop-.072
 for(const x of [near+stop,far-stop]){
  b.box([sign*x,y,.0475],[.072,.081,.019],rubber,.0027)
  mould(b,sign*x,y,[[.057,.072,.081,.008],[.088,.072,.080,.008],[.102,.066,.076,.008],
   [.107,.057,.067,.009]],dark,dark,3)
  for(const d of [-1,1])fixing(b,[sign*x,y+.024*d,.107],.0031,d*x*7,mill)
 }
 b.box([sign*mid,y,.079],[span,.056,.044],silver,.0038)
 b.box([sign*mid,y,.103],[span-.012,.046,.004],dark,.0017)
 const c=sign*(mid-.122)
 section(b,[c,y,.104],width-.439,[
  [-.019,0],[-.021,.003],[-.021,.015],[-.018,.020],[-.012,.022],
  [.012,.022],[.018,.02],[.021,.015],[.021,.003],[.019,0]
 ],mill,dark)
 b.face([c,y,.126088],width-.447,.0234,M.portion(pushWear,.042,sign>0?.262:.704,.916,.061))
 for(const p of [-1,1])b.box([c+p*((width-.439)*.5-.004),y,.122],[.008,.036,.010],rubber,.0021)
}
function pullbar(b:Model,sign:number){
 // Dry-side shoes transfer the exterior through-pull load into the metal
 // stiles. The pull returns around the glass edge at both ends.
 for(const y of [.928,1.471]){
  const x=sign*(near+stop)
  b.cylinder([x,y,-.054],[x,y,-.062],.031,rubber,18,false)
  b.cylinder([x,y,-.062],[x,y,-.076],.028,grip,20)
  const returnBend=bezier([x,y,-.082],[x,y,-.158],[sign*.215,y,-.127],[sign*.215,y,-.193],12)
  b.tube([[x,y,-.076],...returnBend,[sign*.215,y,-.198]],.0155,mill,16)
  b.cylinder([x,y,.038],[x,y,.0435],.022,grip,16)
  fixing(b,[x,y,.0435],.0042,y*2.32)
 }
 b.lathe([sign*.215,.861,-.198],[sign*.215,1.541,-.198],[
  [0,.017],[.005,.021],[.019,.022],[.98,.022],[.995,.021],[1,.017]
 ],grip,22)
 for(const y of [.881,1.521])b.cylinder([sign*.215,y,-.198],[sign*.215,y+.0038,-.198],.02222,bronze,20,false)
}

function closer(b:Model,sign:number){
 // The shoe is on the transom. The arm links that fixed shoe and the
 // spindle of the closer, whose cover travels with the hinged door.
 const x=sign*.811,y=2.594
 b.box([x,y,.044],[.306,.074,.012],rubber,.003)
 mould(b,x,y,[[.05,.310,.078,.010],[.107,.310,.078,.010],[.117,.301,.074,.011],
  [.12,.286,.063,.011]],casing,silver)
 for(const side of [-1,1])fixing(b,[x+side*.129,y,.1201],.00353,.167+side)
 b.cylinder([x+sign*.087,y-.037,.091],[x+sign*.087,y+.078,.091],.0132,mill,14)
 const a:Vec=[x+sign*.087,2.662,.091],j:Vec=[sign*.739,2.662,.226]
 b.tube([a,j],.0093,silver,8,0,true)
 b.cylinder([sign*.739,2.651,.226],[sign*.739,2.693,.226],.0148,hinges,12)
 b.tube([[sign*.739,2.684,.226],[sign*.557,2.684,.132]],.0089,mill,8,0,true)
 b.box([sign*.548,2.688,.1065],[.118,.047,.022],casing,.0035)
 b.cylinder([sign*.557,2.671,.131],[sign*.557,2.701,.131],.0146,bolt,12)
 for(const s of [-1,1])fixing(b,[sign*.548+s*.048,2.688,.11751],.0035,s)
}
function lock(b:Model,sign:number){
 // A visible armature meets the energized magnet below the head.
 const x=sign*.209
 b.box([x,2.606,.064],[.232,.06,.052],casing,.0036)
 b.box([x,2.606,.098],[.219,.054,.016],silver,.002)
 b.box([x,2.643,.142],[.269,.102,.072],dark,.0033)
 b.box([x,2.694,.10075],[.257,.037,.0105],mill,.0014)
 b.box([x,2.645,.1788],[.239,.081,.0016],M.iron)
 for(const s of [-1,1])for(const t of [-1,1])fixing(b,[x+s*.105,2.645+t*.029,.17968],.0032,s+t)
 b.box([x,2.641,.1804],[.051,.019,.0015],rubber,.00064)
 b.box([x,2.641,.1816],[.031,.0064,.0008],M.bright('#ee5535',1.98,'server'))
}
function exteriorDoor(b:Model,sign:number){
 const left=near+2*stop,right=far-2*stop
 // 350-type narrow glazing pocket in 89 mm stiles with a taller bottom rail.
 for(const u of [near+stop,far-stop]){
  rail(b,[sign*u,rise+height*.5,-.008],2*stop,height,.092,dark,true)
  b.box([sign*(u+.032),rise+height*.5,.03848],[.0031,height-.004,.00096],M.iron)
 }
 const span=right-left
 rail(b,[sign*mid,rise+foot*.5,-.008],span,foot,.092,silver)
 rail(b,[sign*mid,lintel-crown*.5,-.008],span,crown,.092,dark)
 b.box([sign*.002,(lintel+rise)*.5,-.009],[.004,height,.069],rubber)
 b.face([sign*mid,rise+foot*.5,.03812],span-.005,foot-.005,
  M.portion(M.photograph('kickWear','#dddedd',.44,.708),.019,sign>0?.666:.59,.966,.310))
 lite(b,sign*mid,(top+bottom)/2,span,top-bottom)
 for(const s of [-1,1]){
  const x=sign*mid+s*(span*.5-.007)
  b.box([x,(top+bottom)/2,.0125],[.014,top-bottom,.025],dark,.0013)
  b.box([x-s*.008,(top+bottom)/2,.004],[.004,top-bottom,.008],rubber,.001)
  const y=(top+bottom)*.5+s*((top-bottom)*.5-.007)
  b.box([sign*mid,y,.0125],[span-.028,.014,.025],dark,.0013)
  b.box([sign*mid,y-s*.008,.004],[span-.036,.004,.008],rubber,.001)
 }
 for(const y of [.245,1.193,2.350])hinge(b,sign,y)
 pushbar(b,sign)
 pullbar(b,sign)
 closer(b,sign)
 lock(b,sign)
}

/** Centre vestibule in the 3.8 m opening between mullions. Adjacent
 * fixed lights carry a matching transom. These leaves stay locked. */
export function entry(b:Model,pitch:number,split:number,head:number){
 const guide=1.126,half=guide-.041
 const riseHead=2.731
 const seat=riseHead+.08,lid=head+sight*.5
 member(b,0,(seat+lid)*.5,lid-seat,true)
 rail(b,[0,riseHead,-.013],2*pitch-sight,.16,.217,dark)
 // Recess the head and hinge-side bulb seals behind the face. The
 // shadow gap still reads as a gap without a line of sky showing through.
 rail(b,[0,2.646,.013],half*2,.010,.018,rubber)
 rail(b,[0,2.6475,.037],half*2,.007,.030,rubber)
 for(const sign of [-1,1]){
  const inner=guide+.041,outer=pitch-sight/2
  const mid=(inner+outer)*.5,w=outer-inner
  member(b,sign*pitch/2,split,pitch-sight)
  lite(b,sign*pitch/2,(split+head)/2,pitch-.035,head-split-.035)
  // Entrance head and fixed sidelight glazing.
  lite(b,sign*pitch*.5,(riseHead+.08+split-.0175)/2,pitch-.035,split-.0175-riseHead-.08)
  rail(b,[sign*guide,(riseHead-.080)*.5,-.013],.082,riseHead-.08,.155,dark,true)
  rail(b,[sign*(far+.003),(rise+lintel)/2,.013],.006,height,.018,rubber,true)
  b.box([sign*(guide-.034),1.326,.071],[.014,2.647,.013],rubber,.002)
  rail(b,[sign*mid,.1225,-.007],w,.245,.208,silver)
  lite(b,sign*mid,(.245+riseHead-.080)*.5,w,riseHead-.080-.245)
  for(const u of [inner+.009,outer-.009])b.box([sign*u,1.448,.012],[.018,2.406,.024],dark,.0015)
  exteriorDoor(b,sign)
 }
 section(b,O,half*2,[[.0001,-.162],[.012,-.114],[.012,.071],[.006,.111],[.0001,.134]],step,silver)
 b.box([0,.014,-.005],[half*2,.004,.082],rubber)
}

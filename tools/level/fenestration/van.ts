/** Maintenance van in the bay opposite Intake. The vehicle remains outside
 * the playable perimeter. Ring stations and hard points correspond to
 * Cinema/src/outside/fleet.py. Local +Z faces the lobby, +X faces west. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {X,Z,mul,TAU,bezier} from '../frame.ts'
import * as M from '../material.ts'
import {drawnCap,mould} from './profiles.ts'
import {coach,fleet,trim,under,glass,axles,foot,cooler} from './coach.ts'

const tire=M.surface('#262729',.728,.013,'rubberBoot',7.14)
const contact=M.surface('#36393c',.583,.033,'matting',2.3)
const mirror=M.surface('#8d969e',.214,.732,'chrome')
const hub=M.surface('#a2a6a8',.412,.632,'steel',2.13)
const roof=M.surface('#b9bcba',.417,.621,'aluminum',1.608)
const shutter=M.surface('#6d777d',.343,.351,'grille',3.74)
const amber=M.bright('#ff932e',2.14,'blink')
const taillight=M.surface('#912519',.233,.068,'plexi')
const bright=M.surface('#b8c0c4',.182,.538,'frost')
const strap=M.surface('#ae7139',.641,.048,'nylon')
const sides=[-1,1]

function wheel(b:Model,sign:number,z:number){
 const p=(x:number):Vec=>[sign*x,.375,z]
 b.lathe(p(.819),p(1.005),[[0,.304],[.057,.343],[.116,.362],[.182,.372],
  [.222,.375],[.393,.375],[.414,.369],[.431,.369],[.45,.375],[.631,.375],
  [.65,.369],[.667,.369],[.686,.375],[.857,.375],[.911,.374],[.979,.368],[1,.364]],tire,32)
 drawnCap(b,p(1.005),mul(X,sign),[[0,.364],[.011,.352],[.0225,.325],
  [.028,.301],[.03,.283],[.03,.252],[.026,.22]],tire,32)
 for(const x of [.875,.924,.966])b.cylinder(p(x-.0135),p(x+.0135),.3751,contact,32,false)
 b.lathe(p(1.031),p(1.052),[[0,.217],[.3,.227],[.51,.228],[.73,.226],[1,.219]],hub,32)
 b.cylinder(p(1.052),p(1.056),.208,M.iron,28)
 drawnCap(b,p(1.056),mul(X,sign),[[0,.198],[.0085,.149],[.01275,.094],[.017,.079]],hub,28)
 for(let k=0;k<15;k++){
  const u=TAU*k/15
  b.disc([sign*1.061,.375+.174*Math.sin(u),z+.174*Math.cos(u)],mul(X,sign),.021,under,8)
 }
 for(let k=0;k<6;k++){
  const u=TAU*k/6,y=.375+.116*Math.sin(u),t=z+.116*Math.cos(u)
  b.cylinder([sign*1.067,y,t],[sign*1.081,y,t],.014,mirror,6)
 }
}

function headlamp(b:Model,sign:number){
 b.at([sign*.611,1.036,2.782],sign*.198,()=>{
  // Stamped bucket, rubber seal and brushed reflector beyond the
  // sloped fender. Individual prisms wrap the outboard flasher.
  mould(b,0,0,[[-.079,.482,.263,.084],[-.018,.487,.259,.084],
   [.004,.478,.247,.079],[.012,.459,.232,.072]],trim,under)
  mould(b,0,0,[[.012,.446,.215,.068],[.019,.438,.209,.066],
   [.026,.426,.196,.064]],mirror,hub)
  // The low beam uses a single small projector. The wider reflector
  // beside it has horizontal facets and a separate upper cutoff mask.
  const x=-sign*.123,r=.073
  b.cylinder([x,0,.026],[x,0,.036],r,trim,22)
  drawnCap(b,[x,0,.036],Z,[[0,r],[.003,r-.004],[.008,r-.012]],mirror,22)
  drawnCap(b,[x,0,.044],Z,[[0,r-.012],[.004,r-.015],[.009,r-.031]],bright,22)
  b.disc([x,0,.0531],Z,r-.042,glass,18)
  mould(b,sign*.034,0,[[.026,.157,.138,.036],[.034,.154,.133,.031],
   [.037,.137,.108,.024]],trim,bright,5)
  for(let i=-2;i<=2;i++){
   const y=i*.019
   b.box([sign*.034,y,.038],[.13-Math.abs(y)*.255,.005,.003],mirror,.001)
  }
  b.box([sign*.03,.078,.0315],[.268,.009,.011],mirror,.002)
  mould(b,sign*.161,.002,[[.026,.075,.143,.019],[.036,.071,.136,.016]],trim,amber,3)
  for(let j=0;j<4;j++)b.box([sign*.161,j*.026-.037,.038],[.063,.005,.004],ochre,.001)
 },-.035,sign*.092)
}
const ochre=M.surface('#db8532',.153,.076,'plexi')
function nose(b:Model){
 // The upper skin tapers into a molded lower valance. The cooler slot
 // and fog pockets sit in the bumper below the ribbed grille.
 mould(b,0,.48,[[2.536,1.74,.217,.073],[2.649,1.86,.275,.089],
  [2.734,1.867,.284,.093],[2.816,1.814,.278,.091],[2.861,1.687,.243,.082],
  [2.873,1.564,.217,.073]],trim,trim,5)
 mould(b,0,.448,[[2.873,.953,.127,.035],[2.879,.921,.109,.034]],under,shutter)
 for(let i=0;i<8;i++)b.box([(i-3.5)*.106,.448,2.882],[.019,.102,.009],trim,.002)
 cooler(b)
 for(const s of sides){
  headlamp(b,s)
  mould(b,s*.643,.479,[[2.870,.207,.132,.055],[2.886,.19,.118,.052]],under,shutter)
  b.cylinder([s*.652,.479,2.886],[s*.652,.479,2.892],.049,mirror,14)
  b.disc([s*.652,.479,2.8922],Z,.042,M.lens,14)
 }
}
function side(b:Model,s:number){
 // One lower swivel carries both the principal and blind-spot mirrors.
 const stem=bezier([s*1.011,1.406,1.742],[s*1.06,1.432,1.772],
  [s*1.142,1.454,1.846],[s*1.213,1.466,1.849],8)
 b.tube(stem,.034,trim,10)
 b.lathe([s*1.213,1.422,1.849],[s*1.213,1.513,1.849],
  [[0,.029],[.127,.043],[.278,.046],[.43,.045],[.48,.043],[1,.044]],trim,14)
 b.cylinder([s*1.213,1.464,1.849],[s*1.213,1.47,1.849],.046,under,14,false)
 b.at([s*1.244,1.609,1.855],s*.172,()=>{
  mould(b,0,0,[[-.081,.189,.349,.059],[-.073,.201,.362,.067],
   [-.061,.214,.376,.071],[-.032,.217,.377,.075],[-.015,.216,.374,.074],
   [.014,.211,.369,.075],[.043,.203,.352,.074],[.066,.183,.322,.071],
   [.083,.151,.28,.066],[.096,.107,.223,.051],[.101,.061,.147,.029]],trim,trim,6)
  b.at([0,0,0],Math.PI,()=>{
   mould(b,0,0,[[.059,.217,.378,.077],[.076,.217,.376,.075],[.087,.202,.361,.065],
    [.09,.192,.352,.061]],under,under,5)
   mould(b,0,.046,[[.09,.174,.239,.045],[.094,.17,.233,.042]],M.ebony,mirror,5)
   b.at([0,-.121,.09],0,()=>{
    mould(b,0,0,[[-.007,.172,.079,.032],[.006,.164,.072,.03]],M.ebony,mirror,5)
   },-.129)
  })
  b.at([s*.093,-.041,.04],s*1.025,()=>{
   mould(b,0,0,[[-.018,.118,.059,.022],[.002,.11,.052,.021],[.008,.097,.042,.018]],
    under,ochre,5)
   mould(b,0,0,[[.008,.089,.031,.014],[.013,.087,.027,.012]],bright,amber,5)
  })
 })
 for(const z of axles)wheel(b,s,z)
}
function rear(b:Model){
 b.box([0,.394,-2.78],[1.891,.243,.249],trim,.036)
 b.box([0,.292,-2.943],[1.292,.108,.206],under,.011)
 for(const s of sides){
  b.box([s*.865,1.642,-2.814],[.146,.943,.099],trim,.027)
  b.box([s*.865,1.642,-2.865],[.123,.878,.051],taillight,.016)
  b.box([s*.865,1.912,-2.895],[.111,.244,.042],amber,.006)
  const pivot=s<0?.996:.812
  for(const y of [1.013,2.058]){
   b.box([s*.924,y,-2.815],[.169,.066,.066],hub,.008)
   b.cylinder([s*pivot,y-.069,-2.824],[s*pivot,y+.069,-2.824],.026,mast,10)
  }
  b.at([s*pivot,0,-2.824],s<0?1.69:-.043,()=>{
   const a=-s*(pivot-.415)
   b.box([a,1.471,0],[.804,1.897,.103],fleet,.044)
   b.at([a,1.799,0],Math.PI,()=>{
    mould(b,0,0,[[.0515,.706,.823,.082],[.066,.692,.805,.08],[.077,.642,.761,.076]],trim,glass,5)
   })
   b.box([a,1.461,.061],[.724,1.667,.023],M.ebony,.008)
   for(const y of [1.013,2.058])b.box([-s*.133,y,-.043],[.294,.057,.05],hub,.008)
  })
 }
}
const mast=M.surface('#7c7f84',.434,.554,'zinc')

function ladder(b:Model){
 for(const z of [-2.273,-.52,.857]){
  b.box([0,2.692,z],[1.942,.092,.107],trim,.008)
  for(const s of sides){
   foot(b,s,z)
   b.box([s*.939,2.781,z],[.041,.201,.137],M.iron)
  }
 }
 for(const y of [2.792,2.901]){
  const width=y<2.8?.486:.396
  for(const s of sides){
   const x=-.403+s*width/2
   b.box([x,y,-.61],[.018,.094,4.537],roof)
   for(const k of sides)b.box([x,y+.047*k,-.61],[.052,.013,4.537],roof)
   b.box([x,y,-2.883],[.058,.114,.086],trim,.008)
   b.box([x,y,1.657],[.063,.111,.057],trim,.007)
  }
  for(let j=0;j<15;j++){
   const z=-2.681+.294*j
   b.cylinder([-.403-width/2,y,z],[-.403+width/2,y,z],.024,hub,7,false)
  }
 }
 for(const z of [-2.275,.857]){
  b.box([-.394,2.968,z],[.634,.027,.063],strap)
  for(const x of [-.097,-.709])b.box([x,2.855,z],[.033,.241,.063],strap)
  b.box([-.73,2.855,z],[.016,.093,.083],hub,.004)
  b.box([-.746,2.867,z],[.02,.056,.061],mirror,.003)
  b.cylinder([-.747,2.89,z-.046],[-.747,2.89,z+.046],.008,hub,10)
  b.tube([[-.745,2.834,z],[-.792,2.797,z+.018],[-.801,2.751,z+.078],
   [-.777,2.744,z+.149]],.011,strap,6,.027)
 }
}
export function van(b:Model){
 b.part('entry/fleet',()=>b.at([-9.281,0,10.135],Math.PI+.147,()=>{
  b.bake(.54,()=>{
   coach(b)
   nose(b)
   for(const s of sides)side(b,s)
   rear(b)
  })
  b.bake(0,()=>ladder(b))
 }))
}

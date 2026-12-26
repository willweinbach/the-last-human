/** A folded cabinet 1.328 × 1.21 × 2.206 m. Eight feet take the loads in
 * line with the raised floor stringers. A removable filter cassette is
 * separate from the plenum. The upper face is punched through, with the
 * operators and loading machinery held on rails behind the lip. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {press,round,circle} from '../formed.ts'
import {Z,nY,TAU,bezier,deg} from '../frame.ts'
import {cap} from '../chassis/hardware.ts'
import {header} from '../wiring/trunk.ts'
import {rim,hands,lock,knuckle,louvers,lens,ash,screw,gas,grey,zinc,rail,panel,enamel,baked,casting} from './form.ts'

function shoe(b:Model){
 for(const s of hands)for(const dx of [.275,.583])for(const z of [-.135,-1.088]){
  const x=s*dx
  b.lathe([x,0,z],[x,.063,z],[[0,.043],[.12,.043],[.17,.04],[.22,.039],[.27,.024],[.32,.022],[.85,.022],[1,.031]],zinc,14)
  b.cylinder([x,.032,z],[x,.043,z],.0315,screw,6)
 }
 b.box([0,.078,-.624],[1.26,.038,1.15],ash,.003)
 b.box([0,.095,-.621],[1.256,.074,1.143],casting,.005)
 b.box([0,.15,-.619],[1.33,.052,1.202],baked,.006)
 b.box([0,.178,-.619],[1.294,.01,1.174],gas,.002)
 for(const s of hands){
  const foot=M.photograph('hubFoot','#bdc7cd',.523,.205)
  b.box([s*.311,.093,-.043],[.615,.073,.018],ash,.004)
  b.face([s*.311,.093,-.03382],.607,.065,M.portion(foot,s<0?.012:.366,.528,.611,.117))
  b.box([s*.633,.1,-.61],[.03,.092,1.12],ash,.003)
  for(const x of [.055,.582])cap(b,x*s,.095,-.0336,screw,true,.0054)
 }
}
function plenum(b:Model,used:boolean){
 const tone=used?'#c9d3d7':'#e0e0da'
 const steel=M.photograph('hubEnamel',tone,.47,.119)
 // Two lift-out filters, each in its own rectangular opening.
 b.box([0,.366,-.213],[1.251,.365,.217],ash,.003)
 const openings=hands.map(s=>round(s*.282,.355,.476,.192,.01))
 press(b,round(0,.364,1.245,.351,.009),openings,-.014,.019,steel,zinc,.002,.001)
 for(const s of hands){
  louvers(b,s*.282,.355,-.007,.488,.205,10)
  lock(b,[s*.577,.358,-.0139],s*.17+.01)
  for(const a of hands)cap(b,s*.597,.364+a*.145,-.0138,screw,false,.006)
  // Lower kick reveals the shims between filter and plinth.
  b.box([s*.288,.224,-.011],[.535,.0045,.007],ash,.0008)
  b.box([s*.288,.219,-.012],[.535,.003,.008],zinc,.0007)
 }
 b.box([0,.546,-.024],[1.225,.011,.024],gas,.002)
}
/** The feed from the basket has a ribbed sealing nut and a weather hood. */
function entry(b:Model,x:number,z:number){
 b.cylinder([x,2.217,z],[x,2.231,z],.048,gas,18)
 b.cylinder([x,2.231,z],[x,2.248,z],.044,zinc,6)
 b.lathe([x,2.248,z],[x,2.288,z],[[0,.039],[.6,.039],[.8,.033],[1,.027]],ash,16)
 for(let j=0;j<4;j++)b.cylinder([x,2.251+j*.006,z],[x,2.254+j*.006,z],.041,screw,14,false)
}
export function housing(b:Model,vote:boolean){
 // Front-mounted switches project inside the collision envelope of the station.
 b.solid([0,1.11,-.581],[1.328,2.22,1.305])
 shoe(b)
 b.box([0,1.168,-.805],[1.313,1.965,.806],baked,.008)
 b.box([0,1.174,-.369],[1.239,1.958,.078],casting,.004)
 b.box([0,1.177,-.324],[1.222,1.936,.013],M.iron,.002)
 for(const s of hands){
  const x=s*.644
  b.box([x,1.172,-.615],[.04,1.975,1.185],ash,.004)
  b.box([x,1.172,-.029],[.038,1.969,.064],baked,.005)
  b.box([x+s*.015,1.172,.003],[.005,1.953,.003],zinc,.0008)
  b.box([x-s*.015,1.172,.002],[.008,1.953,.008],gas,.002)
  b.face([x,1.17,.00324],.019,1.945,M.portion(rail,.243+(s+1)*.151,0,.019,1))
  for(let i=0;i<7;i++)cap(b,x,.218+i*.315,.00337,screw,false,.0054)
  // Depth rails, captive nuts. Look into the frame between modules.
  b.box([s*.59,1.264,-.185],[.054,1.434,.28],M.iron,.003)
  for(const y of [.561,1.248,1.966])b.box([s*.6,y,-.161],[.097,.025,.289],zinc,.002)
  for(const y of [.695,1.719])knuckle(b,s*.616,y,.006,s)
 }
 plenum(b,vote)
 // Outer active opening is deliberately clear between -.561 and .561
 // and between y=.574 and 1.947. The glass is supplied by each module.
 const cut=round(0,1.26,1.117,1.37,.022,8)
 const hand=vote?1:-1
 press(b,round(0,1.26,1.243,1.412,.012),[cut,circle(hand*.591,1.239,.011,16)],-.002,.035,
  vote?M.portion(enamel,.015,.122,.97,.688):M.portion(enamel,.937,.05,-.916,.604),zinc,.002,.002)
 lock(b,[hand*.591,1.239,-.0019],vote?-.12:.27)
 rim(b,[0,1.26,.001],1.138,1.39,.013,.015,.028,gas)
 for(const s of hands)for(const y of [.587,1.94])cap(b,s*.588,y,-.00175,screw,false,.0063)
 b.box([0,2.054,-.232],[1.245,.163,.3],ash,.005)
 b.box([0,2.149,-.601],[1.317,.022,1.203],gas,.003)
 b.box([0,2.187,-.611],[1.331,.06,1.224],baked,.005)
 b.face([0,2.185,.0011],1.302,.033,M.portion(enamel,.008,.029,.976,.014))
 b.box([0,2.157,.001],[1.323,.006,.005],zinc,.001)
 for(const side of hands){
  const x=side*.313
  const cut=round(x+side*.03,2.055,.421,.088,.008)
  press(b,round(x,2.053,.617,.151,.004),[cut],-.002,.018,M.portion(panel,side>0?.142:.058,.342,.771,.311),casting,.0016,.0012)
  for(const i of hands){
   cap(b,x+.288*i,2.051,-.00169,zinc,false,.005)
   b.box([x+i*.267,2.053,.003],[.006,.071,.01],gas,.001)
  }
  louvers(b,x+side*.03,2.055,.001,.431,.098,5)
  lens(b,[x-side*.217,2.054,-.0017],side<0?M.status:M.pilot,.0074)
 }
 for(const i of [-1,0,1]){
  const x=(i*.159+.083)*hand,z=-.64
  entry(b,x,z)
  const lead=M.surface(i===1?'#3c4753':'#262c36',.622,.059,'conduit',6.4)
  // The open riser slot lies outside the longitudinal cable bundle.
  // Approach it almost vertically and terminate inside the brush bed.
  const dz=.009*i
  b.tube(bezier([x,2.281,z],[x,2.65,z],[x+.134,2.744,-.718+dz],[x+.147,3.05,-.726+dz],15),.023,lead,11)
 }
 b.at([0,0,-.693],0,()=>header(b,hand*.083+.147,.415))
}

/** The amber write-once module. Its common 24-way edge, two asymmetrical
 * guide tabs and red write lock appear on the issuer and both readers.
 * Local +Z is out from the panel. Dimensions are in metres. */
import {Vector2} from 'three'
import {type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {round,circle,press} from '../formed.ts'
import {cap,button} from '../chassis/hardware.ts'
import {TAU,nZ,Z} from '../frame.ts'
import * as M from '../material.ts'
import {hands,orange,rim,gas,ash,dark,zinc,screw,panel,pad,copper,grey,lens,casting} from './form.ts'

const resin=M.surface('#97400d',.319,.111,'varnish',5.3)
const body=M.surface('#e37512',.332,.118,'optical',11.11)
const lip=M.surface('#ae9d80',.63,.025,'paper',4.13)
const contact=M.surface('#f3bc69',.252,.791,'drawnCopper',16.1)
const rail=M.surface('#b9b8b0',.291,.688,'aluminum',11.2)
const driver=M.surface('#373737',.433,.064,'grip',12.75)
const security=M.surface('#b93119',.437,.068,'pebble',9.47)
const light=M.bright('#ffb456',1.85,'work')
const original=M.photograph('capsuleLabel','#fff8ed',.416,.07)
type Owner='recorder'|'tape'|'cradle'

function backing(b:Model){
 // Back sealed by a return and a die-cut foil. The asymmetrical scallop
 // opposite the write switch is the blind-insertion index.
 b.at([0,0,-.0267],TAU/2,()=>{
  press(b,round(0,0,.207,.14,.006),[],.0013,.0023,resin,body,.0012)
  for(const side of hands){
   const x=side*.051
   b.lathe([x,.004,.0013],[x,.004,.0039],[[0,.039],[.79,.037],[1,.036]],dark,28)
   b.disc([x,.004,.00399],Z,.033,M.spun,28)
   b.cylinder([x,.004,.004],[x,.004,.0052],.014,gas,18)
   b.cylinder([x,.004,.0052],[x,.004,.0056],.009,rail,14)
   for(let i=0;i<6;i++){
    const a=i*TAU/6
    b.disc([x+.025*Math.sin(a),.004+.025*Math.cos(a),.00411],Z,.0032,M.iron,10)
   }
  }
 })
}
function writeLock(b:Model){
 b.at([-.056,.0725,.001],0,()=>{
  b.box([0,0,-.001],[.06,.0064,.024],gas,.0021)
  b.box([0,.0035,.0005],[.054,.0021,.018],dark,.0009)
  b.box([-.015,.0048,.001],[.022,.004,.017],security,.0017)
  for(let i=-2;i<3;i++)b.box([-.015+i*.0031,.00686,.001],[.0014,.00076,.013],security,.00033)
  b.box([.013,.00469,.004],[.019,.00053,.002],screw)
 })
}
function seal(b:Model){
 // Only the paper and the exposed polymer beneath it inherit these image
 // coordinates. The paper sits above the moulding and has a real torn edge.
 press(b,round(0,0,.195,.124,.007,6),[],.0167,.0029,original,resin,.00083)
 const edge=[
  [-.087,.046],[-.086,.0528],[-.0848,.0533],[-.0845,.0548],[-.0815,.055],[-.079,.0566],
  [-.074,.0568],[.0797,.0568],[.0838,.0559],[.0853,.0552],[.0866,.054],[.0874,.052],
  [.0876,.048],[.0877,-.042],[.0874,-.049],[.0861,-.0518],[.0839,-.0549],[.0808,-.056],
  [.0735,-.0564],[-.0797,-.0564],[-.0822,-.0558],[-.085,-.0544],[-.0865,-.051],[-.0874,-.045]
 ].map(([x,y])=>new Vector2(x,y))
 // Use the measured paper channel of the die, leaving a narrow amber rim.
 press(b,edge,[],.01718,.00047,M.portion(original,.05,.042,.9,.917),lip,.00008)
 // Outer lip and tiny registration notches are amber moulding, not paper.
 rim(b,[0,0,.0174],.2,.13,.0023,.0036,.009,body,resin)
 for(const k of hands)for(const j of [-1,0,1]){
  b.box([j*.03,k*.0625,.01699],[.009,.002,.00063],resin,.00029)
 }
}
export function cassette(b:Model,p:Vec,id:Owner){
 b.act(p,{type:'station',id,part:'cassette'},()=>b.at(p,0,()=>{
  backing(b)
  press(b,round(0,0,.217,.146,.011,6),[],-.0057,.0211,resin,body,.0015)
  press(b,round(0,0,.2157,.1447,.0106,6),[],-.0039,.0019,gas,gas,.00042)
  const holes=[]
  for(const s of hands)for(const t of hands)holes.push(circle(s*.1015,.066*t,.0037,14))
  press(b,round(0,0,.218,.148,.011,7),holes,.0146,.0186,orange,body,.0022,.00052)
  for(const s of hands){
   for(const t of hands){
    b.cylinder([.1015*s,.066*t,.0112],[.1015*s,.066*t,.0139],.00367,dark,16)
    button(b,[.1015*s,.066*t,.01391],.0032,.00153,screw,TAU*(.09+.071*s-.107*t),true)
   }
   // Skids run the insertion length and stop short of the pocket shoulder.
   const x=s*.106
   b.box([x,.006,-.005],[.0078,.089,.021],resin,.0027)
   b.box([x,.006,-.005],[.0087,.078,.015],body,.002)
   for(let i=0;i<12;i++){
    const a=-.0285+.0051*i
    b.box([s*.1043,a,.0151],[.0058,.0021,.0017],resin,.00075)
   }
  }
  writeLock(b);seal(b)
  // Recess the contact row in a polarised glass-filled PBT shoe.
  b.box([0,-.0718,-.006],[.126,.012,.012],dark,.0016)
  b.box([0,-.0777,-.006],[.118,.002,.009],M.iron,.00068)
  for(let i=0;i<24;i++){
   const x=(i-11.5)*.0046
   b.box([x,-.07878,-.006],[.0022,.00042,.0071],contact,.00018)
  }
  b.box([-.067,-.0718,-.006],[.004,.009,.008],resin,.0013)
 }))
}

function receiver(b:Model){
 // Recessed field. Contact fingers remain visible in the empty socket.
 press(b,round(0,0,.308,.244,.016,7),[],.0177,.0357,rail,rail,.0037)
 press(b,round(0,.004,.282,.213,.011),[],.0266,.009,ash,dark,.0016)
 const cut=round(0,.005,.239,.173,.008)
 press(b,round(0,.005,.256,.192,.011),[cut],.0344,.008,gas,ash,.0012)
 press(b,round(0,.005,.236,.17,.007),[],.0284,.0018,M.foil,ash,.00054)
 press(b,round(0,.005,.213,.151,.006),[],.0292,.0012,dark,gas,.0004)
 for(const s of hands){
  const x=.051*s
  b.cylinder([x,.01,.0292],[x,.01,.0314],.0344,gas,30)
  b.cylinder([x,.01,.0314],[x,.01,.0337],.03,zinc,30)
  b.disc([x,.01,.03379],Z,.0261,M.spun,32)
  b.cylinder([x,.01,.0338],[x,.01,.0341],.0105,dark,20)
  for(const t of hands){
   b.cylinder([s*.098,.006+t*.061,.0291],[s*.098,.006+t*.061,.0388],.0041,gas,16)
  }
 }
 for(let j=0;j<9;j++)b.box([0,-.045+j*.012,.0298],[.0043,.007,.0014],rail,.00047)
 b.box([0,-.087,.062],[.249,.026,.081],dark,.004)
 b.box([0,-.086,.099],[.243,.021,.012],driver,.003)
 b.box([0,-.085,.105],[.129,.009,.003],rail,.0014)
 for(let i=0;i<24;i++){
  const x=(i-11.5)*.0046
  b.lathe([x,-.075,.061],[x,-.073,.061],[[0,.00125],[.8,.0011],[1,.00091]],contact,8)
 }
 for(const t of hands)for(const s of hands)cap(b,.142*s,.099*t,.01782,screw,true,.0049)
}
function runner(b:Model,s:number){
 const x=s*.119
 b.at([x,.005,0],0,()=>{
  b.box([0,0,.057],[.017,.166,.053],rail,.003)
  b.box([s*.0011,0,.0829],[.0148,.15,.0051],screw,.002)
  const wing=round(s*.0002,.017,.016,.058,.006,7)
  press(b,wing,[round(s*.0002,.016,.01,.029,.003)],.092,.0089,orange,resin,.0011,.00078)
  b.box([0,.014,.0868],[.01,.028,.0027],gas,.0012)
  b.cylinder([-.006,.026,.093],[.006,.026,.093],.0043,M.iron,12)
  b.box([0,.01,.095],[.009,.031,.008],driver,.0035)
  b.box([.002*s,-.005,.094],[.017,.01,.012],dark,.0028)
  for(let j=0;j<3;j++)b.box([.002*s,-.007+j*.002,.1002],[.011,.0009,.0012],ash,.00034)
  for(const t of hands)cap(b,.001*s,.065*t,.0857,screw,true,.0036)
 })
}
export function tapeSocket(b:Model,p:Vec,id:Owner){
 b.at(p,0,()=>{
  receiver(b)
  for(const s of hands)runner(b,s)
  // The eccentric eject paddle, axle and tactile cap are separate parts.
  b.box([.062,.1,.0495],[.095,.017,.064],dark,.0044)
  b.cylinder([.016,.099,.082],[.109,.099,.082],.0071,driver,18)
  b.box([.063,.097,.091],[.078,.014,.024],ash,.0045)
  press(b,round(.063,.098,.072,.011,.0035),[],.1045,.0038,orange,body,.0011)
  for(const i of [-1,0,1])b.box([.063+i*.004,.098,.10493],[.0011,.007,.001],resin,.00041)
  b.box([-.061,.1,.032],[.087,.017,.022],gas,.003)
  b.box([-.061,.1,.0436],[.068,.0069,.002],light,.00087)
  for(const x of [-.097,-.025])b.box([x,.1,.0436],[.0018,.007,.002],rail)
  cassette(b,[0,.006,.067],id)
 })
}

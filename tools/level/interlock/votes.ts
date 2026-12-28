/** Physical record of the vote. The three moving bridges are driven by
 * the corresponding agent's live state. The operator can see both sides
 * of the isolation gap through the glazing, even without reading the HMI. */
import {agents,people,type Agent,type Vec} from '../../../shared/site.ts'
import {type Circuit} from '../../../shared/level.ts'
import type {Model} from '../geometry.ts'
import {O,X,Y,Z,nZ,TAU,bezier} from '../frame.ts'
import {round,press,circle} from '../formed.ts'
import * as M from '../material.ts'
import {cap} from '../chassis/hardware.ts'
import {hands,grey,dark,gas,copper,turns,screw,zinc,casting,panel,rail,enamel,baked,ash,phonon,pad,wire,rim,port,lock,lens,grab} from './form.ts'

function guides(b:Model){
 // Each rail has a centre belt and two narrow rolled lips. Socket-head
 // fasteners sit in counterbores clear of the carriage rollers.
 for(const sign of hands){
  const x=sign*.112
  b.box([x,0,-.182],[.039,.535,.039],zinc,.003)
  b.box([x,0,-.157],[.032,.524,.012],gas,.002)
  b.box([x,0,-.147],[.021,.512,.009],screw,.0018)
  b.face([x,0,-.14233],.019,.509,M.portion(rail,.396,0,.088,1))
  for(const side of hands){
   b.box([x+side*.015,0,-.142],[.005,.529,.017],M.ferrule,.0013)
   b.box([x,side*.25,-.127],[.037,.02,.018],dark,.0016)
  }
  for(const y of [-.251,-.186,-.092,0,.092,.186,.251])cap(b,x,y,Math.abs(y)>.24?-.1178:-.1422,screw,true,.0041)
 }
 // The threaded guide is retained at the lower end in a short collar.
 b.cylinder([0,-.221,-.162],[0,.209,-.162],.0087,zinc,16)
 const spiral:Vec[]=[]
 for(let j=0;j<=294;j++){
  const a=j*TAU/6
  spiral.push([.00845*Math.sin(a),-.216+.421*j/294,-.162+.00845*Math.cos(a)])
 }
 b.tube(spiral,.00165,screw,4)
 b.box([0,-.245,-.159],[.055,.049,.065],ash,.006)
 b.cylinder([0,-.221,-.162],[0,-.201,-.162],.0169,copper,16)
 b.box([0,.218,-.162],[.051,.035,.048],zinc,.004)
 for(const side of hands){
  cap(b,side*.017,-.239,-.1263,screw,true,.0042)
  b.box([side*.062,-.238,-.181],[.047,.064,.033],casting,.002)
  b.box([side*.062,-.236,-.149],[.041,.054,.03],ash,.002)
  const jacket=wire(side>0?'#78593b':'#263a53')
  b.tube(bezier([.017*side,-.252,-.126],[.022*side,-.253,-.072],[.071*side,-.254,-.085],[.061*side,-.246,-.137],8),.0046,jacket,8)
 }
}
function stator(b:Model){
 // Two isolated contacts obstruct the line of sight to the actuator cap.
 b.box([0,.235,-.117],[.185,.081,.067],grey,.005)
 b.box([0,.186,-.112],[.183,.017,.056],gas,.002)
 for(const side of hands){
  const x=side*.052
  b.box([x,.209,-.083],[.063,.073,.025],dark,.004)
  for(const o of hands){
   b.box([x+o*.018,.196,-.071],[.011,.057,.035],copper,.0016)
   b.box([x+o*.018,.166,-.071],[.014,.013,.032],screw,.001)
   // A pair of silver contact buttons bridge the 1.5 mm running clearance.
   // The copper blade seats between them. At full travel the gap is visible.
   b.cylinder([x+o*.011,.166,-.071],[x+o*.0095,.166,-.071],.0041,zinc,14)
  }
  b.box([x,.25,-.075],[.043,.042,.016],copper,.002)
  b.cylinder([x,.249,-.067],[x,.249,-.063],.0162,zinc,16)
  b.cylinder([x,.249,-.063],[x,.249,-.056],.0126,screw,6)
  b.cylinder([x,.249,-.056],[x,.249,-.052],.0067,copper,10)
  b.box([x,.272,-.119],[.025,.035,.038],copper,.002)
 }
 for(const y of [.202,.248])cap(b,0,y,-.083,screw,true,.006)
}
function shoe(b:Model,id:Agent){
 // Upper tips enter the jaws at rest. With a 220 mm retraction there is
 // daylight between the captive blade and the supply on both poles.
 const circuit=('v'+id) as Circuit
 const lamp=M.bright(people[id].color,1.79,circuit)
 b.act(O,{type:'uplink',id},()=>{
  b.at([0,.10,0],0,()=>{
   b.box([0,-.019,-.121],[.247,.094,.024],casting,.005)
   b.box([0,-.018,-.097],[.162,.127,.052],dark,.008)
   b.box([0,-.009,-.078],[.135,.116,.033],ash,.006)
   for(const sign of hands){
    const x=.052*sign
    b.box([x,.067,-.071],[.019,.057,.009],copper,.0014)
    b.box([x,.090,-.071],[.02,.014,.0095],M.ferrule,.0013)
    b.box([x,.036,-.06],[.034,.025,.014],M.rubber,.002)
    cap(b,x,.036,-.0526,screw,false,.0061)
    // Ceramic roller on an inset stub-axle.
    for(const side of hands){
     const a=sign*.112,y=-.02+side*.029
     b.cylinder([a,y,-.135],[a,y,-.103],.0164,zinc,18)
     b.cylinder([a,y,-.104],[a,y,-.096],.0143,grey,18)
     cap(b,a,y,-.0958,screw,true,.0064)
    }
    // Flexible return contact rides on the wiper strip in the side wall.
    b.box([sign*.079,-.038,-.082],[.016,.065,.03],copper,.002)
    b.box([sign*.079,-.037,-.065],[.012,.051,.006],M.braid,.001)
    b.box([sign*.08,-.037,-.125],[.008,.041,.0108],dark,.001)
    for(const s of hands){
     const a=-.037+s*.014
     const x=sign*.08
     b.tube(bezier([x,a,-.12],[x+sign*.01,a,-.111],[x+sign*.01,a,-.097],[x,a,-.092],7),.0024,copper,8)
    }
   }
   b.box([0,-.011,-.056],[.127,.079,.013],grey,.0033)
   b.face([0,-.011,-.04921],.117,.069,M.portion(enamel,.234,.448,.28,.138))
   b.box([0,.005,-.048],[.073,.011,.005],ash,.0018)
   b.face([0,.005,-.0453],.063,.0051,lamp)
   for(const y of [-.012,-.019,-.026])b.box([0,y,-.046],[.065,.003,.007],screw,.0007)
   for(const sign of hands)for(const k of hands)cap(b,.05*sign,-.011+.026*k,-.049,screw,true,.0048)
  })
 })
}
function link(b:Model,id:Agent,column:number){
 b.at([column*.354,.91,-.002],0,()=>{
  b.box([0,0,-.245],[.343,.638,.087],ash,.004)
  b.face([0,0,-.20121],.318,.588,M.portion(M.photograph('hubCuTrace','#aeb5aa',.483,.086),column===-1?.984:.014,.003,column===-1?-.966:.966,.984))
  for(const side of hands){
   b.box([side*.169,0,-.104],[.014,.635,.196],zinc,.0024)
   b.box([0,.307*side,-.105],[.328,.023,.20],casting,.003)
   b.box([.08*side,0,-.166],[.012,.384,.071],M.copper,.0016)
   b.face([.08*side,0,-.1304],.0087,.37,M.braid)
  }
  guides(b)
  stator(b)
  shoe(b,id)
  for(const side of hands){
   // Pilot light seen through one of the two round holes in the upper rail.
   const i=side*.138
   b.box([i,.177,-.164],[.012,.172,.029],gas,.0013)
   const line=wire(side>0?'#a94628':'#293435')
   b.tube(bezier([side*.128,.257,-.18],[side*.158,.263,-.131],[side*.13,.197,-.092],[side*.052,.263,-.112],10),.0054,line,8)
  }
  port(b,[0,0,.014],.35,.64,.019)
  for(const side of hands)cap(b,side*.165,0,.0142,screw,true,.0045)
 })
}
/** The exposed interior of a pair of spindle drives. The coil and
 * conductor bends are visible from either side of the front panel. */
function conductor(b:Model,i:number){
 b.at([.425*i,1.59,0],0,()=>{
  b.box([0,0,-.161],[.216,.65,.117],ash,.006)
  b.face([0,0,-.1023],.199,.564,M.portion(M.photograph('hubCuTrace','#c2c4c2',.45,.21),.12,.069,.705,.91))
  for(const side of hands){
   const j=side*.162
   b.box([0,j,-.091],[.135,.16,.02],M.iron,.003)
   b.box([0,j,-.078],[.12,.157,.012],zinc,.003)
   const center=i*.009
   b.cylinder([center,j-.065,-.055],[center,j+.065,-.055],.021,dark,14)
   b.cylinder([center,j-.046,-.055],[center,j+.046,-.055],.027,turns,20)
   for(const sign of hands){
    b.cylinder([center,j+sign*.046,-.055],[center,j+sign*.053,-.055],.032,dark,20)
    b.box([center,j+sign*.061,-.071],[.07,.014,.041],baked,.002)
    cap(b,center+sign*.025,j+sign*.061,-.05,screw,false,.0044)
   }
   for(let a=0;a<4;a++){
    const x=(a*.007+.039)*-i
    const col=wire(['#ac4833','#936c39','#272629','#c7c8bc'][a])
    b.tube(bezier([x,j-.044,-.072],[x,j-.097,-.046],[x-i*.013,j-.103,-.031],[x-i*.013,j-.132,-.09],9),.00255,col,7)
   }
   for(const q of hands)b.box([q*.087,j,-.061],[.013,.24,.078],ash,.002)
  }
  port(b,[0,0,.011],.221,.676,.019)
  for(const s of hands)cap(b,.1*s,0,.01125,screw,true,.0046)
 })
}
// White ceramic bezels and opaque, dyed lenses. The speech feed and
// the vote have separate circuits even when the same person is on air.
function telltale(b:Model,id:Agent,x:number,y:number,z:number,scale:number){
 b.at([x,y,z],0,()=>{
  const a=.085*scale
  b.cylinder([0,0,-.016],[0,0,-.004],.112*scale,gas,64)
  b.cylinder([0,0,-.004],[0,0,-.0012],.105*scale,M.surface('#f5f4ea',.31,.08),64)
  b.cylinder([0,0,-.0012],O,a,M.bright(people[id].color,1.8,('v'+id) as Circuit),64)
  b.text([0,-.16*scale,-.012],.243*scale,.065*scale,id.toUpperCase(),'#fffcf5','label',.25,'read')
 })
}
export function gridRepeater(b:Model){
 b.box([0,1.902,.107],[.85,.594,.076],dark,.006)
 for(const s of hands)for(const t of hands)cap(b,.395*s,1.902+.265*t,.145,zinc,true,.006)
 b.text([0,2.1,.147],.458,.045,'POWER GRID','#edf2f2','label',.23,'read')
 for(const [i,id] of agents.entries())telltale(b,id,(i-1)*.27,1.91,.159,1)
}
export function voteCells(b:Model){
 b.box([0,2.055,.033],[.505,.105,.03],dark,.006)
 b.text([0,2.055,.05],.427,.047,'POWER GRID','#edf2f2','label',.23,'read')
 for(const [i,id] of agents.entries()){
  const x=(i-1)*.354
  link(b,id,i-1)
  // Clip to the stationary top rail, above the moving bridge.
  b.box([x,1.175,.029],[.269,.136,.026],dark,.005)
  for(const s of hands)cap(b,x+.113*s,1.175,.042,zinc,true,.004)
  telltale(b,id,x,1.193,.056,.423)
 }
 for(const sign of hands)conductor(b,sign)
}

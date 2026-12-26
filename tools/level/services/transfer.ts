/** Five DIN courses below the selector. Coordinates come from a 718 square
 * measurement print of the distribution survey. The bottom terminal course
 * is out of view. Keep sleeves on the backing and bring devices forward from
 * their own rail, with no second image of the same device underneath. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {Z,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,dinRail,gun,hinge,navy,satin,mountingSheet,trunkInsert} from './hardware.ts'

const stock=M.area('distribution','#eeeeeb',.536,.184)
const casing=M.surface('#d1d2c9',.521,.05,'consoleCream')
const blue=M.surface('#336895',.492,.028,'abs')
const charcoal=M.surface('#484948',.521,.053,'abs')
const orange=M.surface('#ec761b',.401,.027,'pushBoot')
const back=M.surface('#a1a6a5',.472,.521,'zinc')
// The square runtime cache holds a 2160 x 3840 portrait original.
const unit=.000894,pitch=unit*9/16
const point=(u:number,v:number,z:number):Vec=>[(u-359)*pitch,(311-v)*unit,z]

function face(b:Model,l:number,t:number,r:number,d:number,z:number,edge=0){
 b.face(point((l+r)/2,(t+d)/2,z),(r-l)*pitch-2*edge,(d-t)*unit-2*edge,M.portion(stock,l/718,t/718,(r-l)/718,(d-t)/718))
}
function device(b:Model,l:number,t:number,r:number,d:number,front:number,paint:M.Paint,base=.0374){
 const width=(r-l)*pitch,height=(d-t)*unit,depth=front-base
 const bevel=Math.min(.0013,depth*.19,width*.084,height*.084)
 b.box(point((l+r)/2,(t+d)/2,(front+base)/2),[width,height,depth],paint,bevel)
 face(b,l,t,r,d,front+.00016,bevel*.76)
}

function branch(b:Model,l:number,r:number){
 const x=(l+r)/2
 device(b,l,182,r,253,.093,casing)
 device(b,l+1,209,r-1,226,.103,charcoal,.093)
 for(const y of [189,246]){
  b.cylinder(point(x,y,.0929),point(x,y,.0944),.0041,gun,12)
  b.disc(point(x,y,.0945),Z,.0033,satin,12)
  b.at(point(x,y,.0946),0,()=>b.face([0,0,0],.0052,.001,gun),0,Math.sin(x*.29+y))
 }
}

/** Lead the short bundles over the folded steel end lips into each wireway.
 * The slotted inserts continue out of sight behind the door channels. */
function loom(b:Model,s:number){
 const x=.274*s
 b.box([x,0,.0475],[.096,.559,.035],casing,.003)
 trunkInsert(b,[x,0,.0652],.091,.553)
 for(const edge of pair)b.box([x+.046*edge,0,.066],[.004,.554,.006],casing,.001)
 for(let j=0;j<7;j++){
  const y=(j-3)*(.553/6)
  b.box([x,y,.066],[.094,.006,.0035],casing,.001)
  for(const a of pair)b.box([x+a*.039,y,.068],[.008,.01,.004],back,.001)
 }
 const sleeves=[M.surface('#42688e',.509,.023,'lead'),M.conduit,M.surface('#ede5cc',.493,.04,'lead')]
 for(const [i,v] of [0,147,275,397,499,606].entries()){
  const h=point(359,v+7,0)[1],sign=v>310?1:-1
  for(let j=0;j<3;j++){
   const y=h+.0039*(j-1),z=.0425+.0017*j
   const start:Vec=[s*.1778,y,z],end:Vec=[s*.227,y+.019*sign,z+.0047]
   const line=bezier(start,[s*.198,y,z],[s*.206,end[1],end[2]],end,7)
   b.cable(line,.00162,sleeves[(i+j+(s>0?0:1))%3],7)
  }
 }
}

function controls(b:Model){
 // Galvanised folded backing. Keep only exposed wires, ducts and entrances
 // from the source photograph, so the gaps read down to metal at an angle.
 b.box([0,0,.0289],[.677,.563,.0016],back)
 for(const s of pair){
  mountingSheet(b,[s*.25,0,.0299],.149,.556)
  loom(b,s)
 }
 for(const [top,bottom] of [[14,34],[120,147],[161,181],[254,275],[289,305],[370,397],[411,427],[482,499],[512,527],[584,606]]){
  face(b,5,top,713,bottom,.0301)
 }
 for(const y of [0,147,275,397,499,606])device(b,5,y,713,y+14,.055,casing,.0302)
 for(const y of [84,218,340,454,557])dinRail(b,point(359,y,.03),.391)
 // PLC, Ethernet switch, relay bank, field terminals and vented supply.
 device(b,50,35,101,118,.089,charcoal)
 device(b,107,54,138,112,.078,gun)
 device(b,176,39,303,119,.094,navy)
 device(b,215,55,298,108,.098,charcoal,.094)
 for(const x of [304,331,359,388])device(b,x,39,x+26,119,.093,charcoal)
 for(const x of [456,485,513,541])device(b,x,45,x+27,114,.086,gun)
 device(b,574,63,628,105,.073,blue)
 device(b,646,33,708,117,.096,back)
 // Two sets of branch protectors, split by a common test device.
 const edges=[27,60,93,127,159,191,222,251,280,309,338,368]
 for(let i=1;i<edges.length;i++)branch(b,edges[i-1]+.45,edges[i]-.45)
 device(b,402,182,476,253,.092,casing)
 device(b,450,201,470,216,.097,gun,.092)
 for(let i=0;i<6;i++)branch(b,533+28*i,560+28*i)
 // Signal conditioning, narrow output relays and blue commoning rails.
 for(const x of [27,58,90,120,149,178,207,236,265,294,323])
  device(b,x,306,x+28,369,.087,charcoal)
 device(b,376,318,454,363,.072,blue)
 for(const x of [496,524,552,582,612,643,675]){
  device(b,x,314,x+27,369,.081,gun)
  device(b,x+3,333,x+24,353,.093,orange,.081)
 }
 // Four service sockets, two protectors and field terminals.
 device(b,25,428,98,481,.084,casing)
 for(const x of [111,167,223,279])device(b,x,430,x+55,478,.083,orange)
 device(b,352,428,402,481,.083,casing)
 for(const x of [403,436])device(b,x,428,x+31,481,.089,casing)
 for(const x of [503,566,628])device(b,x,433,x+60,477,.077,blue)
 // Lower timing relays, with narrow adjusters visible through the cover.
 for(const x of [43,78,113,148,183])device(b,x,529,x+34,582,.087,charcoal)
 for(const x of [229,256,291,325,359,385]){
  const w=x===229||x===359||x===385?25:33
  device(b,x,529,x+w,582,.085,casing)
  const p=x+w/2
  b.cylinder(point(p,559,.085),point(p,559,.089),.0043,gun,12)
  b.at(point(p,559,.0891),0,()=>b.face([0,0,0],.0064,.0011,satin),0,Math.cos(p*.073)*1.61)
 }
 for(const x of [425,460,494,530])device(b,x,529,x+33,582,.087,blue)
 for(const x of [568,628])device(b,x,536,x+58,577,.073,blue)
}

export function controlWindow(b:Model){
 b.at([-.192,.488,0],0,()=>{
  controls(b)
  for(const s of pair){
   b.box([s*.352,0,.0705],[.039,.572,.085],gun,.004)
   b.box([0,s*.287,.07],[.669,.008,.084],navy,.002)
   for(const t of pair){
    const x=s*.353,y=t*.267
    b.cylinder([x,y,.1127],[x,y,.114],.0101,M.rubber,16)
    domeScrew(b,[x,y,.1201],.0064,x*6+y)
   }
  }
  b.box([0,0,.117],[.745,.574,.006],M.clear,.002)
  b.box([-.398,0,.074],[.043,.57,.092],navy,.004)
  for(const y of [-.184,.158])hinge(b,[-.386,y,.1201],.134,.01)
 })
}

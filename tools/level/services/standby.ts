/** Single reserve transfer column, local controls face the service corridor. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {Z,O,TAU} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import * as I from '../instrument.ts'
import {controlWindow} from './transfer.ts'
import {cartridge} from './breakers.ts'
import {form} from './formed.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,satin,gun,paper,navy,brass,vulcan,scarlet,body,stud,boltBase,ring,dinRail,mountingSheet,telltale} from './hardware.ts'

const amber=M.bright('#ffe291',2.6,'standby')
const grip=M.surface('#e7a529',.393,.191,'grip')
const cera=M.surface('#ede9dd',.223,.011,'pearlCeramic')

// On a pressure gauge the central spindle hides the hub and the crimp hides
// the outer edge. Keep independent samples on the exposed paper between them.
function printedScale(b:Model,m:M.Paint,radius:number,N:number){
 const {s,style}=b.patchData(m)
 const [x,y,w,h]=m.uv!
 const rings=[.119,.293,.527,.741,.868,.936,1]
 const n=b.frame.axis(Z),base=s.vertices
 s.reserve(rings.length*N+1,N*3*(rings.length*2-1))
 const point=(u:number,v:number)=>s.put(b.frame.world([u*radius,v*radius,.0453]),n,x+(.5+.5*u)*w,y+(.5-.5*v)*h,style)
 point(0,0)
 for(const [j,r] of rings.entries()){
  const a=s.vertices
  for(let i=0;i<N;i++){
   const angle=i*TAU/N
   point(r*Math.cos(angle),r*Math.sin(angle))
   const p=a+i,q=a+(i+1)%N
   if(j)s.quad(p-N,p,q,q-N)
   else s.tri(base,p,q)
  }
 }
}

export function dial(b:Model,p:Vec,R:number,mode:'bar'|'volts'|'live'='bar',at=0){
 const volts=mode!=='bar',N=volts?64:40
 b.at(p,0,()=>{
  b.cylinder([0,0,-.012],[0,0,.026],R*1.08,M.rubber,N)
  b.lathe([0,0,.019],[0,0,.044],[[0,R*1.101],[.22,R*1.123],[.88,R*1.111],[1,R*1.034]],satin,N)
  b.disc([0,0,.0446],Z,R,paper,N)
  const print=M.photograph(volts?'feedMeter':'gaugeFace','#fffbf5',.56,.074)
  const dial=volts?M.portion(print,.195,.011,.61,.978):M.portion(print,.201,.012,.598,.976)
  printedScale(b,dial,R*.982,N)
  ring(b,[0,0,.047],R*.994,.004,gun,N,8)
  b.at([0,volts?-.424*R:0,0],0,()=>{
   b.cylinder([0,0,.0452],[0,0,.047],R*.049,satin,16)
   function hand(){
    const k=volts?1.303:1.08
    b.box([0,.373*R*k,.05],[.032*R,.79*R*k,.002],M.abs,.0007)
    b.box([0,.716*R*k,.0504],[.026*R,.144*R*k,.002],scarlet,.0005)
    // The pointer, collet and spun cap turn as a single assembly.
    b.cylinder([0,0,.04705],[0,0,.056],R*.077,M.abs,32)
    b.disc([0,0,.0564],Z,.041*R,brass,24)
   }
   if(mode==='live')b.act([0,0,.05],{type:'station',id:'power',part:'needle'},hand,-.94)
   else b.at(O,0,hand,0,at)
  })
  b.disc([0,0,.059],Z,R,M.clear,N)
  ring(b,[0,0,.058],R*1.041,.006,satin,N,8)
  for(let j=0;j<4;j++){
   const a=(j+.5)*TAU/4
   domeScrew(b,[1.045*R*Math.cos(a),1.045*R*Math.sin(a),.063],.0035,j*1.48)
  }
 })
}

function selector(b:Model){
 b.at([0,1.054,0],0,()=>{
  b.cylinder([0,0,-.019],[0,0,.025],.216,satin,44)
  b.cylinder([0,0,.021],[0,0,.034],.203,M.abs,44)
  b.disc([0,0,.0346],Z,.194,navy,44)
  ring(b,[0,0,.035],.195,.003,M.ferrule,44)
  for(let i=-1;i<=1;i++){
   b.at(O,0,()=>{
    b.box([0,.166,.035],[.019,.031,.003],i===0?M.labelWhite:M.caution,.001)
    b.box([0,.14,.037],[.032,.012,.009],M.rubber,.002)
    b.box([0,.137,.041],[.016,.014,.009],satin,.002)
    b.text([0,.246,.014],.104,.021,['DISPATCH','FREE','CRADLE'][i+1],K.char,'label')
   },0,-i*.486)
  }
  for(let j=0;j<5;j++){
   const a=(j+1)*TAU/7
   stud(b,[Math.sin(a)*.174,Math.cos(a)*.174,.035],.009)
  }
  b.cylinder([0,0,.034],[0,0,.073],.095,M.darkSteel,28)
  b.cylinder([0,0,.068],[0,0,.085],.075,brass,20)
  b.cylinder([0,0,.081],[0,0,.095],.066,vulcan,24)
  b.act([0,0,.082],{type:'station',id:'power',part:'toggle'},()=>{
   b.cylinder([0,0,.09505],[0,0,.149],.058,satin,28)
   b.box([0,.019,.1124],[.032,.211,.034],M.ochre,.005)
   b.box([0,.131,.112],[.019,.037,.024],M.ivory,.005)
   b.box([0,.105,.131],[.008,.068,.007],M.ivory,.002)
   form(b,[0,0,.181],[.045,.172,.094],grip,.018,.006)
   b.box([0,0,.226],[.027,.148,.007],I.cap,.003)
   b.box([0,.049,.229],[.009,.037,.003],M.ivory,.001)
   for(const s of pair){
    form(b,[0,.084*s,.181],[.052,.015,.098],M.ochre,.02,.004)
    for(let i=0;i<8;i++)b.box([s*.022,-.056+.016*i,.192],[.006,.005,.059],vulcan,.0017)
   }
   domeScrew(b,[0,0,.23],.006,.19)
  })
  
 })
}

/** The loom from the floor gland is visible under the lifted rear inspection panel.
 * Copper parallel bars bear on ribbed standoffs, segregated by phase shields. */
function bus(b:Model){
 b.box([0,.713,0],[1.316,1.111,.056],gun,.008)
 mountingSheet(b,[0,.725,.0284],1.17,1.099)
 for(let i=0;i<3;i++){
  const y=.627+i*.183
  for(const x of [-.397,-.179,.179,.397]){
   b.cylinder([x,y,.026],[x,y,.103],.035,cera,12)
   for(let k=0;k<3;k++)b.cylinder([x,y,.041+k*.019],[x,y,.05+k*.019],.046,cera,10)
  }
  b.box([0,y,.113],[1.109,.078,.023],M.copper,.004)
  for(const x of [-.397,-.179,.179,.397])stud(b,[x,y,.1245],.017,brass)
  for(const s of pair){
   const x=s*(.109+i*.178)
   b.box([x,y-.039,.1335],[.047,.124,.018],M.copper,.003)
   const lug=M.photograph('copperLug','#eed9ce',.378,.716)
   b.face([x,y-.039,.1427],.042,.118,M.portion(lug,s>0?.267:.534,.019,.194,.968))
   stud(b,[x,y,.1429],.012)
   b.cylinder([x,y-.146,.161],[x,y-.064,.161],.024,[M.amber,M.redPaint,M.bluePaint][i],12)
   b.cable([[x,y-.142,.161],[x,y-.224,.161],[x+.026*s,.347,.184],[x,.238,.108],[x,.142,.108]],.019,M.conduit,12,.042)
   b.cylinder([x,.118,.108],[x,.176,.108],.035,satin,6)
  }
 }
 for(const side of pair)b.box([side*.612,.704,.12],[.045,1.187,.23],navy,.007)
 b.box([0,1.289,.119],[1.267,.047,.232],gun,.007)
 b.box([0,.143,.119],[1.267,.05,.233],gun,.006)
 b.box([0,.722,.227],[1.23,1.109,.007],M.clear,.002)
 for(const s of pair){
  b.box([s*.606,.717,.234],[.039,1.131,.016],satin,.003)
  for(const v of [.199,.458,.917,1.248])domeScrew(b,[s*.606,v,.243],.006,s*v)
 }
}
export function standby(b:Model){
 I.station(b,'power',()=>{
  b.solid([0,.79,-.322],[1.414,1.58,1.044])
  // Side grilles project beyond the steel returns. Allow 2 mm at curved contacts.
  b.solid([0,.71,-.291],[1.518,.82,.346],'trim')
  b.box([0,.066,-.392],[1.436,.132,.944],gun,.009)
  b.box([0,.132,-.378],[1.419,.067,.902],satin,.008)
  b.box([0,.762,-.289],[1.368,1.225,.535],body,.018)
  b.at([0,1.104,-.01],0,()=>form(b,O,[1.347,.041,.538],M.surface('#e4e1d7',.407,.122,'consoleCream'),.03,.005,{steps:9}),Math.PI/2)
  b.box([0,1.434,-.297],[1.37,.199,.542],navy,.011)
  b.box([0,1.543,-.298],[1.404,.037,.589],gun,.007)
  // Transfer relay strip. The centre bank uses the same standby circuit as the selector.
  b.box([0,1.441,-.014],[.857,.16,.054],gun,.006)
  mountingSheet(b,[0,1.441,.014],.823,.136)
  dinRail(b,[0,1.441,.0143],.801)
  for(const side of pair)b.box([0,1.441+side*.062,.022],[.802,.011,.014],gun,.002)
  for(let j=0;j<8;j++){
   const dx=(j-3.5)*.1
   b.box([dx,1.439,.037],[.074,.105,.03],M.abs,.005)
   for(const side of pair){
    const x=dx+side*.021
    b.cable([[x,1.485,.033],[x,1.497,.042],[x+side*.014,1.503,.039],[x+side*.017,1.502,.022]],.003,side===1?M.rubber:grip,7,.006)
    b.cylinder([x,1.485,.033],[x,1.494,.04],.0045,M.ferrule,8)
   }
   b.box([dx,1.426,.052],[.052,.054,.018],navy,.003)
   b.face([dx,1.476,.053],.033,.01,amber)
   b.tube([[dx-.034,1.407,.033],[dx-.034,1.407,.067],[dx+.034,1.407,.067],[dx+.034,1.407,.033]],.0023,satin,6,.004)
   b.tube([[dx-.032,1.463,.033],[dx-.032,1.463,.056],[dx+.032,1.463,.056],[dx+.032,1.463,.033]],.0023,satin,6,.004)
   adjustment(b,[dx,1.426,.06],.187*Math.sin(j*4.731)-.051)
  }
  b.box([0,1.444,.077],[.828,.137,.006],M.clear,.002)
  for(const s of pair){
   for(const j of pair){
    b.cylinder([s*.406,1.444+j*.054,.011],[s*.406,1.444+j*.054,.081],.008,gun,12)
    domeScrew(b,[s*.406,1.444+j*.054,.081],.006,j*.91)
   }
   const x=s*.644
   b.box([x,.499,-.006],[.036,.642,.031],navy,.003)
   for(const y of [.204,.741,.886,1.332])stud(b,[x,y,.011],.009)
   b.box([s*.563,1.455,-.019],[.174,.112,.029],M.abs,.007)
   for(const k of [-1,0,1])b.face([s*.563,1.454+k*.024,-.003],.119,.013,amber)
   for(const sign of pair)boltBase(b,.653*s,.168,-.37+.372*sign,.017)
   b.at([s*.685,.729,-.291],s*Math.PI/2,()=>{
    b.box(O,[.448,1.068,.032],M.service,.007)
    K.grille(b,[0,.283,.031],.356,.215)
    K.grille(b,[0,-.243,.031],.356,.368)
    K.rivets(b,[0,0,.017],.409,1.023)
   })
  }
  b.at([0,0,-.565],Math.PI,()=>bus(b))
  selector(b)
  dial(b,[.424,1.146,.018],.118,'live')
  for(const s of pair)telltale(b,[.424+s*.081,.889,.012],.015,s>0?amber:I.ledOrange)
  I.meter(b,[-.421,1.151,.038],.345,'power')
  for(let i=0;i<3;i++)telltale(b,[-.521+i*.101,.888,.012],.015,i===1?amber:M.pilot)
  b.box([0,.488,.001],[1.206,.611,.055],navy,.01)
  controlWindow(b)
  b.box([.383,.48,.049],[.356,.551,.044],gun,.006)
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)
   cartridge(b,[.383+(i-.5)*.161,.582+(.5-j)*.13,.071],i+1,j+2,i===1&&j===1,.59)
  K.grille(b,[.384,.302,.088],.269,.116)
  K.rivets(b,[.383,.48,.072],.339,.523)
  b.box([0,.018,.147],[1.336,.036,.143],gun,.005)
  b.top([0,.037,.147],1.301,.117,M.zinc)
 })
}

/** A shallow driver slot cut across two raised halves of a turned head. */
function adjustment(b:Model,p:Vec,angle:number){
 b.at(p,0,()=>{
  b.lathe(O,[0,0,.009],[[0,.0158],[.21,.0172],[.72,.0172],[.883,.0168],[1,.0154]],M.ferrule,32,false)
  b.disc([0,0,.0064],Z,.0172,M.darkSteel,32)
  for(const sign of pair)b.at(O,0,()=>{
   const r=.01545,gap=.00152
   // A chord splits the head. Preserve the brushing right to both ends.
   const {s,style}=b.patchData(satin)
   const N=28,k=s.vertices,a=Math.asin(gap/r)
   const point=(x:number,y:number)=>s.put(b.frame.world([x,y,.009]),b.frame.axis(Z),x*satin.repeat,y*satin.repeat,style)
   s.reserve(N+2,N*3)
   point(0,gap)
   for(let i=0;i<=N;i++){
    const t=a+(Math.PI-2*a)*i/N
    point(Math.cos(t)*r,Math.sin(t)*r)
    if(i)s.tri(k,k+i,k+i+1)
   }
   b.at([0,gap,.0077],0,()=>b.plane(O,[.0307,0,0],[0,0,.0026],gun))
  },0,sign===1?0:Math.PI)
 },0,angle)
}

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
import {pair,satin,gun,paper,navy,brass,vulcan,scarlet,body,stud,boltBase,ring,mountingSheet,panelScrews,telltale} from './hardware.ts'

const amber=M.bright('#ffe291',2.6,'standby')
const grip=M.surface('#e7a529',.393,.191,'grip')
const cera=M.surface('#ede9dd',.223,.011,'pearlCeramic')
const fascia=M.surface('#576168',.529,.221,'powder')
const inset=M.surface('#222b31',.478,.187,'powder')
const brushed=M.surface('#a2abad',.355,.657,'aluminum')
const lettering='#e7eae7'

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
 b.at([0,1.067,0],0,()=>{
  b.cylinder([0,0,.011],[0,0,.026],.184,M.rubber,64)
  b.lathe([0,0,.022],[0,0,.041],[[0,.178],[.22,.179],[.78,.174],[1,.168]],brushed,64)
  b.disc([0,0,.0415],Z,.168,inset,64)
  ring(b,[0,0,.042],.1613,.0016,M.darkSteel,64)

  // The engraved outer scale and the moving pointer share the transfer pivot.
  const arc=Array.from({length:21},(_,i):Vec=>{
   const a=(i-10)*.054
   return [Math.sin(a)*.139,Math.cos(a)*.139,.043]
  })
  b.tube(arc,.00165,brushed,8)
  for(const i of [-1,0,1])b.at(O,0,()=>{
   b.box([0,.146,.046],[.009,.025,.005],i===0?M.ivory:grip,.0012)
  },0,-i*.485)
  for(const s of pair)domeScrew(b,[s*.112,-.105,.044],.005,s*.74,brushed)

  b.cylinder([0,0,.041],[0,0,.055],.073,gun,44)
  b.lathe([0,0,.053],[0,0,.074],[[0,.068],[.29,.069],[.68,.064],[1,.061]],brushed,44)
  b.cylinder([0,0,.075],[0,0,.095],.051,M.rubber,36)
  b.act([0,0,.086],{type:'station',id:'power',part:'toggle'},()=>{
   b.cylinder([0,0,.092],[0,0,.117],.044,gun,36)
   b.box([0,.027,.101],[.056,.186,.031],brushed,.007)
   b.box([0,.122,.116],[.023,.028,.015],M.ochre,.0024)
   b.box([0,.129,.124],[.012,.014,.004],M.ivory,.001)
   b.at([0,.006,.135],0,()=>{
    form(b,O,[.061,.044,.142],vulcan,.014,.006,{steps:7,facets:4})
    form(b,[0,.021,-.023],[.042,.008,.069],I.cap,.009,.0022,{steps:5})
    for(const sign of pair)for(let i=0;i<5;i++)
     b.box([sign*.028,.003,-.039+i*.015],[.005,.022,.006],M.rubber,.0016)
    b.top([0,.0254,-.026],.018,.034,grip)
   },Math.PI/2)
  })
 })
}

function transferControls(b:Model){
 b.at([0,1.109,-.01],0,()=>form(b,O,[1.328,.042,.535],fascia,.021,.004,{steps:8}),Math.PI/2)
 panelScrews(b,[0,1.109,.011],1.253,.46,.006,brushed)
 b.box([0,1.446,.002],[1.275,.115,.024],inset,.005)
 b.text([-.38,1.447,.0145],.432,.049,'Standby Feed',lettering,'wide',.15,'work','left')
 b.text([.484,1.447,.0147],.127,.022,'Reserve',lettering,'label',.1,'work')
 telltale(b,[.582,1.446,.014],.009,amber)
 for(const [x,label,width] of [[-.154,'Phone Team',.134],[0,'Idle',.057],[.153,'Eve’s Cradle',.141]] as const){
  b.text([x,1.302,.013],width,.027,label,lettering,'label',.2,'work')
  b.face([x,1.279,.0127],width*.63,.0021,x===0?brushed:grip)
 }
 I.meter(b,[-.421,1.151,.038],.345,'power',1.48)
 selector(b)
 b.text([.424,1.299,.013],.173,.023,'Line Voltage',lettering,'label',.15,'work')
 dial(b,[.424,1.146,.018],.118,'live')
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
  b.box([0,1.434,-.297],[1.37,.199,.542],navy,.011)
  b.box([0,1.543,-.298],[1.404,.037,.589],gun,.007)
  for(const s of pair){
   const x=s*.644
   b.box([x,.499,-.006],[.036,.642,.031],navy,.003)
   for(const y of [.204,.741,.886,1.332])stud(b,[x,y,.011],.009)
   for(const sign of pair)boltBase(b,.653*s,.168,-.37+.372*sign,.017)
   b.at([s*.685,.729,-.291],s*Math.PI/2,()=>{
    b.box(O,[.448,1.068,.032],M.service,.007)
    K.grille(b,[0,.283,.031],.356,.215)
    K.grille(b,[0,-.243,.031],.356,.368)
    K.rivets(b,[0,0,.017],.409,1.023)
   })
  }
  b.at([0,0,-.565],Math.PI,()=>bus(b))
  transferControls(b)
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

/** Paired moving leaves, including everything installed on each moving panel.
 * The negative space inside the grip is a real cut in the meeting stile.
 * Corresponding pulls on opposite faces are isolated by a central steel web. */
import {gates,gateNames,type GateID,type Room} from '../../../shared/site.ts'
import {Vector2} from 'three'
import {facing,type Model} from '../geometry.ts'
import {Z,O} from '../frame.ts'
import * as M from '../material.ts'
import {press,round,circle} from '../formed.ts'
import {fixing,mould} from './profiles.ts'

const seal=M.surface('#2c3031',.66,.015,'rubberBoot')
const anodized=M.surface('#979fa2',.32,.739,'aluminum',2.56)
const blackOxide=M.surface('#43484a',.489,.485,'iron',5.1)
const brightRim=M.surface('#cacac5',.344,.797,'chrome',3.46)
const grab=M.surface('#acafae',.316,.792,'swirls')
const glider=M.surface('#555a5f',.554,.14,'nylon')
const lining=M.surface('#606261',.445,.537,'steel')
const wipe=M.surface('#24272a',.777,.034,'tapePile')
const pullMetal=M.portion(M.photograph('pocketWear','#ecedee',.319,.767),.211,.019,.578,.953)
const doorH=1.188,plateH=.228,plateW=.078
const header=.121,boot=.264,start=.011,stop=.012
const nose=.118,rear=.067

function cylinder(b:Model,front:boolean){
 // The barrel sleeve fits the plate bore. Only the escutcheon projects
 // over the edge of that hole. The plug turns inside a shadowed annulus.
 const y=-.080
 b.cylinder([0,y,.0307],[0,y,.0348],.0158,M.rubber,20,false)
 b.disc([0,y,.0348],Z,.0158,M.obsidian,24)
 b.lathe([0,y,.0348],[0,y,.0381],[[0,.0172],[.38,.0172],[.77,.01595],[1,.01436]],brightRim,24,false)
 press(b,circle(0,y,.01436,24),[circle(0,y,.0113,24)],.03869,.00059,
  anodized,grab,.00019,.00015)
 if(front){
  // Mill the asymmetric keyway through the plug, including its wards.
  // A dark backing is visible 4.88 mm below the lip at oblique angles.
  const way=[[-.8,5.65],[.73,5.65],[1.2,3.92],[.43,3.24],[.43,2.16],[1.31,1.51],
   [1.31,-.48],[.64,-1.21],[.64,-2.11],[1.48,-2.65],[1.48,-5.43],[-1.51,-5.43],
   [-1.51,-3.42],[-.69,-2.71],[-.69,-1.57],[-1.62,-.97],[-1.62,.86],[-.78,1.67],
   [-.78,2.35],[-1.46,3.19]].map(([x,v])=>new Vector2(x*.001,y+v*.001))
  press(b,circle(0,y,.0106,24),[way],.03968,.00488,M.brass,
   M.surface('#6d572d',.392,.692,'brassPull'),.00029,.00014)
 }else{
  b.cylinder([0,y,.0348],[0,y,.03968],.0106,grab,20,false)
  b.disc([0,y,.03968],Z,.0106,anodized,20)
  mould(b,0,y,[[.03968,.007,.022,.003],[.043,.006,.021,.00265],[.047,.0042,.0174,.0018]],grab,brightRim,2)
 }
}
function pull(b:Model,hand:number,active:boolean,outside:boolean){
 const foot=active?-.0595:-.074
 const top=.093,cy=(foot+top)/2,ht=top-foot
 // The draw neck is rolled over the opening. The widening undercut allows
 // fingers behind the lip without protruding into the sliding pocket.
 const holes=[round(0,cy,.046,ht,.0094)]
 if(active)holes.push(circle(0,-.080,.0159,20))
 press(b,round(0,0,plateW,plateH,.009),holes,.0348,.0038,pullMetal,grab,.001,.00068)
 mould(b,0,cy,[[.031,.046,ht,.0094],[.0285,.047,ht+.001,.0094],[.024,.056,ht+.005,.011],
  [.020,.061,ht+.012,.013],[.0152,.0608,ht+.014,.013],[.0125,.056,ht+.011,.012],
  [.0116,.050,ht+.006,.011]],lining,M.portion(pullMetal,hand>0?.063:.669,.17,.268,.62),4)
 // These machine screws enter the stile above and below the opening.
 for(const side of [-1,1])for(const j of [-1,1]){
  const x=side*.0274,y=j*.1023
  fixing(b,[x,y,.0348],.00365,side*.11+j*.91)
 }
 if(active)cylinder(b,outside)
}
function meeting(b:Model,x:number,h:number,side:number,metal:M.Paint){
 const mid=(h-stop+start)*.5,high=h-stop-start
 const cradle=(nose-plateW+.006)*.5
 // Split stile formed around the actual through-cut. The pressed sleeve
 // can be replaced through either face without removing the whole leaf.
 for(const u of [-1,1])b.box([x+u*(nose-cradle)*.5,mid,0],[cradle,high,.062],metal,.0013)
 const inner=nose-2*cradle
 const upper=doorH+plateH/2-.003,lower=doorH-plateH/2+.003
 for(const [a,d] of [[start,lower],[upper,h-stop]]){
  b.box([x,(a+d)/2,0],[inner,d-a,.062],metal,.00125)
 }
 b.box([x,doorH,0],[inner,upper-lower,.019],blackOxide)
 const edge=x-side*nose/2
 // Two compressible contact blades meet at x=0 when the motor is closed.
 b.box([edge-side*.0008,mid,0],[.0016,high,.056],seal,.00051)
 for(const f of [-1,1])b.box([edge-side*.0018,mid,f*.0208],[.0004,high-.001,.0111],wipe)
}
function inset(b:Model,id:GateID,facing:Room,k:number):M.Paint{
 const cold=facing==='ops'||facing==='staff'||facing==='lobby'
 const material=gates[id].kind==='hatch'?'baySkin':facing==='plant'?'gearDoor':cold?'doorPorcelain':'steelDoor'
 const ink=material==='baySkin'?'#d1dfeb':facing==='compute'?'#edf3f6':'#faf9f7'
 const panel=M.photograph(material,ink,material==='baySkin'?.407:.448,.067)
 // Preserve the grain aspect and do not mirror the same matt surface on
 // every door. Crop from the sheet at actual door proportions.
 const dy=.941-(Math.abs(k)%4)*.009
 const dx=dy*((gates[id].width*.5-.004-nose-rear)/((gates[id].kind==='hatch'?2.44:2.64)-header-boot))*16/9
 const shift=.03+(1-dx-.056)*(.5+.49*Math.sin(k*2.471))
 return M.portion(panel,k<0?shift+dx:shift,.018+(Math.abs(k)%3)*.011,k<0?-dx:dx,dy)
}
function glazingStops(b:Model,x:number,width:number,bottom:number,top:number){
 const y=(bottom+top)*.5,h=top-bottom
 for(const k of [-1,1]){
  b.box([x+k*(width/2-.009),y,.016],[.018,h,.030],anodized,.0018)
  b.box([x+k*(width/2-.0194),y,.01004],[.004,h,.00856],seal,.00086)
  b.box([x,y+k*(h/2-.009),.016],[width-.036,.018,.030],anodized,.0016)
  b.box([x,y+k*(h/2-.0194),.01004],[width-.042,.004,.00856],seal,.00086)
 }
}
function shoe(b:Model,width:number,k:number){
 const h=.229,w=width-.037,thick=.00127,y=.1355
 const skin=M.photograph('kickWear','#ebedf0',.468,.688)
 const cw=.832+.071*Math.sin(1.457*k),ch=cw*h/w*16/9
 b.box([0,y,.031+thick*.5],[w,h,thick],anodized,.000245)
 b.face([0,y,facing(.031+thick,.03339)],w-.00054,h-.00054,
  M.portion(skin,.033+.024*Math.sin(k),.975-ch-.022*Math.cos(k*1.367),cw,ch))
 const n=w>.94?6:5
 for(let i=0;i<n;i++)for(const j of [-1,1]){
  const x=(w-.030)*(i/(n-1)-.5)
  fixing(b,[x,y+j*(h/2-.013),.03343],.00345,(k+i*4.27+j)*1.19)
 }
}
/** Local +X follows the header. A translating actor groups the entire leaf. */
export function leaf(b:Model,id:GateID,h:number,side:1|-1){
 const g=gates[id],glass=g.kind==='glass',hatch=g.kind==='hatch'
 const width=g.width*.5-.004,L=width*.5,mid=(h-stop+start)*.5
 const first=-side*(L-nose*.5),last=side*(L-rear*.5)
 const center=side*(nose-rear)*.5,span=width-nose-rear
 const trim=glass?anodized:hatch?blackOxide:M.surface('#8e9699',.395,.667,'aluminum')
 const low=boot,top=h-header,seed=gateNames.indexOf(id)+1
 meeting(b,first,h,side,trim)
 b.box([last,mid,0],[rear,h-start-stop,.062],trim,.00265)
 b.box([center,(low+start)/2,0],[span,low-start,.062],trim,.00165)
 b.box([center,(h-stop+top)/2,0],[span,h-stop-top,.062],trim,.0019)
 if(glass){
  // A closed laminated lite. Transmission has an entry and exit surface
  // in Cycles. Return the four edges into the 18 mm glazing beads.
  b.box([center,(low+top)/2,0],[span-.036,top-low-.036,.01152],M.clear)
 }else{
  b.box([center,(low+top)/2,0],[span,top-low,.058],M.iron)
 }
 // Suspension hangers with separate shoulder washers in the head track.
 for(const t of [-1,1]){
  const sx=t*(L-.142)
  b.box([sx,h-.005,0],[.096,.014,.028],M.zinc,.00136)
  b.cylinder([sx,h+.002,0],[sx,h+.039,0],.0066,M.ferrule,10,false)
  b.cylinder([sx,h+.002,0],[sx,h+.010,0],.011,grab,6,false)
  b.box([sx,h+.048,0],[.101,.018,.038],M.iron,.002)
  if(t===-side)b.box([sx,h+.0635,side*.011],[.033,.013,.010],M.zinc,.0014)
  for(const d of [-1,1]){
   const x=sx+d*.034
   for(const hand of [-1,1]){
    // Separate wheels sit outboard of the web. The pins pass through
    // the hanger, with the exposed shoulder proud of the wheel rim.
    b.cylinder([x,h+.048,.019*hand],[x,h+.048,.021*hand],.009,M.ferrule,8,false)
    b.cylinder([x,h+.048,.021*hand],[x,h+.048,.0318*hand],.0138,glider,12)
    b.cylinder([x,h+.048,.0318*hand],[x,h+.048,.0345*hand],.0054,grab,8)
   }
  }
 }
 // The guide wipe clears the 6.35 mm sill by a fraction of a millimetre.
 for(const d of [-1,1])b.box([0,.00873,.019*d],[width-.004,.00454,.0055],wipe)
 for(const d of [-1,1])b.at(O,d===1?0:Math.PI,()=>{
  const sign=side*d,seeded=sign*(seed*7+d)
  const room=d>0?g.high:g.low
  const x=center*d
  if(glass){
   glazingStops(b,x,span,low,top)
   b.box([x,.984,.01838],[span-.036,.052,.02524],anodized,.0021)
   for(const j of [-1,1])b.box([x,.984+j*.0274,.01004],[span-.042,.004,.00856],seal,.00072)
  }else{
   b.box([x,(low+top)/2,.02982],[span-.0018,top-low-.0018,.00164],trim,.00067)
   b.bake(1.61,()=>b.face([x,(low+top)/2,facing(.02982+.00164/2,.03174)],span-.00335,top-low-.00335,inset(b,id,room,seeded)))
  }
  // A thin extrusion traps the leading-edge gasket and hides the return seam.
  const noseX=-sign*(L-.0069)
  b.box([noseX,mid,.0325],[.01376,h-start-stop,.003],seal,.00096)
  b.box([noseX+sign*.0032,mid,.03467],[.0024,h-start-stop-.002,.00134],wipe,.00043)
  b.at([first*d,doorH,0],0,()=>pull(b,sign,side===1,d===1))
  // The far stop uses a narrow retaining strip, not a graphic panel.
  const returnX=last*d
  b.box([returnX,(low+top)/2,.03172],[.016,top-low,.00144],trim,.00053)
  for(let j=0;j<4;j++)fixing(b,[returnX,low+.078+(top-low-.156)*j/3,.03244],.00385,seed+j*2.177)
  shoe(b,width,seeded)
  const xLED=first*d
  mould(b,xLED,h-.094,[[.031,.028,.069,.006],[.0334,.026,.066,.0051]],blackOxide,seal,2)
  mould(b,xLED,h-.094,[[.0334,.011,.045,.003],[.034,.009,.043,.0028]],M.surface('#758188',.412,.035,'frost'),
    M.bright('#dae4da',1.25,hatch?'switch':'server'),2)
 })
}

/** A box camera inside a folded protective housing on a hollow, panning
 * pendant. Optical axis and all the flexible cable travel with the head.
 * The stationary collar is above the pan bearing. */
import {rooms,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {nY,O,Z,TAU,unit} from '../frame.ts'
import {bolt} from '../sitekit.ts'
import {anodized,epdm,rolled,signs,zincPlate,stock} from './metal.ts'
import {channel,ductSeat,hanger,stockH,stop} from './support.ts'
import {castBox,hood,focusRing} from './enclosure.ts'
import {bed} from './ladder.ts'

const shell=M.surface('#d2d1cb',.403,.194,'enamel')
const button=M.surface('#363a3d',.415,.116,'abs')
const softLead=M.surface('#24272b',.645,.043,'lead')
const cut=M.surface('#7b8184',.31,.642,'aluminum')
const rim=M.surface('#1a1e25',.397,.536,'iron')
const lens=M.portion(M.photograph('irisGlass','#f9f9fd',.148,.573),.228,.013,.54,.96)
const plate=M.photograph('cameraPlate','#dddddb',.531,.133)
/** The lens plate includes the diaphragm seen through the front element.
 * Form a single convex surface over it, with radial photographic mapping,
 * to avoid a redundant clear dome reflecting the entire light twice. */
function objective(b:Model){
 const {s,style}=stock(b,lens)
 const [u,v,w,h]=lens.uv!
 const n=32,rings=5,r=.0377,depth=.00835,start=s.vertices
 s.reserve(n*rings+1,n*(2*rings-1)*3)
 s.put(b.frame.world([0,0,.1672+depth]),b.frame.axis(Z),u+w*.5,v+h*.5,style)
 for(let j=1;j<=rings;j++){
  const radius=j/rings,offset=start+1+(j-1)*n
  for(let k=0;k<n;k++){
   const a=k*TAU/n,x=radius*Math.cos(a),y=radius*Math.sin(a)
   const p=b.frame.world([r*x,r*y,.1672+depth*(1-radius*radius)])
   const normal=b.frame.axis(unit([2*depth*x/r,2*depth*y/r,1]))
   s.put(p,normal,u+w*(.5+x*.5),v+h*(.5-y*.5),style)
   const i=offset+k,q=offset+(k+1)%n
   if(j===1)s.tri(start,i,q)
   else s.quad(i-n,i,q,q-n)
  }
 }
}

/** A round ceiling flange is wider than the carrying strut. Give it a
 * bearing plate with two steel spacers. On the offset Operations bracket,
 * shift the spacers inboard so they leave the lower rod nut accessible. */
function receiver(b:Model,top:number,alongX=false,inboard=false){
 b.at([0,top,0],alongX?0:Math.PI/2,()=>{
  b.box([0,-.040,0],[.165,.008,.151],zincPlate,.0014)
  for(const k of signs){
   const u=inboard?-.046+.019*k:.052*k
   b.box([u,-.018,0],[.025,.036,.032],anodized,.0018)
   b.box([u,.0075,0],[.024,.009,.032],rolled,0,55)
   b.cylinder([u,.011,0],[u,.019,0],.009,M.darkSteel,6)
   for(const j of signs)b.cylinder([k*.063,-.05,j*.057],[k*.063,-.043,j*.057],.0067,M.ferrule,6)
  }
 })
 return top-.044
}

function mount(b:Model,p:Vec,id:string){
 if(b.room==='spine')return receiver(b,ductSeat-p[1],true)
 if(id==='records'||id==='continuity')return receiver(b,(b.room==='archive'?3.56:3.74)+bed-p[1])
 if(b.room==='lobby'||b.room==='plant'){
  // Span a full rib pitch. A flange screwed directly to an arbitrary
  // point on the corrugated deck can straddle two different elevations.
  const u=rooms[b.room].bounds[3]-p[2]-.19
  const z=u-.38*Math.floor(u/.38)
  const bottom=stop(b,0,z)-stockH-.008
  b.at([0,bottom,z-.19],Math.PI*.5,()=>{
   channel(b,0,0,0,.498)
   for(const k of signs){
    b.box([.19*k,stockH+.004,0],[.068,.008,.083],M.patina,.0012)
    for(const j of signs)b.cylinder([k*.19,stockH-.004,.031*j],[k*.19,stockH,.031*j],.0054,M.ferrule,6)
   }
  })
  return receiver(b,bottom)
 }
 if(id==='dispatch'||id==='route'){
  // Both mounting points are below a pressurised pipe. A small independent
  // yoke either side of the pipe transfers the load to the soffit.
  const h=3.285-p[1]
  b.at([0,h,-20.323-p[2]],Math.PI/2,()=>{
   channel(b,0,0,0,.284)
   for(const k of signs)hanger(b,k*.118,0,0)
  })
  return receiver(b,h,false,id==='route')
 }
 return stop(b,0,0)
}

function mast(b:Model,top:number){
 const base=.196,h=top-base,mid=base+h*.51
 b.cylinder([0,base,0],[0,mid,0],.0245,zincPlate,16,false)
 b.cylinder([0,mid-.028,0],[0,top-.018,0],.03,shell,16,false)
 b.cylinder([0,mid-.035,0],[0,mid+.003,0],.033,anodized,16)
 b.cylinder([0,mid-.034,0],[0,mid-.03,0],.034,M.ferrule,16,false)
 b.cylinder([-.036,mid-.012,0],[.036,mid-.012,0],.0053,M.darkSteel,6)
 // Contact plate with three captive bolts. A soft isolation ring is visible
 // between the pole reducer and the top of the variable sleeve.
 b.cylinder([0,top-.012,0],[0,top,0],.07,shell,22)
 b.cylinder([0,top-.024,0],[0,top-.012,0],.046,epdm,16)
 b.cylinder([0,top-.041,0],[0,top-.023,0],.033,rolled,16,false,.044)
 for(let j=0;j<3;j++){
  const x=.057*Math.sin(j*TAU/3),z=.057*Math.cos(j*TAU/3)
  b.cylinder([x,top-.017,z],[x,top-.011,z],.005,M.darkSteel,6)
 }
 b.lathe([0,.16,0],[0,.205,0],[[0,.069],[.61,.069],[.83,.065],[1,.042]],shell,20)
 b.cylinder([0,.154,0],[0,.163,0],.063,epdm,20)
}

function rear(b:Model){
 b.at([0,-.002,-.115],Math.PI,()=>{
  b.box([0,0,.001],[.136,.08,.008],epdm,.003)
  b.face([0,0,.0052],.128,.072,plate)
  // Plate texture was captured straight on. Reinforce the coax and audio
  // bosses at their measured centres and keep the narrow HDMI cavity open.
  for(const [x,y,r] of [[-.0476,-.0208,.0072],[-.0476,-.0049,.0041]]){
   b.cylinder([x,y,.005],[x,y,.01],r,M.ferrule,10)
   b.disc([x,y,.0102],Z,r*.71,button,10)
   if(r>.006)b.disc([x,y,.0104],Z,.0017,M.brass,8)
  }
  for(const s of signs){
   b.box([-.0468,.0085+s*.0033,.0057],[.017,.0007,.0013],cut)
   for(const k of signs)bolt(b,[s*.061,k*.032,.005],.00245,zincPlate)
  }
  const green=M.surface('#3c684c',.491,.094,'abs')
  b.box([.0461,-.0211,.007],[.021,.0136,.004],green,.0011)
  b.face([.0461,-.0211,.0091],.0205,.01294,M.portion(plate,.78,.704,.16,.18))
  for(let j=0;j<4;j++){
   const x=.0387+j*.00492
   b.box([x,-.0204,.00955],[.0031,.0028,.0011],button)
   b.box([x,-.0196,.0102],[.00235,.001,.0004],M.ferrule)
  }
  b.cylinder([0,0,.005],[0,0,.012],.012,button,6)
  b.cylinder([0,0,.012],[0,0,.021],.0085,epdm,9,false)
  b.cylinder([0,0,.021],[0,0,.026],.0098,button,8)
  b.cylinder([0,0,.026],[0,0,.04],.0072,epdm,8,false,.005)
  for(let j=0;j<3;j++)b.cylinder([0,0,.027+j*.004],[0,0,.029+j*.004],.0079-j*.0008,button,8,false)
 })
}

function optics(b:Model){
 castBox(b,[0,0,.084],.139,.096,.012,.012,button)
 b.cylinder([0,0,.09],[0,0,.103],.043,anodized,22)
 b.cylinder([0,0,.103],[0,0,.132],.039,rim,22,false)
 focusRing(b,.105,.013)
 b.cylinder([0,0,.121],[0,0,.125],.0405,M.lacquer,22,false)
 b.cylinder([0,.033,.116],[0,.046,.116],.0039,M.ferrule,6)
 b.lathe([0,0,.129],[0,0,.167],[[0,.037],[.22,.0415],[.92,.0415],[1,.0398]],rim,28)
 b.cylinder([0,0,.163],[0,0,.169],.0377,M.lacquer,28,false)
 objective(b)
 b.cylinder([-.056,.032,.09],[-.056,.032,.094],.0059,M.darkSteel,12)
 b.disc([-.056,.032,.0941],Z,.0038,M.faultLED,10)
 b.disc([.056,.032,.0903],Z,.005,M.lens,10)
}

function enclosure(b:Model){
 castBox(b,[0,0,-.017],.147,.103,.196,.0165,shell,5)
 castBox(b,[0,.054,-.015],.119,.009,.176,.0039,epdm,2)
 hood(b,M.ivory)
 for(const s of signs){
  b.cylinder([s*.05,.062,.054],[s*.05,.064,.054],.0046,cut,8)
  b.box([s*.073,-.025,-.018],[.003,.004,.177],M.rubber)
  b.box([s*.072,-.028,-.017],[.004,.004,.179],rolled)
  b.at([s*.073,0,0],s*Math.PI/2,()=>{
   for(const j of signs)bolt(b,[.076*j,-.035,.001],.0033,zincPlate)
   for(let j=0;j<5;j++){
    const x=s*(.041+j*.009)
    b.face([x,.013,.00085],.0049,.022,M.vent)
    b.box([x,.013,.0017],[.0016,.022,.0028],cut)
   }
  })
 }
 // Gasketed access hatch on the underside for the removable storage card.
 b.box([0,-.052,-.021],[.093,.004,.115],epdm,.0012)
 b.box([0,-.054,-.021],[.089,.003,.111],shell,.0011)
 for(const s of signs)for(const q of signs){
  const p:Vec=[s*.037,-.0558,q*.047-.021]
  b.disc(p,nY,.0036,cut,10)
  b.disc([p[0],p[1]-.0003,p[2]],nY,.00165,button,6)
 }
 b.box([0,-.056,-.021],[.038,.003,.057],anodized,.001)
 b.cylinder([0,-.0575,-.021],[0,-.0591,-.021],.008,M.ferrule,12)
 b.disc([0,-.0592,-.021],nY,.0038,M.iron,10)
 rear(b)
 optics(b)
}

export function camera(b:Model,p:Vec,id:string,yaw=0){
 b.at(p,0,()=>{
  const top=mount(b,p,id)
  b.at(O,yaw,()=>{
   mast(b,top)
   b.act(O,{type:'camera',id,baseAngle:yaw},()=>{
    b.cylinder([0,.126,0],[0,.154,0],.058,anodized,32)
    b.box([0,.119,0],[.203,.017,.054],M.service,.004)
    for(const k of signs){
     b.at([k*.095,.053,0],Math.PI/2,()=>castBox(b,O,.052,.143,.014,.02,shell,4))
     b.cylinder([k*.073,0,0],[k*.108,0,0],.0195,M.darkSteel,28)
     b.cylinder([k*.107,0,0],[k*.112,0,0],.0116,rolled,6)
    }
    b.at(O,0,()=>enclosure(b),.305)
    // The flexible portion ends on the rotating yoke; the interior wiring
    // continues through the hollow pan unit and telescoping stem.
    b.cable([[0,.0445,-.146],[0,.062,-.203],[-.038,.077,-.223],[-.112,.109,-.184],[-.12,.119,-.092],[-.094,.119,-.05],[-.094,.119,-.028]],.0048,softLead,8,.036)
    b.cylinder([-.094,.119,-.039],[-.094,.119,-.026],.008,button,9)
   })
  })
 })
}

import {type Vec,seeded} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,Z,TAU} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import * as I from '../instrument.ts'
import {faceFit,masked,surfaceCrop} from './faces.ts'
import {cords} from '../looms.ts'
import {form,flex} from './fabrication.ts'
import {bush,ring,nickel,slate,coal,phosphor,sides,pin,grip,oxidized,skin} from './common.ts'

const oxide=M.surface('#be6128',.44,.29,'enamel')
const caseBlack=M.surface('#343333',.52,.09,'abs')
const shells=[caseBlack,M.surface('#256779',.513,.044,'abs'),M.surface('#ddd0ae',.532,.043,'abs'),M.surface('#8a4237',.541,.052,'abs')]
const oilShelf=M.surface('#383534',.492,.41,'iron')
const spine=M.photograph('tapeSpines','#f5f4ee',.486,.101)
// Actual scan-register heights differ slightly. Keep a one-pixel gutter when
// sampling each moulding, especially on the edges of the barcode labels.
const seams=[0,79,159,237,316,389,460,530,596,660,724,786,850]
const skins=seams.slice(0,12).map((v,i)=>M.portion(spine,.003,(v+1)/850,.994,(seams[i+1]-v-2)/850))

// The two leading digits identify the batch of shells. Each of the
// twelve photos provides at least five distinct figures of the same ink,
// stock and type height. The two repeated-figure source numbers end in
// the same permutation, which we leave unused by reserving rank 624.
const batches=['482701','517386','639014','728440','364991','805732',
 '921603','470185','593728','846209','307694','785360']
const figures=batches.map(d=>Array.from(new Set(d)).slice(0,5).map(v=>d.indexOf(v)))
const cuts=[1432,1509,1583,1658,1732,1806,1886]

/** Preserve the original scanned label for single cartridges, including
 * the two in transit and the North Hall capsule vault. */
export function media(b:Model,p:Vec,index:number,depth=.102,fine=false){
 stocked(b,p,index,depth,fine)
}

export function stocked(b:Model,p:Vec,index:number,depth:number,fine:boolean,rank?:number){
 const [x,y,z]=p
 const m=shells[index%4],mat=skins[index]
 if(fine){
  b.box([x,y,z-depth/2],[.105,.0216,depth],m,.002)
  b.box([x,y,z-depth*.49],[.1054,.0014,depth-.004],M.abs,.0005)
  b.box([x-.0439,y,z+.0009],[.004,.007,.0025],index%2?skin:M.seal,.0007)
  for(const s of sides){
   b.box([x+.049*s,y+.01,z-.058],[.003,.002,.069],M.darkSteel)
   b.box([x+.038*s,y+.011,z-.092],[.009,.002,.009],M.abs,.0006)
  }
 }else{
  b.box([x,y,z-depth/2],[.105,.0216,depth],m,0,31)
 }
 // Fit the paper channel to the scan without stretching the lower rows.
 // A narrow strip of the molded runner remains above and below the insert.
 const faceH=.1048*mat.uv![3]/(mat.uv![2]*(2160/3840))
 if(rank===undefined){
  b.face([x,y,z+.00023],.1048,faceH,mat)
  return
 }
 if(rank<0||rank>623)throw Error('Cartridge stock exceeds print run')
 // Rank 0–299 north, 300–599 south, 600–623 on the service trolley.
 // Reading the four low digits in base five gives a unique permutation
 // without advancing the placement random stream. The two bar segments
 // vary with the two digit pairs. They are scenic, not scannable Code 39.
 const code=(rank*247+591)%625
 const [u,v,w,h]=mat.uv!,pitch=.1048/(2160*w)
 const strip=(left:number,right:number,a=left,c=right)=>{
  const span=(right-left)*pitch
  b.face([x+(left-1080)*pitch+span*.5,y,z+.00023],span,faceH,
   M.portion(spine,a/2160,v,(c-a)/2160,h))
 }
 const a=768+13*Math.floor(code/25),c=768+13*(code%25)
 strip(2160*u,873)
 strip(873,1088,a,a+215)
 strip(1088,1303,c,c+215)
 strip(1303,cuts[2])
 for(let i=0;i<4;i++){
  const glyph=figures[index][Math.floor(code/5**(3-i))%5]
  strip(cuts[i+2],cuts[i+3],cuts[glyph],cuts[glyph+1])
 }
 strip(cuts[6],2160*(u+w))
}
// Local repetition is visible through the picker throat, even on opposite
// sides of an empty slot. Reserve two scans for cartridges in transit.
const neighbours=[[-1,0],[-2,0],[-3,0],[0,-1],[0,-2],[-1,-1],[1,-1]]
export function magazine(b:Model,p:Vec,seed:number,gaps:number,stock:Uint16Array,occupied:Int16Array,firstColumn:number){
 const rnd=seeded(seed)
 b.at(p,0,()=>{
  const n=7,rows=54,dy=.0288
  b.box([0,0,-.137],[.828,1.664,.044],coal,.006)
  b.face([0,0,-.114],.801,1.621,M.vent)
  b.bake(.5,()=>{
   for(let j=0;j<n;j++){
    const x=(j-3)*.111
    b.box([x-.055,0,-.052],[.004,1.581,.141],M.darkSteel)
    for(let i=0;i<rows;i++){
     const y=(i-26.5)*dy
     if(rnd()<gaps||((seed+j)%13===1&&i>=19&&i<27))continue
     const f=rnd()
     const t=f<.73?(seed+Math.floor(i/9)+j)%4:Math.floor(4*rnd())
     const pos=i+(firstColumn+j)*rows
     const pick=t+4*Math.floor(rnd()*3)
     let ix=pick
     for(let k=0;k<12;k++){
      ix=(pick+4*(k%3)+Math.floor(k/3))%12
      if(ix===6||ix===11)continue
      if(!neighbours.some(([dy,dx])=>i+dy>=0&&i+dy<rows&&firstColumn+j+dx>=0&&occupied[pos+dy+dx*rows]===ix))break
     }
     occupied[pos]=ix
     const z=.009*rnd()+(rnd()<.006?.023:0)
     stocked(b,[x,y,z],ix,.102,false,stock[ix]++)
    }
   }
   b.box([.388,0,-.052],[.004,1.581,.141],M.darkSteel)
   for(let j=0;j<=rows;j++){
    if(j%9!==0)b.box([0,(j-27)*dy,-.062],[.779,.0068,.098],oilShelf,0,28)
   }
   for(let j=0;j<=6;j++){
    const y=(j-3)*dy*9
    b.box([0,y,-.06],[.779,.004,.157],M.patina)
    b.box([0,y,.017],[.783,.006,.007],nickel)
   }
   for(const s of sides){
    const x=s*.405
    b.box([x,0,-.055],[.026,1.625,.159],M.darkSteel,.005)
    b.box([x,0,.021],[.017,1.577,.014],pin,.002)
    b.box([0,s*.806,-.057],[.785,.044,.16],slate,.006)
    for(const y of [-.76,0,.76])K.bolt(b,[x,y,.029],.007)
   }
  })
 })
}
function wheel(b:Model,x:number,y:number){
 // The follower axis is normal to the cabinet glass. The tread meets
 // the guide at Y=±902 mm. Its separate stud joins the front plate.
 b.lathe([x,y,.412],[x,y,.441],[
  [0,.037],[.067,.04],[.205,.0408],[.5,.041],[.795,.0408],[.933,.04],[1,.037]
 ],M.darkSteel,24)
 b.cylinder([x,y,.441],[x,y,.444],.034,nickel,20)
 b.cylinder([x,y,.444],[x,y,.453],.026,grip,20)
 b.cylinder([x,y,.451],[x,y,.498],.014,pin,16)
 b.cylinder([x,y,.483],[x,y,.49],.022,pin,20)
 b.cylinder([x,y,.49],[x,y,.501],.018,slate,6)
 b.disc([x,y,.5013],Z,.009,coal,6)
}
/** Two-axis picker. No trailing cords across the travel envelope. Spring
 * contacts ride insulated bus tracks on the rail and on the carriage mast.
 * The control rig supplies matched world offsets to all three assemblies. */
export function picker(b:Model,id:'atlas-north'|'atlas-south'){
 const y0=1.319,x0=-.169,z0=.32
 const focus:Vec=[0,y0,z0]
 for(const s of sides){
  const y=y0+s*.927
  b.box([0,y,.326],[5.06,.111,.164],slate,.008)
  // A bolted inner race leaves the outer pair of copper strips
  // exposed, with a gap for spring contacts in the moving yoke.
  b.box([0,y-s*.0105,.416],[5.055,.029,.032],pin,.002)
  b.box([0,y-s*.016,.432],[5.055,.018,.006],nickel,.001)
  b.box([0,y+s*.025,.408],[5.04,.04,.008],grip,.001)
  for(const track of [.014,.035])b.box([0,y+s*track,.412],[5.04,.013,.004],oxidized,.001)
  for(let i=0;i<=9;i++){
   const x=(i-4.5)*.529
   b.box([x,y+.051*s,.268],[.046,.138,.066],M.patina,.006)
   K.bolt(b,[x,y-.041*s,.408],.0072,pin)
  }
 }
 b.act(focus,{type:'droid',id,part:'chassis'},()=>{
  b.box([x0,y0,z0],[.091,1.443,.141],M.darkSteel,.009)
  b.box([x0,y0,.392],[.092,1.68,.027],M.vent,.004)
  b.box([x0+.031,y0,.411],[.013,1.668,.012],M.brass)
  b.box([x0-.031,y0,.411],[.013,1.668,.012],M.brass)
  b.box([x0,y0,.413],[.017,1.663,.016],M.boot)
  for(const s of sides){
   b.box([x0,y0+s*.777,.371],[.092,.173,.038],slate,.003)
   b.cylinder([x0+s*.066,y0-.852,.388],[x0+s*.066,y0+.852,.388],.01125,pin,24)
   const y=y0+s*.914
   // Rear saddle ties the vertical runners into the two roller studs.
   b.box([x0,y-s*.073,.391],[.196,.043,.137],slate,.005)
   form(b,[x0,y,0],.433,.132,[
    [.01,.451],[.014,.455],[.014,.48],[.012,.483],[.009,.484]
   ],oxide,true,4)
   form(b,[x0,y+s*.015,0],.236,.079,[
    [.008,.483],[.012,.489],[.012,.515],[.009,.519]
   ],coal,true,4)
   b.face([x0,y+s*.015,.5192],.233,.081,faceFit(M.manifold,.233,.081,.5,.279))
   for(const t of sides){
    wheel(b,x0+t*.157,y-s*.053)
    for(const track of [.027,.048]){
     b.box([x0+t*.062,y+s*track,.437],[.026,.014,.034],M.rubber,.002)
     b.box([x0+t*.062,y+s*track,.4175],[.021,.009,.007],M.brass,.001)
    }
    for(const a of sides)K.bolt(b,[x0+t*.209,y+s*a*.053,.484],.008,pin)
   }
   b.cylinder([x0,y-s*.07,.285],[x0,y-s*.188,.285],.057,grip,20)
   b.cylinder([x0,y-s*.177,.285],[x0,y-s*.195,.285],.053,nickel,20)
   // A side outlet in the gearmotor clears the vertical mast. Loop
   // behind the saddle into a bottom-entry strain relief.
   const u=x0-.081,v=y-s*.073,h=y-s*.143
   b.cylinder([x0-.053,h,.285],[x0-.067,h,.285],.015,M.ferrule,6)
   b.cylinder([x0-.067,h,.285],[x0-.079,h,.285],.012,grip,12,true,.01)
   b.cylinder([u,v,.312],[u,v,.324],.014,M.ferrule,6)
   b.cylinder([u,v,.301],[u,v,.312],.01,grip,12,true,.012)
   b.cable(flex([x0-.077,h,.285],[x0-.166,h,.285],[u,v,.203],[u,v,.304]),.0084,cords[5],9)
  }
 })
 b.act(focus,{type:'droid',id,part:'mast'},()=>{
  b.at(focus,0,()=>{
   form(b,[x0,0,0],.166,.21,[[.014,.108],[.019,.113],[.019,.162],[.018,.167],[.013,.17]],oxide,true)
   form(b,[x0,0,0],.128,.19,[[.014,.169],[.015,.176],[.014,.184],[.011,.187]],M.darkSteel,true)
   form(b,[x0,0,0],.112,.173,[[.011,.186],[.012,.191],[.01,.194]],grip,true)
   b.face([x0,.019,.1942],.116,.116,M.fan)
   // A raised wire guard sits in front of the carriage blower. Keep
   // both guard and cable tails inside the moving mast's glass envelope.
   for(const r of [.014,.024,.034,.044,.054])ring(b,[x0,.019,.198],r,.0011,nickel,24,5)
   for(let i=0;i<4;i++){
    const a=i*TAU/4+Math.PI*.25,xx=x0+.067*Math.cos(a),y=.019+.067*Math.sin(a)
    b.cylinder([x0,.019,.199],[xx,y,.199],.00158,pin,6)
    b.cylinder([xx,y,.194],[xx,y,.201],.0039,M.ferrule,8)
   }
   for(const s of sides){
    // A through-bored sleeve travels on each guide, completely clear
    // of the service mast. Its bridge attaches ahead of the shaft.
    const u=x0+.066*s
    bush(b,[u,0,.068],.174,.0173,nickel,.0116)
    for(const t of sides){
     bush(b,[u,.091*t,.068],.008,.0176,grip,.0116)
     b.box([x0+.031*s,.068*t,.10275],[.012,.024,.0115],M.brass,.001)
    }
    b.box([u,0,.0965],[.031,.162,.031],M.darkSteel,.003)
    for(const t of sides)K.bolt(b,[x0+s*.082,t*.099,.171],.008)
   }
   // The pickup rides ahead of the mast. A narrow inspection slot exposes
   // the in-transit cartridge and the opposed rubber capture rollers.
   const x=.061
   // One open channel through the die casting, with the diagnostics
   // above the tape. The opposed grip wheels and spine can be seen
   // through the throat when looking down the extraction axis.
   form(b,[x,0,0],.246,.245,[
    [.021,.084],[.028,.088],[.028,.133],[.024,.137],[.011,.137],[.009,.131],[.009,.084]
   ],nickel)
   form(b,[x,0,0],.242,.246,[
    [.014,.122],[.02,.129],[.02,.156],[.017,.162],[.008,.166],[.004,.166],[.003,.128]
   ],oxide)
   for(const t of sides){
    b.box([x,t*.1,.123],[.251,.097,.084],oxide,.004)
    b.box([x+t*.108,0,.124],[.036,.109,.083],oxide,.003)
    b.box([x+t*.103,0,.165],[.024,.151,.017],M.darkSteel,.004)
    b.box([x+t*.119,0,.147],[.019,.206,.042],oxide,.003)
   }
   form(b,[x,0,0],.158,.077,[
    [.011,.076],[.015,.082],[.015,.164],[.015,.171],[.014,.175],
    [.011,.177],[.007,.177],[.006,.173],[.006,.079]
   ],M.darkSteel)
   for(const t of sides){
    b.box([x+t*.0875,0,.022],[.005,.098,.119],slate)
    b.box([x,t*.052,.018],[.17,.008,.129],M.abs)
    b.box([x,t*.047,.027],[.137,.002,.015],{...M.pilot,emit:1.21,circuit:'ratlas'})
    b.box([x+t*.061,-.079,.168],[.049,.013,.006],coal,.001)
   }
   form(b,[x,.101,0],.185,.069,[[.009,.162],[.013,.166],[.011,.178],[.009,.181]],coal,true,4)
   b.face([x,.101,.1814],.184,.076,surfaceCrop(masked,.184,.076,16/9))
   I.meter(b,[x,.101,.183],.107,id.endsWith('north')?3:12,1.1,false)
   for(const t of sides){
    b.box([x+.137*t,0,-.04],[.025,.287,.287],M.darkSteel,.005)
    // The seam measures 105.4 mm. Opposed vertical wheels carry it
    // along Z. Their running faces are tangent to both edges of the shell.
    const cx=x+.0765*t
    for(const z of [-.158,-.105]){
     b.cylinder([cx,-.064,z],[cx,.064,z],.0076,pin,12)
     b.cylinder([cx,-.016,z],[cx,.016,z],.0219,nickel,16)
     b.cylinder([cx,-.013,z],[cx,.013,z],.0238,grip,18)
     for(const u of sides){
      b.cylinder([cx,u*.043,z],[cx,u*.059,z],.015,slate,12)
      b.cylinder([cx,u*.039,z],[cx,u*.045,z],.012,M.brass,12)
     }
    }
    b.box([x+.033*t,-.0143,-.135],[.019,.007,.134],M.abs,.002)
    b.box([x+.033*t,-.036,-.135],[.012,.041,.07],nickel,.002)
    b.box([x,.117*t,-.039],[.253,.035,.284],M.patina,.004)
    b.box([x,.119*t,-.182],[.223,.037,.044],oxide,.005)
    b.box([x,.064*t,-.047],[.219,.014,.286],nickel,.003)
    for(const s of sides)domeScrew(b,[x+s*.113,.113*t,.166],.007,s*t*.71)
   }
   media(b,[x,0,-.085],id.endsWith('north')?6:11,.102,true)
   // Optical engine reads the slot immediately above the loaded tape.
   // Its rear cover is detachable without disassembling the transport.
   b.box([x,.156,-.118],[.112,.057,.123],M.darkSteel,.008)
   b.box([x,.157,-.166],[.1,.054,.061],grip,.006)
   b.at([x,.158,-.197],Math.PI,()=>{
    b.box(O,[.089,.047,.019],M.lacquer,.004)
    b.cylinder([0,0,.007],[0,0,.022],.018,nickel,18)
    b.disc([0,0,.0225],Z,.014,M.optic,18)
    for(const s of sides)b.disc([s*.031,0,.01],Z,.008,phosphor,10)
   })
   b.cylinder([x,.161,-.057],[x,.161,-.048],.01,M.ferrule,6)
   b.cylinder([x,.161,-.048],[x,.161,-.038],.008,M.abs,12,true,.006)
   b.cylinder([x+.031,.147,.119],[x+.031,.159,.119],.01,M.ferrule,6)
   b.cylinder([x+.031,.159,.119],[x+.031,.169,.119],.008,M.abs,12,true,.006)
   b.cable(flex([x,.161,-.039],[x,.167,.032],[x+.031,.24,.119],[x+.031,.167,.119]),.0051,M.rubber,8)
   for(let j=0;j<4;j++){
    const y=-.051+j*.025
    for(const u of [x0+.08,x-.105]){
     b.cylinder([u,y,.169],[u,y,.179],.009,M.ferrule,6)
     b.cylinder([u,y,.178],[u,y,.187],.007,grip,10,false,.0058)
    }
    const u=x0+.08,v=x-.105,mid=(u+v)/2
    // The strain reliefs sit parallel. A broad U return rolls from
    // one socket to the other clear of the step in the casting.
    const p:Vec=[mid,y-.017,.228]
    b.cable([...flex([u,y,.185],[u,y,.209],[u-.002,y-.017,.228],p,.00016),
      ...flex(p,[v+.002,y-.017,.228],[v,y,.209],[v,y,.185],.00016).slice(1)],.005,cords[[6,4,3,0][j]],14)
   }
  })
 })
 b.act(focus,{type:'droid',id,part:'light'},()=>{
  // Extruded illuminator under the throat with its sealed diffuser
  // recessed in a folded lip. Both fasteners clear the adjacent bolts.
  b.at([.062,y0-.118,0],0,()=>{
   form(b,O,.187,.018,[[.004,.481],[.006,.484],[.006,.501],[.004,.503]],slate,true,4)
   form(b,O,.159,.009,[[.004,.502],[.005,.504],[.005,.506],[.003,.506],[.003,.503]],grip,false,4)
   form(b,O,.159,.009,[[.0032,.5028],[.0032,.504],[.002,.5046]],
    M.bright('#97c6db',1.47,'ratlas'),true,4)
   for(const t of sides)domeScrew(b,[.091*t,0,.503],.004,.39*t)
  })
  // 16 mm panel-mount lamps. A rolled bezel and resilient seat
  // surround each 10 mm diffused lens. The back plate ends at .514.
  for(const t of sides){
   const x=x0+.024*t,y=y0-.062
   b.cylinder([x,y,.5136],[x,y,.5153],.0106,M.rubber,32,false)
   b.lathe([x,y,.515],[x,y,.519],[[0,.0099],[.28,.01],[.68,.0095],[.94,.0081],[1,.0076]],nickel,32)
   b.cylinder([x,y,.519],[x,y,.5198],.0067,M.abs,28)
   const lamp=t<0?M.pilot:phosphor
   b.lathe([x,y,.5198],[x,y,.5225],[[0,.005],[.37,.005],[.69,.0046],[.92,.0036],[1,.0027]],
    {...lamp,rough:.205,metal:.036,emit:lamp.emit*.69},32)
  }
 })
}

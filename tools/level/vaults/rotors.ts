import {faceFit,masked,surfaceCrop} from './faces.ts'
import {flex} from './fabrication.ts'
import {retainingCap} from './shaft.ts'
import {spool} from './flange.ts'
import {impeller} from './impeller.ts'
import {type Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,X,Z,TAU,deg,unit,add,len,sub,mul} from '../frame.ts'
import {cords} from '../looms.ts'
import {rebate,enamel,nickel,slate,coal,blue,sides,pin,indigo,grip,oxidized,skin} from './common.ts'

/** The two rooms put different mechanisms where a person would look for a face.
 * The archive's two flanges carry a single loop through a vacuum-column reader.
 * Compute uses a pair of counter-rotating impellers behind spun wire guards. */
const oxide=M.surface('#4b2b1e',.346,.436,'magneticOxide')
const tapeEdge=M.surface('#98714e',.52,.19,'magneticOxide')
const tapeSkin=M.surface('#613e2b',.37,.44,'magneticOxide')
const reelEdge=M.surface('#bbbbaf',.298,.71,'aluminum')

/** Roll with cutaway flange, keyed hub and three tapered spokes. Local +Z lies
 * along the spindle. The film web passes through z=0. */
export function reel(b:Model,p:Vec,r:number,pack:number,id:string,rate:number,axis:'x'|'z'='x',warm=false){
 b.at(p,0,()=>{
  b.cylinder([0,0,-.137],[0,0,-.051],r*.41,coal,40)
  b.lathe([0,0,-.051],[0,0,-.042],[[0,r*.315],[.51,r*.315],[.76,.071],[1,.064]],M.ferrule,44)
  b.act(O,{type:'fan',axis,id,rate},()=>spool(b,r,pack,id.endsWith('--1')?.312:-.711,warm?oxidized:reelEdge))
 })
}
function guide(b:Model,x:number,y:number,r:number){
 const edges=48,lip=r+.005
 b.cylinder([x,y,-.115],[x,y,-.032],r*.7,M.darkSteel,28)
 b.cylinder([x,y,-.043],[x,y,.044],r,M.polished,edges)
 for(const z of [-.04,.036]){
  b.lathe([x,y,z],[x,y,z+.005],[
   [0,lip-.00095],[.175,lip],[.719,lip],[.916,lip-.00041],[1,lip-.00108]
  ],nickel,edges)
 }
 b.lathe([x,y,.044],[x,y,.053],[
  [0,r*.65],[.113,r*.68],[.785,r*.68],[.939,r*.631],[1,r*.592]
 ],M.rubber,36)
 b.cylinder([x,y,.0529],[x,y,.054],r*.535,M.ferrule,36)
 retainingCap(b,[x,y,.054],r*.41,pin,30)
}
// Keep the oxide and backing surfaces on a single continuous texture
// coordinate along the web. Average the unit tangent, so a long straight
// length cannot overpower a short sample on the running ring.
function web(b:Model,path:Vec[]){
 for(const side of sides){
  const m=side>0?oxide:tapeSkin
  const {s,style}=b.patchData(m)
  s.reserve(path.length*2,(path.length-1)*6)
  let length=0
  for(let i=0;i<path.length;i++){
   const point=path[i],before=sub(point,path[Math.max(i-1,0)])
   const after=sub(path[Math.min(i+1,path.length-1)],point)
   const [a,c]=unit(add(unit(before),unit(after)))
   const normal=b.frame.axis([side*c,-side*a,0])
   length+=len(before)
   const first=s.vertices
   for(const sign of sides){
    const v=side*sign*.0295
    s.put(b.frame.world(add(point,[0,0,v])),normal,(length-1)*m.repeat,-v*m.repeat,style)
   }
   if(i)s.quad(first-2,first,first+1,first-1)
  }
 }
 b.tube(path.map(p=>add(p,mul(Z,.0295))),.00084,tapeEdge,8)
}
/** A tape roller has a 31mm radius. Both the leading tangent and curved
 * wrap are registered to that radius instead of passing through its hub. */
export function reader(b:Model){
 const x0=.989,z0=-.127
 b.at([0,0,z0],0,()=>{
  for(const s of sides){
   const x=x0*s,r=.326,pack=s<0?.262:.208
   const x1=x+(pack-.031)*s
   b.box([x,1.21,-.136],[.744,1.454,.082],blue,.016)
   b.box([x,1.398,-.096],[.719,1.011,.027],slate,.006)
   b.disc([x,1.466,-.081],Z,.346,coal,48)
   reel(b,[x,1.466,0],r,pack,'atlas-reel-'+s,.77/pack)
   // Two eleven-inch vacuum wells buffer the web between the heavy reel
   // and the fast capstan. Signed arcs keep each tangent continuous.
   const path:Vec[]=[[x+pack*s,1.466,0]]
   function arc(u:number,v:number,R:number,start:number,end:number,n=18){
    for(let i=0;i<=n;i++){
     const a=(start+(end-start)*i/n)*deg
     path.push([u+s*R*Math.cos(a),v+R*Math.sin(a),0])
    }
   }
   const low=s<0?.723:.788
   guide(b,x1,1.004,.031)
   arc(x1,1.004,.031,0,-90)
   guide(b,x+.118*s,.948,.025)
   arc(x+.118*s,.948,.025,90,180)
   arc(x,low,.093,0,-180,48)
   guide(b,x-.118*s,.948,.025)
   arc(x-.118*s,.948,.025,0,90)
   guide(b,x-.18*s,.942,.031)
   arc(x-.18*s,.942,.031,90,180)
   guide(b,x-.242*s,.641,.031)
   arc(x-.242*s,.641,.031,0,-90)
   path.push([0,.61,0])
   web(b,path)
   b.box([x,.766,-.07],[.269,.397,.066],coal,.014)
   b.face([x,.754,-.036],.19,.354,M.vent)
   for(const t of sides){
    const u=x+t*.102
    b.box([u,.752,.004],[.014,.334,.097],nickel,.003)
    b.box([u+t*.028,.752,-.006],[.031,.339,.072],slate,.004)
    for(let j=0;j<8;j++){
     const y=.62+j*.039
     b.face([u+t*.027,y,.0304],.018,.003,j===2?M.ochre:pin)
     b.face([u+t*.032,y+.018,.0304],.009,.002,M.darkSteel)
    }
    for(const y of [.612,.89])K.bolt(b,[u,y,.053],.005)
   }
   b.box([x,.576,.012],[.272,.027,.106],grip,.006)
   b.face([x,.749,.063],.19,.319,M.clear)
   b.box([x,1.067,-.081],[.321,.082,.044],coal,.006)
   b.face([x,1.067,-.0586],.257,.066,faceFit(M.ports,.257,.066,.47,.379))
   for(const sign of sides)K.bolt(b,[x+sign*.147,1.067,-.058],.008,pin)
   b.box([x,.487,-.05],[.719,.068,.252],slate,.008)
   // Returned chamber walls support both the protective window and
   // the lamp. A break on the inner side clears the horizontal tape.
   for(const t of sides){
    const u=x+t*.363
    const foot=t===s?.533:.656
    b.box([u,(foot+1.94)/2,.003],[.025,1.94-foot,.225],blue,.004)
    b.box([u,(foot+1.94)/2,.105],[.032,1.94-foot,.012],grip,.002)
   }
   b.box([x,1.925,.003],[.715,.03,.225],blue,.004)
   b.box([x,.533,.003],[.717,.027,.225],blue,.004)
   b.box([x,1.906,.005],[.609,.02,.128],nickel,.003)
   b.box([x,1.873,.051],[.584,.01,.046],M.darkSteel,.002)
   rebate(b,[x,1.231,.132],.7,1.355,enamel,.043)
   b.face([x,1.231,.136],.694,1.348,M.clear)
   for(const a of [.787,1.713]){
    b.box([x+s*.376,a,.164],[.034,.111,.028],nickel,.004)
    b.cylinder([x+s*.388,a-.06,.148],[x+s*.388,a+.06,.148],.011,slate,16)
    for(const t of sides)K.bolt(b,[x+s*.37,a+t*.039,.178],.005)
   }
   b.box([x,1.885,.009],[.633,.024,.161],M.lacquer,.004)
   b.box([x,1.867,.051],[.586,.013,.044],M.bright('#fcf5df',3.6,'work'),.003)
   b.light([x,1.852,.064],[0,-1,-.36],'#ffe5cb',3.4,[.519,.04],1.85,'work',X)
  }
  // Oxide head and steady rollers, separated by 59mm of visible film.
  b.box([0,.616,-.111],[1.18,.289,.037],slate,.006)
  for(const s of sides){
   guide(b,s*.468,.639,.029)
   guide(b,s*.381,.581,.029)
   b.box([s*.27,.552,0],[.097,.113,.108],M.ferrule,.008)
   b.box([s*.27,.679,0],[.084,.132,.113],coal,.008)
   b.face([s*.27,.673,.057],.036,.011,M.ochre)
   b.box([s*.302,.68,.032],[.011,.078,.062],nickel,.002)
  }
  // The tape is 59 mm deep. Its path remains open between two
  // polished shoes. The front electronics sit above the working gap.
  b.box([0,.638,-.067],[.302,.178,.065],M.obsidian,.007)
  b.box([0,.665,-.003],[.302,.081,.087],M.obsidian,.008)
  b.box([0,.573,-.003],[.293,.048,.087],coal,.005)
  b.box([0,.666,.052],[.316,.074,.031],M.patina,.006)
  b.face([0,.666,.068],.265,.062,surfaceCrop(masked,.265,.062,16/9,.491,.63))
  for(const s of sides){
   const y=.61+s*.008
   b.box([0,y,0],[.181,.014,.077],nickel,.0016)
   b.box([0,y,.039],[.071,.011,.006],M.surface('#825539',.295,.67,'annealed'),.001)
   b.box([s*.099,.667,.071],[.035,.056,.019],nickel,.003)
   K.bolt(b,[s*.099,.67,.081],.008)
   b.box([s*.111,.582,.041],[.028,.02,.021],pin,.004)
   K.bolt(b,[s*.111,.582,.052],.006)
  }
  rebate(b,[0,.625,.132],1.131,.218,enamel,.039)
  b.face([0,.625,.136],1.126,.214,M.clear)
 })
}

// Each circumferential wire has exactly matching tangents across its
// weld. The inside seam is under a radial brace at twelve o'clock.
function hoop(b:Model,z:number,R:number,r:number,m:M.Paint,n:number,k:number){
 const {s,style}=b.patchData(m)
 const length=R*TAU*m.repeat
 const turns=Math.round(length)
 const scale=Math.abs(turns-length)<.14*length?turns:length
 s.reserve((n+1)*(k+1),6*n*k)
 for(let i=0;i<=n;i++){
  const t=TAU*i/n+Math.PI*.5,c=Math.cos(t),d=Math.sin(t)
  const row=s.vertices
  for(let j=0;j<=k;j++){
   const f=TAU*j/k+Math.PI,a=Math.cos(f),h=Math.sin(f)
   const point:Vec=[(R+a*r)*c,(R+a*r)*d,z+h*r]
   s.put(b.frame.world(point),b.frame.axis([a*c,a*d,h]),(i/n-.5)*scale,(j/k-.5)*TAU*r*m.repeat,style)
   if(i&&j){
    const q=row+j
    s.quad(q-k-2,q-1,q,q-k-1)
   }
  }
 }
}
// The casing, intake nozzle and guard remain fixed as the blades coast.
export function turbine(b:Model,p:Vec,s:number,id:string){
 const rad=.328
 b.at(p,0,()=>{
  b.box([0,0,-.139],[.748,.748,.159],indigo,.028)
  b.disc([0,0,-.059],Z,.336,M.vent,128)
  b.disc([0,0,-.058],Z,.327,M.tint(M.meshWire,'#655d59'),128)
  b.box([-.244*s,.305,-.021],[.111,.064,.092],grip,.005)
  b.cylinder([-.335*s,.198,-.061],[-.335*s,.198,-.048],.017,nickel,6)
  b.cylinder([-.335*s,.198,-.048],[-.335*s,.198,-.033],.013,grip,12,true,.01)
  b.cable(flex([-.265*s,.316,.023],[-.261*s,.255,.104],[-.335*s,.221,.058],[-.335*s,.198,-.035]),.009,M.conduit,9)
  b.cylinder([0,0,-.06],[0,0,.084],rad,M.ferrule,144,false)
  hoop(b,.078,rad,.023,oxidized,144,16)
  hoop(b,.091,rad-.009,.006,M.brass,144,10)
  // The stationary boss ends at the back face of the rotating hub.
  b.cylinder([0,0,-.06],[0,0,-.034],.082,M.darkSteel,36)
  b.cylinder([0,0,-.034],[0,0,-.027],.065,nickel,36)
  b.act(O,{type:'fan',axis:'x',id,rate:-s*8.24},()=>{
   impeller(b,s)
   b.lathe([0,0,-.027],[0,0,.0902],[
    [0,.106],[.344,.1049],[.548,.1031],[.624,.1014],[.723,.0968],
    [.8,.091],[.891,.0828],[.959,.0752],[.984,.0716],[1,.067]
   ],M.darkSteel,96,false)
   b.disc([0,0,-.027],[0,0,-1],.106,M.darkSteel,96)
   b.disc([0,0,.0902],Z,.067,M.spun,96)
   b.cylinder([0,0,.0902],[0,0,.0906],.049,M.lacquer,72,false)
   b.disc([0,0,.0906],Z,.049,M.lacquer,72)
   b.cylinder([0,0,.0906],[0,0,.091],.027,oxidized,56,false)
   b.disc([0,0,.091],Z,.027,oxidized,56)
   for(let i=0;i<6;i++)b.at(O,0,()=>retainingCap(b,[0,.056,.091],.0045,pin,18),0,i*TAU/6)
  })
  for(let j=1;j<=8;j++)hoop(b,.107,j*.039,.0035,M.darkSteel,32+8*Math.round(4.75*Math.sqrt(j)),j<4?10:8)
  for(let i=0;i<4;i++)b.at(O,0,()=>{
   b.cylinder([0,-.327,.113],[0,.327,.113],.0043,nickel,12)
   for(const t of sides){
    b.cylinder([0,.328*t,.096],[0,.328*t,.104],.011,grip,12)
    b.cylinder([0,.328*t,.099],[0,.328*t,.109],.0082,nickel,8)
    b.box([0,.318*t,.11],[.019,.041,.012],pin,.002)
    K.bolt(b,[0,.328*t,.116],.006)
   }
  },0,i*TAU/8)
  b.lathe([0,0,.108],[0,0,.126],[
   [0,.0425],[.089,.044],[.784,.044],[.882,.0436],[.964,.0425],[1,.0408]
  ],indigo,84)
  b.cylinder([0,0,.1259],[0,0,.127],.0342,nickel,72,false,.034)
  b.disc([0,0,.127],Z,.034,M.spun,72)
  retainingCap(b,[0,0,.127],.014,M.darkSteel,48)
  for(const t of sides)for(const v of sides){
   const u=.328*t,y=.328*v
   b.box([u,y,.008],[.066,.066,.14],M.darkSteel,.009)
   b.disc([u,y,.0785],Z,.029,M.rubber,16)
   b.cylinder([u,y,.079],[u,y,.099],.023,nickel,6)
   K.bolt(b,[u,y,.099],.014,pin)
  }
 })
}
/** Distribution combs carry separate coloured duplex tails to each memory
 * package. Strain reliefs terminate both ends and bridge to the rear board. */
function comb(b:Model,x:number,s:number){
 b.box([x,.752,-.19],[.724,.694,.271],indigo,.012)
 b.box([x,.742,-.047],[.672,.643,.058],coal,.006)
 b.face([x,.727,-.017],.572,.539,surfaceCrop(masked,.572,.539,16/9,s<0?.34:.67))
 for(const k of sides){
  const xx=x+k*.311
  b.box([xx,.737,-.008],[.053,.607,.078],nickel,.006)
  b.box([xx,.737,.032],[.032,.488,.018],grip,.004)
  for(let i=0;i<9;i++)b.box([xx,.527+i*.052,.041],[.028,.017,.011],indigo,.002)
 }
 for(const y of [.504,.977]){
  b.box([x,y,.012],[.57,.103,.077],M.darkSteel,.007)
  const row=y>.7?151:32
  b.box([x,y,.05],[.544,.064,.009],coal,.002)
  b.face([x,y,.0548],.534,.054,M.portion(M.fiberShelf,200/840,row/840,432/840,78/840))
  for(const s of sides)K.bolt(b,[x+.276*s,y,.052],.0071,nickel)
 }
 for(let i=0;i<14;i++){
  const cx=[215,247,278,309,340,371,402,434,466,497,526,558,587,617][i]
  const xx=x+(cx-416)*.534/432
  const swing=s*(.017+.012*Math.cos(i*.7)),span=.19+.05*Math.sin(i*.57)
  const color=cords[[10,10,10,6,6,10,3,6,10,10,10,6,6,4][i]]
  for(const k of sides){
   const y=k>0?.977:.504,u=xx
   b.box([u,y,.066],[.021,.03,.034],K.graphite,.003)
   b.box([u,y,.089],[.016,.022,.025],color,.002)
   for(const t of sides)b.cylinder([u+t*.0047,y,.1],[u+t*.0047,y,.117],.0046,M.boot,7,false,.0034)
  }
  for(const v of sides){
   const u=xx+.0047*v
   b.cable(flex([u,.977,.114],[u+swing,.961,span+.023],[u+swing,.456,span+.034],[u,.504,.114],.00033),.00224,color,6)
  }
 }
 for(const u of [-.141,.141]){
  b.box([x+u,.738,-.007],[.178,.213,.057],nickel,.006)
  for(let j=0;j<19;j++)b.box([x+u+(j-9)*.009,.738,.037],[.004,.21,.043],M.brass,0,31)
  b.box([x+u,.73,.064],[.054,.195,.022],indigo,.003)
  // Release catch captured between the two folded retaining ears.
  b.cylinder([x+u-.019,.756,.078],[x+u+.019,.756,.078],.0044,pin,14)
  for(const t of sides)b.box([x+u+t*.017,.756,.076],[.006,.018,.013],slate,.002)
  b.at([x+u,.756,.078],0,()=>{
   b.box([0,.016,0],[.024,.037,.009],M.amber,.003)
   for(let n=0;n<3;n++)b.box([0,.019+.004*n,.0047],[.02,.0018,.0015],M.ochre,.0007)
  },.168)
 }
}
export function chillers(b:Model){
 for(const s of sides){
  const x=s*.99
  turbine(b,[x,1.495,-.105],s,'eve-turbine-'+s)
  comb(b,x,s)
  b.box([x,1.087,-.056],[.718,.074,.17],skin,.007)
  b.face([x,1.087,.02945],.616,.037,M.portion(M.fiberShelf,61/840,268/840,736/840,78/840))
  for(const t of sides)K.bolt(b,[x+.331*t,1.087,.03],.008)
  b.box([x,.371,-.09],[.742,.084,.214],M.darkSteel,.008)
  b.face([x,.371,.018],.44,.014,M.bright('#bcb0d9',1.86,'reve'))
 }
}


import {type Vec,seeded} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,Z,TAU,bezier,add,mul,tri} from '../frame.ts'
import * as I from '../instrument.ts'
import {cords} from '../looms.ts'
import {cleat,breakout,ring,coal,rebate,nickel,slate,phosphor,sides,pin,grip,louver,oxidized} from './common.ts'
import {driveBank,feeds,power,rearFace} from './faces.ts'
import {flex} from './fabrication.ts'
import {cacheStack,gpu} from './blades.ts'

const rackWidth=.801,span=.528
const body=M.surface('#c9c8c2',.408,.39,'enamel')
const chair=M.surface('#818588',.432,.331,'servicemetal')
const web=M.surface('#5a6166',.472,.54,'grille')
const heat=M.area('heatexchanger','#dcdfde',.474,.589)
const switches=M.area('switches','#d6dde4',.48,.276)
const powder=M.surface('#242830',.473,.294,'machineSatin')
const wrap=M.surface('#242526',.487,.141,'nylon')
const lapis=M.surface('#2566ad',.392,.16,'abs')
const garnet=M.surface('#9f352e',.436,.144,'abs')
const status=[M.pilot,M.status,phosphor,M.bright('#7fea89',2.314,'blink'),M.bright('#bbc6ff',2.41,'chase')]
type Roll=()=>number

// Bias the steps toward the spring boot. The tight bends lie on that
// end, where the jacket turns through nearly 90° over its first 40 mm.
function patchCurve(a:Vec,b:Vec,c:Vec,d:Vec){
 const path:Vec[]=[]
 for(let i=0;i<=20;i++){
  const t=(i/20)**1.4,h=1-t
  path.push(add(tri(a,b,c,[h*h*h,3*h*h*t,3*h*t*t]),mul(d,t*t*t)))
 }
 return path
}

/** Vertical return lines have separate jacketed branches for each tray.
 * Cold and return ports are registered to the red and blue quick disconnects. */
function cooler(b:Model,rnd:Roll,serial:number){
 for(const s of sides){
  const x=.306*s,band=s<0?garnet:lapis
  b.cylinder([x,.218,.081],[x,2.302,.081],.027,M.brass,14)
  for(const y of [.23,.823,1.376,1.957,2.262]){
   b.cylinder([x,y-.031,.081],[x,y+.028,.081],.036,nickel,8,false)
   b.cylinder([x,y-.01,.081],[x,y+.009,.081],.037,band,12,false)
   b.box([x,y,.029],[.064,.033,.069],M.darkSteel,.004)
  }
 }
 for(let j=0;j<10;j++){
  const y=.298+.192*j
  if(j===8&&serial===2){
   b.face([0,y,.009],.495,.194,M.vent)
   louver(b,[0,y,.015],.46,.152,powder,7)
   continue
  }
  b.box([0,y,.009],[.508,.192,.039],nickel,.003)
  b.face([0,y,.029],.504,.189,M.portion(M.manifold,.005,j%2?.504:.006,.989,.487))
  for(const s of sides){
   const x=s*.216,u=s*.306,band=s<0?garnet:lapis
   const yy=y-.064
   b.box([s*.246,y+.055,.033],[.011,.072,.031],nickel)
   b.cylinder([x,yy,.029],[x,yy,.049],.018,M.brass,10,false)
   b.cylinder([x,yy,.043],[x,yy,.079],.019,M.ferrule,8)
   b.lathe([x,yy,.048],[x,yy,.063],[[0,.018],[.14,.021],[.87,.021],[1,.018]],band,12,false)
   b.cylinder([x,yy,.069],[x,yy,.075],.0195,grip,10,false)
   b.cylinder([x,yy,.079],[x,yy,.09],.014,wrap,12,true,.012)
   b.cylinder([u,y,.087],[u,y,.135],.018,M.ferrule,8)
   b.lathe([u,y,.12],[u,y,.132],[[0,.017],[.16,.019],[.86,.019],[1,.017]],band,12,false)
   const d=.218+.021*rnd()
   b.tube(bezier([x,yy,.088],[x,yy-.026,d],[u,y-.036,d],[u,y,.132],19),.0106,j%4===0?M.braid:M.tint(M.boot,'#3a3b3c'),10)
   b.disc([.152*s,y+.025,.02942],Z,.003,rnd()>.2?M.pilot:phosphor,7)
  }
  if(j%3!==2)for(let i=0;i<3;i++){
   const x=.1114-.0446*i
   b.box([x,y-.059,.04],[.033,.019,.027],grip)
   b.cylinder([x,y-.059,.049],[x,y-.059,.083],.0077,cords[4],6,false)
   const dest=y-.113-.012*i
   // Cross the vertical pipe above its outer radius. The wireway is on
   // the exposed side of the riser. A separate ferrule grips each wire.
   const reach=.211+.011*i
   b.cable(flex([x,y-.059,.079],[x,y-.144,reach],[.267,dest,reach],[.362,dest,.143]),.0043,cords[serial===1?10:i===1?4:6],6)
   b.box([.361,dest,.128],[.023,.01,.042],grip)
  }
 }
}
// The dark network modules have two rows of sockets, and each light
// module has a single row of duplex connections. Each strip uses a
// measured, complete row without the printed bay indices.
const switchRows=[22,114,207,300,394,487]
const patchRows=[32,151,268,385]
const networkPitch=.043
function sideDuct(b:Model,s:number){
 const x=.269*s
 b.box([x,1.198,.088],[.017,2.129,.084],oil,0,31)
 b.box([x,1.198,.134],[.019,2.129,.009],M.abs,0,31)
 b.box([x-.009*s,1.198,.106],[.003,2.128,.041],wrap,0,31)
 for(let i=0;i<36;i++)b.box([x-.01*s,.158+i*.059,.109],[.004,.024,.044],powder,0,31)
}
function tail(b:Model,s:number,y:number,power:boolean){
 const r=power?.0083:.006
 b.cylinder([s*.244,y,.117],[s*.267,y,.117],r,grip,7,false,r+.0012)
 b.cylinder([s*.257,y,.117],[s*.26,y,.117],r+.002,nickel,7,false)
}
// Distinct mouldings for the heavy appliance inlet and the small
// transceiver. The two annular lands taper to the measured jacket OD.
function boot(b:Model,x:number,y:number,start:number,end:number,r:number,wide:boolean){
 const u=r+.0004
 b.lathe([x,y,start],[x,y,end],[
  [0,u*1.41],[.18,u*1.41],[.4,u*1.16],[.5,u*1.32],
  [.64,u*1.09],[.75,u*1.22],[1,u]
 ],wide?grip:M.boot,7,false)
}
function spring(b:Model,x:number,y:number,z:number){
 b.at([x,y,z],0,()=>b.box(O,[.009,.002,.018],nickel,0,23),-.313)
 b.at([x,y+.002,z+.011],0,()=>b.box(O,[.009,.003,.006],M.putty,0,31),.31)
}
function data(b:Model,rnd:Roll,serial:number){
 for(const s of sides)sideDuct(b,s)
 for(let j=0;j<5;j++){
  const y=.388+.395*j,ethernet=j%2===1
  b.box([0,y,0],[.54,.384,.036],powder,.004)
  for(const k of sides){
   const v=y+.178*k
   b.box([0,v,.024],[.555,.013,.033],nickel)
   K.bolt(b,[.235,v,.041],.006)
  }
  for(let row=0;row<8;row++){
   const yy=y+(3.5-row)*networkPitch
   const uv=ethernet?M.portion(switches,161/840,switchRows[(row+serial)%6]/840,569/840,55/840):
    M.portion(M.fiberShelf,104/840,patchRows[(row+serial)%4]/840,626/840,78/840)
   b.box([0,yy,.022],[.519,.042,.008],ethernet?oil:M.satin,0,31)
   b.face([0,yy,.0264],.517,ethernet?.031:.037,uv)
   if((row+serial+j)%2)continue
   for(let i=0;i<6;i++){
    const u=(ethernet?[295,369,418,493,542,615]:[183,247,341,465,557,675])[i]
    const x=.517*((u-(ethernet?161:104))/(ethernet?569:626)-.5),s=x<0?-1:1
    const v=yy+(ethernet?((i+row/2)%2<1?.0082:-.0082):0)
    if(rnd()<.164)continue
    const c=cords[[8,6,2,3,0,10,10,4][(j+Math.floor(row/2)+serial)%8]]
    b.box([x,v,.035],[ethernet?.017:.021,.014,.019],M.abs,0,31)
    b.box([x,v,.052],[.013,.012,.019],c,0,31)
    boot(b,x,v,.061,.082,.0041,false)
    if(ethernet)spring(b,x,v+.008,.043)
    const z=.134+.053*rnd(),sag=.029+.029*rnd()
    // Outboard patches take the shortest path. Mirror the order across
    // the panel and bring the long jumps forward before turning down.
    const lane=s<0?i:5-i,run=.249-Math.abs(x)
    const landing=yy-.004-.018*lane
    tail(b,s,landing,false)
    b.cable(patchCurve([x,v,.08],[x,v-.004*lane+(sag-.044)*.15,.1+.244*run+.026*lane+(z-.16)*.16],
     [s*(.249-Math.min(.091,.012+.25*run)),landing,.117],[s*.249,landing,.117]),.0041,c,8)
    if(i===1||i===4)b.disc([x+.008,yy-.019,.02652],Z,.0017,status[row%5],6)
   }
  }
 }
}
function headers(b:Model,s:number,small:boolean){
 // x-pitch on the long north row. Welded flow branch is centred on the bore
 // of the main line running along X at 3.679 m.
 const x=(small?.275:.306)*s
 const z=span+.081
 const target=3.042-(2.105-.16*s)
 const mat=s===1?M.zinc:oxidized
 b.tube([[x,2.245,z],[x,2.757,z],[x,3.03,z+.134],[x,3.179,target],[x,3.679,target]],.027,mat,12,.071)
 for(const y of [2.399,2.502,2.733,3.463]){
  const u=y>3?target:z
  b.cylinder([x,y-.026,u],[x,y+.025,u],.041,M.darkSteel,12)
  b.lathe([x,y-.008,u],[x,y+.01,u],[
   [0,.0408],[.14,.044],[.86,.044],[1,.0408]
  ],s<0?garnet:lapis,12,false)
 }
 b.box([x,2.597,z],[.081,.103,.082],nickel,.012)
 b.cylinder([x,2.597,z+.033],[x,2.597,z+.099],.018,M.brass,8)
 b.at([x,2.597,z+.099],0,()=>{
  ring(b,O,.073,.009,s<0?garnet:lapis,22,6)
  for(let i=0;i<3;i++)b.at(O,0,()=>b.box([0,.032,0],[.009,.071,.01],nickel),0,TAU*i/3)
  K.bolt(b,O,.017,pin)
 })
}

function cableColumn(b:Model,s:number,phase:number,open:boolean,tight=false){
 const x=s*(tight?.341:.327),width=tight?.06:.107
 const pitch=tight?.0104:.015,r=tight?.0049:.0067,z=tight?.1111:.1093
 b.box([x,1.185,.048],[width,2.03,.087],powder,.006)
 b.face([x,1.185,.0918],width-.011,2.012,wrap)
 // The loom runs between two gland blocks, outside the front upright.
 // Each strap bears on the jacket crowns and returns beside the bundle.
 for(const h of [.181,2.189])b.box([x,h,.104],[width,.022,.039],grip,.003)
 for(let j=0;j<5;j++){
  const u=x+pitch*(j-2),m=cords[[0,4,10,6,4,2,3,1][(phase+j)%8]]
  const path:Vec[]=[[u,.191,z]]
  for(let i=0;i<7;i++){
   const y=.237+i*.321
   path.push([u,y,z])
   if(i<6)path.push([u,y+.1605,z+.0012+.0013*Math.sin(i+j*1.8)])
  }
  path.push([u,2.18,z])
  b.cable(path,r,m,6)
 }
 for(let i=0;i<7;i++){
  const y=.237+i*.321
  const edge=tight?.368:.372
  b.box([x,y,.1214],[width-.004,.026,.011],i===4?M.putty:grip,.002)
  b.box([s*edge,y,.108],[tight?.0024:.011,.024,.032],M.darkSteel)
  K.bolt(b,[s*(edge-.005),y,.1271],tight?.0046:.0055,pin)
 }
 if(!open){
  b.box([x,1.191,.148],[.094,2.11,.041],body,.009)
  b.face([x,1.191,.169],.056,2.063,web)
  for(const y of [.231,1.133,2.172]){
   b.box([x,y,.17],[.077,.112,.017],nickel,.004)
   K.bolt(b,[x,y,.179],.009)
  }
 }
}
function back(b:Model,rnd:Roll,i:number,out:intake){
 const cables=i%3===0||out==='net'
 // Fibre tails land on LC boots. Power entry on the opposite edge is
 // individually strain relieved ahead of each loom into the wireway.
 for(const s of sides){sideDuct(b,s);cableColumn(b,s,s<0?i:i+1,cables||s===1)}
 for(let j=0;j<4;j++){
  const y=.438+j*.498
  b.box([0,y,.004],[.523,.494,.049],M.darkSteel,.005)
  for(let k=0;k<5;k++){
   const yy=y+(k-2)*.0967
   const rear=rearFace(i*3+j*5+k)
   b.face([0,yy,.029],.512,.095,!cables&&j===2?M.tint(rear,'#83868a'):rear)
   b.box([0,yy-.046,.03],[.507,.005,.013],oil)
   for(const s of sides){
    const xx=s<0?-.176:.132
    const duo=cables&&s>0?2:1
    for(let v=0;v<duo;v++){
     const x=xx+.0446*v
     const p=yy
     if(s<0){
      b.box([x,p,.037],[.063,.042,.022],M.abs,0,31)
      b.box([x,p,.048],[.044,.03,.022],grip,0,31)
     }else{
      b.box([x,p,.039],[.03,.033,.021],nickel,0,31)
      b.box([x,p,.05],[.027,.025,.003],coal,0,31)
      spring(b,x,p+.012,.052)
     }
     const c=cords[s<0?4:cables?[0,0,3,2,10,1][(j+i+k+v)%6]:i%2?8:6]
     b.box([x,p,.046],[.024,.019,.036],oil,0,31)
     boot(b,x,p,.063,.084,s<0?.0064:.0045,s<0)
     const length=.138+.085*rnd()
     const landing=p-.056+v*.015
     tail(b,s,landing,s<0)
     b.cable(flex([x,p,.083],[x,p-.036,length],[.207*s,landing,.117],[.249*s,landing,.117]),s<0?.0064:.0045,c,6)
    }
    if(k%2===0)b.disc([s*.103,yy,.02945],Z,.0036,status[(i+k+j)%5],7)
   }
  }
  for(const side of sides)for(const v of sides)K.bolt(b,[side*.238,y+v*.231,.03],.0048,nickel,false)
 }
 if(out==='cache'||i===2){
  b.face([0,1.218,.207],.778,2.148,M.clear)
  for(const s of sides){
   const x=.379*s
   b.box([x,1.211,.187],[.025,2.188,.049],body,.005)
   for(const y of [.341,1.994])b.box([x,y,.141],[.025,.112,.055],M.darkSteel,.002)
   for(const y of [.341,1.994])b.box([x,y,.217],[.033,.137,.032],M.darkSteel,.003)
  }
  for(const t of sides){
   b.box([.349,1.203+t*.145,.195],[.088,.057,.024],powder,.003)
   K.bolt(b,[.354,1.203+t*.145,.2074],.005,nickel)
  }
  I.handle(b,[.322,1.203,.207],.29,.011)
 }
}
const oil=M.surface('#1f2024',.53,.259,'machineSatin')
type intake='gpu'|'chilled'|'net'|'cache'|'storage'|'power'
function face(b:Model,rnd:Roll,i:number,kind:intake){
 switch(kind){
  case 'gpu':gpu(b,rnd,i);break
  case 'chilled':cooler(b,rnd,i);break
  case 'net':data(b,rnd,i);break
  case 'cache':cacheStack(b,rnd,i);break
  case 'storage':case 'power':
   for(let j=0;j<4;j++){
    const y=.424+j*.499
    if(kind==='power'||j===0)feeds(b,y)
    else{
     b.box([0,y,-.006],[.488,.488,.018],oil,.003)
     driveBank(b,0,y,.016,.483,.492,10,i+j)
    }
   }
  break
 }
 if(kind==='chilled'){
  b.box([.361,1.199,.064],[.038,2.074,.124],powder,.006)
  b.face([.361,1.196,.127],.032,2.044,M.boot)
  b.box([0,2.175,.023],[.496,.098,.053],oil,.004)
  b.face([0,2.175,.051],.474,.092,power(.474,.092))
  return
 }
 for(const s of sides)cableColumn(b,s,i+s+1,kind==='net'||kind==='cache'||s>0&&kind==='gpu',kind==='cache')

}
/** Side skins have folded returns and a removable screen in front of the
 * cold-air partition. Captive thumbscrews and the lift bar stand proud. */
function end(b:Model,s:number,open:boolean){
 b.at([s*rackWidth/2,0,0],s*Math.PI/2,()=>{
  // The end service grille and copper jumpers extend beyond the 19-inch frame.
  const projection=open?.172:.100
  b.solid([0,1.211,projection/2],[1.104,2.38,projection])
  b.box([0,1.211,0],[1.267,2.38,.043],powder,.008)
  b.box([0,1.223,.024],[1.252,2.304,.026],chair,.008)
  b.face([0,1.221,.038],1.222,2.276,M.photograph('wallService','#dcdfdf',.459,.316))
  b.box([0,1.212,.04],[1.251,.032,.013],M.darkSteel,.002)
  for(const t of sides){
   const x=t*.596
   b.box([x,1.202,.039],[.039,2.285,.027],nickel,.005)
   for(let k=0;k<6;k++)K.bolt(b,[x,.179+.407*k,.054],.009)
  }
  for(let j=0;j<2;j++){
   const y=.659+j*1.119
   b.box([0,y,.043],[1.057,.95,.025],oil,.006)
   const cold=j===0||!open
   b.face([0,y,.057],1.034,.924,cold?heat:M.surface('#353d44',.555,.276,'servicemetal'))
   if(cold){
    for(let k=0;k<21;k++)b.box([0,y+(k-10)*.0434,.071],[1.026,.008,.031],powder,0,31)
    for(const t of [-.461,-.15,.15,.461])b.box([t,y,.091],[.024,.946,.017],M.darkSteel,.003)
   }else{
    for(const s of sides){
     const x=.233*s
     b.box([x,y,.059],[.061,.88,.029],M.brass,.005)
     for(let k=0;k<8;k++){
      const u=y-.356+.102*k
      K.bolt(b,[x,u,.075],.019,M.ferrule)
      // Clamp both ends above the insulated plate. The cable does
      // not return through the ground plane behind the copper strip.
      b.box([x+s*.274,u,.072],[.042,.043,.042],slate,.004)
      b.cylinder([x+s*.231,u,.092],[x+s*.27,u,.092],.019,nickel,12)
      b.box([x+s*.026,u,.075],[.04,.038,.05],grip,.003)
      b.cylinder([x+s*.033,u,.092],[x+s*.062,u,.092],.018,nickel,10)
      b.cable(flex([x+s*.235,u,.092],[x+s*.177,u-.014,.113],[x+s*.112,u-.013,.109],[x+s*.059,u,.092]),.014,cords[s>0?4:k%3?2:7],10)
     }
    }
    // Stand the guard off the side casting, with returns outside
    // both rows of cable glands. Tie the lip back to the panel.
    for(const t of sides){
     b.box([0,y+t*.471,.094],[1.092,.026,.088],powder,.003)
     b.box([t*.539,y,.088],[.017,.919,.107],powder,.003)
    }
    rebate(b,[0,y,.153],1.03,.92,slate,.035)
    b.face([0,y,.153],1.026,.915,M.clear)
   }
  }
 })
}

function unit(b:Model,kind:intake,i:number,edges:number[],north:boolean){
 const rnd=seeded(710+i*81),w=rackWidth-.007
 const base=kind==='net'||kind==='power'?powder:kind==='gpu'?slate:body
 const cold=kind==='chilled'
 b.solid([0,1.219,-.008],[w+.011,2.437,i===3?1.58:1.495])
 b.bake(.67,()=>{
  b.box([0,1.193,0],[w-.044,2.267,span*2-.016],powder,.005)
  b.box([0,.044,0],[w-.093,.088,1.142],M.rubber,.01)
  b.box([0,.115,0],[w,.111,1.301],nickel,.008)
  b.box([0,2.301,0],[w-.014,.199,span*2],base,.009)
  b.box([0,2.403,0],[w,.065,1.194],M.darkSteel,.009)
  for(const s of sides){
   const x=s*(w/2-.019)
   b.box([x,1.211,0],[.041,2.359,1.154],base,.007)
   for(const v of sides){
    b.box([s*(w/2-.014),1.219,.606*v],[.032,2.332,.106],base,.004)
    b.box([x,1.24,.662*v],[.014,2.261,.012],M.darkSteel,.004)
   }
   if(cold&&north||kind==='cache')headers(b,s,kind==='cache')
  }
  for(const s of edges)end(b,s,kind==='power'||i===1)
 })
 b.at([0,0,span],0,()=>face(b,rnd,i,kind))
 b.at([0,0,-span],Math.PI,()=>back(b,rnd,i,kind))
 for(const c of sides)b.at([0,0,c*span],c<0?Math.PI:0,()=>{
  const w=cold&&c>0?.512:.724
  b.box([0,2.287,.047],[w,.175,.123],base,.005)
  b.box([0,2.287,.108],[w-.04,.138,.019],oil,.004)
  b.face([0,2.287,.118],w-.055,.109,M.meshWire)
  if(i%3===0&&c===1){
   // The south GPU rack reports node load opposite the fleet matrix.
   I.meter(b,[0,2.288,.134],.215,i===12?13:i%2?5:12,1.15,false)
  }
  for(const t of sides){
   b.box([t*(w*.5-.061),2.287,.129],[.039,.109,.033],grip,.004)
   for(let j=0;j<3;j++)b.disc([t*(w*.5-.061),2.313-.026*j,.146],Z,.005,status[(i+j)%5],7)
   K.bolt(b,[t*(w*.5-.014),2.286,.109],.007)
  }
  b.box([0,.122,.112],[.709,.071,.039],powder,.003)
  b.face([0,.122,.13194],.684,.048,M.vent)
 })
 // Independently terminated drops from the tray. Each bundle includes
 // slack from the last saddle to the service loop at the rear entry.
 const zx=north?.05:-.051
 breakout(b,-.075,3.337,zx,.052-.2115-zx,11,.037)
 b.box([0,2.431,-.314],[.549,.042,.264],base,.009)
 for(let j=0;j<11;j++){
  const x=(j-5)*.037,first:Vec=[x,2.483,-.313]
  const target:Vec=[x-.075,3.216,zx]
  const color=cords[[4,4,3,1,0,2,4,4,10,10,6][j]]
  b.cylinder([x,2.447,-.313],[x,2.487,-.313],.017,M.ferrule,6)
  const run:Vec[]=[first,
   ...flex([x,2.62,-.313],[x,2.848,-.313],[x-.075,2.84,zx],[x-.075,3.063,zx],.00085),
   target]
  b.cable(run,.0132,color,7)
  if(j===5)for(const y of [2.59,3.092])cleat(b,run,y,.37,.0132)
 }
 b.box([0,2.48,.225],[.598,.098,.261],base,.008)
 for(const x of [-.16,.16])b.top([x,2.52945,.226],.224,.224,M.fan)
}
function line(b:Model,x:number,z:number,north:boolean,kinds:intake[],start:number){
 b.at([x,0,z],north?0:Math.PI,()=>{
  for(const [i,kind] of kinds.entries()){
   const u=(i-(kinds.length-1)/2)*rackWidth
   const edges=i===0?[-1]:i===kinds.length-1?[1]:[]
   b.part('compute/aisle/'+start+'/'+Math.floor(i/2),()=>b.at([u,0,0],0,()=>unit(b,kind,i+start,edges,north)))
  }
 })
}
export function machines(b:Model){
 b.room='compute'
 line(b,12.576,-9.642,true,['chilled','chilled','gpu','chilled','net','gpu','power'],1)
 line(b,6.387,-3.558,false,['cache','storage','gpu','net'],8)
 line(b,12.483,-3.558,false,['gpu','cache','power','storage'],12)
}

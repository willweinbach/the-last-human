/** The staffed side of the intake counter. Worktop height 772 mm. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {O,Y,Z,TAU,Frame,bezier} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import * as I from '../instrument.ts'
import {domeScrew} from '../wayplates.ts'
import {seat,back} from './seating.ts'
import {form} from './formed.ts'
import {patch} from '../suspension/metal.ts'
import {pair,satin,gun,navy,panelScrews} from './hardware.ts'
import {mug,loosePacket} from './personal.ts'
import {bronze,ink,black,pewter} from './affidavit.ts'
const rubber=M.surface('#2f3030',.584,.06,'rubberBoot')
const charcoal=M.surface('#252428',.448,.072,'toughCase')
const grey=M.surface('#383839',.419,.253,'titan')

function keyboard(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.box([0,.008,0],[.312,.016,.126],charcoal,.006)
  b.box([0,.015,0],[.308,.012,.122],M.abs,.004)
  b.top([0,.0212,0],.301,.115,M.obsidian)
  // Measured boundaries of the 3840 × 2160 cap photograph in an 820-unit grid.
  const caps=M.photograph('serviceKeycaps','#e9eae7',.442,.048)
  const rows=[
   [0,70,130,188,246,304,361,419,477,531,587,642,694,738,781,820],
   [0,63,123,184,243,301,358,414,470,526,579,631,681,730,820],
   [0,98,158,217,276,335,391,447,501,556,609,661,712,762,820],
   [0,115,174,233,291,348,404,459,514,569,624,673,720,820],
   [0,136,195,252,309,367,422,478,533,588,641,695,820],
   [0,67,117,175,459,513,566,625,678,723,770,820]
  ]
  const heights=[0,70,148,221,293,367,461]
  for(const [row,col] of rows.entries()){
   const count=row?col.length-1:16
   for(let i=0;i<count;i++){
    // The native cap photo omitted F10. Take F1 from the printed F11
    // and a zero from the number row so the restored key shares the same ink.
    const j=row===0&&i>10?i-1:i
    const lo=col[j],hi=col[j+1],y0=heights[row],y1=heights[row+1]
    const w=row?(hi-lo)*.296/820:.0185,d=.019
    const x=row?((lo+hi)*.5/820-.5)*.296:(i-7.5)*.0185,z=(row-2.5)*d
    b.box([x,.024,z],[w-.0017,.011,d-.0018],M.keycap,.0019)
    const u=(lo+4)/820,v=(y0+5)/461,du=(hi-lo-8)/820,dv=(y1-y0-11)/461
    if(!row&&i===10){
     b.top([x,.02975,z],w-.0031,d-.0031,M.portion(M.photograph('fingerCap'),.055,.055,.89,.89))
     b.top([x-.00145,.02998,z-.0004],.0059,.0048,M.portion(caps,600/820,20/461,17/820,21/461))
     b.top([x+.00315,.02998,z-.0004],.0032,.0048,M.portion(caps,592/820,106/461,12/820,20/461))
    }else b.top([x,.02975,z],w-.0031,d-.0031,M.portion(caps,u,v,du,dv))
   }
  }
  b.box([.102,.011,-.064],[.022,.011,.009],gun,.002)
  b.cylinder([.102,.011,-.067],[.102,.011,-.083],.0046,rubber,10)
 })
 const exit=new Frame().next(p,yaw).world([.102,.011,-.082])
 b.cable([exit,[.134,.006,-.018],[.183,.004,-.065],[.183,.004,-.276],[.148,.004,-.324],[.019,.006,-.344],[.019,-.108,-.344]],.0029,M.rubber,6,.032)
}
function mouse(b:Model,p:Vec,yaw:number){
 const delta:Vec=[-.017,.004,.004],turn=-.183
 const surface=M.surface('#353939',.451,.037,'keycap')
 const wear=M.surface('#363838',.393,.068,'fingerprint')
 b.at(p,yaw,()=>{
  b.box([0,.002,0],[.202,.004,.186],M.surface('#374444',.672,.01,'mouse'),.0016)
  b.at(delta,turn,()=>{
   for(const s of pair)for(const z of [-.031,.031])b.box([s*.012,.0006,z],[.013,.0012,.012],M.ivory,.0005)
   // Sweep tapered sections through the tail, palm hump and low front nose.
   const profile=(v:number)=>{
    const t=Math.PI*(.002+.996*v),a=Math.cos(t),f=Math.sin(t)
    return {z:.055*a,r:.032*Math.pow(f,.69)*(1+.057*a),h:.029*Math.pow(f,.85)*(1+.215*a)}
   }
   const surfaceAt=(u:number,v:number,lift:number):Vec=>{
    const t=Math.PI*(u-.5),{z,r,h}=profile(v)
    const x=r*Math.sin(t)
    const slot=Math.min(1,Math.max(0,(.006-Math.abs(x))*650))*Math.min(1,Math.max(0,(.015-Math.abs(z+.026))*450))
    return [x,.009+h*Math.cos(t)+lift-slot*.006,z]
   }
   // Follow the arc of the palm rest as the rounded nose and tail taper.
   const coat=(u:number,v:number,m:M.Paint):[number,number]=>{
    const {r,h}=profile(v)
    return [(u-.5)*Math.PI*Math.sqrt(r*h)*m.repeat,(.5-v)*.145*m.repeat]
   }
   patch(b,black,28,36,(u,v)=>surfaceAt(u,v,0),(_,u,v)=>coat(u,v,black))
   patch(b,surface,26,16,(u,v)=>surfaceAt(.021+u*.958,.006+v*.472,.001),(_,u,v)=>coat(.021+u*.958,.006+v*.472,surface))
   for(const s of pair){
    const m=s===1?surface:wear
    patch(b,m,16,19,(u,v)=>surfaceAt((s<0?.041:.509)+.45*u,.485+v*.502,.0012),(_,u,v)=>coat((s<0?.041:.509)+.45*u,.485+v*.502,m))
    patch(b,rubber,3,28,(u,v)=>{
     const {r,z}=profile(v)
     return [s*r*(.899+.101*u),.0012+.0078*u,z]
    },[.008*rubber.repeat,.11*rubber.repeat],s>0)
   }
   patch(b,black,2,28,(u,v)=>{
    const {r,z}=profile(v)
    return [(2*u-1)*r*.9,.0012,z]
   },([x,,z])=>[x*black.repeat,z*black.repeat],true)
   b.box([0,.023,-.026],[.011,.009,.025],M.obsidian,.003)
   b.cylinder([-.004,.029,-.026],[.004,.029,-.026],.0082,rubber,18)
   for(let j=0;j<9;j++)b.at([0,.029,-.026],0,()=>b.box([0,.008,0],[.007,.001,.0015],gun,.0003),-.9+j*.24)
   b.cylinder([0,.012,-.047],[0,.012,-.061],.0043,rubber,10)
   b.box([0,.011,-.05],[.015,.009,.006],black,.003)
  })
 })
 const exit=new Frame().next(p,yaw).next(delta,turn)
 b.cable([exit.world([0,.012,-.06]),exit.world([0,.005,-.086]),[.361,.004,.006],[.294,.004,-.093],[.218,.003,-.122],[.212,.003,-.261],[.174,.003,-.357],[.023,.006,-.356],[.023,-.109,-.356]],.0027,M.rubber,7,.039)
}
function monitor(b:Model,p:Vec,yaw:number,bank:number){
 b.at(p,yaw,()=>{
  b.box([0,.009,0],[.284,.018,.192],gun,.006)
  b.box([0,.017,0],[.24,.005,.156],grey,.002)
  b.box([0,.149,-.031],[.103,.269,.046],black,.008)
  b.box([0,.117,-.072],[.105,.046,.061],M.abs,.007)
  b.box([0,.117,-.103],[.076,.029,.005],M.rubber,.002)
  for(const sign of pair)K.bolt(b,[sign*.041,.119,-.101],.006,satin)
  b.box([0,.209,-.031],[.072,.337,.03],M.darkSteel,.006)
  b.cylinder([-.089,.341,-.032],[.089,.341,-.032],.043,gun,16)
  b.at([0,.353,.026],0,()=>{
   I.meter(b,O,.536,bank,1.077)
   b.box([0,0,-.044],[.581,.344,.051],grey,.008)
   b.box([0,-.171,-.014],[.576,.026,.027],black,.006)
   b.face([.251,-.169,.0004],.019,.004,M.pilot)
   b.at([0,0,-.071],Math.PI,()=>{
    b.box(O,[.473,.263,.034],black,.015)
    b.box([0,0,.031],[.206,.151,.033],gun,.009)
    b.box([0,0,.051],[.121,.104,.011],grey,.005)
    panelScrews(b,[0,0,.047],.178,.123,.005)
    for(const side of pair){
     b.box([side*.17,0,.017],[.093,.192,.008],M.vent,.003)
     for(let j=0;j<15;j++)b.box([side*.17,-.082+j*.012,.023],[.091,.004,.007],M.abs,.0015)
     b.box([side*.11,-.083,.024],[.031,.022,.015],M.abs,.003)
    }
   })
  },-.077)
 })
 const rear=new Frame().next(p,yaw).next([0,.353,.026],0,-.077).next([0,0,-.071],Math.PI)
 for(const s of pair){
  const x=-s*.011
  b.cable([rear.world([s*.11,-.088,.03]),rear.world([s*.101,-.125,.066]),rear.world([s*.065,-.219,.079]),[x,.075,-.326],[x,.006,-.349],[x,-.111,-.349]],.0052,s>0?M.conduit:M.rubber,7,.041)
 }
 b.cylinder([0,0,-.35],[0,.004,-.35],.046,gun,24)
 b.disc([0,.0043,-.35],Y,.038,M.rubber,24)
}
function deskphone(b:Model,p:Vec,yaw:number){
 const ivory=M.surface('#d5c9ad',.434,.019,'abs')
 const caps=M.surface('#9d9583',.472,.043,'keycap')
 const receiver=M.surface('#b6ad99',.376,.065,'fingerprint')
 const face=M.photograph('phoneShell','#ede7d9',.454,.027)
 const pivot:Vec=[0,.038,0],tilt=.122
 b.at(p,yaw,()=>{
  for(const s of pair)for(const t of pair)b.cylinder([.057*s,0,.095*t],[.057*s,.006,.095*t],.012,rubber,12)
  form(b,[0,.013,0],[.161,.018,.243],black,.014,.003)
  form(b,[0,.023,0],[.159,.021,.239],caps,.013,.003)
  b.at(pivot,0,()=>{
   form(b,O,[.165,.037,.251],ivory,.013,.005,{top:face,steps:7})
   // Physical LCD lens nested into its photographed recess.
   form(b,[.029,.019,-.055],[.093,.003,.038],caps,.004,.001,{top:M.portion(face,.407,.218,.536,.126),steps:3,facets:2})
   b.top([.029,.0207,-.055],.084,.028,M.clear)
   b.top([.065,.0209,-.066],.005,.002,M.pilot)
   for(let row=0;row<4;row++)for(let col=0;col<3;col++){
    const x=(col*31+84-84.5)*.165/169,z=(row*29.6+156-150)*.251/300
    const button=M.portion(face,(71.8+col*31)/169,(145.6+row*29.6)/300,24.1/169,21.5/300)
    form(b,[x,.021,z],[.026,.008,.02],caps,.006,.0014,{top:button,steps:3,facets:2,omitBottom:true})
   }
   for(const s of pair){
    const z=.084*s
    form(b,[-.049,.026,z],[.059,.017,.071],ivory,.017,.005)
    // The perforated face rests against the cradle, smooth cap uppermost.
    for(const side of pair)form(b,[-.049+side*.021,.037,z],[.009,.008,.034],caps,.004,.0015)
    form(b,[-.049,.051,z],[.059,.023,.067],receiver,.018,.009)
    form(b,[-.049,.061,z],[.057,.003,.065],caps,.017,.001,{facets:2})
    form(b,[-.049,.07,z],[.058,.016,.066],ivory,.017,.0076,{steps:8,facets:4})
    b.at([-.049,.0384,z],0,()=>{
     form(b,O,[.035,.003,.026],caps,.008,.001,{steps:4,facets:2})
     for(let j=0;j<5;j++)b.top([0,.0017,.004*(j-2)],.023,.001,M.obsidian)
    },Math.PI)
   }
   // A curved receiver bridges the cradles. Cross-section narrows at the grip.
   patch(b,ivory,20,16,(u,v)=>{
    const z=(v-.5)*.158,t=Math.pow(Math.abs(v-.5)*2,2.6)
    const a=TAU*u
    return [-.049+(.018+.006*t)*Math.sin(a),.062+.004*t+(.012+.001*t)*Math.cos(a),z]
   },[.1*ivory.repeat,.158*ivory.repeat],true)
   b.box([-.049,.05,.117],[.017,.014,.009],caps,.002)
  },tilt)
  const start=new Frame().next(pivot,0,tilt).world([-.049,.05,.12])
  const cord=bezier(start,[-.049,.059,.143],[-.051,.035,.137],[-.055,.01,.139],10)
  for(let i=1;i<=225;i++){
   const t=i/225,phase=t*TAU*18.75+Math.PI
   cord.push([-.055-.121*t,.01+Math.sin(phase)*.007,.146-.021*t+.026*Math.sin(Math.PI*t)+Math.cos(phase)*.007])
  }
  cord.push(...bezier([-.176,.017,.125],[-.178,.017,.101],[-.194,.003,.018],[-.17,.006,.001],13).slice(1))
  cord.push(...bezier([-.167,.006,-.0016],[-.15,.007,-.018],[-.128,.018,-.022],[-.092,.018,-.022],8))
  b.cable(cord,.00234,M.conduit,6)
  b.box([-.084,.018,-.022],[.02,.012,.018],black,.002)
  b.box([.042,.018,-.124],[.019,.012,.018],gun,.002)
 })
 const plug=new Frame().next(p,yaw).world([.042,.018,-.132])
 b.cable([plug,[-.338,.009,-.104],[-.196,.005,-.129],[-.188,.005,-.274],[-.151,.005,-.343],[-.025,.007,-.349],[-.025,-.111,-.349]],.004,M.conduit,7,.032)
}

function armchair(b:Model,id:string,p:Vec,yaw:number){
 b.part('Intake / '+id,()=>b.at(p,yaw,()=>{
  // Free the four corners between the castors and the turning back.
  b.solid([0,.551,-.033],[.523,1.102,.71],'chair')
  b.solid([0,.551,-.024],[.704,1.102,.464],'chair')
  for(let j=0;j<5;j++)b.at(O,TAU*j/5,()=>{
   b.tube([[0,.148,0],[.078,.138,0],[.297,.097,0],[.316,.068,0]],.027,gun,12,.034)
   b.cylinder([.316,.033,0],[.316,.099,0],.018,satin,12)
   b.at([.32,.033,0],j*1.42,()=>{
    for(const s of pair){
     b.cylinder([s*.006,0,0],[s*.026,0,0],.033,M.rubber,18)
     b.cylinder([s*.026,0,0],[s*.028,0,0],.021,black,14)
     b.cylinder([s*.028,0,0],[s*.03,0,0],.009,satin,10)
    }
   })
  })
  b.cylinder([0,.074,0],[0,.325,0],.051,M.abs,18)
  b.cylinder([0,.312,0],[0,.437,0],.032,M.polished,16)
  for(let j=0;j<8;j++)b.cylinder([0,.169+j*.016,0],[0,.181+j*.016,0],.054-j*.0016,rubber,14,false)
  b.act(O,{type:'chair',id,angle:.43},()=>{
   b.box([0,.39,-.03],[.232,.078,.315],gun,.012)
   b.tube([[0,.362,-.063],[0,.386,-.275],[0,.61,-.315],[0,.696,-.332]],.036,pewter,12,.094)
   b.cylinder([0,.387,.02],[.264,.333,.036],.009,satin,9)
   b.box([.258,.338,.037],[.083,.024,.05],black,.011)
   seat(b,id==='intake-gate'?0:1)
   b.at([0,.818,-.273],0,()=>back(b),-.149)
  })
 }))
}
export function guards(b:Model){
 b.part('Intake / security',()=>b.at([0,0,18.86],Math.PI,()=>{
  wireway(b)
  inTray(b,[2.364,.772,-.756])
  desktopComputer(b,-.576)
  desktopComputer(b,.576)
  intercom(b,[1.764,.956,.141],-.093)
  armchair(b,'intake-gate',[-1.267,0,-1.65],-.524)
  armchair(b,'intake-booth',[1.543,0,-1.451],.258)
  for(const s of pair){
   deskDivision(b,s)
   const x=s*1.44
   b.at([x,.772,-.733],Math.PI,()=>{
    monitor(b,[0,0,-.197],s*.132,s<0?2:0)
    keyboard(b,[.012,0,.109],s*.071)
    mouse(b,[.353,0,.128],-.116)
    if(s>0){
     deskphone(b,[-.355,0,.063],.189)
    }
    if(s<0){
     b.box([-.341,.0018,.081],[.263,.0036,.275],M.workbag,.0016)
     const matTop=.0038
     b.top([-.341,matTop,.081],.262,.273,M.photograph('coffeeRings','#dad8ce',.706,.009))
     loosePacket(b,[-.364,matTop,.161],-.174)
     mug(b,[-.338,matTop,.022],.47,.069)
    }
   })
  }
 }))
}

function wireway(b:Model){
 // Suspended basket on a drop hinge. End risers go into the two cable spines beside the drawers.
 for(const s of pair){
  const x=s*1.244
  b.box([x,.646,-.455],[1.894,.028,.211],gun,.004)
  b.box([x,.673,-.552],[1.889,.069,.015],satin,.004)
  for(const sign of pair){
   const a=x+.887*sign
   b.box([a,.683,-.456],[.049,.079,.215],satin,.006)
   b.cylinder([a-.044,.684,-.55],[a+.044,.684,-.55],.019,gun,10)
   b.box([a,.7,-.455],[.083,.012,.244],pewter,.003)
   K.bolt(b,[a,.681,-.442],.008,M.ferrule)
  }
  for(let j=0;j<6;j++){
   const px=s*(1.387+j*.023),z=-.388-.023*j,d=j*.001
   const lead=bezier([px,.733,-.474],[px,.69,-.474],[px,.666+d,z],[px+.061*s,.666+d,z],10)
   const drop=bezier([s*1.756,.666+d,z],[s*1.893,.666+d,z],[s*1.886,.602,z],[s*1.886,.506,z],9)
   const boot=bezier([s*1.886,.329+d,z],[s*1.886,.204,z],[s*1.887,.19,-.316],[s*(1.824-.023*j),.19,-.229],9)
   b.cable([...lead,...drop,...boot],.005+j*.00062,j===4?M.ribbon:j===3?M.conduit:M.rubber,7)
  }
  for(let j=0;j<4;j++){
   const x=1.887*s
   b.box([x,.307+j*.08,-.455],[.027,.02,.16],M.loomTape,.003)
  }
  b.box([s*1.77,.18,-.201],[.25,.174,.087],gun,.009)
  b.box([s*1.77,.18,-.247],[.238,.162,.018],M.service,.004)
  b.at([1.77*s,.18,-.263],Math.PI,()=>K.outlet(b,O))
 }
}
function deskDivision(b:Model,s:number){
 // Two narrow laminated wings leave the writing surface open.
 const x=2.136*s
 b.at([x,.956,-.092],0,()=>{
  b.box([0,.494,0],[1.333,.975,.014],M.clear,.002)
  b.box([0,.977,0],[1.334,.012,.016],pewter,.003)
  for(let j=0;j<3;j++){
   const x=(j-1)*.536
   b.box([x,.009,0],[.141,.017,.139],bronze,.005)
   b.box([x,.042,0],[.099,.078,.059],ink,.005)
   for(const face of pair){
    b.box([x,.049,.032*face],[.088,.057,.017],satin,.003)
    b.at([x,.049,.041*face],face===1?0:Math.PI,()=>{
     domeScrew(b,[-.022,0,0],.005,.676)
     domeScrew(b,[.022,0,0],.005,.248)
    })
   }
  }
  for(const t of pair){
   b.box([.665*t,.494,0],[.013,.972,.018],gun,.002)
   for(const j of [.057,.928])b.box([.664*t,j,0],[.022,.042,.026],bronze,.004)
  }
 })
}

function desktopComputer(b:Model,x:number){
 b.at([x,0,-.57],Math.PI,()=>{
  for(const s of pair)for(const k of pair){
   b.cylinder([s*.088,0,k*.172],[s*.088,.024,k*.172],.026,M.rubber,10)
  }
  b.box([0,.247,0],[.244,.449,.423],black,.011)
  b.box([0,.245,.206],[.242,.433,.025],pewter,.006)
  b.face([0,.246,.219],.234,.416,M.photograph('deskRear'))
  panelScrews(b,[0,.246,.22],.223,.394,.005)
  // The four connectors have different exit angles and service lengths.
  // Coordinates are local to this chassis with Z toward the user's knees.
  const side=x>0?1:-1
  const ports=[
   // X      Y    W    H      slack     sag     gland X     Z      jacket
   [-.088,.391,.009,.018,.326,.191,-.176,-.145,.003],
   [-.077,.391,.009,.018,.359,.166,-.202,-.115,.003],
   [-.081,.284,.017,.018,.316,.122,-.153,-.078,.0036],
   [-.072,.355,.044,.019,.396,.205,-.233,-.091,.0054]
  ]
  const network=M.surface('#355c87',.487,.031,'lead')
  for(const [j,[x,y,w,h,length,low,dx,dz,r]] of ports.entries()){
   const shade=j===2?network:j===3?gun:M.rubber
   b.box([x,y,.232],[w,h,.028],shade,.002)
   b.cylinder([x,y,.243],[x,y,.263],r+.0014,shade,14)
   for(let k=0;k<4;k++)b.cylinder([x,y,.247+.003*k],[x,y,.2487+.003*k],r+.0019,black,12,false)
   if(j===3)for(const sign of pair){
    b.cylinder([x+.018*sign,y,.22],[x+.018*sign,y,.254],.0035,satin,6)
    b.cylinder([x+.018*sign,y,.243],[x+.018*sign,y,.253],.0041,black,12,false)
   }
   const z=length+side*.009,Y=low+.016*side*(j%2?1:-1)
   const waist:Vec=[dx-.002,Y,.207]
   const shoulder:Vec=[x-.009,y-.065,z]
   const path=bezier([x,y,.26],[x,y,.26+(z-.26)*.7],[x+.006,y-.02,z],shoulder,9)
   path.push(...bezier(shoulder,[x-.03,y-.128,z],[dx,Y,.328],waist,12).slice(1))
   path.push(...bezier(waist,[dx-.004,Y,.033],[dx,.225,dz],[dx,.401,dz],14).slice(1),[dx,.547,dz])
   b.cable(path,r,j===2?network:j===3?M.braid:M.rubber,8)
   b.cylinder([dx,.522,dz],[dx,.544,dz],.011,satin,8)
   b.cylinder([dx,.514,dz],[dx,.525,dz],r*1.77,black,12)
  }
  b.box([-.059,.077,.24],[.05,.028,.045],M.abs,.006)
  b.cylinder([-.059,.077,.256],[-.059,.077,.284],.012,rubber,16)
  // The heavier power lead settles on the floor before rising to the other end.
  const toe:Vec=[.074,.008,.336+.018*side]
  const power=bezier([-.059,.077,.278],[-.059,.077,.372],[-.042,.008,toe[2]+.031],toe,14)
  power.push(...bezier(toe,[.157,.008,toe[2]-.022],[.211,.008,.238],[.224,.008,.152],12).slice(1))
  power.push(...bezier([.224,.008,.152],[.24,.008,.046],[.232,.042,-.118],[.232,.257,-.118],16).slice(1),[.232,.551,-.118])
  b.cable(power,.008,M.conduit,10)
  // Both flanges bear on the underside of the basket at y = .632.
  b.box([0,.5865,-.118],[.604,.091,.142],gun,.01)
  b.box([0,.5865,-.047],[.574,.076,.013],navy,.003)
  for(const s of pair)b.at([s*.256,.5865,-.04],0,()=>domeScrew(b,O,.0045,s*.311))
  b.cylinder([.232,.516,-.118],[.232,.546,-.118],.017,satin,6)
  b.cylinder([.232,.503,-.118],[.232,.518,-.118],.011,black,12)
  b.cylinder([.041,.246,.222],[.041,.246,.233],.021,pewter,6)
  b.disc([.041,.246,.234],Z,.011,M.pilot,12)
 })
}

function intercom(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.box([0,.054,0],[.243,.108,.119],gun,.009)
  b.at([0,.066,.057],0,()=>{
   b.box(O,[.257,.134,.033],M.lacquer,.006)
   b.face([0,0,.017],.25,.125,M.photograph('talkPanel'))
   for(const x of [-.0967,.0633])for(const y of [-.019,.025]){
    const r=y>0?.0191:.0142
    b.cylinder([x,y,.018],[x,y,.032],r,M.rubber,18)
    b.disc([x,y,.033],Z,r*.846,M.spun,16)
    b.face([x,y+.007,.034],.0016,.005,M.ivory)
   }
   b.face([-.0145,.022,.0179],.106,.046,M.clear)
   b.face([-.043,.011,.0185],.018,.004,M.pilot)
   for(let i=0;i<5;i++){
    const x=-.061+.0233*i
    b.box([x,-.022,.019],[.021,.021,.008],black,.002)
    b.face([x,-.022,.0232],.019,.018,M.portion(M.photograph('talkPanel'),(70+30*i)/320,108/180,.077,.154))
   }
   panelScrews(b,[0,0,.018],.239,.113,.0043)
  },-.332)
  b.cylinder([.073,.106,0],[.073,.136,0],.021,pewter,12)
  b.tube([[.073,.128,0],[.073,.251,0],[.038,.312,.057],[.027,.31,.107]],.009,M.conduit,10,.047)
  b.cylinder([.027,.31,.107],[.026,.308,.138],.013,black,14)
  b.sphere([.026,.306,.159],[.025,.024,.043],M.micfoam,18,10)
  b.cable([[0,.032,-.057],[0,.007,-.096],[.091,.005,-.143],[.173,.002,-.182],[.173,-.089,-.182]],.0046,M.rubber,7,.045)
  b.cylinder([.173,0,-.182],[.173,.003,-.182],.024,pewter,16)
  b.disc([.173,.0036,-.182],Y,.014,black,14)
 })
}

/** The upper tray is half empty. A turned-in sheet covers the powder-coated mesh. */
function inTray(b:Model,p:Vec){
 b.at(p,Math.PI-.095,()=>{
  const edge=M.surface('#343736',.374,.391,'machineSatin')
  const paper=M.surface('#f5ecd6',.696,.022,'paper')
  const buff=M.surface('#c89e60',.71,.067,'packing')
  for(const s of pair)for(const t of pair){
   b.cylinder([s*.117,0,t*.13],[s*.117,.007,t*.13],.012,rubber,10)
   b.cylinder([s*.117,.006,t*.13],[s*.117,.149,t*.13],.0039,edge,8)
   b.cylinder([s*.117,.145,t*.13],[s*.117,.15,t*.13],.0054,pewter,8)
  }
  for(let i=0;i<2;i++)b.at([0,.012+i*.081,0],0,()=>{
   b.box(O,[.244,.006,.349],M.meshWire,.002)
   b.box([0,.022,-.172],[.245,.049,.005],M.meshWire,.001)
   b.cylinder([-.122,.044,-.173],[.122,.044,-.173],.0033,edge,8)
   b.cylinder([-.12,0,.174],[.12,0,.174],.0032,edge,8)
   for(const s of pair){
    b.box([s*.121,.022,0],[.004,.049,.347],M.meshWire,.001)
    b.tube([[s*.12,.044,-.172],[s*.12,.044,.154],[s*.12,.034,.174],[s*.12,0,.174]],.0032,edge,7,.009)
   }
   b.box([0,.007,-.008],[.226,.007,.314],buff,.003)
   b.box([0,.015,-.004],[.214,.01,.296],paper,.0007)
   b.box([-.066,.011,.151],[.081,.003,.021],buff,.0011)
   if(i===0){
    b.box([0,.022,0],[.222,.004,.3],buff,.002)
    b.box([0,.026,.003],[.209,.004,.296],paper,.002)
    b.top([0,.0284,.003],.205,.292,M.photograph('dutySlip','#eee3d7',.735,.024))
   }else{
    b.at([0,.0204,.002],.028,()=>{
     b.box(O,[.185,.00062,.292],paper,.00028)
     b.top([0,.00058,0],.184,.291,M.photograph('counterForms','#e5ddd3',.731,.021))
    })
   }
  })
 })
}

import type {Model} from '../geometry.ts'
import {type Vec,seeded} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {Y,Z,nY,O,TAU,bezier,offset,sub,unit,len} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {mould,seam,fabric,rolled,join,type Row} from './shape.ts'

export const top=.764
export const flax=M.surface('#c8c3af',.467,.09,'enamel')
export const gunmetal=M.surface('#383e44',.366,.46,'titan')
export const blue=M.surface('#283c4c',.42,.19,'enamel')
export const slate=M.surface('#30404b',.76,.022,'chair')
export const felt=M.surface('#43505a',.79,.036,'textileSeat')
export const hide=M.surface('#1e2123',.42,.02,'hide')
export const tread=M.surface('#232929',.647,.03,'grip')
export const drawerShell=M.surface('#a4a69b',.51,.16,'enamel')
const walnut=M.surface('#e9d6c2',.362,.063,'beechDesk')

/** Folded steel lift desk. The cable basket feeds an articulated guide
 * directly above the floor feed. Local Z spans -442 to +512 mm. */
export function desk(b:Model,w:number,ops=false,cupboard=0,open=0){
 const z=.035,d=.954
 const frame=ops?gunmetal:drawerShell
 const slab=ops?M.surface('#737f85',.434,.037,'deskWear'):w>2.7?walnut:M.tint(M.wood,'#d4cab7')
 b.bake(w>2.7?4.8:2.46,()=>b.block([0,top-.02,z],[w,.04,d],slab,.0055))
 b.box([0,top-.042,z],[w-.009,.009,d-.009],ops?M.iron:M.oak,.003)
 b.box([0,top-.028,.512],[w-.012,.022,.004],ops?M.rubber:M.wood,.0015)
 if(ops){
  b.box([0,top-.012,.521],[w-.022,.026,.028],tread,.008)
  b.box([0,top-.035,.513],[w-.032,.004,.01],M.copper)
 }
 b.box([0,.682,-.112],[w-.136,.073,.077],frame,.005)
 b.box([0,.66,-.282],[w-.096,.122,.064],frame,.006)
 b.box([0,.618,-.425],[w-.208,.078,.022],frame,.003)
 b.face([0,.618,-.413],w-.256,.057,M.vent)
 const side=cupboard===1?-1:1
 const end=(w*.5-.092)*side
 for(const sign of [-1,1]){
  const x=sign*(w*.5-.092)
  b.box([x,.048,z],[.105,.056,.81],frame,.01)
  b.box([x,.683,z],[.083,.069,.797],frame,.007)
  b.box([x,.276,-.049],[.091,.441,.136],frame,.009)
  b.box([x,.559,-.049],[.078,.193,.122],M.ferrule,.004)
  b.box([x,.486,-.049],[.096,.026,.143],M.lacquer,.004)
  for(const v of [-1,1]){
   const f=z+v*.329
   b.cylinder([x,0,f],[x,.022,f],.036,M.rubber,10)
   b.cylinder([x,.013,f],[x,.024,f],.028,M.patina,8)
   b.box([x,.058,f+v*.07],[.103,.034,.014],M.lacquer,.004)
   b.at([x,.719,f],0,()=>domeScrew(b,O,.006,v),-Math.PI/2)
  }
  for(const y of [.135,.415])K.bolt(b,[x,y,.02],.006)
  b.tube([[x,.609,-.3],[x,.61,-.139],[x,.354,-.137],[x,.021,-.137]],.016,M.conduit,8,.06)
 }
 // Accessible toe-space, an under-rail PDU and cable lashings.
 const x0=end-side*.193
 b.box([x0,.006,-.3],[.251,.011,.164],M.darkSteel,.003)
 b.top([x0,.012,-.3],.202,.128,M.vent)
 // Leave a real slot in the zinc pan. A split liner protects the
 // jackets on both lips and accepts the last hinge between its cheeks.
 for(const s of [-1,1]){
  const a=x0+s*.053,c=(w*.5-.1025)*s
  b.box([(a+c)/2,.58,-.352],[Math.abs(c-a),.022,.172],M.zinc,.003)
  b.box([x0,.58,s<0?-.403:-.296],[.106,.022,s<0?.07:.06],M.zinc,.002)
  b.box([x0+s*.046,.582,-.346],[.014,.024,.04],M.loomTape)
  b.box([x0,.5765,-.346+s*.017],[.078,.035,.01],M.rubber,.002)
 }
 // Each jacket climbs through a separate floor socket. Keep matching
 // spline samples at the links, then turn on concentric quarter circles
 // to stack the four feeds in the raceway without crossing them.
 const route=join(
  bezier([x0,.023,-.303],[x0,.097,-.303],[x0,.119,-.269],[x0,.19,-.269],5),
  bezier([x0,.19,-.269],[x0,.302,-.269],[x0,.417,-.346],[x0,.559,-.346],11)
 )
 const bend=x0-side*.091,clip=bend-side*.464,bus=-x0*.72
 b.box([bus,.635,-.346],[.079,.088,.053],M.abs,.004)
 for(const s of [-1,1])b.box([clip,.632,-.346+s*.01],[.024,.082,.004],M.loomTape)
 b.box([clip,.674,-.346],[.024,.004,.024],M.loomTape)
 b.box([clip,.596,-.346],[.024,.01,.018],M.abs)
 for(let j=0;j<4;j++){
  const r=.064+j*.018,x=bend+side*r,y=.609+j*.018
  const turn=Array.from({length:8},(_,i):Vec=>{
   const a=i*Math.PI/14
   return [bend+side*r*Math.cos(a),.589+r*Math.sin(a),-.346]
  })
  const tail=bus+side*.043
  b.lathe([bus+side*.039,y,-.346],[bus+side*.046,y,-.346],
   [[0,.0088],[.74,.0087],[1,.00812],[1,.00654]],M.loomTape,8,false)
  b.cable(join(
   route.map(([,v,z]):Vec=>[x,v,z]),
   [[x,.559,-.346],turn[0]],turn,
   bezier(turn[7],[bend-side*.179,.589+r,-.346],[clip+side*.147,y,-.346],[clip,y,-.346],6),
   bezier([clip,y,-.346],[clip-side*.22,y-.016,-.346],[tail+side*.22,y,-.346],[tail,y,-.346],5)
  ),.0074,j===1?M.lanyard:j===2?M.loomTape:M.rubber,7)
  b.box([x,.019,-.303],[.017,.018,.022],M.iron,.003)
 }
 // The articulating carrier is built around the same spline as its cables.
 const spine=M.surface('#262b30',.437,.11,'abs')
 for(let j=1;j<route.length;j++){
  const [,v,z]=route[j-1],[x,y,w]=route[j]
  b.at([x,(v+y)*.5,(z+w)*.5],0,()=>{
   const h=Math.hypot(y-v,w-z)
   for(const s of [-1,1]){
    b.box([s*.043,0,0],[.011,h-.001,.037],spine,.003)
    b.box([0,-.001,s*.016],[.079,.016,.005],s>0?M.abs:gunmetal)
    b.cylinder([s*.037,h/2,0],[s*.051,h/2,0],.009,M.rubber,7)
   }
  },Math.atan2(w-z,y-v))
 }
 const count=Math.ceil(w/1.2),width=Math.round(w*1000),random=seeded(width)
 for(let i=0;i<count;i++){
  const x=(i-(count-1)/2)*.7
  b.box([x,.62,-.235],[.582,.063,.069],M.abs,.005)
  b.face([x,.62,-.199],.551,.048,M.portion(M.PDU,.115,.072,.772,.038))
  // The short leads plug into a junction box on the front lip. At
  // alternate strips leave a service loop below a common entry plate.
  const covered=(i+width)%2===0
  const port=x+(random()-.5)*(covered?.022:.158),depth=-.296-random()*.017
  if(covered){
   b.box([port,.536,-.294],[.403,.066,.078],M.abs,.004)
   b.box([port,.535,-.254],[.389,.052,.004],gunmetal,.0014)
  }else{
   b.box([port,.567,depth],[.102,.004,.033],gunmetal,.0013)
  }
  const normal=covered?Z:nY
  for(const s of [-1,1]){
   const head:Vec=covered?[port+s*.184,.535,-.252]:[port+s*.043,.565,depth]
   b.lathe(offset(head,normal,-.0001),offset(head,normal,.0015),
    [[0,.0038],[.63,.0038],[1,.00325],[1,.0016]],M.patina,8,false)
   b.disc(offset(head,normal,.00132),normal,.00192,M.iron,6)
  }
  for(let j=-1;j<=1;j++){
   const u=x+j*.157
   b.box([u,.619,-.198],[.058,.052,.011],M.iron,.004)
   b.box([u,.615,-.187],[.034,.042,.04],M.rubber,.005)
   const front=random()<.34,slack=random()
   const seat:Vec=covered?[port+j*.157,.527,-.252]:[port+j*.025,.565,depth]
   powerLead(b,u,seat,covered?'short':front?'straight':'angled',slack)
  }
 }
 if(cupboard)pedestal(b,[(w/2-.451)*cupboard,0,.12],0,open,ops)
}

/** Matched mouldings at the plug and the compression seat. Leave an
 * axial land at each end of the jacket before the first free bend. */
function powerLead(b:Model,x:number,seat:Vec,plug:'short'|'straight'|'angled',slack:number){
 const front=plug==='straight',short=plug==='short'
 const [port,y,z]=seat
 const low=(front?.511:.503)-slack*.037
 const start:Vec=front?[x,.613,-.161]:[x,.583,-.183]
 const tip:Vec=front?[x,.613,-.157]:[x,.579,-.183]
 const outward=short?Z:nY
 const throat=offset(seat,outward,short?.012:.007),end=offset(seat,outward,.001)
 b.lathe(front?[x,.613,-.169]:[x,.596,-.183],start,
  [[0,.0079],[.87,.00594],[1,.00543],[1,.00415]],M.abs,8,false)
 b.lathe(offset(seat,outward,-.0004),offset(seat,outward,.005),
  [[0,.0107],[.42,.0105],[.6,.0073],[1,.006],[1,.00415]],M.abs,9,false)
 let cord:Vec[]
 if(short){
  cord=bezier(tip,[x,.55-.005*slack,-.183],[port,y,-.205],throat,9)
 }else if(front){
  const rise=(.613-low)/2,mid=low+rise,reach=.89*rise,k=.55228475
  const dx=port-x,heel:Vec=[x+.35*dx,low,-.157],base:Vec=[port,low,z]
  const dir=unit(sub(base,heel)),r=throat[1]-low,bend=offset(base,dir,-r)
  // Let the unsupported return sag between the two bends. Continue
  // both endpoint tangents into the adjoining turns.
  const handle=len(sub(bend,heel))/3
  const down=offset(dir,Y,-.23),up=offset(dir,Y,.23)
  const bow:Vec=[x+.09*dx,mid,-.157+reach]
  cord=join(
   bezier(tip,[x,.613,-.157+k*reach],[x+.027*dx,mid+k*rise,bow[2]],bow,7),
   bezier(bow,[x+.153*dx,mid-k*rise,bow[2]],offset(heel,down,-k*reach),heel,7),
   bezier(heel,offset(heel,down,handle),offset(bend,up,-handle),bend,4),
   bezier(bend,offset(bend,up,k*r),[port,throat[1]-k*r,z],throat,7)
  )
 }else{
  const span=(t:number):Vec=>[x+t*(port-x),low,-.183+t*(z+.183)]
  cord=join(
   bezier(tip,[x,low+.3*(.579-low),-.183],span(.20),span(.514),10),
   bezier(span(.514),span(.80),[port,low+.28*(throat[1]-low),z],throat,10)
  )
 }
 b.cable([start,...cord,end],.0047,front?M.conduit:M.rubber,short?9:8)
}

/** Three-drawer pedestal. The shallow open drawer has a tray and runners.
 * The clearances allow a knee under the rail and a hand behind each pull. */
export function pedestal(b:Model,p:Vec,yaw:number,open=0,ops=false){
 b.at(p,yaw,()=>{
  const body=ops?gunmetal:drawerShell,front=ops?blue:flax
  b.block([0,.36,.05],[.456,.58,.475],body,.012)
  b.at([0,.648,.05],0,()=>rolled(b,O,[.458,.48,.011],body,.004),Math.PI/2)
  b.box([0,.347,.287],[.44,.544,.012],M.rubber,.002)
  // Rolled vertical returns enclose the back. The cap overhang stops
  // before the desk rail, with a recessed pan above the caster crossbar.
  b.at([0,.35,-.1875],Math.PI,()=>{
   b.box([0,0,.00062],[.423,.526,.00158],M.tint(body,ops?'#414950':'#929793'),.00061)
   b.box([0,-.021,.002],[.317,.375,.005],gunmetal,.002)
   b.box([0,-.018,.0055],[.303,.357,.006],body,.0025)
   b.box([0,.126,.009],[.215,.017,.004],M.darkSteel,.0015)
   for(const s of [-1,1]){
    b.box([s*.112,-.038,.008],[.017,.272,.007],body,.003)
    for(const y of [-.176,.134])domeScrew(b,[s*.137,y,.009],.0038,s*.8+y)
   }
   b.face([-.089,-.16,.009],.051,.021,M.photograph('serviceDocket','#c6c4b9'))
   for(const s of [-1,1]){
    b.box([s*.215,0,.00049],[.003,.538,.00098],gunmetal)
    b.box([s*.221,0,.001],[.011,.533,.002],body,.0008)
    b.box([0,s*.257,.00138],[.423,.015,.00197],body,.00078)
    for(const x of [-.194,.194])b.cylinder([x,s*.257,.0021],[x,s*.257,.00285],.0038,M.patina,10)
    b.box([s*.159,-.008,.00137],[.007,.407,.002],body,.00071)
    b.box([0,-.277,s<0?-.053:-.42],[.409,.014,.053],gunmetal,.002)
   }
  })
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const x=sx*.182,z=.05+sz*.184
   b.cylinder([x,.037,z],[x,.079,z],.016,M.ferrule,8)
   b.cylinder([x-.013,.031,z],[x+.013,.031,z],.031,M.rubber,12)
   b.box([x,.058,z],[.042,.038,.041],M.iron,.003)
  }
  for(const [y,h,k] of [[.211,.257,0],[.414,.134,1],[.558,.137,2]]){
   const z=.303+(k===2?open:0)
   b.box([0,y,z],[.431,h,.024],front,.005)
   b.box([0,y+h*.22,z+.013],[.177,.038,.006],M.darkSteel,.003)
   b.box([0,y+h*.22,z+.016],[.163,.031,.004],M.obsidian,.001)
   b.tube([[-.074,y+h*.22,z+.016],[-.074,y+h*.22,z+.048],[.074,y+h*.22,z+.048],[.074,y+h*.22,z+.016]],.006,M.ferrule,9,.01)
   if(k===2){
    b.cylinder([.174,y,z+.011],[.174,y,z+.018],.01,M.ferrule,12)
    b.face([.174,y,z+.019],.003,.012,M.obsidian)
   }
  }
  if(open){
   b.solid([0,.517,.303+open*.5],[.425,.159,open+.046])
   b.box([0,.498,.296+open*.5],[.404,.015,open],M.patina,.003)
   b.box([-.023,.53,.297+open*.5],[.274,.059,open*.89],M.carton,.003)
   b.face([-.023,.53,.297+open*.945+.00025],.266,.053,M.portion(M.photograph('foldEdges'),.021,.313,.947,.336))
   const pad=M.surface('#e5eade',.72,.018,'paper')
   b.top([-.023,.56,.297+open*.5],.264,.88*open,pad)
   b.box([.132,.541,.294+open*.5],[.006,.075,open],body,.002)
   for(let j=0;j<3;j++)b.at([-.029,.56,.293+open*.5],(j-1)*.034,()=>{
    fabric(b,9,5,(u,v)=>[(u-.5)*.247,.00053+.00069*j+.0018*(j+1)*u**7*(1-v),(.5-v)*.73*open],pad)
   })
   for(const s of [-1,1]){
    b.box([s*.196,.543,.296+open*.5],[.013,.103,open],body,.002)
    b.box([s*.204,.532,.269+open*.5],[.005,.043,open+.054],M.patina)
    b.box([s*.207,.532,.279+open*.5],[.004,.033,open+.032],M.darkSteel)
    b.box([s*.21,.532,.288+open*.5],[.004,.023,open+.012],M.ferrule)
    for(const d of [-1,1]){
     b.box([s*.21,.532+d*.018,.269+open*.5],[.007,.005,open+.047],M.ferrule)
     b.at([s*.212,.532,.293+open*(.5+d*.292)],s*Math.PI/2,()=>domeScrew(b,O,.0046,d*.377))
    }
   }
  }
 })
}
/** Two-piece compression ring for the small single-lead openings. A soft
 * tapered collar sits inside the hard flange and grips the cable jacket. */
export function gland(b:Model,p:Vec,r:number,wire:number){
 b.at(p,0,()=>{
  const inner=wire+.00215
  b.lathe([0,-.0005,0],[0,.00365,0],[[0,r-.00024],[.53,r],[.73,r-.00008],[.89,r-.00043],
   [.975,r-.00104],[1,r-.00166],[1,inner+.00071],[.947,inner+.00027],[.81,inner]],M.abs,32,false)
  fabric(b,32,3,(u,v)=>{
   const [d,h]=[[inner+.00017,.00271],[inner,.00397],[wire+.00083,.00486],[wire-.000055,.00478]][Math.round(3*v)]
   return [d*Math.cos(u*TAU),h,-d*Math.sin(u*TAU)]
  },M.tint(M.boot,'#383434'),true)
 })
}
export function grommet(b:Model,p:Vec,r=.031){
 const [x,y,z]=p
 if(r>.029){
  b.at(p,0,()=>{
   b.box([0,.0012,0],[.111,.0048,.043],M.darkSteel,.002)
   b.box([0,.0038,0],[.105,.002,.037],M.abs,.0007)
   b.box([0,.005,0],[.098,.002,.019],M.obsidian)
   b.box([0,.0051,-.013],[.099,.003,.01],M.ferrule,.001)
   b.top([0,.0061,.004],.096,.007,M.vent)
   for(const x of [-.043,.043])b.box([x,.006,-.013],[.005,.002,.008],M.iron)
  })
  return
 }
 b.cylinder([x,y-.001,z],[x,y+.003,z],r,M.abs,16)
 b.disc([x,y+.0034,z],Y,r*.776,M.obsidian,16)
 for(const s of [-1,1])b.box([x+s*.57*r,y+.003,z],[.46*r,.002,r],M.boot)
}
/** Humans left the night shift in a hurry. The swivel has a separately
 * articulated upper assembly, offset from the orientation of the casters. */
export function chair(b:Model,p:Vec,yaw:number,number:number,cloth=slate){
 b.at(p,yaw,()=>{
  const low=number%3===0
  const lift=(number%4)*.018
  b.solid([0,.53,0],[.567,1.056,.567],'chair')
  b.solid([0,.856,-.246],[.48,.648,.139],'chair')
  b.cylinder([0,.075,0],[0,.278+lift,0],.048,gunmetal,14)
  b.cylinder([0,.251+lift,0],[0,.411+lift,0],.027,M.polished,14)
  for(let j=0;j<5;j++)b.at(O,TAU*j/5+number*.483,()=>{
   b.at([0,.111,.162],0,()=>b.box(O,[.046,.041,.286],gunmetal,.009),.142)
   b.cylinder([0,.058,.296],[0,.113,.296],.022,M.abs,9)
   b.at([0,.029,.296],.477*j+number*.49,()=>{
    b.box([0,.022,.013],[.025,.034,.056],M.abs,.004)
    for(const s of [-1,1]){
     b.cylinder([s*.006,0,.026],[s*.022,0,.026],.029,M.rubber,12)
     b.disc([s*.0225,0,.026],[s,0,0],.017,M.darkSteel,12)
    }
   })
  })
  const upper=()=>b.at([0,lift,0],0,()=>{
   b.box([0,.359,0],[.177,.064,.228],gunmetal,.015)
   b.tube([[0,.358,.035],[.174,.329,.048],[.224,.346,.098]],.007,M.darkSteel,7,.018)
   b.box([.213,.342,.088],[.041,.021,.067],M.abs,.008)
   const seat:Row[]=[[.36,.31,.303],[.377,.453,.412,0,.008],[.397,.471,.46,0,.021]]
   mould(b,seat,M.abs,16,.535)
   mould(b,[[.391,.452,.452,0,.021],[.408,.488,.482,0,.025],[.449,.494,.483,0,.026],[.473,.466,.463,0,.028],[.48,.381,.383,0,.031],[.466,.228,.256,0,.017]],cloth,24,.53)
   seam(b,[.418,.492,.485,0,.025],.0023,hide,24,.53)
   b.tube([[0,.354,-.047],[0,.346,-.254],[0,.487,-.288],[0,.782,-.314]],.027,gunmetal,10,.049)
   for(const s of [-1,1]){
    const x=s*.272
    b.tube([[s*.123,.377,0],[x,.365,0],[x,.652,.002]],.019,M.abs,8,.041)
    b.cylinder([x,.464,0],[x,.586,0],.021,gunmetal,9)
    b.box([x,.633,.018],[.071,.032,.226],M.abs,.013)
    b.at([x,.646,.018],s*.06,()=>{
     mould(b,[[0,.071,.219],[.006,.076,.231],[.015,.079,.238],
      [.025,.076,.232],[.031,.066,.216],[.034,.049,.174,0,.009],
      [.035,.027,.115,0,.012]],hide,20,.641)
    })
    b.tube([[0,.583,-.29],[s*.139,.642,-.297],[s*.195,.681,-.257]],.016,gunmetal,7,.027)
   }
   const h=low?.42:.566
   b.at([0,.549,-.224],0,()=>{
    mould(b,[[0,.271,.042],[.032,.366,.078],[.096,.412,.103,0,.022],[.189,.438,.087,0,.008],[h-.1,.467,.079,0,-.005],[h-.023,.43,.078],[h,.373,.061]],cloth,24,.435)
    b.box([0,.139,-.044],[.131,.209,.036],M.abs,.013)
    b.box([0,.146,-.066],[.084,.095,.014],gunmetal,.005)
    for(const s of [-1,1]){
     b.tube([[s*.027,.063,-.052],[s*.129,.104,-.047],[s*.181,.194,-.043],[s*.195,h-.084,-.05],[s*.142,h-.035,-.042]],.011,M.abs,8,.062)
     b.tube([[s*.043,.143,-.063],[s*.113,.282,-.053],[s*.176,.322,-.049]],.009,gunmetal,7,.041)
    }
    if(!low){
     for(const s of [-1,1])b.cylinder([s*.074,h-.012,0],[s*.074,h+.09,0],.009,M.darkSteel,8)
     b.at([0,h+.104,.017],0,()=>mould(b,[[-.065,.168,.046],[-.047,.238,.076],[.047,.251,.074],[.065,.191,.048]],hide,16,.5),.23)
    }
   },-.127)
  })
  if(number===1||number===7)b.act(O,{type:'chair',id:'shift-'+number,angle:number===1?.266:-.314},upper)
  else upper()
 })
}

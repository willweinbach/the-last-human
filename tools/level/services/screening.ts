/** Visitor screening line. The belt is stopped with one tray emerging from the curtains. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {O,Y,Z} from '../frame.ts'
import * as M from '../material.ts'
import * as I from '../instrument.ts'
import * as K from '../sitekit.ts'
import {trayDisplay} from './trayDisplay.ts'
import {bin,tunnel} from './tunnel.ts'
import {form} from './formed.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,satin,gun,vulcan,brass,boltBase,hinge,panelScrews,ring,telltale} from './hardware.ts'
import {badgeReader,ink,pewter,black} from './affidavit.ts'

const rubber=M.surface('#242523',.782,.053,'rubberBoot')
const grey=M.surface('#b9b9ae',.427,.177,'abs')
const dove=M.surface('#9da7ab',.413,.163,'abs')
const deep=M.surface('#364e5c',.384,.361,'enamel')
const mint=M.bright('#8ff5bd',2.463,'work')
const cap=M.surface('#2c3438',.392,.328,'fingerprint')
const plate=M.surface('#d1d0c7',.385,.526,'swirls')

function conveyor(b:Model){
 for(const t of pair){
  const x=1.663*t
  b.box([x,.544,0],[.186,.034,.851],satin,.004)
  for(const s of pair){
   const z=s*.388
   b.box([1.624*t,.697,z],[1.578,.111,.052],M.zinc,.008)
   b.box([1.624*t,.749,z],[1.591,.018,.064],satin,.003)
   b.box([x,.322,z],[.062,.534,.058],gun,.005)
   b.box([x,.502,z],[.071,.142,.069],satin,.006)
   b.box([x,.592,z],[.072,.085,.068],pewter,.004)
   b.box([x,.636,z],[.153,.014,.082],gun,.002)
   for(const side of pair){
    b.cylinder([x+side*.058,.618,z],[x+side*.058,.654,z],.008,satin,8)
    b.cylinder([x+side*.058,.622,z],[x+side*.058,.63,z],.011,M.ferrule,6)
   }
   b.cylinder([x,.02,z],[x,.129,z],.019,satin,10)
   b.cylinder([x,.001,z],[x,.028,z],.047,M.rubber,16)
   b.cylinder([x,.028,z],[x,.047,z],.029,pewter,6)
   b.tube([[x,.332,z],[1.421*t,.537,z],[1.198*t,.672,z]],.015,pewter,8)
   b.box([t*2.4,.721,z],[.063,.097,.082],black,.008)
  }
  b.box([x,.201,0],[.046,.056,.733],plate,.004)
  for(let j=0;j<18;j++){
   const q=t*(1.082+j*.074)
   b.lathe([q,.72,-.365],[q,.72,.365],[[0,.031],[.007,.034],[.993,.034],[1,.031]],j%3===1?plate:satin,24,false)
   for(const side of pair){
    b.cylinder([q,.72,.348*side],[q,.72,.37*side],.032,M.rubber,12,false)
    b.cylinder([q,.72,.409*side],[q,.72,.421*side],.012,gun,6)
   }
  }
  for(const side of pair)b.at([t*.82,0,.422*side],side>0?0:Math.PI,()=>{
   for(const x of [-.11,.06])K.bolt(b,[x,.694,.003],.008)
  })
 }
 b.solid([0,.391,0],[4.838,.782,.843])
 bin(b,[1.281,.754,0],.009,dove)
 bin(b,[-1.641,.754,0],.047,grey)
 b.at([1.281,.7706,0],.009,()=>{
  b.at([.028,0,-.044],0,()=>{
   form(b,[0,.008,0],[.32,.016,.209],M.darkSteel,.012,.005,{steps:8})
   const anodized=M.surface('#afb6bb',.386,.603,'aluminum')
   form(b,[0,.017,0],[.318,.009,.206],anodized,.011,.003,{steps:8,top:M.photograph('laptopLid','#edf0f2',.331,.644)})
   b.box([0,.0138,-.102],[.285,.005,.007],black,.002)
   b.box([0,.013,.103],[.053,.004,.003],gun,.0014)
   b.box([0,.015,.103],[.047,.0015,.002],pewter,.0006)
   for(const side of pair){
    b.cylinder([side*.069,.013,-.102],[side*.129,.013,-.102],.005,gun,10)
    b.at([side*.159,.007,-.046],side*Math.PI*.5,()=>{
     b.face([0,0,.0012],.015,.005,black)
     b.face([.026,0,.0012],.011,.004,black)
    })
   }
  })
  b.at([.136,0,.115],-.053,()=>{
   const leather=M.surface('#6a452b',.54,.036,'hide')
   form(b,[0,.004,0],[.11,.008,.071],leather,.008,.0025)
   b.box([.008,.009,0],[.105,.002,.064],M.labelWhite,.0006)
   form(b,[-.001,.014,0],[.11,.008,.071],leather,.008,.0025)
   b.box([-.051,.009,0],[.01,.018,.071],leather,.004)
  })
  wristwatch(b,[-.19,0,.011])
 })
}

function controlPanel(b:Model){
 b.at([0,0,.067],0,()=>form(b,O,[.947,.093,.398],gun,.04,.013,{steps:9}),Math.PI*.5)
 b.at([0,0,.111],0,()=>form(b,O,[.928,.022,.383],M.abs,.031,.006),Math.PI*.5)
 trayDisplay(b)
 b.at([.251,0,.124],0,()=>form(b,O,[.311,.023,.316],ink,.017,.005),Math.PI*.5)
 for(const s of pair){
  telltale(b,[.241+.074*s,.058,.136],.017,s===1?M.pilot:I.ledOrange)
  I.roundKey(b,[.241+.073*s,-.063,.136],.031,M.darkSteel,.23,false)
 }
 for(const s of pair){
  b.box([s*.327,-.245,.111],[.066,.134,.167],gun,.005)
  b.box([s*.327,-.314,.098],[.071,.031,.151],M.darkSteel,.003)
 }
 b.at([0,-.212,.181],0,()=>{
  form(b,O,[.868,.039,.215],deep,.031,.007,{steps:7})
  form(b,[0,.02,.016],[.848,.011,.143],M.abs,.019,.004)
  form(b,[0,.025,.017],[.812,.007,.103],M.obsidian,.013,.002)
  const key=M.photograph('serviceKeycaps','#e0e0db',.45,.09)
  const bounds=[0,70,130,188,246,304,361,419,477,531]
  for(let j=0;j<9;j++){
   const u=(bounds[j]+4)/820,w=(bounds[j+1]-bounds[j]-8)/820
   form(b,[-.369+j*.046,.034,.017],[.039,.019,.044],charcoal,.005,.003,{steps:3,facets:2,top:M.portion(key,u,.012,w,.13)})
  }
  for(const t of pair)form(b,[.114+t*.031,.036,.017],[.05,.023,.057],t>0?M.bluePaint:M.ivory,.008,.004,{steps:4})
  b.cylinder([.269,.028,.016],[.269,.046,.016],.041,gun,32)
  b.lathe([.269,.046,.016],[.269,.063,.016],[[0,.022],[.41,.032],[.79,.031],[1,.028]],M.seal,32)
  b.cylinder([.366,.028,.016],[.366,.045,.016],.023,M.polished,24)
  b.cylinder([.366,.044,.016],[.366,.048,.016],.017,pewter,24)
  b.top([.366,.0484,.016],.004,.019,M.obsidian)
 },.136)
 b.solid([0,-.07,.151],[1.047,.525,.284])
}

function scanner(b:Model){
 tunnel(b)
 for(const side of pair){
  // Paired grips stand forward of the scanner on both sides.
  b.solid([0,1.006,side*.558],[1.698,.496,.086])
  b.at([0,1.006,side*.523],side===1?0:Math.PI,()=>{
   b.at(O,0,()=>form(b,O,[1.698,.032,.496],gun,.038,.007,{steps:8}),Math.PI*.5)
   b.at([0,0,.016],0,()=>form(b,O,[1.671,.018,.474],deep,.028,.005),Math.PI*.5)
   for(const t of pair){
    b.at([t*.744,0,.028],0,()=>form(b,O,[.061,.011,.339],black,.024,.003),Math.PI*.5)
    b.tube([[t*.744,-.134,.028],[t*.744,-.134,.069],[t*.744,.134,.069],[t*.744,.134,.028]],.009,satin,12,.029)
    for(const y of [-.193,.193])domeScrew(b,[t*.798,y,.0253],.006,y+t)
    if(side<0)K.grille(b,[t*.417,.034,.037],.381,.169)
   }
   if(side>0)controlPanel(b)
  })
 }
 conveyor(b)
 b.at([-.652,.21,-.544],Math.PI,()=>{
  b.cylinder([0,0,-.028],[0,0,.021],.028,gun,8)
  b.cylinder([0,0,.016],[0,0,.041],.021,M.rubber,16)
 })
 b.cable([[-.652,.21,-.583],[-.712,.116,-.644],[-.621,.023,-.664],[-.318,.018,-.668],[-.193,.019,-.781],[-.12,.039,-.901],[-.12,.014,-.934]],.014,M.conduit,9,.08)
 b.cylinder([-.12,0,-.934],[-.12,.023,-.934],.114,pewter,36)
 b.disc([-.12,.024,-.934],Y,.039,M.rubber,24)
}
const charcoal=M.surface('#23282b',.433,.103,'keycap')
function locker(b:Model,p:Vec,index:number){
 b.at(p,0,()=>{
  if(index===5)lockerRecess(b)
  else b.box([0,.86,-.234],[.48,1.641,.469],gun,.006)
  b.box([0,.054,-.212],[.487,.107,.479],pewter,.009)
  b.box([0,1.692,-.221],[.488,.039,.493],satin,.003)
  for(const j of [0,1]){
   const y=.503+j*.783
   for(const t of pair)hinge(b,[-.232,y+t*.231,.024],.099,.01)
   b.at([-.232,y,.023],index===5&&j===0?-.876:0,()=>{
    if(index===5&&j===0){
     b.solid([.232,0,.012],[.46,.77,.098])
     b.box([.373,-.034,-.041],[.114,.022,.013],gun,.005)
     b.cylinder([.373,-.034,-.06],[.373,-.034,-.02],.014,brass,8)
     for(const s of pair)b.box([.232,.282*s,-.023],[.273,.11,.009],M.meshWire,.002)
    }
    b.box([.232,0,0],[.459,.772,.041],index%3?M.service:M.patina,.006)
    b.face([.232,0,.021],.45,.755,M.photograph(index%3?'steelDoor':'gearDoor',index%3?'#edece8':'#fcf7f1'))
    b.box([.373,.019,.025],[.106,.163,.014],gun,.006)
    b.box([.373,.03,.032],[.088,.107,.017],black,.006)
    b.box([.373,.067,.048],[.082,.024,.041],pewter,.006)
    b.cylinder([.373,-.034,.031],[.373,-.034,.058],.023,M.polished,16)
    b.disc([.373,-.034,.059],Z,.014,brass,14)
    b.face([.373,-.034,.0594],.004,.019,M.rubber)
    for(const s of pair)for(let k=0;k<4;k++){
     b.box([.232,s*.259+.019*k,.024],[.249,.009,.005],M.vent,.002)
     b.box([.232,s*.265+.019*k,.029],[.255,.006,.012],M.patina,.002)
    }
    b.at([.232,0,-.022],Math.PI,()=>K.rivets(b,O,.401,.71))
   })
  }
 })
}
export function screening(b:Model){
 b.part('Intake / baggage',()=>b.at([7.302,0,18.627],-Math.PI/2,()=>scanner(b)))
 b.part('Intake / lockers',()=>{
  b.at([10.753,0,18.688],-Math.PI/2,()=>{
   for(let j=0;j<10;j++)locker(b,[(j-4.5)*.493,0,0],j)
   b.solid([0,.865,-.213],[4.931,1.73,.539])
  })
 })
}

function lane(b:Model,s:number){
 const x=s*1.387
 b.at([x,0,16.161],Math.PI,()=>{
  // Include the hinge and parked glass on the centre side of each rail.
  b.solid([s*.022,.469,0],[.357,.938,1.42])
  b.box([0,.458,0],[.237,.916,1.379],gun,.028)
  b.box([0,.054,0],[.263,.108,1.402],M.rubber,.018)
  b.box([0,.098,0],[.273,.027,1.412],pewter,.009)
  b.box([0,.532,0],[.246,.807,1.391],satin,.026)
  b.box([0,.929,0],[.256,.061,1.404],black,.012)
  b.box([0,.962,0],[.248,.012,1.391],M.optic,.005)
  b.top([0,.9686,0],.231,1.376,M.clear)
  for(const end of pair){
   b.at([0,0,end*.695],end>0?0:Math.PI,()=>{
    b.box([0,.526,0],[.18,.697,.026],ink,.009)
    b.box([0,.532,.012],[.148,.649,.014],cap,.006)
    b.box([0,.573,.02],[.063,.413,.006],M.optic,.002)
    b.face([0,.573,.024],.019,.386,mint)
    panelScrews(b,[0,.531,.019],.126,.592,.005)
   })
  }
  for(const side of pair)b.at([side*.123,0,0],side*Math.PI/2,()=>{
   b.box([0,.541,0],[1.28,.659,.026],plate,.008)
   for(const y of [.362,.731]){
    b.box([0,y,.016],[1.209,.069,.023],black,.006)
    for(let j=0;j<9;j++){
     const dx=(j-4)*.128
     b.cylinder([dx,y,.025],[dx,y,.032],.018,gun,12)
     b.sphere([dx,y,.032],[.013,.013,.006],M.optic,10,6)
     b.disc([dx-.004,y+.004,.038],Z,.0017,M.pilot,6)
    }
   }
   for(const t of pair){
    const x=t*.61
    for(const y of [.239,.827])domeScrew(b,[x,y,.014],.005,y)
   }
  })
  badgeReader(b,[0,.97,.504])
  b.box([0,.976,-.459],[.177,.019,.248],black,.008)
  b.top([0,.986,-.459],.151,.21,M.lens)
  b.top([0,.988,-.459],.127,.009,mint)
  // Long leaves park against their rails. The closing sweep reaches within
  // 28 mm of the centreline, without obscuring the receiver eyes when parked.
  b.cylinder([s*.157,.147,.609],[s*.157,.923,.609],.033,gun,18)
  b.box([s*.181,.556,.008],[.013,.638,1.199],M.clear,.003)
  b.box([s*.181,.557,-.591],[.019,.642,.016],pewter,.004)
  for(const y of [.157,.92]){
   b.box([s*.138,y,.609],[.064,.034,.083],pewter,.005)
   b.cylinder([s*.157,y-.023,.609],[s*.157,y+.023,.609],.037,satin,16)
  }
  for(const y of [.292,.824]){
   b.box([s*.181,y,.558],[.035,.066,.124],gun,.006)
   b.cylinder([s*.151,y,.584],[s*.204,y,.584],.013,M.polished,10)
   b.cylinder([s*.151,y,.514],[s*.204,y,.514],.009,M.polished,10)
  }
 })
}
export function intakeLane(b:Model){
 b.part('Intake / lane',()=>{
  b.box([0,.006,15.586],[2.375,.012,3.387],M.rubber,.004)
  b.top([0,.0124,15.586],2.316,3.33,M.photograph('siltMat','#c8c9ce',.734,.018))
  for(const s of pair){
   lane(b,s)
   const x=s*2.764
   b.solid([x,.522,16.16],[2.556,1.044,.164],'glass')
   b.box([x,.623,16.16],[2.412,.841,.016],M.clear,.003)
   b.box([x,1.044,16.16],[2.445,.021,.031],pewter,.004)
   b.box([x,.211,16.16],[2.446,.023,.026],gun,.004)
   for(let j=0;j<3;j++){
    const dx=x+(j-1)*1.219
    b.box([dx,.526,16.16],[.048,1.049,.067],satin,.007)
    b.box([dx,.021,16.16],[.164,.041,.175],pewter,.005)
    for(const t of pair){
     boltBase(b,dx,.042,16.16+t*.064,.012)
     b.box([dx,.612+t*.343,16.16],[.102,.067,.038],gun,.005)
     for(const u of pair)K.bolt(b,[dx+u*.035,.612+t*.343,16.181],.008,satin)
    }
   }
  }
 })
}

/** Flat watch strap with spring bars, buckle, raised indices and two gilt hands. */
function wristwatch(b:Model,p:Vec){
 b.at(p,-.079,()=>{
  b.box([0,.0018,0],[.021,.0036,.2],vulcan,.0016)
  for(let j=0;j<7;j++)b.top([0,.0039,.049+j*.007],.0029,.0033,gun)
  for(const s of pair){
   b.box([s*.009,.006,0],[.003,.009,.049],pewter,.0014)
   b.box([s*.009,.003,-.1],[.003,.005,.023],satin,.001)
   b.cylinder([-.011,.004,.023*s],[.011,.004,.023*s],.0018,satin,8)
  }
  b.box([0,.003,-.111],[.021,.004,.003],satin,.001)
  b.box([0,.0043,-.098],[.002,.002,.029],brightSteel,.0006)
  b.box([0,.004,-.076],[.024,.008,.008],rubber,.002)
  b.cylinder([0,.0004,0],[0,.0113,0],.022,pewter,28)
  b.cylinder([0,.01,0],[0,.012,0],.021,lipSteel,28)
  b.disc([0,.0121,0],Y,.018,M.monitor,28)
  b.cylinder([.021,.007,0],[.026,.007,0],.0027,brass,12)
  for(let j=0;j<12;j++)b.at(O,Math.PI*j/6,()=>{
   b.top([0,.0125,-.0156],j%3===0?.0021:.0011,j%3===0?.0034:.0019,M.ivory)
  })
  b.at([0,.0127,0],-.91,()=>b.top([0,0,-.006],.0015,.016,brass))
  b.at([0,.013,0],1.405,()=>b.top([0,0,-.0046],.0019,.012,M.ivory))
  b.cylinder([0,.012,0],[0,.0136,0],.0016,satin,10)
  b.disc([0,.014,0],Y,.0184,M.clear,28)
 })
}
const brightSteel=M.surface('#cbcecc',.171,.812,'chrome')
const lipSteel=M.surface('#5d6367',.317,.721,'swirls')

/** A single exposed cell. The bent rod above the shelf still has keys on it. */
function lockerRecess(b:Model){
 b.box([0,1.291,-.234],[.48,.779,.469],gun,.006)
 b.box([0,.506,-.454],[.48,.805,.029],deep,.003)
 for(const s of pair){
  b.box([s*.233,.507,-.22],[.014,.81,.439],M.patina,.002)
  b.box([s*.225,.504,-.008],[.023,.793,.017],pewter,.002)
  b.box([0,.506+s*.393,-.221],[.477,.017,.446],pewter,.002)
  b.box([s*.214,.294,-.231],[.022,.022,.361],gun,.003)
 }
 b.box([0,.316,-.221],[.443,.022,.436],M.patina,.004)
 b.box([0,.305,-.005],[.444,.033,.012],satin,.002)
 for(const y of [.167,.241])b.box([-.023,y,-.208],[.332,.076,.278],y>.2?M.coat:M.workbag,.034)
 b.box([-.014,.277,-.203],[.282,.035,.241],M.coat,.017)
 const shell=M.photograph('thermalVest','#dbdcdb',.474,.041)
 b.top([-.014,.295,-.203],.251,.212,M.portion(shell,.022,.143,.949,.46))
 b.face([-.014,.251,-.068],.278,.04,M.portion(shell,.026,.611,.942,.088))
 b.box([-.107,.733,-.434],[.057,.132,.023],satin,.003)
 for(const y of [.685,.781])K.bolt(b,[-.107,y,-.42],.006)
 b.tube([[-.107,.748,-.422],[-.107,.716,-.33],[-.107,.756,-.269]],.0061,brightSteel,9,.031)
 b.at([-.107,.702,-.326],.32,()=>{
  ring(b,O,.018,.0019,brightSteel,20)
  for(const s of pair)b.at([s*.005,-.024,s*.0022],.54*s,()=>{
   const m=s<0?brass:brightSteel
   b.at([0,.006,0],0,()=>ring(b,O,.0059,.0024,m,14))
   b.box([0,-.003,0],[.019,.012,.003],m,.0012)
   b.box([0,-.021,0],[.009,.031,.003],m,.001)
   b.box([.001,-.022,.0016],[.001,.026,.0006],gun)
   for(let j=0;j<4;j++)b.disc([-.0013,-.015-j*.005,.0017],Z,.0009,pewter,7)
  },0,.268*s)
 })
}

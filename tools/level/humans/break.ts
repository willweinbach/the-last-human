/** Private staff details. The break beside the windows is interrupted,
 * with utensils still in an opened carton and the second cup untouched. */
import type {Model} from '../geometry.ts'
import {type Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {Z,Y,TAU,bezier,offset} from '../frame.ts'
import {notebook,tissues,bin} from './paper.ts'
import {satchel} from './bag.ts'
import {chair,gunmetal,flax,slate,felt} from './furniture.ts'
import {coffee,lunch,paper,flask,green,china,coral,stack,pen,print} from './traces.ts'
import {mould,perimeter,fabric,join} from './shape.ts'

const agate=M.surface('#5b6765',.44,.18,'enamel')
// The printer's yellow registration stripe belongs in the print room.
const aged=M.surface('#c6c4be',.405,.058,'enamel',.356)
const pale=M.surface('#d8d6d2',.34,.046,'pearlCeramic')
const walnut=M.tint(M.wood,'#b69374')

/** Credenza. All shelves are boxed through to the back so the side view
 * from the nearest access route sees wood, fasteners and expansion joints. */
export function counter(b:Model,p:Vec,yaw:number,n:number,kitchen=false,finish=agate){
 const w=.559*n
 b.at(p,yaw,()=>{
  // The stainless bowl descends through the slab and into the cabinet.
  const side=-.191,end=.289,rear=-.125,front=.251
  const panels=(l:number,r:number,a:number,d:number,draw:(x:number,z:number,width:number,depth:number)=>void)=>{
   const rect=(u:number,v:number,s:number,t:number)=>{
    if(s-u>.0001&&t-v>.0001)draw((u+s)/2,(v+t)/2,s-u,t-v)
   }
   rect(l,a,Math.min(side,r),d)
   rect(Math.max(end,l),a,r,d)
   rect(Math.max(l,side),a,Math.min(end,r),rear)
   rect(Math.max(l,side),front,Math.min(end,r),d)
  }
  if(kitchen){
   b.solid([0,.43,0],[w,.86,.559])
   b.box([0,.347,0],[w,.694,.559],walnut,.005)
   panels(-w/2,w/2,-.2795,.2795,(x,z,width,depth)=>b.box([x,.776,z],[width,.166,depth],walnut))
  }else b.block([0,.43,0],[w,.86,.559],walnut,.008)
  // Allow for the top overhang and the drawer and cupboard pulls.
  b.solid([0,.726,.021],[w+.044,.354,.662],'trim')
  b.box([0,.058,.002],[w+.013,.116,.565],gunmetal,.006)
  const graphite=M.surface('#68737b',.482,.049,'deskWear')
  const surface=kitchen?M.stoneware:b.room==='ops'?graphite:M.oak
  if(!kitchen)b.bake(2.1,()=>b.box([0,.878,.009],[w+.044,.047,.637],surface,.006))
  if(kitchen){
   panels(-w*.5-.022,w*.5+.022,-.3095,.3275,(x,z,width,depth)=>b.box([x,.878,z],[width,.047,depth],surface,.003))
   const quartz=M.photograph('counterTop','#fff3ee',.417,.064)
   for(let u=0;u<n;u++){
    const x=(u-(n-1)/2)*.559
    const tile=M.portion(quartz,u%2?.993:.013,u%3?.01:.991,u%2?-.492:.492,u%3?.979:-.979)
    const [a,c,du,dv]=tile.uv!
    panels(x-.2785,x+.2785,-.303,.321,(cx,cz,dx,dz)=>{
     const start=(cx-dx/2-x+.2785)/.557,depth=(cz-dz/2+.303)/.624
     const map=M.portion(tile,a+du*start,c+dv*depth,du*dx/.557,dv*dz/.624)
     b.bake(2.55,()=>b.top([cx,.90179,cz],dx,dz,map))
    })
    if(u)panels(x-.2805,x-.2785,-.302,.32,(X,Z,W,D)=>b.box([X,.90172,Z],[W,.0002,D],M.patina))
   }
  }
  b.box([0,.925,-.289],[w,.074,.039],M.patina,.004)
  for(let j=0;j<n;j++){
   const x=.559*(j-(n-1)/2),s=j%2===0?1:-1
   b.box([x,.482,.294],[.552,.707,.027],finish,.005)
   b.box([x,.793,.302],[.551,.133,.022],finish,.004)
   const a=[x+s*.209,.607,.304] as Vec
   b.at(a,0,()=>{
    b.tube([[0,.069,0],[0,.069,.039],[0,-.069,.039],[0,-.069,0]],.0063,M.ferrule,7,.014)
    for(const h of [-.069,.069])b.cylinder([0,h,0],[0,h,.011],.011,M.darkSteel,8)
   })
   b.tube([[x-.096,.787,.301],[x-.096,.787,.344],[x+.096,.787,.344],[x+.096,.787,.301]],.0061,M.ferrule,7,.009)
   for(const y of [.193,.667]){
    b.cylinder([x-s*.269,y,.307],[x-s*.269,y+.043,.307],.006,M.ferrule,7)
   }
  }
  if(!kitchen)return
  b.box([0,1.307,-.328],[w,.72,.019],M.darkSteel,.003)
  for(let i=0;i<n*2;i++)for(let j=0;j<5;j++){
   b.box([(i-(n*2-1)/2)*.2795,1.029+.14*j,-.315],[.277,.137,.014],j===0?M.ice:M.tile,.002)
  }
  for(let s of [-1,1])K.outlet(b,[s*.803,1.112,-.289])
  b.block([0,1.98,-.144],[w,.691,.371],walnut,.004)
  for(let j=0;j<n;j++){
   const x=.559*(j-(n-1)/2),s=j%2===0?1:-1
   // Six different cuts of the same laminate, with the grain left upright.
   b.box([x,1.977,.057],[.553,.676,.031],{...aged,centerUV:[.168+.331*(j%3),.241+.504*(j%2)]},.005)
   b.tube([[x+s*.215,1.726,.072],[x+s*.215,1.726,.109],[x+s*.215,1.864,.109],[x+s*.215,1.864,.072]],.006,M.ferrule,7,.012)
  }
  K.strip(b,[0,1.552,-.112],.137,1.832,'#ffe6c5',7.65,'work',4.7,1.714)
 })
}
function coffeeMaker(b:Model,p:Vec){
 b.at(p,0,()=>{
  mould(b,[[0,.272,.302],[.013,.275,.313],[.042,.269,.312],[.047,.247,.305]],M.abs,18,.352)
  b.cylinder([0,.046,.051],[0,.058,.051],.091,M.iron,20)
  const metal=M.photograph('beveragePanel','#f9fafa',.346,.705)
  const crop=(u:number,v:number,w:number,h:number)=>M.portion(metal,u/360,v/640,w/360,h/640)
  b.box([0,.279,-.104],[.259,.47,.108],gunmetal,.013)
  b.face([0,.15,-.0494],.226,.209,crop(22,347,316,288))
  for(const side of [-1,1]){
   b.box([side*.118,.209,.019],[.022,.335,.174],M.darkSteel,.006)
   b.box([side*.122,.158,.108],[.012,.202,.006],M.abs,.002)
  }
  b.box([0,.396,.021],[.264,.237,.244],M.lacquer,.01)
  b.box([0,.396,.144],[.25,.231,.012],M.ferrule,.005)
  b.face([0,.397,.15031],.247,.230,crop(0,0,360,335))
  for(const u of [94,178,264]){
   const x=(u-180)*.000686
   b.cylinder([x,.458,.15],[x,.458,.154],.019,M.polished,18)
   b.cylinder([x,.458,.154],[x,.458,.158],.014,M.abs,18)
   b.disc([x,.458,.1583],Z,.0132,crop(u-19,60,38,38),18)
  }
  b.cylinder([.078,.388,.15],[.078,.388,.163],.02,M.ferrule,18)
  b.box([.078,.399,.167],[.016,.037,.026],M.abs,.005)
  b.tube([[.078,.381,.162],[.078,.369,.176],[.076,.325,.181],[.071,.31,.18]],.0059,M.polished,9,.008)
  b.box([0,.303,.125],[.075,.066,.067],M.patina,.005)
  b.face([0,.303,.159],.069,.063,crop(131,263,98,89))
  b.lathe([0,.245,.105],[0,.28,.105],[[0,.012],[.27,.013],[.79,.017],[1,.021]],M.ferrule,14)
  // Airpot. The grip turns out toward the aisle and the pour lip clears
  // the side stanchion. The lid receives the drip above the warming plate.
  b.at([0,.058,.069],-1.071,()=>{
   b.lathe([0,0,0],[0,.159,0],[[0,.061],[.032,.068],[.078,.074],[.14,.077],[.23,.078],[.54,.077],[.645,.075],[.748,.069],[.832,.059],[.907,.051],[1,.049]],M.ferrule,32)
   b.lathe([0,.136,0],[0,.157,0],[[0,.054],[.19,.059],[.78,.059],[1,.052]],M.abs,24)
   b.lathe([0,.156,0],[0,.171,0],[[0,.048],[.64,.048],[.86,.046],[1,.042]],M.rubber,24)
   b.cylinder([0,.17,0],[0,.172,0],.038,M.obsidian,24)
   mould(b,[[.143,.029,.05,-.047],[.158,.055,.049,-.052],[.167,.046,.042,-.058],[.171,.032,.028,-.064]],M.abs,20,.64)
   b.box([.062,.151,0],[.026,.022,.033],M.abs,.005)
   b.tube(join(
    bezier([.052,.151,0],[.11,.151,0],[.126,.155,0],[.126,.121,0],10),
    bezier([.126,.121,0],[.126,.062,0],[.125,.066,0],[.075,.044,0],13)
   ),.011,M.abs,12)
   b.tube([[.081,.16,0],[.11,.158,0],[.128,.148,0],[.135,.124,0]],.0039,gunmetal,7,.009)
   b.cylinder([.075,.044,0],[.084,.048,0],.013,M.rubber,12)
  })
 })
}
function oven(b:Model,p:Vec){
 b.at(p,0,()=>{
  b.box([0,.017,0],[.473,.034,.321],M.rubber,.004)
  b.box([0,.174,0],[.538,.298,.37],M.ferrule,.009)
  b.box([0,.177,.189],[.521,.283,.028],M.lacquer,.006)
  b.box([-.046,.174,.201],[.419,.266,.019],gunmetal,.003)
  // Rolled door bezel clamps the optical window against the mesh.
  b.box([-.063,.174,.2107],[.341,.223,.0034],M.obsidian,.0013)
  b.face([-.063,.174,.2128],.321,.199,M.tint(M.meshWire,'#424343'))
  b.face([-.063,.174,.2134],.331,.213,M.clear)
  for(const s of [-1,1]){
   b.box([-.063,.174+s*.107,.2129],[.336,.0051,.0044],M.rubber,.0015)
   b.box([-.063+s*.166,.174,.2129],[.0051,.214,.0044],M.rubber,.0015)
  }
  b.tube([[.13,.086,.211],[.13,.086,.26],[.13,.265,.26],[.13,.265,.211]],.011,M.ferrule,8,.016)
  b.face([.213,.273,.204],.07,.043,M.monitor)
  b.text([.213,.273,.2045],.057,.022,'0:14','#bde492','micro',1.2,'work')
  const keys=['1','2','3','4','5','6','7','8','9','TIME','0','+30','STOP','PWR','RUN']
  for(let i=0;i<3;i++)for(let j=0;j<5;j++){
   const x=.214+(i-1)*.021,y=.223-j*.028,t=keys[3*j+i]
   b.box([x,y,.206],[.018,.022,.007],i===2&&j===4?green:j===4&&i===0?M.seal:gunmetal,.002)
   b.text([x,y,.20982],t.length>1?.013:.005,t.length>1?.004:.008,t,'#dedbcf','micro')
  }
  for(let j=0;j<11;j++){
   const x=-.122+.023*j
   b.top([x,.32327,-.112],.012,.073,M.vent)
   b.at([x+.002,.3241,-.112],0,()=>b.box([0,0,0],[.009,.0014,.076],M.ferrule,.00039),0,-.259)
  }
 })
}
function sink(b:Model,p:Vec){
 b.at(p,0,()=>{
  for(const s of [-1,1])b.box([0,.007,s*.213],[.853,.014,.027],M.ferrule,.003)
  b.box([-.408,.007,0],[.037,.014,.407],M.ferrule,.003)
  b.box([.271,.007,0],[.311,.014,.407],M.ferrule,.003)
  b.at([-.135,0,0],0,()=>{
   const bowl:[[number,number,number],number][]=[
    [[.012,.518,.416],.069],[[.015,.5,.401],.094],[[.016,.482,.382],.158],
    [[.013,.464,.373],.175],[[-.002,.455,.36],.207],[[-.151,.428,.341],.26],
    [[-.165,.413,.321],.302],[[-.17,.387,.297],.387],[[-.176,.16,.152],.839],[[-.178,.089,.089],1]
   ]
   fabric(b,40,bowl.length-1,(u,v)=>{
    const [row,k]=bowl[Math.round(v*(bowl.length-1))]
    return perimeter(row,u,k)
   },M.surface('#888e8e',.238,.661,'swirls'),true)
   b.cylinder([0,-.184,0],[0,-.177,0],.046,M.ferrule,26)
   b.disc([0,-.1768,0],Y,.037,gunmetal,22)
   b.cylinder([0,-.18,0],[0,-.174,0],.031,M.patina,20)
   for(let j=0;j<14;j++)b.at([0,-.1738,0],TAU*j/14,()=>{
    b.top([0,0,.019],.0039,.016,M.abs)
   })
   b.cylinder([0,-.174,0],[0,-.161,0],.0077,M.ferrule,10)
  })
  for(let j=0;j<9;j++)b.box([.152+j*.028,.016,0],[.012,.008,.351],M.aluminum,.003)
  // Fitted slatted drainer rests across the steel insert.
  for(let j=0;j<9;j++)b.cylinder([-.368+j*.027,.024,-.21],[-.368+j*.027,.024,.21],.005,M.ferrule,8)
  for(const s of [-1,1])b.box([-.259,.022,s*.198],[.254,.016,.024],M.rubber,.003)
  b.cylinder([-.159,.001,-.231],[-.159,.117,-.231],.026,M.ferrule,16)
  b.tube([[-.159,.063,-.231],[-.159,.288,-.231],[-.159,.288,-.055],[-.159,.235,-.055]],.012,M.polished,12,.058)
  b.cylinder([-.159,.219,-.055],[-.159,.247,-.055],.017,M.ferrule,12)
  b.cylinder([-.159,.086,-.23],[-.054,.138,-.23],.009,M.polished,10)
  for(let j=0;j<3;j++){
   const y=.02+.011*j
   b.lathe([.26,y,.03],[.26,y+.025,.03],[[0,.066],[.19,.067],[.23,.077],[.76,.094],[.92,.104],[1,.105]],pale,26,false)
   const face=[[.105,.025],[.101,.027],[.088,.024],[.074,.013],[.068,.011],[.064,.011]]
   fabric(b,26,5,(u,v)=>{
    const [r,h]=face[Math.round(v*5)]
    return [.26+r*Math.cos(TAU*u),y+h,.03-r*Math.sin(TAU*u)]
   },pale,true)
   b.disc([.26,y+.011,.03],Y,.064,pale,26)
  }
  coffee(b,[-.213,.029,.051],-.562,china,0)
 })
}
function tapPower(b:Model,x:number,to:number){
 // Origin on the left socket face. The moulded plug collar makes contact
 // with the outlet while the ribbed boot supports the first 18 mm of flex.
 b.at([x-.0202,1.112,-.267],0,()=>{
  const grip=(a:number,z:number,r:number,m=M.abs)=>b.cylinder([0,0,a],[0,0,z],r,m,12)
  grip(0,.004,.0165,M.rubber)
  grip(.004,.028,.0155)
  grip(.021,.025,.0162,M.rubber)
  grip(.028,.031,.0132)
  grip(.031,.049,.0056,M.rubber)
  for(let i=0;i<5;i++)grip(.031+.0035*i,.033+.0035*i,.0089-.00054*i,M.rubber)
  b.cable(bezier([0,0,.047],[0,.002,.143],[(to-x)*.28,-.207,.062],[to-x+.0202,-.17,.167],13),.0047,M.rubber,7)
 })
}
export function galley(b:Model){
 const p:Vec=[-18.73,0,.555],t=.902
 counter(b,p,0,6,true)
 b.at(p,0,()=>{
  bin(b,[1.907,0,.182],-.035,true)
  coffeeMaker(b,[-1.097,t,-.041])
  tapPower(b,-.803,-.982)
  oven(b,[1.21,t,-.01])
  tapPower(b,.803,1.019)
  sink(b,[.184,t,.063])
  coffee(b,[-.65,t,.187],.438,M.stoneware,.05)
  flask(b,[-.426,t,-.029],M.ferrule)
  b.at([-.575,t,-.083],.12,()=>{
   b.box([0,.019,0],[.168,.038,.128],M.wipe,.005)
   b.box([.021,.04,.014],[.123,.014,.096],M.wipe,.003)
  })
  // Regular slotted cartons on the cabinet top. Different closing lengths
  // reflect where the packers tore the tape on each end.
  for(const i of [-1,0,1])b.at([-.51+.298*i,2.3255,-.154+i*.008],[.077,-.052,-.194][i+1],()=>{
   const board=M.surface(['#ecd8bf','#e6d2bc','#ebdfd2'][i+1],.799,.026,'archiveBox')
   const kraft=M.surface('#ae8764',.427,.031,'sticking')
   const tape=.048,h=.158+.004*i
   if(i===0){
    // One has been reopened. A torn strip remains on the full-height
    // front return, while its loose end curls back over the lifted flap.
    b.box([0,.003,0],[.235,.006,.258],board,.001)
    for(const s of [-1,1]){
     b.box([s*.1155,h/2,0],[.004,h,.254],board,.0012)
     b.box([0,h/2,s*.128],[.235,h,.004],board,.001)
     b.at([0,h-.002,s*.126],0,()=>b.box([0,0,-s*.051],[.222,.003,.102],board,.001),-.143*s)
     b.at([s*.116,h,0],0,()=>{
      b.box([-s*.058,0,0],[.116,.0035,.255],board,.001)
      if(s===1)b.top([-.101,.00197,0],.03,.249,kraft)
     },0,s===1?-.73:.22)
    }
    b.box([0,h-.028,.13045],[.047,.055,.00086],kraft)
    const torn=(u:number,v:number):Vec=>[(u-.5)*.047,.157+.014*Math.sin(v*2.2)+.004*u*v,.13-.011*v*v]
    fabric(b,3,6,torn,kraft)
    fabric(b,3,6,(u,v)=>offset(torn(u,v),Z,-.0004),paper,false,true)
    return
   }
   b.box([0,(h-.004)/2,0],[.235,h-.004,.26],board,.0018)
   for(const s of [-1,1]){
    b.box([s*.0592,h-.002,0],[.116,.004,.26],board,.001)
    b.at([0,0,.13*s],s<0?Math.PI:0,()=>{
     const L=.048+.014*Math.sin(i+s)
     b.box([.006*i,h-L/2,.00034],[tape,L,.00065],kraft)
     b.box([0,.032,.00034],[tape,.063,.00065],kraft)
     b.face([0,h-.002,.00082],.001,.004,gunmetal)
    })
   }
   b.top([.006*i,h+.00021,0],tape,.26,kraft)
  })
 })
}

export function table(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  const h=.751
  b.bake(3.6,()=>b.block([0,h-.021,0],[2.319,.042,1.048],M.oak,.014))
  b.box([0,h-.047,0],[2.278,.017,1.017],gunmetal,.005)
  for(const s of [-1,1]){
   const x=s*.844
   b.box([x,.353,0],[.107,.677,.228],agate,.009)
   b.box([x,.037,0],[.153,.051,.846],gunmetal,.009)
   b.box([x,.679,0],[.163,.044,.668],M.patina,.004)
   for(const k of [-1,1])b.cylinder([x,0,.366*k],[x,.021,.366*k],.044,M.rubber,10)
  }
  b.box([0,.64,0],[1.819,.069,.113],M.patina,.004)
  // Half-cleared group briefing at the opposite end of the table.
  b.at([-.442,h,-.11],.108,()=>{
   b.box([0,.003,0],[.61,.006,.353],flax,.002)
   b.top([0,.0068,0],.601,.338,print('crewWall'))
   // The dispatch clerk corrected the route on the night roster.
   b.at([-.217,.00795,-.0048],0,()=>{
    b.box([0,0,0],[.032,.0085,.0008],M.ivory)
    b.text([0,0,.00097],.026,.0048,'Route E',K.char,'micro')
   },-Math.PI/2)
  })
  tissues(b,[-.907,h,.292],.139)
  lunch(b,[.707,h,.23],-.255)
  coffee(b,[.388,h,.177],.826)
  flask(b,[.936,h,-.245],green)
  coffee(b,[-.874,h,-.329],-.876,coral,.075,true)
  stack(b,[.184,h,-.225],.176,2,.011)
  pen(b,[.023,h,-.309],1.075)
  pen(b,[-.318,h+.007,-.142],.586,M.redPaint)
  notebook(b,[-.279,h,.314],-.134)
  chair(b,[.758,0,1.137],Math.PI+.719,14,slate)
  chair(b,[-.506,0,.852],Math.PI-.151,15,felt)
  chair(b,[-.868,0,-.906],.356,16,slate)
  chair(b,[.493,0,-1.267],-.759,17,M.tint(felt,'#647179'))
  satchel(b,[.493,.486,-1.267],-.759)
 })
}

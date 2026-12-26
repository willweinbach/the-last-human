import type {Model} from '../geometry.ts'
import {stationNames,stations,type Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {station,patch} from '../instrument.ts'
import {SCREEN_W,SCREEN_H} from '../../../shared/readout.ts'
import {Z,O,TAU,bezier} from '../frame.ts'
import {desk,top,grommet,gunmetal,felt,chair} from './furniture.ts'
import {telephone,mic} from './voice.ts'
import {display,keyboard,mouse,lamp} from './terminal.ts'
import {note,coffee,pen,stack,credentials,print,form,coral,china,flask} from './traces.ts'
import {bin} from './paper.ts'
import {fabric} from './shape.ts'
import {consoleRail} from './mount.ts'

const ivory=M.surface('#d3c8ad',.426,.063,'keycap')
const dark=M.surface('#242a31',.406,.148,'keycap')
const burnt=M.surface('#c86429',.427,.21,'enamel')
const hot=M.bright('#ffae59',3.16,'rada')

function manualKeys(b:Model){
 // A folded steel case with a sloping face. End plates return over
 // the front flange and float clear of the heat sink inside the slots.
 const heel=.7727,crown=.9341,front=.146,lip=.1029
 const steel=M.surface('#464d52',.461,.44,'powder')
 for(const s of [-1,1]){
  for(const z of [.009,.125])b.cylinder([s*.324,top,z],[s*.324,heel,z],.013,M.rubber,12)
  b.box([s*.362,.848,.046],[.007,.144,.093],M.vent,.002)
  const cheek=(zl:number,zr:number,y0:number,y1:number,angle=false)=>{
   fabric(b,1,1,(u,v)=>{
    const y=y0+v*(y1-y0),r=angle?front+(lip-front)*(y-heel)/(crown-heel):zr
    return [s*.3688,y,zl+(r-zl)*u]
   },steel,false,s>0)
  }
  cheek(-.007,.017,heel,crown)
  cheek(.084,0,heel,crown,true)
  cheek(.017,.084,heel,.817)
  cheek(.017,.084,.876,crown)
  for(let i=0;i<7;i++){
   const y=.8175+i*.0096
   b.box([s*.3676,y,.0505],[.0024,.0046,.067],steel,.00069)
   b.box([s*.369,y-.002,.0505],[.003,.0016,.066],gunmetal,.00067)
  }
  for(const z of [.006,.094])for(const y of [.789,.914]){
   b.cylinder([s*.3685,y,z],[s*.3703,y,z],.0037,M.patina,10)
   b.disc([s*.3705,y,z],[s,0,0],.00175,M.rubber,6)
  }
  b.box([s*.359,crown-.002,.044],[.021,.004,.105],steel,.001)
  b.box([s*.365,.852,-.006],[.007,.157,.006],steel,.001)
  b.at([s*.36,.853,.121],0,()=>b.box(O,[.018,.167,.008],steel,.0015),-.261)
 }
 b.box([0,heel+.002,.069],[.737,.004,.155],steel,.0015)
 b.box([0,crown-.002,.048],[.737,.004,.112],steel,.0015)
 b.box([0,.853,-.006],[.729,.161,.004],gunmetal,.0016)
 for(const x of [-.271,.161]){
  b.box([x,.801,-.009],[.036,.029,.006],M.abs,.002)
  b.cylinder([x,.801,-.012],[x,.801,-.026],.011,M.iron,12)
  b.cylinder([x,.801,-.026],[x,.801,-.046],.008,M.rubber,10,true,.005)
  b.cable(bezier([x,.801,-.045],[x,.801,-.101],[x+.012,.797,-.124],[x+.012,top,-.124],10),.0045,M.conduit,7)
  grommet(b,[x+.012,top,-.124],.014)
 }
 b.at([0,.857,.137],0,()=>{
  b.box(O,[.746,.167,.028],M.abs,.006)
  b.box([0,0,.013],[.727,.157,.006],M.darkSteel,.002)
  const display=stationNames.indexOf('launch')
  for(let i=0;i<3;i++){
   const u=(i-1)*.171-.077
   b.box([u,0,.017],[.163,.134,.005],M.lacquer,.002)
   // Three narrow character displays share the live route monitor.
   // Selecting A/B/C changes the exact chosen unit, crossing and door.
   const rect=M.video((display%4+(31+i*197)/SCREEN_W)/4,
    (Math.floor(display/4)+244/SCREEN_H)/4,157/(4*SCREEN_W),28/(4*SCREEN_H),1.84)
   b.box([u,.044,.02],[.15,.034,.003],M.rubber,.0013)
   b.face([u,.044,.0218],.14,.025,rect)
   b.face([u,.044,.0223],.143,.028,M.clear)
   for(let j=0;j<3;j++){
    const x=u+(j-1)*.048
    b.box([x,-.01,.022],[.045,.071,.008],M.rubber,.002)
    b.at([x,-.01,.033],0,()=>{
     b.box(O,[.041,.062,.023],ivory,.004)
     b.text([0,-.007,.0119],.016,.019,'ABC'[j],K.char,'label')
     b.box([0,.017,.012],[.017,.004,.003],M.iron,.001)
     for(let k=0;k<3;k++)b.box([0,-.021-.0024*k,.0119],[.024,.0011,.001],M.putty,.00042)
    },.071)
   }
   for(let j=0;j<3;j++)b.box([u+(j-1)*.048,-.056,.021],[.03,.004,.003],gunmetal,.001)
  }
  b.box([.261,0,.019],[.144,.134,.006],M.lacquer,.002)
  b.text([.261,.051,.023],.111,.012,'VALIDATE',K.one,'wide')
  b.box([.261,.001,.028],[.127,.068,.015],M.rubber,.005)
  b.box([.261,.001,.041],[.117,.055,.024],burnt,.005)
  b.text([.261,.002,.054],.069,.017,'TEST',K.one,'wide')
  b.box([.261,-.05,.024],[.074,.007,.004],hot,.001)
  K.rivets(b,[0,0,.017],.709,.136,.0043)
 },-.261)
}
/** Brake-formed slip cover over a separate chassis. Leave the inside of
 * each return dark under the hem and seat the captive cover screws. */
function slipCover(b:Model,w:number,h:number,d:number){
 const shell=M.surface('#505860',.47,.438,'powder',5.17)
 b.box(O,[w-.004,h-.004,d-.003],gunmetal,.005)
 b.box([0,h/2-.002,0],[w,.004,d],shell,.0017)
 b.box([0,-h/2+.002,0],[w-.005,.004,d-.006],M.darkSteel,.0017)
 for(const s of [-1,1]){
  b.at([s*(w/2-.0014),0,0],s*Math.PI/2,()=>{
   b.box([0,.002,0],[d-.003,h-.007,.0028],shell,.001)
   for(const k of [-1,1]){
    b.box([k*(d/2-.009),0,.002],[.012,h-.005,.0022],M.iron,.00072)
    b.box([k*(d/2-.016),0,.00164],[.0018,h-.011,.00062],M.rubber)
    for(const y of [-1,1]){
     const x=k*(d/2-.009),a=y*(h/2-.022)
     b.cylinder([x,a,.003],[x,a,.0048],.0043,M.patina,10)
     b.cylinder([x,a,.0048],[x,a,.0058],.0032,M.darkSteel,8)
     b.disc([x,a,.006],Z,.0017,M.abs,6)
    }
   }
   for(let j=0;j<6;j++){
    const y=-h*.5+.032+j*.008
    b.face([0,y,.00167],d*.518,.0041,M.vent)
    b.box([0,y+.0019,.00239],[d*.538,.0026,.0034],shell,.001)
   }
   b.box([0,-h*.5+.009,.0018],[d-.034,.0018,.001],M.rubber)
  })
  b.box([s*(w*.5-.006),0,-d*.5+.001],[.01,h-.006,.0024],shell,.001)
  b.box([0,h*.5*s,-d*.5+.011],[w-.01,.00053,.0015],M.rubber)
 }
}

/** The line's mechanical flag travels 220 mm inside the guide slot when
 * Ada withdraws. Its twin lamps use the live radio channel. */
function voteFlag(b:Model,p:Vec){
 b.at(p,-.338,()=>{
  b.solid([0,.376,-.108],[.282,.663,.161])
  b.at([0,.376,-.108],0,()=>slipCover(b,.282,.663,.161))
  b.box([0,.377,-.025],[.268,.645,.019],M.darkSteel,.006)
  b.box([0,.38,-.012],[.244,.619,.014],M.lacquer,.005)
  for(const s of [-1,1]){
   const x=s*.102
   b.box([x,.041,-.107],[.048,.009,.131],M.iron,.003)
   b.box([x,.011,-.107],[.043,.007,.17],gunmetal,.003)
   for(const k of [-1,1]){
    const z=-.107+.066*k
    b.cylinder([x,0,z],[x,.009,z],.0155,M.rubber,14)
    b.cylinder([x,.014,z],[x,.017,z],.0056,M.iron,10)
    b.at([x,.026,z-.009*k],0,()=>b.box(O,[.038,.032,.006],M.ferrule,.002),-.571*k)
   }
  }
  b.box([0,.634,.001],[.209,.089,.018],gunmetal,.005)
  for(let i=0;i<9;i++)b.box([-.083+i*.021,.634,.011],[.013,.043,.007],i%5===2?M.iron:hot,.001)
  b.box([-.065,.406,.003],[.066,.334,.012],M.abs,.004)
  b.box([-.065,.406,.011],[.029,.291,.006],M.obsidian,.002)
  for(const s of [-1,1])b.cylinder([-.065+s*.023,.259,.017],[-.065+s*.023,.553,.017],.0046,M.ferrule,9)
  b.act([-.065,.516,.02],{type:'uplink',id:'ada'},()=>{
   b.box([-.065,.516,.023],[.071,.048,.027],burnt,.004)
   b.box([-.065,.516,.037],[.059,.006,.004],hot,.001)
  })
  b.text([.044,.518,-.003],.116,.022,'CONNECT',K.one,'label')
  b.text([.044,.297,-.003],.116,.022,'WITHDRAW',K.one,'label')
  for(let j=0;j<12;j++){
   const x=.005+(j%3)*.034,y=.351+Math.floor(j/3)*.033
   b.box([x,y,.001],[.026,.023,.01],gunmetal,.002)
   b.box([x,y,.007],[.019,.017,.006],(j+2)%4===0?M.pilot:j%3?hot:M.iron,.001)
  }
  b.text([0,.206,-.003],.185,.014,'CHANNEL   /   01',K.silver,'micro')
  b.box([0,.132,.001],[.209,.081,.01],M.abs,.002)
  b.face([0,.132,.007],.197,.074,M.meshWire)
  for(let j=0;j<5;j++)b.box([0,.101+.015*j,.009],[.191,.004,.008],gunmetal)
  b.at([0,.341,-.191],Math.PI,()=>{
   K.grille(b,[0,.117,0],.182,.193)
   for(const s of [-1,1]){
    patch(b,[s*.061,-.181,.002],true,.01)
    b.cable(bezier([.061*s,-.181,.084],[s*.061,-.189,.122],[s*.068,-.271,.161],[s*.01,-.348,.139],11),.005,M.rubber,6)
   }
   grommet(b,[0,-.341,.139])
  })
  K.rivets(b,[0,.38,-.004],.233,.601,.0048)
 })
}
/** Four compact radio modules share one desktop chassis. Register the
 * controls from the actual face so the dial marks stay on the fascia. */
function radioModule(b:Model,p:Vec,j:number){
 const size=.00031
 const metal=M.photograph('talkPanel',j===1?'#e6dfdb':'#f3f5f7',.451,.38)
 const crop=(x:number,y:number,w:number,h:number)=>M.portion(metal,x/640,y/360,w/640,h/360)
 b.at(p,0,()=>{
  b.box([0,0,-.005],[.2,.101,.012],M.iron,.002)
  b.face([0,0,.0013],.1984,.0992,crop(0,0,640,320))
  b.text([-.012,.017,.0016],.071,.014,['155.340','155.475','156.240','155.160'][j],'#b6ebce','micro',1.26,'read')
  for(let k=0;k<9;k++)b.face([-.043+k*.0077,.004,.0016],.005,.0022,k<5-j?M.pilot:M.iron)
  for(const [u,v,r] of [[71,104,50],[485,104,49],[72,236,33],[483,236,33]]){
   const x=(u-320)*size,y=(160-v)*size,rad=r*size
   b.at([x,y,.0015],0,()=>{
    b.lathe(O,[0,0,rad*.873],[[0,rad],[.17,rad],[.22,rad*.93],[.87,rad*.93],[1,rad*.836]],dark,16)
    b.disc([0,0,rad*.886],Z,rad*.826,crop(u-r*.826,v-r*.826,r*1.652,r*1.652),16)
    for(let i=0;i<12;i++)b.at(O,0,()=>b.box([0,rad*.922,.538*rad],[.0012,.001,.568*rad],M.rubber),0,i*TAU/12)
    if(r>40)b.face([0,rad*.624,rad*.901],.0011,.004,M.ivory)
   },0,(j+1)*v*.047)
  }
  for(let i=0;i<5;i++){
   const u=162+i*60.5
   const x=(u-320)*size,y=-.026
   b.box([x,y,.0037],[.017,.019,.005],dark,.0017)
   b.face([x,y,.00634],.015,.016,crop(u-24,218,48,52))
  }
  b.cylinder([.081,-.033,.001],[.081,-.033,.003],.0064,M.ferrule,11)
  b.disc([.081,-.033,.0031],Z,.0047,M.rubber,11)
  for(const s of [-1,1])for(const t of [-1,1]){
   b.cylinder([s*.094,t*.044,.001],[s*.094,t*.044,.0028],.0037,M.patina,8)
   b.face([s*.094,t*.044,.00294],.004,.0008,M.abs)
  }
 })
}
function radio(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.at([0,.131,-.092],0,()=>slipCover(b,.449,.246,.179))
  for(const s of [-1,1])for(const t of [-1,1])b.cylinder([s*.194,0,-.088+t*.055],[s*.194,.016,-.088+t*.055],.014,M.rubber,9)
  b.box([0,.135,0],[.44,.242,.018],M.lacquer,.004)
  for(let j=0;j<4;j++)radioModule(b,[j%2?.102:-.102,j>=2?.081:.188,.014],j)
  b.box([0,.135,.009],[.411,.003,.006],M.patina)
  b.at([0,.111,-.181],Math.PI,()=>{
   b.box([0,0,-.0009],[.42,.169,.0033],M.iron,.0014)
   b.face([0,0,.001],.417,.166,M.portion(M.ports,0,.339,.731,.313))
   for(const s of [-1,1]){
    b.box([.101*s,-.026,.012],[.023,.024,.031],M.abs,.003)
    grommet(b,[s*.073,-.111,.106],.018)
    b.cable(bezier([s*.101,-.025,.026],[s*.107,-.024,.063],[s*.059,-.063,.102],[s*.073,-.112,.106],9),.0041,M.conduit,7)
   }
  })
  K.rivets(b,[0,.135,.01],.426,.226,.004)
 })
}
export function dispatch(b:Model){
 station(b,'launch',()=>{
  desk(b,3.86,true,-1,.061)
  bin(b,[1.509,0,.17],-.126,true)
  consoleRail(b,-1.406,1.517,1.25)
  display(b,[0,stations.launch.p[1],0],0,.816,'launch',-.093,1.18,1.25)
  display(b,[-.872,1.232,.078],.315,.751,'ada',-.093,1.18,1.25)
  manualKeys(b)
  voteFlag(b,[.661,top,.052])
  radio(b,[1.156,top,.079],-.24)
  display(b,[1.176,1.318,-.057],-.248,.531,7,-.096,1.05,1.25)
  keyboard(b,[-.032,top+.004,.36],-.014,true,true,true)
  mouse(b,[.352,top,.366],-.136)
  mic(b,[-.638,top,.299],.197,true)
  coffee(b,[-1.072,top,.369],-.248,china,.051,true)
  telephone(b,[-1.423,top,.171],.26)
  lamp(b,[-1.765,top,-.143],.68,burnt,4.18)
  stack(b,[.778,top,.326],.14,2,.013)
  pen(b,[.814,top+.016,.283],.584)
  credentials(b,[1.598,top,.356],.336)
  flask(b,[1.767,top,.145])
  lamp(b,[1.77,top,-.16],-.647,dark,3.07)
 })
 b.part('radio / operator',()=>{
  chair(b,[-1.38,0,-18.084],Math.PI-.662,7)
 })
}

/** Independent log is side by side with the fleet register, still within
 * direct view of Dispatch control. The map is geographic only. */
export function routes(b:Model){
 station(b,'routes',()=>{
  desk(b,3.512,true,1,.17)
  consoleRail(b,-.341,1.242,.968)
  display(b,[0,stations.routes.p[1],0],0,.773,'routes',-.093,1.18,.968)
  display(b,[.827,1.119,.048],-.263,.678,3,-.098,1.05,.968)
  b.at([-.887,0,-.069],.302,()=>{
   b.block([0,1.111,-.039],[.806,.694,.061],gunmetal,.009)
   b.box([0,1.11,-.012],[.782,.667,.023],corkboard,.003)
   note(b,[0,1.146,0],.722,.483,print('streetGrid'),-.017)
   note(b,[-.203,.893,.005],.159,.102,form(1),-.083,true)
   note(b,[.192,.87,.005],.172,.112,form(0),.078,true)
   b.box([0,.807,.014],[.789,.014,.049],M.patina,.003)
  })
  keyboard(b,[.091,top,.332],.041,true)
  mouse(b,[.446,top,.344],-.201,true,3)
  mic(b,[.913,top,.304],-.25)
  lamp(b,[-1.576,top,-.093],.459,M.ochre,5.31)
  stack(b,[-.753,top,.298],-.146,0,.036,.334,.281)
  pen(b,[-.781,top+.039,.344],-.788)
  coffee(b,[-.397,top,.308],2.616)
  telephone(b,[1.464,top,.134],-.262,false,true)
  flask(b,[1.214,top,.367],coral)
 })
 b.part('logs / operator',()=>chair(b,[-8.673,0,-18.251],Math.PI-.58,4,felt))
}
const corkboard=M.surface('#7a694f',.788,.093,'packing')

/** The photographed signs are physical objects. All dimensions in metres.
 * Mounts, corner fasteners, pressed returns and threaded hanger details sit above
 * the image surface so they are picked up by side light and in the floor. */
import {rooms,type Room,type Vec} from '../../shared/site.ts'
import type {Plate} from '../../shared/plates.ts'
import {Model} from './geometry.ts'
import {X,Y,Z,nZ,nY,O,deg,bezier} from './frame.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
const ink=M.surface('#282b2e',.426,.31,'varnish')
const trim=M.surface('#91979b',.31,.77,'swirls')
const enamel=M.surface('#d6d3c7',.59,.12,'enamel')
const lamp=M.bright('#fff7e7',2.9,'work')
export function domeScrew(b:Model,p:Vec,r=.006,angle=0,paint=M.ferrule){
 const [x,y,z]=p
 b.cylinder([x,y,z-.001],[x,y,z+.0012],r*1.25,M.darkSteel,10,false)
 b.lathe([x,y,z+.0006],[x,y,z+r*.62],[[0,r],[.6,r*.93],[1,r*.57]],paint,10,false)
 b.disc([x,y,z+r*.622],Z,r*.585,paint,10)
 b.at([x,y,z+r*.643],0,()=>{
  b.face(O,r*.85,r*.137,M.obsidian)
  b.face(O,r*.157,r*.76,M.obsidian)
 },0,angle)
}
// The seams in the scans are slightly irregular, so each piece is measured separately.
const seams={rack1:[1,182,366,540,706,866,1023],rack7:[0,190,370,542,704,861,1023],rack13:[0,176,355,526,693,856,1023],rack19:[0,183,368,536,710,866,1023],rack21:[0,172,355,531,698,860,1023]}
export function numberPlate(b:Model,p:Vec,n:number,code:string){
 const [x,y,z]=p
 const start=n<=6?1:n<=12?7:n<=18?13:n<=20?19:21
 const group=('rack'+start) as keyof typeof seams
 const row=n-start,sy=seams[group][row]+5,ey=seams[group][row+1]-5
 const backing=M.photograph(group,'#f0f2ef',.44,.019)
 const sticker=M.portion(backing,code==='A'?.006:.505,sy/1024,.488,(ey-sy)/1024)
 b.at(p,0,()=>{
  b.box([0,0,0],[.327,.086,.006],M.rubber,.002)
  b.face([0,0,.00349],.321,.082,sticker)
 },0,.0036*Math.sin(n*8.117))
}
export function enamelSign(b:Model,p:Vec,w:number,h:number,face:M.Paint,depth=.022,centerScale=1){
 const [x,y,z]=p
 b.box([x,y,z-.005],[w+.016,h+.017,.012],M.rubber,.004)
 b.box([x,y,z+depth*.5],[w+.0084,h+.007,depth],trim,.0028)
 b.box([x,y,z+depth],[w+.0044,h+.0044,.0049],enamel,.0016)
 if(centerScale===1)b.face([x,y,z+depth+.00268],w,h,face)
 else {
  // Equalize the cap heights. Expand only the unprinted borders, preserving the
  // neutral part of the returned metal around the fasteners at the corners.
  const [u,v,du,dv]=face.uv!,src=[0,.092,.179,.832,.913,1]
  const dst=[0,.092,.5-(.5-.179)*centerScale,.5+(.832-.5)*centerScale,.913,1]
  for(let i=0;i+1<src.length;i++){
   const top=dst[i],bottom=dst[i+1]
   const crop=M.portion(face,u,v+dv*src[i],du,dv*(src[i+1]-src[i]))
   b.face([x,y+h*(.5-(top+bottom)*.5),z+depth+.00268],w,h*(bottom-top),crop)
  }
 }
 b.near(9,()=>{
  for(const i of [-1,1])for(const j of [-1,1]){
   const dx=w>.99?.024:.016
   domeScrew(b,[x+i*(w/2-dx),y+j*(h/2-h*.071),z+depth+.003],.0076,i*j*.36+z*5)
  }
 })
}
export function overDoor(b:Model,y:number,w:number,target:Room,side:number){
 const key=Number(rooms[target].number)-1
 const label=M.photograph(key<4?'roomsOne':'roomsTwo')
 const skin=M.portion(label,.003,(key%4)*.25+.005,.994,.238)
 const width=Math.min(1.844,w-.245)
 const center=y+.196,depth=.248,h=.301
 b.box([0,y+.141,.1],[w+.182,.293,.235],K.graphite,.012)
 b.box([0,center,.217],[w+.241,.413,.096],M.joist,.006)
 b.box([0,y+.396,.217],[w+.263,.022,.145],M.patina,.003)
 b.box([0,center,.264],[w+.235,.371,.021],M.cast,.003)
 enamelSign(b,[0,center,.279],width,h,skin,.014)
 for(const sign of [-1,1]){
  const x=sign*(width+w+.2)*.25,len=(w+.215-width)*.5-.071
  b.box([x,center,.278],[len,.281,.013],M.lacquer,.003)
  for(let j=0;j<7;j++)b.box([x,center-.092+j*.029,.287],[len-.039,.01,.014],M.darkSteel,.002)
  K.rivets(b,[x,center,.286],len-.025,.255,.005)
 }
 // Punched hood and a neutral, downward-facing wash lamp above the plate.
 b.box([0,y+.426,.307],[width+.091,.034,.25],M.darkSteel,.004)
 b.box([0,y+.407,.386],[width-.05,.011,.046],lamp,.002)
 b.light([0,y+.39,.391],[0,-.825,-.565],'#fff0d9',3.1,[width-.061,.058],.91,'work',X)
 for(const i of [-1,1])b.box([i*(width*.5+.041),y+.405,.324],[.009,.058,.217],M.zinc,.001)
}
const route:Record<string,Plate>={staff:'dirShift',archive:'dirArchive',compute:'dirCompute',plant:'dirPlant'}
export function direction(b:Model,z:number){
 const north=z<0
 const A=north?'archive':'staff',B=north?'compute':'plant'
 const left=north?1.149:1.08,right=north?1.149:.826,h=.31,gap=.029
 const span=left+right+gap+.042
 b.at([0,2.854,z],0,()=>{
  // A pair of folded return channels carries both faces, fixed on threaded rod.
  for(const y of [-1,1]){
   b.box([0,y*(h*.5+.011),0],[span,.023,.079],M.aluminum,.003)
   b.box([0,y*(h*.5+.025),0],[span+.014,.007,.089],M.darkSteel)
  }
  for(const x of [-1,0,1])b.box([x===0?(left-right)*.5:x*(span*.5-.009),0,0],[.018,h+.031,.075],M.patina,.001)
  for(const side of [-1,1]){
   const x=side*span*.361
   b.cylinder([x,.17,0],[x,1.734,0],.009,M.ferrule,8)
   b.cylinder([x,.265,0],[x,.323,0],.015,M.zinc,6)
   for(const y of [.171,.218,1.59])b.cylinder([x,y,0],[x,y+.023,0],.021,trim,6)
   b.box([x,.21,0],[.09,.007,.084],M.zinc,.002)
   for(const face of [-1,1])b.box([x,.184,.034*face],[.09,.052,.01],M.zinc,.003)
  }
  b.cable([[span*.36,.17,-.017],[span*.36,.4,-.019],[span*.33,.52,-.124],[span*.25,.55,-.25],[.42,.663,-.252],[.42,1.01,-.253]],.007,M.conduit,6,.057)
  for(const d of [1,-1])b.at(O,d<0?Math.PI:0,()=>{
   for(const sign of [-1,1]){
    const target=sign*d<0?A:B
    const sheet=M.photograph(route[target],'#fffcf6',.483,.135)
    const insert=M.portion(sheet,.004,sign<0?.008:.507,.992,.485)
    const w=sign*d<0?left:right
    enamelSign(b,[sign*(left+right-w+gap)*.5,0,.018],w,h,insert,.009,target==='plant'?.769:1)
   }
   b.box([0,.195,.036],[span+.024,.039,.191],ink,.003)
   b.box([0,.173,.11],[span-.142,.007,.027],lamp,.002)
   b.light([0,.143,.173],[0,-.75,-.662],'#fff7ea',4.8,[span*.91,.068],1.39,'work',X)
  })
 })
}
const registration:Record<string,[number,number,number,number]>={
 A01:[47,99,975,548],B01:[36,102,988,598],A02:[26,95,997,612],
 B02:[37,115,986,605],A03:[19,103,1006,581],B03:[25,100,1000,612]
}
export function endcap(b:Model,sign:number,k:number,facing:number){
 const code=(sign>0?'B':'A')+'0'+(k+1),edge=-sign*facing
 const name=('case'+code) as Plate,skin=M.photograph(name,'#fafafa',.538,.305)
 const w=1.004,h=1.567,center=1.474
 b.box([0,1.175,0],[1.105,2.35,.043],M.cast,.006)
 b.box([0,1.169,.022],[1.075,2.271,.019],ink,.003)
 b.box([0,center,.035],[w+.018,h+.018,.026],M.darkSteel,.006)
 b.face([0,center,.049],w,h,skin)
 // Raised porcelain identification tag, registered exactly to the screw line in the scan.
 const [x0,y0,x1,y1]=registration[code]
 const px=w*((x0+x1)/2048-.5),py=center+h*(.5-(y0+y1)/3072)
 const a=(x1-x0)*w/1024,d=(y1-y0)*h/1536
 b.box([px,py,.053],[a+.004,d+.004,.009],trim,.002)
 b.face([px,py,.05796],a,d,M.portion({...skin,metal:.106,rough:.475},x0/1024,y0/1536,(x1-x0)/1024,(y1-y0)/1536))
 for(const ix of [-1,0,1])for(const iy of [-1,1])domeScrew(b,[px+ix*(a/2-.019),py+iy*(d/2-.019),.0583],.009,ix*iy*.776)
 for(const side of [-1,1]){
  const x=side*.529
  b.box([x,1.193,.039],[.046,2.304,.044],M.lacquer,.004)
  b.box([x+.01*side,1.18,.063],[.004,2.244,.004],trim)
  for(const v of [.228,.646,1.455,2.146]){
   b.box([x,v,.065],[.036,.124,.017],M.cast,.004)
   b.cylinder([x-side*.012,v-.049,.077],[x-side*.012,v+.049,.077],.008,M.ferrule,8)
   for(const i of [-1,1])K.bolt(b,[x+.007*side,v+.035*i,.074],.0047,M.patina)
  }
 }
 b.box([0,.341,.037],[1.027,.627,.048],M.vent,.005)
 b.box([0,.343,.062],[.966,.515,.021],ink,.006)
 for(let j=0;j<2;j++){
  const x=(j-.5)*.47
  b.face([x,.341,.0735],.451,.466,M.fan)
 }
 b.face([0,.377,.077],.943,.47,M.meshWire)
 for(let j=0;j<14;j++)b.at([0,.133+j*.032,.084],0,()=>b.box(O,[.941,.009,.044],M.surface('#565e67',.48,.33,'iron'),.002),-.53)
 b.box([0,.356,.099],[.014,.483,.022],M.lacquer)
 b.box([0,.058,.067],[1.036,.092,.027],M.joist,.006)
 b.box([0,.039,.081],[.96,.027,.017],M.rubber,.004)
 K.rivets(b,[0,.356,.079],.985,.542,.009)
 // A real breaker handle and a recessed, low-power cabinet monitor leave useful wear points.
 const x=edge*.372
 b.box([x,1.326,.054],[.084,.262,.015],M.rubber,.005)
 b.box([x,1.326,.066],[.072,.249,.014],M.darkSteel,.004)
 b.box([x,1.326,.074],[.046,.201,.013],M.lacquer,.005)
 for(const s of [-1,1])b.box([x,1.326+s*.083,.094],[.023,.028,.04],M.darkSteel,.004)
 b.box([x,1.326,.112],[.028,.184,.027],M.lacquer,.007)
 b.disc([x,1.221,.076],Z,.011,trim,12)
 b.face([x,1.221,.077],.0026,.014,M.obsidian)
 const u=-edge*.211
 b.at([u,1.456,.049],0,()=>{
  b.box([0,0,.006],[.322,.13,.025],M.cast,.005)
  b.box([0,0,.019],[.299,.114,.009],M.abs,.004)
  b.face([-.042,0,.024],.177,.097,M.screens(4*k+1,.89))
  for(let i=0;i<3;i++){
   b.box([.084+i*.022,.025,.026],[.011,.009,.006],i===0?M.pilot:i===1?M.status:M.seal,.001)
   b.box([.084+i*.022,-.018,.026],[.014,.023,.01],M.darkSteel,.002)
  }
  K.rivets(b,[0,0,.024],.282,.097,.004)
 })
 if(k===1){
  b.box([0,2.302,.023],[1.043,.067,.069],ink,.004)
  for(const run of [-1,1])b.box([run*.346,2.31,.06],[.264,.013,.021],M.bright('#ed472e',1.77,'alert'),.002)
  b.light([0,2.358,.044],Y,'#ff5633',5.9,[.97,.117],2.11,'alert',X)
 }
 b.light([0,.658,.336],[0,-.779,-.627],'#d4e2fb',.31,[.81,.164],.99,'house',X)
 b.light([0,2.316,.327],[0,-.658,-.753],'#f9f4e5',1.05,[.73,.075],1.717,'house',X)
}
/** Physical relay timer. Separate the fixed legend from its four moving digits.
 * The reverse face has the same controls, so walking back never reveals a blank back. */
export function annunciator(b:Model,z:number){
 b.at([0,2.807,z],0,()=>{
  const span=2.101,h=.455
  b.box([0,.499,0],[2.802,.052,.073],M.joist,.004)
  for(const s of [-1,1]){
   const x=s*.917
   b.cylinder([x,.19,0],[x,.521,0],.016,M.ferrule,8)
   b.cylinder([x,.22,0],[x,.257,0],.027,M.cast,6)
   b.cylinder([x,.475,0],[x,.524,0],.029,M.ferrule,6)
   b.box([x,.242,0],[.149,.021,.171],M.zinc,.003)
   b.box([x*.861,.31,0],[.111,.164,.111],M.conduit,.014)
   b.box([x*.861,.314,.057],[.089,.114,.021],trim,.003)
   b.cylinder([x*.861,.223,0],[x*.861,.242,0],.025,M.ferrule,8)
   b.cable([[x*.86,.358,0],[x*.86,.42,0],[x*1.101,.41,.004],[x*1.19,.55,.05],[x*1.8,.57,0]],.016,M.conduit,8,.061)
  }
  b.box(O,[span,h,.202],M.cast,.013)
  for(const d of [1,-1])b.at(O,d<0?Math.PI:0,()=>{
   b.box([0,0,.106],[span-.04,h-.026,.041],M.joist,.006)
   b.box([0,0,.13],[span-.086,h-.062,.014],M.lacquer,.005)
   const panel=M.portion(M.photograph('annunciator','#fffcf4',.625,.06),.003,.004,.994,.321)
   b.box([-.525,.015,.143],[.871,.215,.012],M.darkSteel,.002)
   b.face([-.525,.015,.15],.861,.205,panel)
   K.rivets(b,[-.525,.015,.15],.819,.173,.007)
   b.box([.447,0,.144],[1.028,.386,.034],M.ebony,.005)
   b.box([.447,0,.16],[.958,.35,.013],M.rubber,.005)
   b.face([.447,0,.167],.89,.326,M.activePanel(13,2.25))
   b.face([.447,0,.177],.938,.342,M.clear)
   for(const side of [-1,1]){
    b.box([side*(span*.5-.021),0,.107],[.031,h-.018,.044],M.darkSteel,.004)
    b.box([0,side*(h*.5-.014),.114],[span-.046,.021,.05],M.ferrule,.002)
   }
   for(let i=0;i<3;i++){
    const x=-.876+i*.276
    b.cylinder([x,-.139,.132],[x,-.139,.159],.029,M.darkSteel,16)
    b.sphere([x,-.139,.159],[.021,.021,.011],M.bright('#ff392b',3.02,(['rada','ratlas','reve'] as const)[i]),12,5)
    b.text([x+.108,-.141,.139],.134,.037,['ADA','ATLAS','EVE'][i],'#eae6dd','label',.51,'work')
   }
   K.rivets(b,[0,0,.136],span-.067,h-.055,.009)
   b.light([.461,0,.205],Z,'#ff472f',2.1,[.92,.32],2.5,'alert',X)
   b.light([-.546,.245,.268],[0,-.867,-.5],'#fbead2',.57,[.79,.044],1.16,'work',X)
   b.box([-.523,.206,.181],[.871,.018,.131],ink,.002)
   b.box([-.523,.194,.219],[.795,.008,.031],lamp)
  })
 })
}

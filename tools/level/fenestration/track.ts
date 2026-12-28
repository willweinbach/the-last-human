/** Concealed, centre-opening track. Solid structure is cut back only for
 * the measured blade run, leaving the original wall collision unchanged. */
import type {Circuit} from '../../../shared/level.ts'
import {beacon} from '../optics/beacon.ts'
import {gates,gateNames,rooms,agentAt,type Room,type GateID,type Wall} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,X,Z,nY} from '../frame.ts'
import * as M from '../material.ts'
import {section,mould,fixing,prism} from './profiles.ts'
import {reader} from './reader.ts'

const natural=M.surface('#bec2c1',.362,.762,'aluminum',2.13)
const satin=M.surface('#888f92',.43,.71,'steel',1.89)
const cut=M.surface('#565a5a',.422,.682,'iron',4.03)
const weather=M.surface('#252628',.733,.04,'rubberBoot')
const endless=M.surface('#333134',.654,.028,'grip',8)
const wiper=M.surface('#2e2e32',.743,.021,'tapePile')
const plinth=M.surface('#989b9b',.46,.674,'scuff')
const smoked=M.surface('#1a2432',.132,.46,'optical')
const frost=M.surface('#dae1de',.35,.012,'frost')
const press=M.surface('#3a414b',.46,.25,'machineSatin')
const threshold=M.photograph('walkPlate','#e2e4e4',.422,.611)
const halfPocket=.066
const crown=.086
const travel=(width:number)=>width*.508
export const opening=(id:GateID)=>gates[id].kind==='hatch'?2.44:2.64

/** A blind pocket has a structural cap, two uninterrupted liners, a rubber
 * buffer and a solid closure at the far end. Only one side is ever open. */
export function core(b:Model,w:Wall,height:number){
 const width=w.end-w.start
 const frameHeight=height+.06
 const corners=gateNames.flatMap(id=>{
  const g=gates[id]
  if(g.axis!==w.axis||g[w.axis]!==w.fixed)return []
  const along=g[w.axis==='x'?'z':'x']
  const edge=Math.abs(along+g.width/2-w.start)<1e-6?-1:Math.abs(along-g.width/2-w.end)<1e-6?1:0
  if(!edge)return []
  return [{side:w.axis==='x'?-edge:edge,width:travel(g.width)+.057,h:opening(id)}]
 })
 // Include the lower skirting in the floor-level footprint.
 // The 110 mm half-depth clears the channel returns at wide viewing angles.
 b.solid([0,height*.5,0],[width,frameHeight,.22])
 let A=-width/2,B=width/2
 for(const a of corners){
  const x=a.side*(width-a.width)/2,s=a.h+crown
  if(a.side<0)A+=a.width;else B-=a.width
  // The skins are backed up into the old core by 27 mm. The centre of
  // the partition remains clear for the full sweep of the rail hardware.
  for(const d of [-1,1])b.box([x,(s-.03)/2,d*(.093+halfPocket)/2],[a.width,s+.03,.093-halfPocket],cut)
  b.box([x,(s+height+.03)/2,0],[a.width,height+.03-s,.186],M.graphite)
  const end=a.side*(width/2-a.width)
  b.box([end+a.side*.0065,(s-.03)/2,0],[.013,s+.03,2*halfPocket],weather)
  for(const d of [-1,1])b.box([end+a.side*.0215,a.h*.5+d*.67,0],[.017,.152,.084],M.rubber)
 }
 if(B-A<=0)throw Error('Insufficient travel for pocket at '+JSON.stringify(w))
 b.box([(A+B)/2,height*.5,0],[B-A,frameHeight,.186],M.graphite)
}

/** Fixed floor saddle, milled channel and paired roller bars. */
export function track(b:Model,id:GateID,H:number){
 const g=gates[id],w=g.width,h=opening(id)
 const over=w+2*travel(w)+.06
 b.box([0,(H+h+.153)/2,0],[w,H-h-.153,.202],M.ebony)
 b.box([0,h+.1195,0],[w,.067,2*halfPocket],cut)
 // The trolley runs on two flat lips. The hanger emerges between them.
 b.box([0,h+.079,0],[over,.014,2*halfPocket],cut)
 // The opposing clamps pick up opposite runs of one continuous timing
 // belt. The return axes sit just beyond the end of the clamp stroke.
 const drive=travel(w)+.203
 for(const hand of [-1,1]){
  const x=drive*hand
  b.box([0,h+.066,hand*.0175],[drive*2,.008,.003],endless)
  b.cylinder([x,h+.062,0],[x,h+.070,0],.016,cut,16,false)
  b.cylinder([x,h+.070,0],[x,h+.072,0],.0203,natural,16)
  b.cylinder([x,h+.060,0],[x,h+.062,0],.0203,satin,16)
  b.cylinder([x,h+.057,0],[x,h+.060,0],.006,M.zinc,6)
  for(let j=0;j<8;j++){
   const a=Math.PI*j/8,c=Math.PI*(j+1)/8
   const u=.019*Math.sin(a),v=.019*Math.cos(a)
   const s=.019*Math.sin(c),t=.019*Math.cos(c)
   b.plane([x+hand*.5*(s+u),h+.066,.5*(t+v)],[s-u,0,hand*(t-v)],[0,.008,0],endless)
  }
 }
 for(const d of [-1,1]){
  b.box([0,h+.039,d*.061],[over,.066,.010],satin)
  b.box([0,h+.0291,d*.03875],[over,.0102,.0345],natural)
  b.box([0,h+.036,d*.053],[over,.012,.006],weather)
  for(const side of [-1,1]){
   // Discrete guide pads remain in the jamb shadow, off the walk path.
   const x=side*(w/2-.005)
   b.box([x,.0135,d*.0505],[.031,.027,.024],gliding)
   b.cylinder([x,.027,d*.048],[x,.058,d*.048],.0125,weather,14)
   b.cylinder([x,.058,d*.048],[x,.063,d*.048],.0062,M.ferrule,6)
  }
 }
}
// Each room sees its half of the saddle, even with an opaque gate closed
// and the far room out of the camera's portal set. Keep one clear centre
// strip. Torx heads are inboard of the moving leaf's two wipe tracks.
function saddle(b:Model,w:number,positive:boolean){
 const half=w/2-.046,run=2*half
 const pattern:[number,number][]=[[0,0],[.0058,0]]
 for(let i=0;i<6;i++){
  const z=.025+i*.005
  pattern.push([.0058,z],[.00635,z+.00075],[.00635,z+.0033],[.0058,z+.00412])
 }
 pattern.push([.0058,.056],[.0018,.0635],[0,.0635])
 section(b,O,run,pattern,natural,satin)
 const cuts=Math.round(run/.606)
 for(let i=0;i<cuts;i++){
  const index=positive?i:cuts-i-1,flip=(index%2===1)!==positive
  const u=flip?.967:.033,v=.188+index*.168
  b.top([(i+.5)*run/cuts-half,.005884,.011],run/cuts,.022,M.portion(threshold,u,v,flip?-.934:.934,positive?.066:-.066))
 }
 b.box([0,.0032,.067],[run,.0064,.007],weather)
 const count=Math.ceil(run/.4)
 for(let i=0;i<=count;i++){
  const x=(i/count-.5)*(run-.056)
  b.at([x,.00589,.0091],0,()=>fixing(b,O,.0043,i*2.39),-Math.PI/2)
 }
}
const gliding=M.surface('#555e5f',.48,.08,'nylon')

/** Motor extrusion, snap cover, infrared windows and presence radar. */
function motionSensor(b:Model,h:number){
 b.at([0,h+.072,.241],0,()=>{
  mould(b,0,0,[[0,.270,.064,.014],[.004,.270,.064,.014],[.007,.268,.063,.013]],weather,weather)
  mould(b,0,0,[[.007,.267,.062,.012],[.018,.267,.062,.012],[.035,.263,.061,.014],
   [.046,.251,.055,.015],[.051,.239,.048,.016],[.053,.220,.042,.015]],M.abs,M.abs,4)
  // The central radar shroud protrudes above the two black IR windows.
  mould(b,0,.005,[[.053,.110,.030,.013],[.059,.098,.027,.012],[.062,.081,.022,.010],
   [.063,.072,.018,.008]],press,press,5)
  for(const d of [-1,1]){
   mould(b,.073*d,-.011,[[.053,.054,.012,.003],[.054,.052,.010,.0022]],M.lacquer,smoked)
   for(let j=-3;j<=3;j++)b.face([.073*d+j*.0065,-.011,.05421],.0034,.007,M.lens)
   b.at([.077*d,-.0301,.021],0,()=>b.face(O,.074,.016,M.optic),Math.PI/2)
  }
  b.disc([-.071,.010,.05321],Z,.0027,M.optic,12)
  b.disc([-.071,.010,.05334],Z,.00133,M.bright('#9fdf9d',1.15,'server'),12)
 })
}
function head(b:Model,h:number,w:number,hue:string,hatch:boolean,guide:Circuit){
 const skin=hatch?press:natural
 // Upper cheeks, a removable satin extrusion and the lower wipe carrier
 // wrap a continuous track without crossing the slot above the blade.
 b.box([0,h+.077,.1335],[w,.152,.135],cut)
 section(b,[0,h,0],w+.224,[[.001,.202],[.007,.227],[.019,.236],[.024,.236],
  [.026,.231],[.030,.231],[.032,.239],[.036,.241],[.137,.241],[.146,.234],
  [.151,.213],[.151,.201],[.001,.201]],skin,satin)
 b.box([0,h+.028,.232],[w+.207,.0037,.002],weather)
 for(const d of [-1,1]){
  const x=d*(w*.5+.066)
  mould(b,x,h+.087,[[.241,.062,.093,.007],[.244,.060,.091,.006]],
   cut,hatch?cut:satin,2)
  for(const t of [-1,1])fixing(b,[x,h+.087+t*.030,.244],.00465,.77+d*2.27+t)
  // Small joint following the bend in the access cover.
  b.box([d*(w/2+.012),h+.085,.24143],[.002,.097,.00086],M.iron)
 }
 motionSensor(b,h)
 // Frosted recessed guide light is physically set into the weather lip.
 section(b,[0,h,0],w-.115,[[-.021,.088],[-.009,.073],[.001,.073],[.001,.196],
  [-.015,.196],[-.021,.185],[-.021,.176],[-.017,.176],[-.017,.117],[-.021,.117]],press,cut)
 const span=w-.164
 b.box([0,h-.019,.1465],[span,.004,.058],frost,.00091)
 b.at([0,h-.0214,.1465],0,()=>{
  prism(b,O,span-.024,.049,hue,3.61,guide)
 },Math.PI/2)
 b.light([0,h-.024,.1465],nY,hue,15,[span-.024,.049],2.34,guide,X,guide!=='work')
}

/** Spine side rooms need a perpendicular sign so they can be read
 * from either approach. In a cross passage the destination is ahead. */
function wayfinding(b:Model,id:GateID,h:number,destination:Room){
 const target=rooms[destination]
 const name=destination==='archive'?'Archive':destination==='compute'?'Compute':target.name
 const ink=target.color
 const enamel=M.surface('#14212b',.39,.27,'machineSatin')
 const paint=(width:number,height:number)=>{
  const edge=width/2-.018
  b.text([-.39*width,0,.012],.151*width,height*.444,target.number,ink,'number')
  b.box([-.278*width,0,.011],[.003,.65*height,.002],M.tint(satin,ink))
  b.text([.107*width,0,.012],.695*width,height*.444,name.toUpperCase(),ink,'label')
  for(const sign of [-1,1])for(const t of [-1,1])fixing(b,[sign*edge,t*(height/2-.016),.01],.004,.3)
 }
 if(b.room==='spine'&&gates[id].axis==='x'){
  const dx=-1.365*b.frame.axis(X)[2]
  b.box([dx,2.5,.158],[.064,.177,.124],cut,.004)
  b.at([dx,2.50,.54],Math.PI/2,()=>{
   b.box(O,[.65,.18,.02],enamel,.004)
   for(const yaw of [0,Math.PI])b.at(O,yaw,()=>paint(.65,.18))
  })
 }else b.at([0,h+.30,.145],0,()=>{
  b.box([0,0,-.025],[1.044,.243,.051],cut,.005)
  b.box(O,[1.05,.25,.02],enamel,.004)
  paint(1.05,.25)
 })
 // A folded foot on the track supports the flasher. Four in North
 // Hall and one at each interior exit. These are off in the bake.
 if(b.room!=='spine'||!['records','utility'].includes(id)){
  const x=gates[id].width*.35
  b.box([x,h+.167,.243],[.181,.032,.288],cut,.004)
  b.box([x,h+.25,.118],[.181,.166,.034],satin,.004)
  for(const s of [-1,1])fixing(b,[x+s*.062,h+.302,.135],.005,.77)
  beacon(b,[x,h+.179,.291],'exit/'+b.room+'/'+id,'alarm','#ff1421',1.4)
  b.light([x,h+.267,.384],[0,-.8,.6],'#ff1723',51,[.132,.112],4.8,'alarm',X,true)
 }
}

/** Two independent jamb liners leave a slot for the moving panels and
 * the compliant return wipers. The key reader is fastened to the right
 * removable column rather than hanging off the adjacent wall panel. */
export function portal(b:Model,id:GateID,hue:string,positive:boolean){
 const w=gates[id].width,h=opening(id),hatch=gates[id].kind==='hatch'
 const x0=w/2+.034,skin=hatch?M.graphite:press
 const dest=positive?gates[id].low:gates[id].high
 const owner=b.room==='spine'&&agentAt(dest)
 const guide:Circuit=owner?`r${owner}`:'work'
 wayfinding(b,id,h,dest)
 for(const s of [-1,1]){
  const x=x0*s
  // The reveal between the suspension rail and room face is a die-cut
  // channel. One lip of the extrusion stands proud of the weather brush.
  b.at([s*w/2,h/2,0],0,()=>{
   section(b,O,h,[[-.05*s,.066],[-.05*s,.122],[-.046*s,.132],[-.017*s,.142],
    [0,.142],[0,.070],[-.008*s,.066]],satin,cut)
  },0,-Math.PI/2)
  // Fold back over any neighbouring finish, including the crash rail.
  b.box([x,h/2,.185],[.166,h,.032],cut,.0019)
  b.box([s*(w/2-.0305),h/2,.1555],[.037,h,.027],satin,.002)
  b.box([x,h/2,.207],[.158,h-.002,.012],skin,.0021)
  b.box([s*(w/2-.038),h/2,.21353],[.0044,h-.006,.00106],satin)
  b.box([s*(w/2+.101),h/2,.21353],[.0034,h-.006,.00106],M.iron)
  // Wool pile rub strip. A compliant gap remains around the recessed pull.
  b.box([s*(w*.5-.036),h/2,.060],[.019,h-.004,.012],weather,.0017)
  for(const [a,d,front] of [[.003,1.079,.03663],[1.079,1.132,.0484],[1.132,h-.003,.03663]]){
   b.box([s*(w*.5-.036),(a+d)/2,(.054+front)/2],[.0131,d-a,.054-front],wiper,.0013)
  }
  for(const y of [.354,h-.345])fixing(b,[x,y,.213],.00442,s+y*7.19)
  // Formed steel corner guards fit the base of the jamb.
  const h0=.289
  b.box([x,h0*.5+.003,.215],[.163,h0,.004],plinth,.00114)
  b.face([x,h0*.5+.003,.2171],.160,h0-.003,M.portion(M.photograph('kickWear','#bfc3c5',.438,.64),s>0?.204:.574,.012,.311,.975))
  for(const d of [-1,1])for(const y of [.022,.272])fixing(b,[x+d*.062,y,.2171],.00436,.44+d*.36+y*3.18)
  // The beam windows face across the threshold at 540 and 1150 mm.
  for(const y of [.54,1.15])b.at([s*(w*.5-.05),y,.103],-s*Math.PI/2,()=>{
   b.cylinder(O,[0,0,.00167],.0156,weather,16)
   b.cylinder([0,0,.00167],[0,0,.0025],.0108,cut,16)
   b.disc([0,0,.00266],Z,.00894,smoked,16)
   b.disc([0,0,.00279],Z,.00484,M.optic,16)
  })
  mould(b,x,h-.182,[[.213,.031,.173,.006],[.215,.027,.169,.005]],M.iron,weather)
  mould(b,x,h-.182,[[.215,.011,.139,.004],[.216,.009,.135,.0035]],frost,M.bright(hue,1.69,guide))
 }
 saddle(b,w,positive)
 head(b,h,w,hue,hatch,guide)
 reader(b,id,x0,.213)
}

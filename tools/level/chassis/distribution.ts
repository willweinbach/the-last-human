/** Side-access patch and feeder panels. Faces are stripped to their connector
 * fields. Strain-relieved leads resolve into discrete comb positions. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {Z,bezier} from '../frame.ts'
import * as M from '../material.ts'
import {cords} from '../looms.ts'
import {elevated} from './register.ts'
import {sides,barrel,cap,grip,stainless,elastomer,zinc,ear,lightPipe,lip} from './hardware.ts'
import {reserve,rectifier} from './power.ts'
const jack=M.photograph('portBank','#c8cdd3',.379,.572)
const lc=M.photograph('socketDetail','#d5d7dc',.432,.124)
const frame=M.surface('#434a50',.446,.611,'iron')
const contact=M.surface('#d0cfc9',.328,.689,'swirls')
const lead=M.surface('#20252b',.62,.032,'lead')
const shell=M.surface('#29313d',.51,.204,'machineSatin')
const polymer=M.surface('#7d8b92',.286,.163,'plexi')
const fibre=M.surface('#185789',.407,.052,'abs')
const spring=M.surface('#6e6e70',.366,.654,'aluminum')
const red=M.surface('#933727',.437,.096,'abs')
const breaker=M.surface('#bdbeb7',.512,.051,'abs')
const lens=M.bright('#b9ab54',1.54,'idle')
const jacket=M.surface('#354564',.451,.074,'rubberBoot')
const wraps=M.surface('#2b2b2a',.707,.017,'clothTape')
type Roll=()=>number

function runner(b:Model){
 b.box([.145,1.882,.061],[.126,.643,.018],barrel,.002)
 // Lower opening under the retaining tabs. The tails disappear through a
 // brush seal at the cabinet joint, rather than terminating in midair.
 b.box([.153,1.561,.107],[.109,.018,.102],lead,.003)
 for(let j=0;j<9;j++)b.box([.11715+.0089*j,1.572,.121],[.00196,.009,.061],grip,0,31)
 for(const t of [1.587,1.704,1.882,2.06]){
  for(const s of sides)b.box([.153+s*.046,t,.111],[.008,.018,.087],barrel,0,31)
  b.box([.153,t,.15],[.094,.019,.009],wraps,.0018)
  b.box([.189,t,.156],[.016,.024,.007],frame,0,31)
  cap(b,.189,t,.1595,zinc,true,.0035)
 }
}
/** Return-folded retainers project from the horizontal comb. The lowest
 * cord sits above the curved foot. The removable tip opens toward the rack. */
function finger(b:Model,x:number,y:number,lane:number,optical:boolean){
 const t=y-(optical?.06968:.07208)
 const end=y-(lane===1?.046:lane===2?.027:.014)
 b.tube([[x,y-.053,.112],[x,y-.055,.124],[x,t+.002,.137],[x,t,.143],
  [x,t,.212],[x,t+.0018,.2176],[x,t+.005,.2207],
  [x,t+.01,.222],[x,end-.004,.222],[x,end,.219],[x,end,.212]],.00224,spring,6)
 b.box([x,end,.214],[.011,.007,.012],grip,0,31)
 b.box([x,end+.0031,.212],[.008,.0016,.007],wraps,0,31)
}

function patchLead(b:Model,x:number,y:number,row:number,lane:number,optical:boolean,color:number,rnd:Roll){
 const z=.091
 const c=cords[color],casing=optical?fibre:polymer,r=optical?.001:.00305
 const w=optical?.0106:.0128
 b.box([x,y,z+.001],[w,.0095,.014],casing,0,31)
 b.box([x,y,z+.011],[w*.945,.009,.012],c,0,31)
 if(optical){
  b.box([x,y,z+.005],[.0136,.0126,.0145],jacket,0,31)
  b.box([x,y+.0063,z+.009],[.006,.0026,.013],fibre,0,31)
 }else{
  b.at([x,y+.0058,z+.0094],0,()=>b.box([0,0,0],[.0042,.0012,.0139],polymer,0,31),-.224)
  b.box([x,y+.0067,z+.0158],[.0042,.0032,.0014],polymer,0,31)
 }
 b.cylinder([x,y,z+.0168],[x,y,z+.028],optical?.0032:r*1.54,c,7,false,r*.97)
 if(lane===1&&row%2===0)b.cylinder([x,y,z+.021],[x,y,z+.026],r*1.63,M.ivory,7,false)
 const tx=.1216+.0089*lane,tz=.14-.0081*row
 const base=1.694+.089*row,cy=base-.061+.00756*lane
 const bend=.214-.0053*lane+.0014*rnd()
 const wobble=(rnd()-.5)*.0024
 const sag=(.0054+.00077*rnd())*Math.max(0,-x)/.38
 const delta=.0006*rnd()
 // Stack the horizontal runs low to high. Each successive drop lands
 // one slot farther right. Higher rows travel in deeper trunk channels,
 // leaving the turns in front of them clear all the way to the brush.
 const arc=.0284+delta
 const u:Vec=[x+.046,cy,bend]
 const v:Vec=[.022+.009*lane,cy,bend]
 const turn:Vec=[tx-arc,cy,tz]
 const a=bezier([x,y,z+.0272],[x+wobble,y,.1182+(bend-.1182)*.618],[x+.01575,cy,bend],u,8)
 const d=bezier(u,[u[0]+(v[0]-u[0])*.29,cy-sag,bend],[u[0]+(v[0]-u[0])*.67,cy-sag,bend],v,3)
 const e:Vec[]=[]
 const dx=turn[0]-v[0],dz=bend-tz
 const theta=Math.min(Math.PI/2,2*Math.atan2(dz,dx))
 const radius=dx/(2*Math.sin(theta)),count=Math.ceil(2.55*theta)
 for(let i=0;i<=count;i++){
  const a=theta*i/count
  e.push([v[0]+radius*Math.sin(a),cy,bend-radius*(1-Math.cos(a))])
 }
 for(let i=dz-dx>.0002?count:count-1;i>=0;i--){
  const a=theta*i/count
  e.push([turn[0]-radius*Math.sin(a),cy,tz+radius*(1-Math.cos(a))])
 }
 const f=bezier(turn,[tx-arc*.448,cy,tz],[tx,cy-arc*.448,tz],[tx,cy-arc,tz],4)
 const tail:Vec=[tx,1.566,tz]
 b.cable([...a,...d.slice(1),...e.slice(1),...f.slice(1),tail],r,c,optical?6:7)
}
export function field(b:Model,no:number,rnd:Roll){
 const x=-.175
 b.box([x,1.902,.076],[.488,.579,.009],barrel,0,31)
 runner(b)
 for(let j=0;j<6;j++){
  const optical=no===3||no===6&&j>2
  const y=1.694+.089*j
  const shellWidth=.4826
  b.box([x,y,.083],[shellWidth,.043,.005],optical?stainless:frame,0,31)
  for(const s of sides)ear(b,x+s*.2325,y,.0855)
  const selected=new Set<number>()
  const populated=5+Math.floor(4*rnd())
  const omit=Math.floor(rnd()*3)
  for(let lane=0;lane<8;lane++){
   if(omit===lane&&populated!==8||selected.size>=populated)continue
   const slot=lane*3+Math.floor(rnd()*3)
   selected.add(slot)
   const px=x+.0176*(slot-11.5)
   const py=y+(optical?0:(lane+j)%2?.00893:-.00893)
   const shade=optical?(no===3?[3,3,3,8,6,3,9,3][lane]:[6,8,8,6,6,8,6,6][lane]):no===6?(j===1?4:5):[0,1,2,4,1,6,0,8][(lane+j%3)%8]
   patchLead(b,px,py,j,lane,optical,shade,rnd)
   if(!optical)lightPipe(b,px+.0053,py+.0049,.0902,rnd()>.47?M.pilot:lens,.0022,.00182)
  }
  if(optical){
   for(let c=0;c<24;c++){
    const u=x+(c-11.5)*.0176
    elevated(b,[u,y,.09],.0148,.0265,.0046,fibre,lc)
    if(!selected.has(c))for(const t of sides){
     const m=c%6===0?M.putty:M.ivory
     b.cylinder([u+t*.00341,y,.09],[u+t*.00341,y,.093],.0031,m,7,false)
     b.disc([u+t*.00341,y,.093],Z,.0031,m,7)
    }
   }
  }else for(let c=0;c<4;c++){
   // Every vacant jack has its own opening and eight internal contacts.
   const m=M.portion(jack,.0027,(c+j)%2===0?.03:.355,.994,.624)
   elevated(b,[x+(c-1.5)*.1056,y,.09],.1051,.0359,.0046,contact,m)
  }
  // Horizontal pass-through comb and a folded lip behind the lead bundle.
  b.box([x,y-.0446,.086],[.481,.041,.013],frame,0,31)
  b.face([x,y-.0434,.0929],.434,.026,elastomer)
  for(const s of sides)ear(b,x+s*.2326,y-.044,.0925)
  for(let i=0;i<5;i++){
   const a=x+.1012*(i-2)
   b.box([a,y-.044,.104],[.009,.03,.026],barrel,0,31)
   b.box([a,y-.044,.117],[.017,.009,.006],lip,0,31)
   if(i>=1&&i<=3)finger(b,a,y,i,optical)
  }
 }
}
function disconnects(b:Model,x:number,y:number){
 const width=.334
 b.box([x,y,.078],[width,.143,.011],frame,.003)
 b.box([x,y,.087],[width-.009,.113,.009],elastomer,0,31)
 for(const s of sides){
  for(const v of sides)cap(b,x+(width*.5-.01)*s,y+v*.062,.0835,stainless,false,.0044)
  b.box([x,y+s*.049,.096],[width-.019,.008,.017],zinc,0,31)
 }
 // Sixteen independent poles sit in a common recessed bus strip.
 for(let i=0;i<16;i++){
  const u=x+(i-7.5)*.0187
  b.box([u,y,.098],[.0181,.078,.018],breaker,0,31)
  b.box([u,y,.109],[.0166,.035,.011],breaker,0,31)
  b.face([u,y,.1149],.0137,.021,lead)
  const off=i===12
  b.at([u,y+(off?-.004:.004),.1171],0,()=>b.box([0,0,0],[.0155,.009,.015],i<2?red:shell,0,31),off?-.37:.37)
  for(const s of sides)cap(b,u,y+s*.031,.107,spring,true,.0032)
 }
}
export function breakerBank(b:Model,i:number,y:number){
 const p=i===1?1:-1
 disconnects(b,.249*p,y)
 if(i===1)rectifier(b,y,.148,i,.0807,-.171*p,.479,.0723)
 else reserve(b,y,.147,i,.08,-.171*p,.48,.0723)
}

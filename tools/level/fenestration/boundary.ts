/** The exterior shot and the views back through Intake share the same
 * raised barrier, service island, camera mast and fence line. */
import type {Model} from '../geometry.ts'
import type {Point,Room} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {mould} from './profiles.ts'

const mast=M.surface('#949c9f',.434,.664,'zinc')
const dark=M.surface('#6e757b',.528,.469,'iron')
const mesh=M.surface('#809297',.705,.081,'mesh',5.31)
const fabric=M.surface('#42484a',.636,.014,'nylon',4.26)
const plate=M.surface('#a5adb1',.385,.624,'aluminum')
const curb=M.surface('#c2c9cb',.576,.014,'concrete',.67)
const ochre=M.surface('#d79b44',.379,.109,'pigment')
const stripe=M.surface('#b52a2d',.359,.061,'pigment')
const lens=M.bright('#ff873e',3.14,'blink')
const lock=M.bright('#ff564c',1.93,'server')

// At a turn the three tension wires have to meet the same angled post
// arm from both directions. Turn that arm along the corner bisector.
function fence(b:Model,A:Point,B:Point,screen=true,prev?:Point,next?:Point,skip=false){
 const x=B[0]-A[0],z=B[1]-A[1],total=Math.hypot(x,z)
 const n=Math.max(1,Math.round(total/2.67)),pitch=total/n
 const corner=(a:Point,d:Point)=>Math.atan2(x*(d[1]-a[1])-z*(d[0]-a[0]),x*(d[0]-a[0])+z*(d[1]-a[1]))*.5
 const arm=(i:number,h:number):[number,number,number]=>{
  const angle=i===0&&prev?corner(prev,A):i===n&&next?corner(B,next):0
  const d=(h-2.43)*.491/.497
  return [i*pitch-d*Math.sin(angle),h,d*Math.cos(angle)]
 }
 b.at([A[0],0,A[1]],-Math.atan2(z,x),()=>{
  for(let i=0;i<=n;i++){
   const u=i*pitch
   if(i!==0||!(prev||skip)){
    const r=i===0||i===n?.076:.046
    b.cylinder([u,.095,0],[u,2.519,0],r,mast,8,false)
    b.cylinder([u,0,0],[u,.112,0],r+.024,dark,8)
    b.cylinder([u,2.519,0],[u,2.560,0],r+.009,plate,8,true,r*.74)
    b.cylinder([u,2.43,0],arm(i,2.927),.026,mast,6)
    for(const y of [.18,2.39])b.cylinder([u,y,0],[u,y+.039,0],r+.011,dark,8,false)
   }
   if(!i)continue
   const c=u-pitch/2
   // Privacy cloth is retained at the hems. Pitch, creases and top
   // sag vary slightly between tensioned sections.
   for(const y of [.145,2.406])b.cylinder([u-pitch+.046,y,0],[u-.046,y,0],.027,mast,6,false)
   if(screen){
    const h=2.135+.033*Math.sin(2.78*u)
    const f=.029*Math.sin(3.16*u)
    for(const j of [-1,1]){
     const w=pitch*.5-.047
     // Both sides of the knitted scrim are visible around a return.
     for(const side of [-1,1])b.plane([c+j*w*.5,.187+h*.5,-.048+f*.5+side*.0016],
      [side*w,0,-side*j*f],[0,h,0],mesh)
    }
    for(const y of [.194,.18+h])b.box([c,y,-.061],[pitch-.078,.027,.011],fabric)
   }else{
    // In the open end bays the tension bars carry the wire, with the
    // heavy rail on the perimeter and diagonal braces at the terminals.
    for(let j=0;j<2;j++){
     const k=j?u-.089:u-pitch+.089
     b.box([k,1.278,-.038],[.018,2.251,.018],mast)
    }
    const clear=pitch-.182,H=2.211,step=.0757
    // Project a 3.8 mm wire across the two diagonal runs. The open
    // diamond is 53.5 mm normal to a strand. Each cut terminates on
    // a side bar or one of the horizontal pipe rails.
    for(const s of [-1,1])for(let q=-H+step*.5;q<clear;q+=step){
     const lo=Math.max(0,-q),hi=Math.min(H,clear-q)
     const v=(lo+hi)*.5,L=hi-lo,x=c+s*(q+v-clear*.5)
     b.plane([x,.172+v,-.038+.002*s],[-.0027,s*.0027,0],[s*L,L,0],mast)
    }
   }
   if(i===1||i===n){
    const h=i===1?1:-1
    b.cylinder([c-h*(pitch*.5-.047),.221,-.038],[c+h*(pitch*.5-.047),2.023,-.038],.012,dark,5)
    b.cylinder([u-pitch+.047,2.023,0],[u-.047,2.023,0],.024,mast,6)
   }
   for(let j=0;j<3;j++){
    const h=2.69+.109*j,a=arm(i-1,h),d=arm(i,h)
    const sag=.048+.006*j
    b.tube([a,[(a[0]+d[0])*.5,h-sag,(a[2]+d[2])*.5],d],.005,dark,4)
   }
  }
 })
}
function run(b:Model,points:Point[],open:number[]=[],skip=false){
 for(let i=1;i<points.length;i++)
  fence(b,points[i-1],points[i],!open.includes(i),points[i-2],points[i+1],skip)
}

function sentry(b:Model){
 b.at([3.94,0,39.07],0,()=>{
  b.box([.656,.1255,0],[1.36,.251,3.36],curb,.048)
  for(const sign of [-1,1]){
   const x=.716,z=1.369*sign
   b.cylinder([x,.251,z],[x,.369,z],.141,dark,12)
   b.cylinder([x,.369,z],[x,1.127,z],.104,ochre,12)
   for(const h of [.823,.982])b.cylinder([x,h-.036,z],[x,h+.036,z],.105,M.ebony,12,false)
   b.cylinder([x,1.127,z],[x,1.174,z],.104,plate,12,true,.042)
  }
  // Camera on a saddle above the weather hood of the intercom.
  b.box([.331,1.524,-.23],[.277,2.546,.329],M.ebony,.011)
  b.box([.331,2.838,-.23],[.294,.082,.341],plate,.014)
  b.box([.331,2.443,-.509],[.109,.129,.265],plate,.019)
  b.cylinder([.331,2.505,-.591],[.331,2.612,-.591],.049,dark,8)
  b.at([.331,2.629,-.591],Math.PI-.29,()=>{
   mould(b,0,0,[[-.153,.151,.143,.037],[-.123,.177,.162,.041],
    [.127,.176,.151,.037],[.168,.158,.147,.035]],M.satin,M.ebony,2)
   b.cylinder([0,0,.168],[0,0,.192],.057,M.lens,12)
   b.box([0,.087,.048],[.199,.017,.371],M.satin,.006)
  },.244)
  b.box([.778,.851,.775],[.216,1.20,.239],mast,.014)
  b.box([.778,1.772,.775],[.482,.828,.329],cover,.018)
  b.box([.778,2.203,.833],[.529,.035,.502],dark,.004)
  b.box([.778,2.178,.997],[.373,.015,.029],M.bright('#ddeafa',2.16))
  // Shaft through the top of a folded housing. The arm is upright in
  // the last frame of the exterior camera move.
  b.at([.819,.251,-.39],0,()=>{
   b.box([0,.064,0],[.664,.128,.714],dark,.031)
   b.box([0,.725,0],[.64,1.194,.691],cover,.051)
   b.box([0,1.365,0],[.667,.086,.732],plate,.029)
   b.box([0,.687,-.349],[.529,1.057,.028],ochre,.011)
   b.cylinder([-.132,1.408,-.018],[-.132,1.492,-.018],.105,dark,14)
   b.cylinder([-.132,1.492,-.018],[-.132,1.621,-.018],.089,lens,14,true,.065)
   b.cylinder([.32,1.067,.017],[.461,1.067,.017],.198,dark,14)
   b.cylinder([.461,1.067,.017],[.493,1.067,.017],.139,plate,14)
   b.at([.5,1.067,.017],0,()=>{
    b.box([0,2.673,0],[.106,5.944,.126],M.ivory,.022)
    b.box([0,0,0],[.119,.416,.169],dark,.013)
    b.box([0,5.658,0],[.112,.036,.132],M.rubber,.011)
    for(let i=0;i<8;i++){
     const u=.234+.699*i
     b.box([0,u,0],[.109,.332,.128],stripe,.012)
     b.box([0,u,-.068],[.031,.153,.008],lock)
    }
   },0,-.035)
  })
 })
}
const cover=M.surface('#485259',.438,.232,'machineSatin')
export function perimeter(b:Model,r:Room){
 b.part('perimeter/'+r,()=>b.bake(0,()=>{
  if(r==='lobby'){
   sentry(b)
   run(b,[[-23.6,1.6],[-23.6,7.17],[-23.6,26.5],[-6.28,39.07],[3.94,39.07]],[4],true)
   run(b,[[17.39,39.07],[22.31,16.42],[19.72,12.97],[19.72,2.81],[33.49,2.81]],[3])
   run(b,[[-36.41,1.6],[-23.6,1.6],[-12.23,1.6]],[],true)
  }else if(r==='ops'){
   // The back fence returns to the side yards. The 45-degree corners
   // keep the post feet inside the sky radius of 64.2 metres.
   run(b,[[-36.49,0],[-36.49,19.79],[-32.49,23.79],[35.41,23.79],[39.41,19.79],[39.41,0]],[],true)
  }else if(r==='staff')run(b,[[-30.6,18.41],[14.2,18.41],[17.2,15.41]],[],true)
  else if(r==='plant')run(b,[[-18.41,12.49],[-15.41,15.49],[30.6,15.49]],[],true)
 }))
}

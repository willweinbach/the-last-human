import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,bezier} from '../frame.ts'
import {sides,oxidized} from './common.ts'
import {deck} from '../envelope.ts'
import {tray,pipe,vent,camera} from '../overhead.ts'

type Wing='archive'|'compute'
/** Service bridge: one clean power feed over each writer. Opposing rows of
 * practical luminaires are mounted to the same yokes as the service trunk. */
function track(b:Model,r:Wing,z:number,side:number,outer:boolean){
 const v=r==='archive',d=v?-1:1,h=deck[r]
 const y=v?(outer?3.247:3.052):(outer?3.175:3.083)
 b.box([12*d,y+.119,z],[17.53,.047,.053],M.zinc,.005)
 for(let i=0;i<5;i++){
  // Keep the final housing, drop, feed and cable clear of both return boots.
  const shortened=!v&&outer&&i===4
  const x=shortened?18.555:d*(4.971+i*3.488)
  b.at([x,y,z],Math.PI/2,()=>{
   for(const s of sides){
    const u=s*(shortened?.786:1.1)
    b.cylinder([0,.108,u],[0,h-y,u],.0085,M.darkSteel,12)
    b.cylinder([0,.143,u],[0,.148,u],.022,M.patina,16)
    b.cylinder([0,.148,u],[0,.161,u],.016,M.ferrule,6)
    b.box([0,h-y-.025,u],[.096,.05,.081],M.zinc,.006)
    b.box([0,.0895,u],[.114,.012,.053],M.patina,.002)
   }
   const accent=i===1||i===3&&side>0
   const tone=v?(outer?'#dfefff':accent?'#fff6e7':'#d3eef8'):accent?'#fff7eb':outer?'#f9f2f2':'#ecf1ff'
   K.strip(b,O,shortened?1.96:outer?2.71:2.876,outer?.168:.135,tone,outer?73:i===2?58:46,'house',5.07,6.3)
   const feed=shortened?.569:.913
   // One top-entry gland on each side of the joint. The flex leaves
   // both boots vertically and arcs outside the hanger channel.
   b.cylinder([-.049,.0835,feed],[-.049,.097,feed],.016,M.ferrule,6)
   b.cylinder([-.049,.097,feed],[-.049,.11,feed],.014,M.rubber,12,true,.0105)
   b.cylinder([0,.1425,feed-.3],[0,.153,feed-.3],.016,M.ferrule,6)
   b.cylinder([0,.153,feed-.3],[0,.164,feed-.3],.014,M.rubber,12,true,.0105)
   b.cable(bezier([-.049,.107,feed],[-.049,.288,feed],[0,.315,feed-.3],[0,.161,feed-.3],20),.009,M.conduit,8)
  })
 }
}
export function utilities(b:Model,r:Wing){
 const a=r==='archive',s=a?-1:1
 b.room=r
 b.part(r+'/trunk',()=>{
  const y=a?3.56:3.74
  tray(b,[12*s,y,-6.6],17.72,.468,Math.PI/2,a?1:0)
  for(const v of sides){
   b.part(r+'/rail/'+v,()=>{
    track(b,r,-6.6+v*.964,v,false)
    track(b,r,-6.6+v*4.756,v,true)
    pipe(b,[12*s,y+.038,-6.6+v*.451],.054,17.75,a?M.darkSteel:oxidized,Math.PI/2)
   })
  }
  camera(b,[s*5.512,2.716,-6.69],a?'records':'continuity',a?Math.PI/2:-Math.PI/2)
  if(!a){
   for(const side of sides){
    vent(b,[12,4.08,-6.6+side*3.42],17.45,.791,.451,Math.PI/2)
    tray(b,[12,3.337,-6.6+side*2.992],17.739,.423,Math.PI/2,side<0?0:2)
    for(const dx of sides){
     pipe(b,[12,3.679,-6.6+side*(2.105+dx*.16)],.114,17.725,M.surface(dx<0?'#617587':'#925953',.439,.29,'enamel'),Math.PI/2)
    }
   }
  }else{
   for(const side of sides){
    tray(b,[-12,3.115,-6.6+side*2.963],17.739,.369,Math.PI/2,side<0?2:1)
    pipe(b,[-12,3.516,-6.6+side*3.483],.074,17.736,M.darkSteel,Math.PI/2)
   }
  }
 })
}

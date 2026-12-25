import {annunciator,direction,endcap} from './wayplates.ts'
import {rooms,seeded,type Vec,type Room} from '../../shared/site.ts'
import {Model} from './geometry.ts'
import {X,Y,Z,nX,nY,nZ,TAU,O,mul,offset,fillet,bezier,catenary,deg} from './frame.ts'
import type {Circuit} from '../../shared/level.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {cords,rack,type Type} from './racks.ts'
import {tray,pipe,vent,camera,exhaust} from './overhead.ts'
const wire=M.surface('#323640',.47,.47,'iron')
export function backbone(b:Model) {
 b.room='spine'
 b.part('North  /  cable plant',()=>{
  for(const s of [-1,1]){
   tray(b,[s*2.04,3.002,0],26.17,.61,0,s===-1?0:1)
   pipe(b,[s*2.62,3.18,0],.103,26.18,s===1?K.rust:M.satin)
   pipe(b,[s*1.521,3.25,0],.063,26.18,M.aluminum)
   vent(b,[s*1.445,3.989,0],26.19,.86,.518)
   for(let j=0;j<4;j++)pipe(b,[s*(.37+j*.148),3.84+j*.038,0],j===0?.067:.048,26.18,j===1?K.rust:M.zinc)
   for(let i=0;i<7;i++){
    const z=-11.25+i*3.75
    const cool=i===1||i===4||i===6
    const y=3.14
    for(const v of [-1,1])b.cylinder([s*.942,y,z+v*1.04],[s*.942,4.64,z+v*1.04],.009,M.patina,6)
    K.strip(b,[s*.942,y,z],2.39,.128,cool?'#e6f4ff':'#bddbff',cool?51:34,'house',5.2,5.64)
    b.cable([[s*.942,y+.045,z+.917],[s*.942,3.485,z+.917],[s*1.122,3.485,z+.917],[s*1.6,3.1,z+.92],[s*1.898,3.105,z+1.2]],.016,M.conduit,7,.06)
   }
   for(const [z,n,side] of [[-10.356,6,0],[0,14,1],[10.356,6,2]]){
    b.part('row '+s+'/'+side,()=>{
     const w=.706
     for(let j=0;j<n;j++){
      const a=j+(side===1?6:side===2?20:0)+1
      const zz=z+(j-(n-1)/2)*w
      // Leave the operator panel bay at z 2.1 clear on both sides.
      if(side===1&&(j===9||j===10))continue
      const plan:Type[]=s<0
       ? ['gpu','legacy','data','patch','gpu','liquid','data','switch','gpu','liquid','data','gpu','legacy','data','fiber','power','switch','data','patch','gpu','legacy','data','switch','gpu','fiber','legacy']
       : ['patch','data','power','liquid','gpu','switch','fiber','legacy','data','legacy','patch','data','gpu','power','legacy','switch','legacy','fiber','data','liquid','patch','legacy','liquid','gpu','data','switch']
      const style=plan[a-1]
      rack(b,[s*2.223,0,zz],-s*Math.PI/2,a,s===1?'B':'A',style,w)
     }
     const extent=n*w/2
     for(const sign of [-1,1])if(side===1||sign===(side===0?1:-1)){
      const zz=z+sign*(extent+.019)
      b.at([s*2.223,0,zz],sign===1?0:Math.PI,()=>endcap(b,s,side,sign))
     }
    })
   }
  }
  for(const z of [-6.6,6.6]){
   tray(b,[0,3.615,z],5.91,.43,Math.PI/2,z>0?2:0)
   for(const s of [-1,1])pipe(b,[0,3.445,z+s*.393],.045,5.97,M.aluminum,Math.PI/2,false)
  }
  vent(b,[0,4.306,0],26.17,.566,.286)
  for(const z of [-12,-8,-4,0,4,8,12])b.box([0,3.604,z],[5.72,.076,.098],M.zinc,.006)
  for(const sign of [-1,1]){
   direction(b,7.847*sign)
   camera(b,[-1.33*sign,2.861,7.6*sign],'hall-'+sign,sign===1?.12:Math.PI+.15)
  }
  annunciator(b,1.96)
 })
}

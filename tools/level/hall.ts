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
      const hero=(j===0||j===n-1||j===2&&side===2||side===1&&j===8)
      rack(b,[s*2.223,0,zz],-s*Math.PI/2,a,s===1?'B':'A',style,w,hero)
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
   directory(b,7.847*sign,sign)
   camera(b,[-1.33*sign,2.861,7.6*sign],'hall-'+sign,sign===1?.12:Math.PI+.15)
  }
  for(let t of [-12.33,12.33,-3.58,3.58]){
   const yaw=t>0?0:Math.PI
   if(Math.abs(t)>5)continue
   b.at([0,-.111,t],yaw,()=>{
    b.box([0,3.414,0],[2.802,.069,.087],K.graphite,.003)
    for(const sign of [-1,1]){
     b.cylinder([sign*1.056,2.71,0],[sign*1.056,3.415,0],.013,M.aluminum,6)
    }
    if(Math.abs(t)<5){
     b.box([0,2.91,0],[2.52,.517,.12],M.ebony,.019)
     b.box([0,2.91,.07],[2.424,.45,.034],M.abs,.013)
     b.face([0,2.91,.089],2.38,.412,M.activePanel(13,1.87))
     for(const dx of [-1,1])b.box([dx*1.22,2.91,.068],[.019,.385,.024],M.bright('#f7213f',4.6,'alert'),.004)
     b.light([0,2.847,.125],Z,'#ff243e',6.1,[1.8,.215],3.2,'alert')
    }
   })
  }
 })
}
function endcap(b:Model,sign:number,k:number,facing:number){
 const row=sign>0?'B':'A'
 b.box([0,1.17,0],[1.102,2.34,.042],M.ebony,.011)
 b.box([0,1.194,.026],[1.033,2.196,.028],K.graphite,.009)
 b.face([0,1.18,.041],.968,2.032,M.graphite)
 b.text([0,1.71,.043],.747,.506,row+'0'+(k+1),'#d2d6d9','number')
 b.text([0,1.343,.043],.706,.038,'KESTREL   /   NORTH HALL','#a2b6c3','wide')
 K.mark(b,[.208,.862,.044],.24,.102,'CAUTION','TWO SOURCES',true)
 K.grille(b,[-.08,.448,.06],.695,.274)
 const side=facing*-sign
 b.box([side*.497,1.19,.038],[.071,2.272,.06],M.darkSteel,.008)
 b.box([side*.497,1.366,.073],[.022,1.762,.014],M.bright(k===1?'#ff4336':'#e4f4ff',k===1?3:2.06,k===1?'alert':'work'),.003)
 K.rivets(b,[0,1.181,.043],.892,1.954,.009)
 if(k===1)b.light([side*.46,1.47,.14],Z,'#ff4235',5.7,[.11,1.65],2.61,'alert')
}
function directory(b:Model,z:number,facing:number){
 const north=z<0
 const left=north?'ARCHIVE VAULT':'SHIFT OFFICE',right=north?'COMPUTE HALL':'PLANT'
 const A=north?'archive':'staff',B=north?'compute':'plant'
 for(const d of [facing,-facing])b.at([0,2.84,z],d===1?0:Math.PI,()=>{
  if(d===facing)b.box([0,0,0],[2.826,.303,.096],M.patina,.014)
  b.box([0,0,.052],[2.785,.261,.021],M.abs,.006)
  b.box([0,-.156,.031],[2.725,.016,.048],M.bright('#ebf3ff',3.14,'work'),.003)
  for(const i of [-1,1]){
   if(d===facing)b.cylinder([i*1.18,.14,0],[i*1.18,1.57,0],.014,M.zinc,6)
   const target=i*d<0?A:B,color=rooms[target].color
   const name=i*d<0?left:right
   b.text([i*.576,.02,.065],.917,.087,name,K.one,'wide',1.6,'work')
   b.face([i*.58,-.084,.064],.922,.012,M.bright(color,1.44,'work'))
   b.label([i*1.208,.008,.064],.143,.138,{text:'arrow',face:'arrow',color,turn:i===1?0:Math.PI},1.72,'work')
  }
  b.box([0,0,.062],[.012,.166,.007],M.darkSteel)
 })
}

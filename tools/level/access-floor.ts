import type {Model} from './geometry.ts'
import {O,Z} from './frame.ts'
import * as M from './material.ts'
import {domeScrew} from './wayplates.ts'

/** Nominal 600 x 600 x 40 mm raised access panel. Hardware is flush to allow
 * a cabinet to roll across it. Every blade sits under real punched stock. */
const zinc=M.surface('#b0b4b2',.411,.634,'zinc',2.02)
const rim=M.surface('#e5e0d7',.315,.686,'swirls',7.23)
const damper=M.surface('#484e51',.509,.21,'ventDust',3.8)
const expander=M.surface('#292a30',.722,0,'grip',5.16)
export const pressurePanel=(i:number,j:number)=>i===3&&(j===5||j===14||j===23||j===38)||i===6&&(j===6||j===19||j===28||j===37)
export function airflow(b:Model,x:number,z:number,variant:number){
 b.at([x,0,z],0,()=>{
  // Four fields reveal the offset blades underneath and the dark service void.
  const width=.5973,rib=.046,field=.24,offset=(field+rib)*.5
  const exposed=2*field+rib,guard=(width-exposed)*.5
  const steel=M.tint(zinc,variant%3===1?'#b3b9bb':variant%3===0?'#c1c5c3':'#a1abae')
  b.box([0,0,-.034],[width,width,.012],expander,.002)
  for(const s of [-1,1]){
   const d=(width-guard)/2
   b.box([s*d,0,-.004],[guard,width,.008],steel,.00083)
   b.box([0,s*d,-.004],[exposed,guard,.008],steel,.00077)
   b.box([s*(width/2-.004),0,-.017],[.004,width-.012,.027],M.darkSteel)
   for(const t of [-1,1]){
    const ax=s*.278,ay=t*.278
    b.disc([ax,ay,.00014],Z,.0071,M.darkSteel,14)
    domeScrew(b,[ax,ay,.0002],.0059,variant*2.51+ax*4.2,rim)
   }
  }
  b.box([0,0,-.003],[rib,exposed,.006],steel,.00045)
  for(const s of [-1,1]){
   b.box([s*offset,0,-.003],[field,rib,.006],steel,.00045)
   for(const t of [-1,1]){
    b.punched([s*offset,t*offset,0],12,12,.02,.00695,.0033,steel,rim,12)
   }
  }
  const gap=variant%3===0?.010:.012
  for(let j=0;j<18;j++){
   b.at([0,(j-8.5)*.031,-.016],0,()=>b.box(O,[.538,gap,.011],damper),.64)
  }
  b.disc([0,0,.00024],Z,.0127,M.darkSteel,24)
  b.cylinder([0,0,.0003],[0,0,.00135],.0104,rim,20)
  b.at([0,0,.00142],0,()=>b.face(O,.0139,.0028,M.rubber),0,.48+variant)
 },-Math.PI/2)
}

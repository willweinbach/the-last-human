import {distribution} from './distribution.ts'
import {inspection} from './inspection.ts'
import {fieldKit} from './fieldkit.ts'
import {workshop} from './workshop.ts'
import {cart} from './tooling.ts'
import {cooling} from './cooling.ts'
import {transformer} from './transformers.ts'
import type {Model} from '../geometry.ts'
import {O} from '../frame.ts'
import * as K from '../sitekit.ts'
import * as M from '../material.ts'
import {camera} from '../overhead.ts'
import {pair,satin,gun} from './hardware.ts'
import {shutdown} from './shutdown.ts'
import {standby} from './standby.ts'
import {switchgear} from './switchgear.ts'

function plantLights(b:Model){
 b.part('Plant / luminaires',()=>{
  for(const [row,z] of [2.18,5.52,7.69,11.61].entries()){
   // The third south light bridges the expansion lines. Both hanger rods
   // and the shoulder of the supply lead pass outboard of the pipework.
   for(const [j,x] of [5.34,9.82,row===3?14.69:14.39,18.62].entries()){
    const y=[3.36,3.18,3.18,3.13][row]
    for(const sign of pair){
     b.cylinder([x+sign*1.06,y+.063,z],[x+sign*1.06,4.85,z],.008,satin,6)
     b.cylinder([x+sign*1.06,y+.08,z],[x+sign*1.06,y+.138,z],.018,M.ferrule,6)
    }
    const hot=(j+2*row)%5===0
    const color=hot?'#fff1ce':row===1?'#f3f9ff':'#d6ecff'
    b.at([x,y,z],Math.PI/2,()=>K.strip(b,O,2.42,.155,color,hot?64:row===2?44:58,'house',5.46,6.54))
    b.cable([[x-1.141,y+.047,z],[x-1.141,y+.195,z],[x-1.06,y+.264,z],[x-1.044,4.362,z],[x-1.044,4.521,z+.069],[x-1.044,4.756,z+.111]],.011,M.conduit,6,.063)
    b.box([x-1.044,4.799,z+.111],[.116,.102,.128],gun,.006)
    b.box([x-1.044,4.749,z+.111],[.129,.016,.137],satin,.003)
    b.cylinder([x-1.044,4.712,z+.111],[x-1.044,4.753,z+.111],.022,M.ferrule,6)
    b.cylinder([x-1.044,4.693,z+.111],[x-1.044,4.715,z+.111],.015,M.rubber,8)
   }
  }
  camera(b,[18.734,2.927,5.082],'plant-safety',-.63)
  camera(b,[8.707,2.953,8.162],'plant-transfer',Math.PI-.64)
 })
}
function servicesAbove(b:Model){
 distribution(b)
 b.part('Plant / suspended distribution',()=>{
  for(let j=0;j<5;j++){
   const x=4.61+j*3.65
   const y=3.925
   b.box([x,y,6.6],[.096,.128,12.852],satin,.004)
   for(let k=0;k<6;k++){
    const z=k===1?3.61:1.29+2.13*k
    b.cylinder([x,y+.011,z],[x,4.85,z],.012,M.patina,6)
    b.cylinder([x,4.786,z],[x,4.842,z],.027,gun,6)
    b.box([x,4.838,z],[.096,.023,.066],satin,.003)
    b.box([x,y+.071,z],[.132,.019,.089],gun)
   }
  }
 })
}
export function plant(b:Model){
 b.room='plant'
 shutdown(b)
 standby(b)
 plantLights(b)
 servicesAbove(b)
 switchgear(b,[8.84,0,1.137],0,[3,0,2,0,1,3,0,1,3],'L')
 transformer(b,5.693,1)
 transformer(b,11.069,2)
 cooling(b)
 cart(b)
 workshop(b)
 fieldKit(b)
 inspection(b)
}

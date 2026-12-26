import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {deck} from '../envelope.ts'
import {O} from '../frame.ts'
import {tray,vent,pipe,camera} from '../overhead.ts'
import {gunmetal} from './furniture.ts'

function pendant(b:Model,p:Vec,yaw:number,L:number,w:number,tint:string,power:number){
 const belowDuct=b.room==='ops'&&Math.abs(p[2]+18.46)<.39
 const rise=belowDuct?.381:deck[b.room]-p[1]
 b.at(p,yaw,()=>{
  K.strip(b,O,L,w,tint,power,'house',5.88,6.9)
  for(const side of [-1,1]){
   const z=side*L*.372
   b.cylinder([0,.069,z],[0,rise,z],.005,M.ferrule,7)
   for(const y of [.083,rise-.039])b.cylinder([0,y,z],[0,y+.029,z],.012,M.ferrule,8)
   b.box([0,rise-.014,z],[.077,.025,.118],M.patina,.004)
   b.box([0,.082,z],[.123,.011,.048],M.zinc,.002)
   if(belowDuct){
    b.box([0,rise+.019,z],[1.214,.043,.044],M.zinc,.003)
    b.box([0,rise+.028,z],[1.185,.012,.048],M.darkSteel)
    for(const k of [-1,1]){
     const x=k*.563
     b.cylinder([x,rise-.027,z],[x,deck[b.room]-p[1],z],.0068,M.zinc,7)
     b.cylinder([x,rise-.024,z],[x,rise+.001,z],.0154,M.patina,6)
     b.box([x,deck[b.room]-p[1]-.015,z],[.119,.021,.057],M.darkSteel,.003)
    }
   }
   for(const s of [-1,1])b.cylinder([s*.043,.084,z],[s*.043,.094,z],.007,M.ferrule,6)
  }
  b.cable([[0,.067,-L*.422],[0,.171,-L*.422],[.021,.236,-L*.368],[.021,rise-.024,-L*.368]],.006,M.conduit,6,.024)
  b.box([.027,rise-.031,-L*.37],[.058,.059,.094],M.iron,.004)
 })
}
/** Butt joints between successive cable ladder lengths carry a four-bolt
 * outer fishplate. The cross tube at each end seals the wall penetration. */
function traySplices(b:Model,p:Vec,L:number,w:number){
 const n=Math.ceil(L/3.025)
 b.at(p,0,()=>{
  for(const s of [-1,1])b.at([0,.062,s*w*.5],s<0?Math.PI:0,()=>{
   for(let j=1;j<n;j++){
    const x=L*(j/n-.5)
    b.box([x,0,.011],[.249,.101,.009],M.patina,.002)
    b.box([x,.001,.016],[.004,.094,.003],M.iron)
    for(const a of [-1,1])for(const t of [-1,1])K.bolt(b,[x+a*.089,t*.026,.016],.0102,M.ferrule)
   }
  })
  for(const s of [-1,1])b.at([s*(L*.5-.031),0,0],s<0?Math.PI/2:-Math.PI/2,()=>{
   b.box([0,.063,0],[w+.148,.214,.085],gunmetal,.004)
   b.box([0,.065,.041],[w+.067,.166,.017],M.rubber,.006)
   for(const a of [-1,1])for(const t of [-1,1])K.bolt(b,[a*(w*.5+.052),.062+t*.079,.043],.0081,M.zinc)
  })
 })
}

export function staffRig(b:Model){
 b.room='staff'
 b.part('office / tray and lighting',()=>{
  for(const [i,x] of [-5.54,-9.31,-13.49,-17.59].entries()){
   for(const [j,z] of [2.275,6.58,10.832].entries()){
    const accent=i===1&&j===1||i===3&&j===2
    const dim=(i===2&&j===0||i===0&&j===2)
    const tint=accent?'#ffe4c7':dim?'#bed6fc':j===1?'#e2ecff':'#e9f2ff'
    pendant(b,[x,2.917,z],0,2.182,.152,tint,accent?46:dim?22:47)
   }
  }
  pendant(b,[-17.525,2.394,4.967],Math.PI/2,1.852,.169,'#ffcb88',39)
  for(const z of [4.311,8.92])b.part(b.name+' · '+z,()=>{
   tray(b,[-12,2.969,z],17.79,.301,Math.PI/2,z>7?2:0)
   traySplices(b,[-12,2.969,z],17.79,.301)
   pipe(b,[-12,3.112,z-.31],.041,17.8,M.zinc,Math.PI/2)
   pipe(b,[-12,3.07,z+.324],.035,17.8,gunmetal,Math.PI/2)
  })
  for(const z of [1.519,6.55,11.43])K.can(b,[-19.92,3.353,z],.137,'#d3e3ff',15)
  camera(b,[-11.483,2.732,5.006],'office-041',1.015)
 })
}
export function operationsRig(b:Model){
 b.room='ops'
 b.part('operations / services',()=>{
  for(const z of [-16.391,-20.751])b.part(b.name+' · '+z,()=>{
   tray(b,[0,3.419,z],22.58,.517,Math.PI/2,z<-17?1:2)
   traySplices(b,[0,3.419,z],22.58,.517)
   for(const s of [-1,1])pipe(b,[0,3.586,z+s*.422],.051,22.58,s===1?M.zinc:K.rust,Math.PI/2)
  })
  b.part(b.name+' · duct',()=>vent(b,[0,3.779,-18.46],22.57,.756,.377,Math.PI/2))
  for(let i=2;i<=18;i+=3){
   const x=22.57*(i/18-.5)-.563
   b.box([x,3.589,-18.46],[.566,.008,.571],M.rubber,.002)
  }
  for(const [i,x] of [-9.64,-5.77,-1.84,1.84,5.77,9.64].entries()){
   for(const [j,z] of [-14.989,-18.402,-22.18].entries()){
    const amber=j===1&&(i===2||i===3)
    pendant(b,[x,3.116,z],Math.PI/2,2.651,.166,amber?'#ffe2bc':j===0?'#e4efff':'#c1dbff',amber?51:j===0?36:j===2?32:53)
   }
  }
  camera(b,[1.713,2.838,-20.331],'dispatch',-.752)
  camera(b,[-9.184,2.876,-20.42],'route',.801)
 })
}

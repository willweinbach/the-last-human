import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,fillet} from '../frame.ts'
import {grip,nickel,pin,sides} from './common.ts'
import {form} from './fabrication.ts'

const tread=M.surface('#62686c',.637,.053,'rubber')
const drum=M.surface('#2a2d32',.394,.417,'iron')
const edge=M.surface('#cfd1cf',.357,.672,'swirls')
const inox=M.surface('#bdbebb',.47,.603,'trayPolish')
const collar=M.surface('#464a4d',.554,.08,'rubberBoot')
const pedal=M.surface('#814931',.53,.08,'grip')

/** The drawn floor is 1.8 mm stock. It turns up with a small radius
 * at the wall and rolls back over the outside of the 34 mm lip.
 * Return to the upper surface at exactly the load plane on both decks. */
function pan(b:Model,y:number){
 b.at([0,y,0],0,()=>{
  form(b,O,.848,.45,[
   [.024,-.0018],[.028,-.0016],[.031,-.0006],[.033,.002],[.034,.005],
   [.0353,.0283],[.036,.0306],[.0377,.0314],[.0394,.0307],[.0401,.029],
   [.0401,.021],[.0419,.021],[.0419,.029],[.0409,.0317],[.0386,.0332],
   [.036,.033],[.034,.0315],[.0335,.0283],[.0322,.005],[.031,.002],
   [.028,.0002],[.024,0]
  ],inox,true,5)
 },-Math.PI/2)
 // The spot-welded underframe runs between the caster plates. Each
 // stringer returns inwards at the toe instead of becoming a solid slab.
 for(const a of sides){
  const x=a*.419
  b.box([x,y-.01515,0],[.059,.0267,.461],nickel,.003)
  b.box([x,y-.028,0],[.069,.003,.461],edge,.001)
  for(const z of [-.172,.172]){
   b.box([0,y-.013,z+a*.023],[.779,.022,.002],edge)
   b.box([0,y-.024,z+a*.018],[.779,.002,.012],edge)
  }
  for(const t of sides){
   const z=t*.218
   // Stop ring above the swage and larger-OD boots on the underside.
   b.lathe([x,y,z],[x,y+.039,z],[[0,.034],[.11,.034],[.19,.032],[.26,.027],[.86,.024],[.96,.022],[1,.019]],collar,16,false)
   b.cylinder([x,y+.006,z],[x,y+.009,z],.031,edge,16,false)
   b.lathe([x,y-.036,z],[x,y-.002,z],[[0,.028],[.15,.036],[.22,.052],[.34,.058],[.76,.058],[.94,.055],[1,.052]],grip,16,true)
   b.cylinder([x,y-.022,z],[x,y-.019,z],.0585,collar,16,false)
  }
 }
}

function caster(b:Model,x:number,z:number,theta:number){
 // Mounting pad remains square to the shelf as the yoke swivels.
 b.box([x,.156,z],[.089,.012,.082],edge,.002)
 b.lathe([x,.129,z],[x,.15,z],[[0,.03],[.19,.034],[.51,.034],[.61,.031],[.73,.034],[1,.036]],drum,16)
 b.lathe([x,.135,z],[x,.141,z],[[0,.0339],[.13,.035],[.94,.035],[1,.031]],M.ferrule,16,false)
 b.at([x,0,z],theta,()=>{
  b.lathe([-.018,.061,.034],[.018,.061,.034],[[0,.056],[.052,.059],[.15,.0605],[.42,.061],[.58,.061],[.85,.0605],[.948,.059],[1,.056]],tread,20)
  b.cylinder([-.019,.061,.034],[.019,.061,.034],.048,M.darkSteel,20)
  b.cylinder([-.02,.061,.034],[.02,.061,.034],.041,M.patina,20)
  b.cylinder([-.022,.061,.034],[.022,.061,.034],.019,nickel,14)
  b.cylinder([-.038,.061,.034],[.038,.061,.034],.0086,pin,8)
  for(const s of sides){
   // Radius ends over the axle. Continuous fork faces align with the
   // axle at 61 mm and the swivel thrust bearing at 131 mm.
   b.at([s*.025,.096,.017],s*Math.PI/2,()=>{
    form(b,O,.005,.078,[[.014,-.003],[.015,-.002],[.015,.002],[.014,.003]],edge,true,3)
   },0,-s*.452)
   b.cylinder([s*.028,.061,.034],[s*.03,.061,.034],.013,drum,10)
   b.cylinder([s*.03,.061,.034],[s*.037,.061,.034],.0108,M.darkSteel,6)
  }
  if(x<0){
   b.cylinder([-.034,.135,.012],[.034,.135,.012],.0052,drum,8)
   b.at([0,.135,.012],0,()=>{
    b.box([0,0,.053],[.026,.006,.106],edge,.0015)
    b.box([0,.003,.098],[.056,.011,.044],pedal,.003)
    for(let j=0;j<5;j++)b.box([0,.009,.083+j*.007],[.049,.002,.002],grip)
   },.082)
  }
 })
}

export function cart(b:Model){
 b.solid([0,.618,0],[1.092,1.236,.583])
 for(const s of sides){
  const x=.419*s,u=.512*s
  for(const t of sides)caster(b,x,t*.218,s>0?Math.PI/2:t*.691+.525)
  // Single bent tube from the lower shelf, through both welded collars,
  // out past the load and back around. Leave both bends visible.
  b.tube(fillet([[x,.163,-.218],[x,.925,-.218],[u,1.032,-.218],[u,1.032,.218],[x,.925,.218],[x,.163,.218]],.052,8),.019,edge,20)
  b.lathe([u,1.032,-.149],[u,1.032,.149],[[0,.0193],[.01,.022],[.036,.0225],[.055,.0215],[.945,.0215],[.964,.0225],[.99,.022],[1,.0193]],grip,16,false)
  for(const t of sides){
   b.cylinder([u,1.032,.144*t],[u,1.032,.147*t],.0226,collar,16,false)
   b.cylinder([x,.791,t*.218],[x,.821,t*.218],.024,nickel,14)
   b.cylinder([x,.781,t*.218],[x,.795,t*.218],.022,collar,14)
  }
 }
 pan(b,.1905)
 pan(b,.8545)
}

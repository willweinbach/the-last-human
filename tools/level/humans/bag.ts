/** A reporting bag dropped on a swivel seat, with a sagging webbing strap
 * over the arm and a hand-repaired flap. The surface parts follow the same
 * stitch lines as the photographed front panel. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {Z,O,bezier,add,unit,sub,cross,mul,dot} from '../frame.ts'
import * as M from '../material.ts'
import {fabric,mould,seam,join} from './shape.ts'

const canvas=M.surface('#393f50',.821,.038,'cubicleWeave')
const binding=M.surface('#3e3430',.628,.092,'hide')
const tape=M.tint(M.lanyard,'#656978')
const lip=M.surface('#63574f',.732,.035,'fabric')
const brass=M.surface('#c3a36b',.391,.627,'brassPull')
const scan=M.photograph('pocketDetail','#f6f3ff',.746,.032)
const crop=(u:number,v:number,w:number,h:number)=>M.portion(scan,u/640,v/360,w/640,h/360)

function strap(b:Model,points:Vec[]){
 // Carry a local frame along the strap so the webbing cannot flip inside
 // out at the bottom turn. A woven face and backing enclose 1.4 mm.
 const last=points.length-1
 let side:Vec=Z
 const frame=points.map((p,k)=>{
  const d=unit(sub(points[Math.min(k+1,last)],points[Math.max(0,k-1)]))
  side=unit(cross(d,cross(side,d)))
  // At the D-rings the entire ribbon must fit between the two bends.
  // Ease the transported band into the plane of the last straight bar.
  if(k>last-16){
   const axis=unit(cross(d,cross(Z,d))),binormal=cross(d,side)
   const step=Math.atan2(dot(axis,binormal),dot(axis,side))/(last+1-k)
   side=add(mul(side,Math.cos(step)),mul(binormal,Math.sin(step)))
  }
  return {p,side,n:unit(cross(side,d))}
 })
 const curve=(u:number,v:number,lift=0):Vec=>{
  const {p,side,n}=frame[Math.round(v*last)]
  return add(add(p,mul(side,.032*(u-.5))),mul(n,lift))
 }
 for(const back of [false,true])fabric(b,2,last,(u,v)=>curve(u,v,back?-.0007:.0007),tape,false,back)
 for(const t of [0,1]){
  b.tube(points.map((_,k)=>curve(t,k/last)),.00094,lip,5)
  b.tube(points.map((_,k)=>curve(t?.897:.103,k/last,.00076)),.00029,binding,4)
 }
}

function pocket(b:Model,side:number){
 const k=side===1?320:16
 b.at([.071*side,.026,.069],0,()=>{
  mould(b,[[0,.117,.026],[.014,.137,.042],[.083,.139,.048],[.154,.14,.043],[.17,.131,.037],[.185,.113,.026]],canvas,18,.31)
  fabric(b,12,14,(u,v)=>[
   .13*(u-.5),v*.174,
   .021+.008*Math.sin(Math.PI*v)+.0017*Math.cos(21*u+6*v)-.007*Math.pow(2*u-1,6)
  ],crop(k+12,219,276,131))
  b.box([0,.161,.027],[.13,.057,.007],binding,.003)
  fabric(b,12,5,(u,v)=>[(u-.5)*.128,.133+.057*v+.006*(2*u-1)**6,.031+.005*Math.sin(Math.PI*u)],crop(k+12,118,278,51))
  b.box([0,.117,.035],[.026,.099,.004],tape,.0016)
  b.face([0,.117,.0371],.025,.098,crop(k+134,220,45,45))
  b.cylinder([0,.152,.036],[0,.152,.04],.0054,brass,11)
  b.disc([0,.152,.0402],Z,.0048,M.patina,11)
  b.tube([[0,.102,.039],[-.019,.102,.039],[-.019,.134,.039],[.018,.134,.039],[.018,.102,.039],[0,.102,.039]],.00239,brass,8,.005)
  b.cylinder([0,.133,.04],[0,.117,.042],.0021,brass,8)
 })
}

export function satchel(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.at(O,0,()=>{
   mould(b,[[0,.209,.106],[.014,.276,.132],[.036,.295,.145],[.119,.306,.149,.004,.002],[.214,.297,.144,-.004,0],[.267,.294,.136],[.284,.286,.125],[.295,.249,.096],[.298,.222,.069]],canvas,26,.305)
   seam(b,[.026,.293,.143],.0022,binding,24,.31)
   b.box([0,.149,.068],[.284,.228,.011],canvas,.005)
   b.tube([[-.139,.214,.061],[-.142,.056,.066],[-.124,.024,.067],[.125,.024,.067],[.142,.04,.066],[.139,.231,.061]],.0022,binding,7,.013)
   for(const s of [-1,1]){
    pocket(b,s)
    b.box([s*.147,.213,0],[.011,.087,.029],binding,.004)
    b.tube([[s*.147,.231,-.024],[s*.16,.259,-.024],[s*.16,.259,.024],[s*.147,.23,.024]],.0026,brass,9,.005)
    const hem=(u:number,v:number,r=.0035):Vec=>{
     const theta=Math.PI*(v-.5)
     return [s*(.16-r*Math.cos(theta)),.259+r*Math.sin(theta),.032*(u-.5)]
    }
    fabric(b,2,10,(u,v)=>hem(u,v,.0042),tape,false,s<0)
    fabric(b,2,10,(u,v)=>hem(u,v,.0028),tape,false,s===1)
    for(const e of [0,1])b.tube(Array.from({length:11},(_,j)=>hem(e,j/10)),.00088,lip,5)
    b.at([s*.169,.2572,0],0,()=>b.box(O,[.021,.002,.032],tape,.00074),0,s*.172)
   }
   // A rolled cover follows the front pockets and returns all the way
   // to the carrying handle. The crown has sufficient room for the lining.
   const profile=join(
    bezier([0,.196,.115],[0,.232,.114],[0,.252,.094],[0,.28,.081],12),
    bezier([0,.28,.081],[0,.304,.074],[0,.305,.031],[0,.303,-.015],8)
   )
   const cover=(u:number,v:number):Vec=>{
    const k=Math.round(20*v),[,y,z]=profile[k],q=(u*2-1)
    const edge=q**6,turn=Math.max(0,1-k/15)
    const w=.293-.008*(1-v)**22-.015*v**4
    return [(u-.5)*w,y+.009*edge*turn-.003*edge*v,
     z-.006*edge+.0018*Math.cos(16*u+5*v)*turn]
   }
   const shell=(u:number,v:number)=>cover(u,.6*v)
   fabric(b,24,12,shell,crop(4,4,632,105))
   fabric(b,24,8,(u,v)=>cover(u,.6+.4*v),M.photograph('satchelLeather','#d9d5c9',.529,.064))
   fabric(b,24,20,(u,v)=>add(cover(u,v),[0,-.0021*v,-.0021*(1-v)]),binding,false,true)
   for(const end of [0,1]){
    b.tube(profile.map((_,j)=>cover(end,j/20)),.00161,binding,6)
    b.tube(Array.from({length:25},(_,i)=>cover(i/24,end)),.0022,binding,6)
   }
   for(let i=0;i<38;i++)b.tube([add(shell((i+.34)/39,1/12),[0,0,.0008]),add(shell((i+.92)/39,1/12),[0,0,.0008])],.00037,lip,4)
   for(const [i,j] of [[44,84],[321,90],[594,84]]){
    const q=shell((i-4)/632,(109-j)/105)
    b.cylinder(add(q,[0,0,-.002]),add(q,[0,0,.002]),.0054,M.patina,12)
    b.sphere(add(q,[0,0,.002]),[.0049,.0049,.0017],brass,10,5)
   }
   for(const s of [-1,1])b.box([s*.063,.298,-.019],[.029,.013,.027],binding,.004)
   b.tube([[-.066,.292,-.024],[-.052,.329,-.024],[.041,.326,-.024],[.062,.296,-.024]],.007,binding,8,.019)
   b.at([.345,.125,.088],0,()=>{
    b.tube([[-.005,-.004,-.02],[-.011,-.004,.014],[.004,-.004,.02],[.012,-.004,-.015],[-.005,-.004,-.02]],.00165,brass,6,.003)
   },-.15,-.12)
   strap(b,join(
    bezier([-.16,.2625,0],[-.197,.2625,0],[-.209,.265,.045],[-.207,.228,.106],8),
    bezier([-.207,.228,.106],[-.205,.167,.196],[-.156,.078,.17],[.037,.049,.142],14),
    bezier([.037,.049,.142],[.192,.029,.117],[.182,.221,.047],[.254,.221,.056],12),
    bezier([.254,.221,.056],[.309,.223,.062],[.342,.222,.061],[.346,.123,.089],10),
    bezier([.346,.123,.089],[.348,.041,.106],[.349,-.093,.15],[.342,-.094,.09],12),
    bezier([.342,-.094,.09],[.334,-.095,.012],[.378,.221,.042],[.3,.222,-.024],12),
    bezier([.3,.222,-.024],[.242,.219,-.051],[.211,.2625,0],[.16,.2625,0],14)
   ))
  },-.074)
 })
}

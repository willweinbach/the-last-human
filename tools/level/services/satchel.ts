/** Soft canvas stretched over a two-part steel mouth. The pocket, belt edges
 * and the eyelets all follow the deformation of the outer skin. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,Z,bezier} from '../frame.ts'
import {patch} from '../suspension/metal.ts'
import {pair,brass,gun,vulcan,satin} from './hardware.ts'
import {form} from './formed.ts'

const hide=M.surface('#774c31',.548,.037,'hide')
const welt=M.surface('#573822',.543,.037,'hide')
const lining=M.surface('#3f392e',.796,.016,'mechanic')
const edge=M.surface('#767558',.74,.016,'mechanic')
const canvas=M.surface('#a39a6e',.769,.013,'mechanic')
const binding=M.photograph('satchelLeather','#d2c8bc',.56,.02)
const pouch=M.photograph('caseWeave','#eae2d9',.759,.021)
const red=M.surface('#b63a28',.51,.028,'grip')
const ochre=M.surface('#da963b',.52,.032,'vinyl')

const foot=.031,tall=.222
const width=(v:number)=>.19-.008*v
const depth=(v:number)=>.094-.023*v
const bell=(x:number)=>Math.exp(-x*x)
function front(x:number,v:number,s:number):number{
 const pull=1-.78*bell((Math.abs(x)-.11)/.024)
 const wrinkle=.005*Math.cos(61*x+v*5+s)+.0023*Math.sin(158*x-4*v*s)
 const drape=.0053*bell((v-.143-.057*Math.sin(x*24+s))/.064)
 return depth(v)+Math.sin(v*Math.PI)*(1-(x/width(v))**6)*((.013+wrinkle)*pull+drape)
}

function face(b:Model,s:number){
 const wall=(u:number,v:number,dz:number):Vec=>{
  const x=width(v)*(u*2-1)
  return [x,foot+tall*v,front(x,v,s)+dz]
 }
 patch(b,canvas,40,15,(u,v)=>wall(u,v,0),[.38*canvas.repeat,.222*canvas.repeat])
 patch(b,lining,20,8,(u,v)=>wall(u,v,-.004),[.38*lining.repeat,.222*lining.repeat],true)
 for(const side of [0,1]){
  b.tube(Array.from({length:13},(_,i)=>wall(side,i/12,-.001)),.0035,edge,8)
 }
 const lip=depth(1)
 b.cylinder([-.188,.253,lip],[.188,.253,lip],.0068,gun,16)
 b.cylinder([-.177,.253,lip],[.177,.253,lip],.0081,hide,20,false)
 for(const sign of pair)belt(b,s,sign)
 if(s<0)return
 // Flat bound seam at the lower edge. Weight in the pouch draws its
 // flared mouth away from the bag, leaving the lining visible inside.
 const pocket=(u:number,v:number,dz:number):Vec=>{
  const gather=4*u*(1-u),x=(u-.5)*(.141-.01*v)+.003*v
  const f=.084+.556*v-.033*gather*v-.014*v*Math.sin(x*56)
  return [x,foot+tall*f,front(x,f,s)+dz+.004+gather*(.021*v+.006*Math.sin(v*Math.PI))]
 }
 patch(b,pouch,16,9,(u,v)=>pocket(u,v,0))
 patch(b,lining,16,9,(u,v)=>pocket(u,v,-.0026),[.14*lining.repeat,.128*lining.repeat],true)
 for(const side of [0,1])b.tube(Array.from({length:10},(_,i)=>pocket(side,i/9,-.0018)),.0029,edge,7)
 b.tube(Array.from({length:17},(_,i)=>pocket(i/16,1,-.001)),.0031,hide,8)
 b.tube(Array.from({length:17},(_,i)=>pocket(i/16,0,-.002)),.0028,edge,7)
}

function gusset(b:Model){
 const end=(u:number,v:number,dz:number):Vec=>{
  const fold=Math.sin(u*Math.PI)*(.006*Math.sin(5*Math.PI*u+v*2)*(1-v)-.024*bell((u-.5)/.173)*v)
  return [(2*u-1)*depth(v),foot+v*tall,width(v)+fold+dz]
 }
 patch(b,canvas,20,11,(u,v)=>end(u,v,0),[.181*canvas.repeat,.222*canvas.repeat])
 patch(b,lining,20,11,(u,v)=>end(u,v,-.004),[.181*lining.repeat,.222*lining.repeat],true)
 b.tube(Array.from({length:21},(_,i)=>end(i/20,1,-.002)),.003,edge,8)
 for(const side of pair){
  b.cylinder([side*.071,.253,.183],[0,.251,.163],.005,satin,12)
  b.cylinder([side*.071,.253,.175],[side*.071,.253,.192],.0088,gun,14)
  b.cylinder([side*.071,.253,.191],[side*.071,.253,.195],.0047,brass,12)
 }
 b.cylinder([0,.251,.15],[0,.251,.169],.0085,gun,14)
 b.cylinder([0,.251,.167],[0,.251,.172],.0051,brass,12)
}

function belt(b:Model,s:number,sign:number){
 const mid=sign*.11
 const strap=(u:number,v:number,dz:number):Vec=>{
  const x=mid+(u-.5)*.031+.003*Math.sin(v*5)*sign,y=.026+.225*v
  return [x,y,front(x,Math.max(0,(y-foot)/tall),s)+.006+dz]
 }
 // Each 31 mm strap uses a different narrow cut from the 16:9 hide.
 const offset=.5+.204*s+.098*sign
 patch(b,binding,5,18,(u,v)=>strap(u,v,0),(_,u,v)=>[offset+(u-.5)*.076,.99-.98*v])
 for(const side of [0,1]){
  patch(b,welt,1,18,(u,v)=>strap(side,v,-.007*u),[.007*welt.repeat,.225*welt.repeat],side===0)
  b.tube(Array.from({length:19},(_,i)=>strap(side,i/18,-.001)),.0016,welt,6)
 }
 for(const pos of [.145,.813,.928]){
  b.at(strap(.5,pos,0),0,()=>{
   b.cylinder([0,0,-.002],[0,0,.0015],.005,brass,16)
   b.disc([0,0,.00155],Z,.0018,gun,10)
  },-.11)
 }
 if(s<0)return
 b.at(strap(.5,.49,.006),0,()=>{
  b.tube([[0,.016,0],[-.019,.016,0],[-.019,-.016,0],[.019,-.016,0],[.019,.016,0],[0,.016,0]],.0021,brass,8,.005)
  b.cylinder([0,.016,0],[0,-.017,.003],.0019,brass,8)
  b.cylinder([-.013,-.016,0],[.013,-.016,0],.0029,brass,10)
  b.box([0,0,-.005],[.037,.007,.008],hide,.003)
  b.tube([[-.0155,.017,0],[-.0155,.017,-.006],[.0155,.017,-.006],[.0155,.017,0]],.0015,welt,8,.006)
  b.box([0,-.031,-.0017],[.025,.038,.005],hide,.0023)
  b.box([0,-.033,-.0032],[.032,.008,.011],welt,.0039)
 },-.156)
}

function handle(b:Model,s:number){
 const y=s===1?.346:.317,z=s===1?.052:.125
 for(const t of pair){
  const low:Vec=[t*.107,.228,.081]
  const elbow:Vec=[t*.058,y,z]
  const curve=bezier(low,[t*.118,.312,.082],[t*.098,y,z],elbow,12)
  b.tube(curve,.0094,hide,12)
  b.cylinder(curve[9],curve[11],.0104,welt,12)
 }
 b.lathe([-.068,y,z],[.068,y,z],[[0,.0107],[.031,.0124],[.079,.0124],[.18,.0114],[.48,.0119],[.84,.0112],[.966,.0125],[1,.011]],hide,20)
 b.cylinder([-.065,y-.011,z],[.065,y-.011,z],.002,welt,8)
}

export function toolbag(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  form(b,[0,.022,0],[.4,.044,.202],hide,.012,.004)
  form(b,[0,.037,0],[.401,.009,.203],welt,.013,.002)
  form(b,[0,.082,0],[.352,.088,.14],lining,.024,.01)
  for(const s of pair){
   b.at(O,s===1?0:Math.PI,()=>{
    face(b,s)
    handle(b,s)
   })
   b.at(O,s*Math.PI/2,()=>gusset(b))
  }
  for(let i=0;i<3;i++)b.at([-.079+i*.058,.121,.012],0,()=>{
   b.cylinder(O,[0,.095,0],.007,gun,12)
   const end=.181-i*.013
   b.lathe([0,.071,0],[0,end,0],[[0,.012],[.115,.017],[.433,.014],[.696,.017],[.93,.016],[1,.012]],i===1?red:ochre,20)
   b.cylinder([0,end-.02,0],[0,end-.013,0],.0176,vulcan,20,false)
  },-.143,.212-i*.193)
 })
}

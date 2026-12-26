import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {form} from './fabrication.ts'
import {coal,nickel,pin,slate,sides} from './common.ts'

const foot=M.surface('#3b3f41',.71,.026,'rubberBoot')
const extrusion=M.surface('#c8cfd0',.442,.572,'aluminum')
const insulated=M.surface('#465656',.598,.08,'rubber')
const wear=M.photograph('vaultPad','#e3e7e7',.643,.038)

function support(b:Model){
 // A threaded glide, nylon cap, jamb nut and the visible lower sleeve.
 b.lathe(O,[0,.018,0],[[0,.033],[.17,.036],[.62,.036],[.89,.033],[1,.026]],foot,18)
 b.cylinder([0,.018,0],[0,.022,0],.026,nickel,16)
 b.cylinder([0,.022,0],[0,.046,0],.01,M.ferrule,12)
 b.cylinder([0,.034,0],[0,.044,0],.017,slate,6)
 b.at(O,0,()=>{
  form(b,O,.035,.036,[[.007,.044],[.012,.049],[.012,.284]],extrusion,true,3)
  form(b,O,.043,.044,[[.012,.269],[.014,.271],[.014,.285],[.011,.288]],foot,true,3)
  form(b,O,.047,.048,[[.008,.288],[.01,.29],[.01,.843]],M.satin,true,3)
 },-Math.PI/2)
 for(const s of sides){
  const z=.034*s
  b.box([0,.564,z],[.008,.552,.0015],coal,0,s>0?16:32)
  b.box([.005,.564,z],[.0016,.552,.002],pin)
  b.box([s*.034,.564,0],[.0016,.552,.008],coal)
 }
 for(const y of [.313,.348]){
  b.box([0,y,.036],[.021,.024,.004],slate,.001)
  domeScrew(b,[0,y,.0382],.0061,y*44)
 }
}

export function worktop(b:Model){
 for(const s of sides){
  const x=s*.746
  for(const t of sides){
   const z=-.047+t*.361
   b.at([x,0,z],t>0?0:Math.PI,()=>support(b))
   // Mitred seat under the worktop and two through screws. The lower
   // rail seats against the inner section, clear of the height lock.
   b.at([x,.78,z-.024*t],0,()=>{
    b.box([0,0,0],[.076,.087,.126],slate,.003)
    b.box([0,.053,0],[.094,.02,.132],nickel,.002)
    b.at(O,t>0?0:Math.PI,()=>{for(const y of [-.022,.017])domeScrew(b,[0,y,.0633],.0066,1)})
    b.at([-s*.078,.002,0],0,()=>b.box(O,[.105,.018,.044],extrusion,.002),0,-.65*s)
   })
   b.box([x,.19,z-.011*t],[.067,.061,.086],nickel,.003)
   b.at([x,.195,z-.011*t],t>0?0:Math.PI,()=>domeScrew(b,[0,0,.0433],.006,.28))
  }
  b.box([x-s*.033,.181,-.047],[.046,.013,.617],nickel,.002)
  b.box([x,.191,-.047],[.052,.053,.618],extrusion,.003)
  const z=s*.32-.047
  b.box([0,.81,z],[1.46,.066,.04],slate,.002)
  b.box([0,.839,z],[1.453,.008,.056],pin)
  b.box([0,.784,z],[1.452,.012,.047],extrusion,.002)
  b.box([0,.797,z+.021*s],[1.45,.002,.002],M.rubber)
 }
 b.at([0,0,-.047],0,()=>{
  form(b,O,1.553,.795,[[.017,.843],[.026,.844],[.029,.848],[.029,.868],[.028,.872]],M.darkSteel,true)
  form(b,O,1.553,.795,[[.028,.872],[.03,.873],[.03,.876],[.028,.877]],pin,true)
  form(b,O,1.567,.808,[[.015,.877],[.016,.878],[.016,.881],[.014,.883]],insulated,true,5,wear)
 },-Math.PI/2)
 // A narrow turned channel under the front edge. Keep the toe behind
 // the rolled leading edge so it cannot catch a sleeve.
 b.box([0,.825,.36],[1.534,.036,.004],M.patina,.001)
 b.box([0,.807,.354],[1.529,.003,.016],nickel,.001)
 for(const x of [-.742,-.42,0,.42,.742])domeScrew(b,[x,.823,.3623],.0044,.58+x)
}

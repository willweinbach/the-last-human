import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as I from '../instrument.ts'
import {O,Z,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {form} from './fabrication.ts'
import {sides,nickel,grip,slate,coal,phosphor} from './common.ts'

const dark=M.surface('#41454b',.463,.129,'abs')
const pearl=M.surface('#646871',.415,.446,'powder')
const pad=M.surface('#282629',.618,.032,'rubberBoot')
const flank=M.photograph('vaultBumper','#dddddf',.461,.134)

/** Wide bench instrument, with sealed front liner, shallow display module
 * and deeper electronics behind. A U-shaped carrier takes the load to the
 * anti-slip pads. Cable entries are on the underside of the rear pod. */
export function display(b:Model){
 b.at([0,1.18,0],0,()=>{
  form(b,O,.686,.447,[
   [.008,-.117],[.012,-.116],[.018,-.104],[.019,-.093],[.021,-.063],
   [.021,-.057],[.017,-.052]
  ],dark,true)
  form(b,O,.686,.447,[[.019,-.055],[.02,-.051],[.02,-.045]],M.rubber,true)
  form(b,O,.686,.447,[[.02,-.046],[.023,-.044],[.023,-.039],[.021,-.036]],nickel,true)
  form(b,O,.686,.447,[[.021,-.037],[.021,-.017],[.019,-.009],[.014,-.004]],coal,true)
  b.at([0,-.036,-.114],Math.PI,()=>{
   form(b,O,.473,.386,[[.017,-.002],[.017,.018],[.01,.092],[.007,.098]],pearl,true,5,flank)
   for(const x of [-.21,.21])for(const t of sides)domeScrew(b,[x,t*.169,.098],.0052,x*4+t)
   for(const y of [.084,.095,.106,.117,.128,.139]){
    b.box([0,y,.0982],[.187,.005,.003],M.abs,0,31)
    b.box([0,y+.002,.101],[.184,.002,.004],grip)
   }
  })
  // Accommodate the host connector under the pod rather than leaving
  // a cable sticking into the underside of a solid screen.
  b.box([-.194,-.24,-.181],[.077,.025,.064],dark,.003)
  I.meter(b,[0,.016,.006],.649,'echo',1.25)
  form(b,[0,.016,0],.685,.403,[
   [.017,-.006],[.017,.002],[.015,.005],[.012,.006],[.009,.006],[.008,.004],[.008,-.006]
  ],M.abs,false,4)
  form(b,[0,-.215,-.007],.646,.012,[[.009,0],[.009,.006],[.006,.008]],grip,true,3)
  for(let i=0;i<53;i++){
   const x=-.313+i*.00358
   b.box([x,-.215,.0013],[.0018,.012,.0013],M.obsidian,0,31)
  }
  for(let i=0;i<4;i++){
   const x=.195+i*.034
   b.cylinder([x,-.215,.001],[x,-.215,.0032],.0082,M.rubber,12)
   b.cylinder([x,-.215,.0032],[x,-.215,.0046],.0065,nickel,12)
   b.disc([x,-.215,.00481],Z,.0029,i===1?M.pilot:phosphor,9)
  }
 })
 for(const t of sides){
  const x=.284*t
  b.at([x,0,-.231],0,()=>{
   b.at(O,0,()=>{
    form(b,O,.052,.152,[[.011,.883],[.012,.886],[.012,.89]],pad,true,4)
    form(b,O,.055,.161,[[.011,.89],[.012,.894],[.012,.9],[.009,.906]],slate,true,4)
    form(b,O,.029,.046,[[.018,.905],[.014,.922],[.01,.946]],nickel,true,4)
    form(b,O,.021,.028,[[.009,.941],[.009,1.505],[.006,1.514]],pearl,true,4)
   },-Math.PI/2)
   b.box([0,1.188,-.024],[.009,.503,.003],M.rubber)
   for(const y of [1.104,1.272]){
    b.cylinder([0,y,.019],[0,y,.119],.017,M.darkSteel,16)
    b.cylinder([0,y,.097],[0,y,.116],.026,grip,16)
    b.cylinder([0,y,.094],[0,y,.1],.025,nickel,16)
   }
   b.at([0,1.188,-.025],Math.PI,()=>{
    for(const t of sides)domeScrew(b,[0,t*.084,0],.007,.3*t)
   })
  })
 }
 // Shielded power and video plugs under the controller feed a pair
 // of mat grommets behind the bench.
 for(let j=0;j<2;j++){
  const x=.042+j*.129,u=x+.024,d=-.176
  b.box([x,.945,d],[.041,.022,.034],M.abs,.002)
  b.box([x,.928,d],[.026,.022,.021],grip,.002)
  b.cylinder([x,.918,d],[x,.905,d],.0088,nickel,10,false,.006)
  b.cable(bezier([x,.907,d],[x,.876,-.208],[u,.94,-.359],[u,.888,-.361],14),.0056,j?M.conduit:M.rubber,8)
  b.cylinder([u,.882,-.361],[u,.889,-.361],.017,pad,14)
 }
}

/** The 12-inch instrument shares its desktop rail with the node tray. A
 * bail mount takes torque at two shoulders on the sides of the casting. */
export function statusPanel(b:Model){
 const housing=M.surface('#c4c3b9',.465,.284,'enamel')
 b.at(O,0,()=>{
  form(b,O,.317,.102,[[.012,-.026],[.016,-.023],[.016,.014],[.015,.021]],dark,true,4)
  form(b,O,.315,.1,[[.015,.021],[.015,.024],[.012,.026]],pearl,true,4)
 },-Math.PI/2)
 for(const t of sides){
  b.box([t*.132,-.0295,0],[.055,.007,.113],pad,.002)
  b.at([0,0,0],t*Math.PI/2,()=>{
   form(b,[0,.164,0],.016,.247,[
    [.016,.155],[.018,.158],[.018,.166],[.016,.169]
   ],pearl,true,5)
   b.box([0,.035,.157],[.089,.023,.03],slate,.004)
   for(const v of sides)domeScrew(b,[v*.032,.035,.172],.0048,v)
   b.cylinder([0,.274,.144],[0,.274,.156],.021,nickel,24)
   b.cylinder([0,.274,.168],[0,.274,.172],.021,grip,24)
   b.lathe([0,.274,.172],[0,.274,.189],[
    [0,.017],[.21,.021],[.77,.021],[.94,.019],[1,.017]
   ],pad,28)
   b.cylinder([0,.274,.189],[0,.274,.191],.0098,nickel,18)
   b.disc([0,.274,.1913],Z,.0048,coal,6)
   for(let j=0;j<18;j++){
    const a=j*Math.PI/9
    b.cylinder([.0206*Math.sin(a),.274+.0206*Math.cos(a),.176],
     [.0206*Math.sin(a),.274+.0206*Math.cos(a),.185],.0012,dark,5,false)
   }
  })
 }
 b.at([0,.274,0],0,()=>{
  form(b,O,.265,.207,[
   [.007,-.033],[.011,-.032],[.016,-.026],[.018,.001],[.016,.007]
  ],housing,true)
  form(b,O,.265,.207,[[.017,.005],[.018,.007],[.018,.011]],pad,true)
  form(b,O,.265,.207,[
   [.018,.011],[.019,.013],[.019,.025],[.018,.029],[.015,.033]
  ],housing,true)
  b.at([0,0,-.033],Math.PI,()=>{
   form(b,[0,.025,0],.199,.098,[[.009,0],[.01,.002],[.009,.0045]],pearl,true,4)
   for(let k=0;k<6;k++){
    const y=.017+.0082*k
    b.box([0,y,.005],[.148,.004,.0017],coal)
    b.box([0,y+.0017,.006],[.15,.0014,.003],nickel)
   }
   for(const u of sides)for(const v of sides)domeScrew(b,[u*.12,v*.092,.0004],.0048,u*.3+v)
  })
  I.meter(b,[0,.008,.043],.251,5)
  b.face([-.019,-.099,.0333],.164,.015,M.vent)
  for(const t of sides){
   b.cylinder([.1+.012*t,-.099,.033],[.1+.012*t,-.099,.035],.007,pad,16)
   b.disc([.1+.012*t,-.099,.0353],Z,.0033,t>0?M.status:phosphor,12)
  }
 })
}

/** Paired magazines in the cartridge writer.  The same 105.4 mm shell is
 * used here and in the vault.  Each bank has an independent linear shuttle. */
import {seeded,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {media} from '../vaults/picker.ts'
import * as M from '../material.ts'
import {cap} from '../chassis/hardware.ts'
import {round,press} from '../formed.ts'
import {hands,rim,port,casting,dark,grey,rail,gas,screw,zinc,baked,ash,wire,lens} from './form.ts'
import {bezier} from '../frame.ts'

const aluminium=M.surface('#ccccc9',.367,.73,'swirls',3.49)
const belt=M.surface('#3a3735',.57,.088,'lead',5.16)
const flap=M.photograph('libraryDeck','#d9dbdd',.416,.145)
const pitch=.0286

function capture(b:Model,p:Vec,s:number){
 b.at(p,0,()=>{
  // Two guide wheels, twin linear bushings, and the clear passage through
  // the moving gate for the blind-mating fingers to reach a tape.
  const dx=.086*s
  b.box([0,0,0],[.032,.068,.031],baked,.004)
  b.box([0,0,.0155],[.028,.059,.007],zinc,.0011)
  for(const a of hands){
   b.cylinder([0,.016*a,.019],[0,.016*a,.026],.0097,screw,16)
   b.cylinder([0,.016*a,.026],[0,.016*a,.028],.0075,gas,16)
   cap(b,0,.016*a,.02825,screw,false,.004)
   b.box([dx*.53,a*.022,.007],[.092,.007,.011],casting,.002)
   b.box([dx,a*.021,.001],[.122,.008,.023],zinc,.001)
   for(const u of hands){
    const x=dx+u*.055
    b.box([x,a*.021,.014],[.012,.011,.01],dark,.0016)
    cap(b,x,a*.021,.01915,screw,false,.0033)
   }
  }
  rim(b,[dx,0,.016],.121,.046,.006,.008,.009,ash)
  // Off-axis optical interrupter and pressure wheel.
  b.box([dx+.057*s,0,-.002],[.009,.037,.023],dark,.002)
  b.cylinder([dx+.057*s,-.01,-.001],[dx+.057*s,.01,-.001],.0086,gas,14)
  b.cylinder([dx+.057*s,-.004,-.001],[dx+.057*s,.004,-.001],.0089,aluminium,14,false)
  b.box([dx-.056*s,0,-.002],[.012,.037,.02],grey,.002)
  lens(b,[dx-.056*s,0,.008],M.pilot,.0027)
  const c=wire('#453e35')
  for(let j=0;j<3;j++){
   const d=-j*.004
   b.tube(bezier([0,.029,-.009+d],[0,.073,-.014+d],[.021*s,.071,-.041+d],[.026*s,.124,-.076+d],11),.0018,c,7)
   b.box([.026*s,.124,-.084],[.015,.014,.022],dark,.0014)
  }
 })
}

function writer(b:Model,x:number){
 b.at([x,.677,-.031],0,()=>{
  b.box([0,0,-.103],[.193,.14,.191],dark,.003)
  b.face([0,0,-.00734],.189,.109,flap)
  // All exposed parts match the scanned housing. The spring-loaded flap
  // is recessed, the surround projects, two trunnions enter the sides.
  press(b,round(0,0,.194,.132,.006),[round(-.017,.006,.148,.05,.004),round(.071,.02,.026,.018,.004),round(.072,-.005,.016,.029,.003),round(0,-.033,.184,.021,.003)],0,.0073,ash,casting,.0011,.0008)
  b.box([-.017,.006,-.005],[.133,.036,.004],dark,.002)
  b.face([-.017,.006,-.00278],.131,.034,M.portion(flap,.059,.224,.688,.309))
  b.cylinder([-.091,.024,-.004],[.057,.024,-.004],.0021,screw,10,false)
  for(let i=0;i<3;i++)b.box([0,-.04+i*.0068,-.002],[.18,.002,.011],dark,.0006)
  b.box([.071,.019,-.0025],[.022,.012,.011],baked,.0022)
  for(let j=0;j<3;j++)lens(b,[.072,.004-j*.009,-.006],j===0?M.pilot:gas,.0021)
  for(const i of hands)for(const t of hands)cap(b,.087*i,t*.056,.0001,screw,true,.0031)
 })
}

export function magazines(b:Model){
 for(const s of hands)b.at([.434*s,0,0],0,()=>{
  const rnd=seeded(s>0?411:832)
  const x=.019*s,g=-.067*s
  b.box([0,1.258,-.281],[.23,1.355,.071],ash,.002)
  b.box([0,1.333,-.231],[.22,1.148,.029],casting,.003)
  b.face([0,1.333,-.21638],.2,1.129,M.portion(rail,.307,.099,.252,.811))
  writer(b,0)
  for(const t of hands){
   b.box([t*.103,1.339,-.129],[.009,1.15,.183],gas,.0018)
   b.box([t*.103,1.339,-.034],[.011,1.15,.008],zinc,.001)
   for(const y of [.797,1.127,1.479,1.855])cap(b,t*.103,y,-.02991,screw,false,.0036)
   b.box([x+t*.056,1.336,-.149],[.005,1.123,.128],aluminium,.0012)
  }
  b.cylinder([g,.769,-.056],[g,1.897,-.056],.007,screw,16)
  b.box([g,1.33,-.089],[.027,1.12,.025],ash,.002)
  b.box([g-.019*s,1.333,-.071],[.008,1.103,.004],belt,.001)
  for(const y of [.781,1.883]){
   b.box([g,y,-.126],[.048,.032,.182],casting,.0025)
   b.cylinder([g,y,-.046],[g,y,-.026],.0153,gas,18)
   b.cylinder([g,y,-.026],[g,y,-.0234],.0115,zinc,16)
   cap(b,g,y,-.0232,screw,true,.0048)
  }
  let previous=-1
  for(let k=0;k<3;k++){
   const y0=.803+k*.362
   for(const t of hands){
    const yc=y0+pitch*5.5+t*.1748
    b.box([x,yc,-.144],[.119,.008,.143],zinc,.0013)
    b.box([x,yc,-.072],[.119,.008,.004],dark,.001)
    for(const u of hands)cap(b,x+u*.051,yc,-.06986,screw,false,.0028)
   }
   for(let j=0;j<12;j++){
    const y=y0+j*pitch
    for(const t of hands){
     b.box([x+.047*t,y-.0128,-.144],[.017,.003,.123],dark,.0008)
     b.box([x+.053*t,y-.009,-.082],[.011,.008,.008],grey,.0012)
    }
    const n=k*12+j
    if(n===(s>0?8:22)||rnd()<.118){
     b.box([x,y,-.206],[.091,.016,.02],gas,.002)
     b.box([x,y,-.193],[.04,.006,.01],zinc,.001)
     continue
    }
    const family=rnd()>.75?Math.trunc(rnd()*4):(k+(s>0?1:2))%4
    let ix=family+4*Math.floor(rnd()*3)
    if(previous===ix)ix=(ix+4)%12
    previous=ix
    media(b,[x,y,-.091+.003*rnd()],ix,.102,true)
   }
  }
  const k=s>0?8:22
  capture(b,[g,.803+.362*Math.floor(k/12)+pitch*(k%12),-.054],s)
  port(b,[0,1.26,.011],.231,1.346,.011)
 })
}

/** Sheet-metal duct service hardware. Local Z is out of the duct wall. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,Z} from '../frame.ts'
import {bolt} from '../sitekit.ts'
import {castBox} from './enclosure.ts'
import {anodized,epdm,rolled,signs,zincPlate} from './metal.ts'

const lid=M.surface('#e4e7e4',.431,.481,'zinc',2.61)
const flex=M.surface('#727678',.574,.131,'rubber',5.46)
const nylon=M.surface('#858582',.631,.048,'nylon',7.71)
const handle=M.surface('#56616b',.485,.51,'casting')

export function hatch(b:Model,size:number,tilt:number){
 const e=size*.5
 b.box([0,0,.005],[size+.038,size+.038,.012],zincPlate,.002)
 b.box([0,0,.011],[size+.008,size+.008,.01],epdm,.002)
 b.box([0,0,.017],[size,size,.014],lid,.0035)
 for(const s of signs){
  const x=s*e*.61
  // Paired leaves and split knuckles at the hinged edge.
  b.box([x,e-.011,.024],[.048,.024,.003],rolled)
  b.cylinder([x-.026,e,.026],[x+.026,e,.026],.0068,zincPlate,8)
  b.cylinder([x-.008,e,.026],[x+.008,e,.026],.0077,anodized,8,false)
  b.box([x,e+.009,.0175],[.021,.014,.013],anodized)
  // The return end of each stamped cam reaches the stationary flange.
  b.at([x,-e+.024,.024],0,()=>{
   b.cylinder([0,0,0],[0,0,.006],.011,zincPlate,9)
   b.box([0,-.006,.009],[.012,.053,.006],handle,.001)
   b.box([0,-.03,-.002],[.012,.006,.021],anodized)
   bolt(b,[0,0,.012],.0053,rolled)
  },0,tilt*s)
 }
}

export function regulator(b:Model,sign:number){
 b.box([0,0,.004],[.08,.052,.008],zincPlate,.002)
 for(const s of signs)bolt(b,[s*.031,0,.008],.004,M.darkSteel)
 b.cylinder([0,0,.008],[0,0,.02],.026,handle,14)
 b.disc([0,0,.0202],Z,.023,M.spun,16)
 b.at(O,0,()=>{
  b.box([0,-.032,.023],[.012,.096,.006],rolled,.0018)
  b.box([0,-.073,.029],[.013,.014,.01],anodized,.0018)
  b.cylinder([0,0,.026],[0,0,.035],.0088,M.darkSteel,6)
 },0,sign*.74)
}

/** Textile isolation bellows with seams folded into the metal end strips. */
export function fabricJoint(b:Model,z:number,w:number,h:number){
 castBox(b,[0,0,z],w+.016,h+.016,.132,.004,flex,2)
 castBox(b,[0,0,z],w+.02,h+.02,.039,.004,nylon,2)
 for(const s of signs){
  castBox(b,[0,0,z+s*.064],w+.022,h+.022,.033,.003,rolled,2)
  b.box([0,0,z+s*.078],[w+.023,h+.023,.007],anodized,0,15)
 }
}

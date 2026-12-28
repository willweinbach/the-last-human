/** Molded case cartridges. Source bounds measured in the 718-square contact
 * proof. Isolate the rating panel on each device below its inventory sticker. */
import {facing,type Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {O,Z} from '../frame.ts'
import {pair,gun} from './hardware.ts'

const jacket=M.surface('#444342',.506,.075,'abs')
const gate=M.surface('#242528',.541,.033,'grip')
const worn=M.surface('#696763',.37,.227,'fingerprint')
const rim=M.surface('#85827e',.388,.549,'swirls')
const bank=M.area('transformer','#f4f4f0',.49,.163)
const flag=M.bright('#ed573c',.69,'server')
const columns=[
 // left, right, toggle centre, contact flag, trip adjuster
 [119,275,202,227,255],
 [287,441,368,393,421],
 [454,614,538,565,591]
]
const rows=[
 // Upper edge, toggle centre, flag, trim and lower crop limit.
 // Keep the entire bottom O and trip legends. Crop the fasteners at the sides.
 [35,84,99,101,131],[178,227,243,243,274],[321,363,383,382,413],
 [457,502,519,517,549],[594,641,660,660,690]
]

export function cartridge(b:Model,p:Vec,col:number,row:number,off:boolean,scale=1){
 b.at(p,0,()=>{
  const [a,c,key,light,adjust]=columns[col],[t,pivot,indicator,trip,crop]=rows[row]
  // Undo the square cache packing of the landscape face. Both fields
  // of the individual miniature adjusters are circular at this pitch.
  const k=scale,w=.251*k,h=w*9/16/(c-a)
  const x=(u:number)=>w*((u-a)/(c-a)-.5),y=(v:number)=>h*((t+crop)/2-v)
  const plate=.01625*k,front=plate-.00112
  b.box([0,0,front-.009*k],[.263*k,.204*k,.018*k],jacket,.005*k)
  const l=a+9,r=c-10
  b.face([x((l+r)/2),0,facing(front,plate)],x(r)-x(l),y(t)-y(crop),M.portion(bank,l/718,t/718,(r-l)/718,(crop-t)/718))
  for(const side of pair){
   b.box([0,side*.088*k,.016*k],[.242*k,.007*k,.004*k],gate,.001*k)
   // Moulded terminal shields, one inspection well per pole. Leave
   // the two fixing ears and the operator's travel clear of the caps.
   const center=side*.064*k
   b.box([0,center,.0195*k],[.234*k,.038*k,.007*k],jacket,0,15)
   for(const j of pair){
    b.face([j*.038*k,center,.023*k],.038*k,.038*k,jacket)
    b.face([j*.106*k,center,.023*k],.022*k,.038*k,jacket)
   }
   for(const pole of [-1,0,1]){
    const u=pole*.076*k
    b.punched([u,center,.023*k],1,1,.038*k,.0106*k,.007*k,jacket,gate,12)
    b.disc([u,center,.0161*k],Z,.01058*k,gate,12)
    b.disc([u,center,.01623*k],Z,.0073*k,rim,12)
    b.disc([u,center,.01635*k],Z,.004*k,gun,6)
   }
   for(const s of pair){
    const u=s*.122*k,v=side*.089*k
    b.cylinder([u,v,.015*k],[u,v,.018*k],.0051*k,rim,12)
    b.at([u,v,.0181*k],0,()=>{
     b.face(O,.0062*k,.0015*k,gun)
     b.face([0,0,.00004*k],.0015*k,.0062*k,gun)
    },0,.282*(row+1)+.589*col+side*.232+s*.713)
   }
  }
  b.box([x(key),y(pivot),.019*k],[.044*k,.079*k,.007*k],gate,.003*k)
  b.at([x(key),y(pivot)+(off?-.013:.013)*k,.028*k],0,()=>{
   b.box(O,[.042*k,.041*k,.028*k],jacket,.005*k)
   b.box([0,0,.014*k],[.044*k,.026*k,.015*k],worn,.003*k)
   for(const s of pair)b.box([0,.006*k*s,.022*k],[.041*k,.002*k,.002*k],rim,.00048*k)
  },off?-.38:.38)
  b.box([x(light),y(indicator),.017*k],[.013*k,.016*k,.005*k],M.abs,.0012*k)
  b.face([x(light),y(indicator),.0196*k],.009*k,.011*k,off?M.seal:flag)
  b.at([x(adjust),y(trip),.0165*k],0,()=>{
   b.cylinder([0,0,-.001*k],[0,0,.005*k],.012*k,gate,20)
   b.disc([0,0,.0051*k],Z,.0098*k,worn,20)
   b.face([0,0,.00524*k],.015*k,.0022*k,M.obsidian)
  },0,(row+col)%2?.811:.489)
 })
}

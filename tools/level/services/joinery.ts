/** Visitor transaction ledge, wash light, bent returns and staff side casework. */
import type {Model} from '../geometry.ts'
import {O,X} from '../frame.ts'
import * as M from '../material.ts'
import {pair,gun} from './hardware.ts'
import {form} from './formed.ts'
import {domeScrew} from '../wayplates.ts'

export const stone=M.surface('#f4f0eb',.287,.117,'intakeStone')
export const pewter=M.surface('#898d87',.326,.68,'swirls')
export const bronze=M.surface('#d6cebf',.41,.676,'brassPull')
export const ink=M.surface('#223538',.419,.241,'machineSatin')
export const walnut=M.tint(M.wood,'#a69a8d')
export const birch=M.tint(M.wood,'#ebdfca')
export const black=M.surface('#1b2123',.463,.117,'abs')
const seam=M.surface('#958b7e',.443,.027,'pebble')
const shadow=M.surface('#352d28',.697,.083,'charcoal')
const darkBronze=M.tint(bronze,'#ab9d84')
const milk=M.bright('#ffe5c7',1.64,'work')
const oak=[birch,M.tint(M.wood,'#e7d8c2'),M.tint(M.wood,'#d6cfc1'),M.tint(M.wood,'#e3d7c2'),M.tint(M.wood,'#e4decd')]

/** Two blanks with a filled butt joint under the stand. Top extends a few
 * tenths beyond the laminated lower edge. Both leaves turn at R218.5. */
function stonework(b:Model){
 b.bake(2.76,()=>{
  for(const end of pair){
   const x=end*1.494675
   form(b,[x,.941,-.031],[2.98765,.03,.724],stone,.2185,.00235,{end,steps:21})
   form(b,[x-.00016*end,.911,-.031],[2.98733,.0295,.72336],stone,.21818,.0011,{end,steps:21,seed:.29})
   form(b,[x-.00041*end,.925375,-.031],[2.98683,.0015,.72236],seam,.21768,.00032,{end,steps:21,facets:1})
  }
  b.box([0,.926,-.031],[.0017,.05945,.7223],seam,.00024)
 })
 form(b,[0,.889,-.031],[5.937,.015,.676],bronze,.1945,.0025,{steps:15})
 form(b,[0,.874,-.031],[5.912,.017,.649],shadow,.182,.002,{steps:15})
 b.solid([0,.902,-.031],[5.654,.117,.724])
 b.solid([0,.902,-.031],[5.921,.117,.613])
 b.solid([0,.902,-.031],[5.977,.117,.384])
}

function apron(b:Model){
 // A structural dark substrate is visible behind the open joints.
 form(b,[0,.477,.022],[5.742,.722,.4],shadow,.172,.004,{steps:13})
 form(b,[0,.064,.004],[5.674,.128,.384],M.darkSteel,.151,.004,{steps:13})
 form(b,[0,.132,.012],[5.707,.009,.399],M.lacquer,.161,.002,{steps:13})
 form(b,[0,.147,.028],[5.814,.021,.442],pewter,.196,.003,{steps:16})
 form(b,[0,.16,.029],[5.785,.007,.432],shadow,.187,.001,{steps:14})
 b.solid([0,.442,.015],[5.803,.884,.503])
 function batten(x:number,z:number,angle:number,id:number){
  const m=oak[Math.round(Math.abs(Math.sin(id*71.27))*493)%oak.length]
  b.at([x,.48,z],angle,()=>form(b,O,[.062,.636,.0535],m,.0115,.0022,
   {steps:4,facets:2,longitudinal:true,seed:id*.2531}))
 }
 for(let j=-32;j<=32;j++)batten(j*.084,.245,0,j+33)
 for(const side of pair){
  for(let j=1;j<=4;j++){
   const a=Math.PI*j/8
   batten(side*(2.688+.196*Math.sin(a)),.049+.196*Math.cos(a),side*a,side*81+j)
  }
  batten(side*2.884,-.03,side*Math.PI/2,side*91)
 }
 // The channel is routed into a dropped bronze fascia. Its outer edge
 // shields the diffuser from a standing eye, even through the batten gaps.
 form(b,[0,.839,.033],[5.883,.058,.493],darkBronze,.231,.004,{steps:16})
 form(b,[0,.859,.035],[5.913,.017,.514],bronze,.241,.003,{steps:16})
 form(b,[0,.808,.031],[5.901,.026,.517],bronze,.247,.0016,{steps:16})
 for(const side of pair){
  const x=side*1.377
  b.box([x,.7901,.275],[2.753,.0118,.0185],gun,.0012)
  b.box([x,.7841,.275],[2.751,.003,.012],milk,.001)
  for(const t of pair)b.box([x,.784,.275+t*.008],[2.753,.003,.0025],pewter,.00071)
  b.box([side*2.755,.79,.275],[.004,.014,.0185],black,.001)
 }
 b.box([0,.785,.288],[5.519,.026,.0055],bronze,.0013)
 b.box([0,.793,.2895],[5.519,.004,.0031],darkBronze,.0008)
 b.light([0,.774,.282],[0,-1,-.073],'#ffdda6',14.6,[5.49,.021],1.16,'work',X)
}

function returnPanel(b:Model,side:number){
 const x=side*2.884
 // Keep the passage behind the desk free. The kick and top cap wrap the
 // end of the lower worktop to hide the veneer end grain.
 form(b,[x,.489,-.558],[.0535,.734,.97],{...walnut,rough:.576},.009,.003,{longitudinal:true})
 form(b,[x,.061,-.55],[.058,.122,.998],M.patina,.009,.003)
 form(b,[x,.857,-.565],[.059,.031,.971],M.wood,.009,.003)
 form(b,[x,.831,-1.041],[.059,.069,.029],bronze,.009,.002)
 b.solid([x,.431,-.56],[.056,.862,.966])
 b.at([side*2.335,.415,-.985],Math.PI,()=>{
  b.box([0,-.014,-.429],[.734,.606,.851],gun,.012)
  b.box([0,-.358,-.429],[.655,.114,.765],M.abs,.005)
  for(const j of [-1,0,1]){
   const y=.188*j
   b.at([0,y,0],0,()=>form(b,O,[.718,.027,.181],walnut,.009,.0023,{seed:j*.21}),Math.PI/2)
   b.box([0,y+.034,.014],[.254,.047,.008],gun,.003)
   for(const s of pair){
    b.cylinder([.107*s,y+.045,.018],[.107*s,y+.045,.051],.007,pewter,16)
    b.cylinder([.107*s,y+.045,.018],[.107*s,y+.045,.021],.011,bronze,16)
   }
   form(b,[0,y+.045,.051],[.237,.014,.017],pewter,.008,.003,{steps:4})
  }
  b.cylinder([-.307,.229,.012],[-.307,.229,.021],.015,M.polished,24)
  b.cylinder([-.307,.229,.021],[-.307,.229,.022],.011,pewter,24)
  b.face([-.307,.229,.0224],.003,.015,M.obsidian)
  for(const s of pair)domeScrew(b,[s*.351,.271,.0136],.003,.91*s)
 })
}

export function joinery(b:Model){
 apron(b)
 stonework(b)
 form(b,[0,.74,-.597],[5.724,.064,.894],birch,.021,.006,{steps:7})
 b.solid([0,.379,-.635],[5.728,.757,.869])
 b.solid([0,1.164,0],[.644,.44,.426])
 for(const s of pair)returnPanel(b,s)
}

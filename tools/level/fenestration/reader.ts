/** A passive badge reader. Only the Plant disconnect takes digits. */
import type {GateID} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {mould,fixing} from './profiles.ts'
import {Z} from '../frame.ts'

const shell=M.surface('#373a3d',.414,.115,'abs')
const cushion=M.surface('#18191b',.773,.04,'rubberBoot')
const ridge=M.surface('#53585a',.389,.19,'keycap')
const lip=M.surface('#797c7f',.369,.618,'aluminum')
const film=M.photograph('readerPad','#ffffff',.523,.028)
const lens=M.surface('#717a7c',.311,.016,'frost')
const antennaFrame=M.surface('#292d2f',.452,.09,'abs')

/** Origin at the front of the jamb. All housings build from that datum. */
export function reader(b:Model,id:GateID,x:number,z:number){
 b.at([x,1.284,z],0,()=>{
  // A compressed backing gasket, cast carrier, slim snap joint and tapered
  // shroud enclose the wiring entry in the head of the extruded column.
  mould(b,0,0,[[0,.105,.183,.016],[.002,.105,.183,.016],[.003,.103,.181,.016]],cushion,cushion)
  mould(b,0,0,[[.003,.102,.180,.014],[.0055,.103,.181,.015],[.0125,.103,.181,.015],[.014,.101,.179,.014]],lip,M.darkSteel)
  mould(b,0,0,[[.014,.099,.177,.014],[.015,.100,.178,.014]],cushion,cushion)
  mould(b,0,0,[[.015,.101,.179,.014],[.018,.101,.179,.014],[.029,.098,.173,.014],
   [.034,.093,.168,.013],[.0365,.087,.162,.012],[.037,.081,.156,.011]],shell,shell,5)
  for(const i of [-1,1])for(const j of [-1,1]){
   fixing(b,[i*.032,j*.068,.037],.00274,i*1.34+j*.48,M.darkSteel)
  }
  // Continuous smoked insert, portrait badge and contactless antenna.
  mould(b,0,-.003,[[.037,.070,.121,.007],[.038,.069,.120,.006]],cushion,cushion)
  mould(b,0,-.003,[[.038,.067,.118,.006],[.039,.065,.116,.005]],ridge,antennaFrame)
  const print=M.surface('#bfcbce',.36,.15)
  mould(b,0,.014,[[.039,.043,.055,.003],[.040,.041,.053,.002]],print,print)
  b.disc([0,.023,.0411],Z,.0069,shell,24)
  b.box([0,.012,.041],[.023,.006,.002],shell,.0009)
  for(const y of [.003,-.002])b.box([0,y,.041],[.029,.0017,.002],shell)
  const icon=M.portion(film,.029,.796,.942,.178)
  mould(b,0,-.035,[[.039,.061,.025,.004],[.040,.059,.023,.003]],ridge,icon)
  // The working status light remains part of the existing access logic.
  mould(b,0,.0679,[[.037,.049,.0097,.0043],[.0376,.048,.0087,.00385]],M.lacquer,M.obsidian)
  mould(b,0,.0679,[[.0376,.044,.0059,.0027],[.0385,.042,.0047,.0022]],lens,M.bright('#43c596',1.27,'server'))
  b.act([0,.0679,.0385],{type:'reader',id},()=>{
   mould(b,0,.0679,[[.0385,.042,.0047,.0022],[.03864,.0418,.00464,.00218]],lens,M.bright('#df302c',1.49,'server'))
  })
  // Recessed apertures in the annunciator are separate from the glass.
  for(let i=0;i<7;i++)b.disc([(i-3)*.0033,-.0708,.037093],Z,.00083,M.obsidian,8)
 })
}

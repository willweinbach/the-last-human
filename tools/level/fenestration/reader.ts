/** The reader has a replaceable rubber keypad and a separate antenna
 * window. The 40K-sized electronic unit is carried by a deeper shoe. */
import type {GateID} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {drawnCap,mould,fixing} from './profiles.ts'
import {Z} from '../frame.ts'

const shell=M.surface('#373a3d',.414,.115,'abs')
const cushion=M.surface('#18191b',.773,.04,'rubberBoot')
const ridge=M.surface('#53585a',.389,.19,'keycap')
const lip=M.surface('#797c7f',.369,.618,'aluminum')
const film=M.photograph('readerPad','#ffffff',.523,.028)
const pads=M.surface('#36383b',.586,.012,'pushBoot')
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
  // Individual islands use the actual glyph centres from the 2160 x 3840
  // insert. Only the tops use a cropped print, so no key repeats on an edge.
  mould(b,0,-.003,[[.037,.070,.121,.007],[.038,.069,.120,.006]],cushion,cushion)
  const u=[.1775,.5003,.821],v=[.110,.304,.494,.678]
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
   const cx=(i-1)*.02148,cy=.04375-j*.0218
   const cap=M.portion(film,u[i]-.1295,v[j]-.0715,.259,.143)
   mould(b,cx,cy,[[.038,.0204,.0206,.00452],[.0394,.0203,.0205,.00454],
    [.0411,.01965,.01985,.00432],[.0419,.0189,.019,.0041],[.0423,.01716,.01729,.00368]],pads,cap,3)
   if(i===1&&j===1)drawnCap(b,[cx+.0056,cy-.0049,.04225],Z,
    [[0,.00118],[.00042,.00112],[.00069,.00076],[.00077,.00036]],pads,12)
  }
  const icon=M.portion(film,.029,.796,.942,.178)
  // A recessed antenna cover sits inside the moulded lip. It does not
  // travel with the raised keys above it.
  mould(b,0,-.0468,[[.038,.0643,.0268,.004],[.039,.0641,.0266,.0039],
   [.0392,.0621,.0246,.0033]],antennaFrame)
  mould(b,0,-.0468,[[.0392,.0621,.0246,.0033],[.03855,.0609,.0234,.0031]],ridge,icon)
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

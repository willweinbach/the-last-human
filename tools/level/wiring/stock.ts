/** Stock common to the patch field, drop cables and adjacent equipment. */
import * as M from '../material.ts'
import {TAU} from '../frame.ts'
import {U,bottom as datum} from '../chassis/hardware.ts'
export {U,datum}
export const cable=(s:string)=>M.surface(s,.493,.012,'lead')
export const cords=['#235992','#1c3b65','#3778b7','#ce9c24','#33333a','#1c1b1d','#b5b8b4','#9f302c','#238c85','#d6923b','#74628b'].map(cable)
// Complete whole wraps in UV space. This keeps the extrusion grains
// parallel to the lead under bends and hides the cylindrical seam.
export const jacketFilm=(color:number,r:number)=>M.surface(cords[color].color,.437,.019,'cordFilm',Math.max(1,Math.round(TAU*r/.022))/(TAU*r))
export const pile=M.surface('#434448',.816,.024,'tapePile')
export const jacket=cords.map(m=>M.surface(m.color,.471,.016,'abs',26))
export const flex=cords.map(m=>M.surface(m.color,.612,.013,'rubberBoot',36))
export const hatch=M.surface('#303237',.45,.43,'iron')
export const plate=M.surface('#36383b',.47,.45,'machineSatin')
export const brush=M.surface('#34363a',.79,.011,'brushFilament')
export const clamp=M.surface('#2b2b30',.475,.026,'grip',19)
export const sheath=M.surface('#242528',.54,.013,'rubberBoot',33)
export const lens=M.surface('#a3b3ba',.204,.18,'plexi',33)
export const optic=[M.surface('#135ea1',.423,.012,'abs'),M.surface('#268782',.462,.022,'abs')]
export const busy=M.bright('#80fdb6',2.87,'blink'),slow=M.bright('#f7ad53',2.2,'chase')
export const bank=11*U, manager=.2666
export type Rand=()=>number

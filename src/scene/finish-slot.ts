import {finish} from '../../shared/finish.ts'
import {scans} from '../../shared/library.ts'

/** Store the roughness conversion in the unused fractional part of a
 * texture array address. The vertex stage separates it before sampling.
 * The packed map's blue byte is 128 − 80 × variation × z. Match the
 * 2.58σ endpoints of Cinema/src/finish.py on every secondary material. */
export function finishSlot(id:number,slot:number){
 const variation=scans[finish(id).image][2]
 const gain=255/(2.58*80*variation)
 if(!(gain>0&&gain<32))throw Error('Finish gain out of range for surface '+id)
 return slot+gain/64
}

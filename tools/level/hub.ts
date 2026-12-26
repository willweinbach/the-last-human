import type {Model} from './geometry.ts'
import {station} from './instrument.ts'
import {housing} from './interlock/housing.ts'
import {console as desk} from './interlock/operator.ts'
import {voteCells} from './interlock/votes.ts'
import {magazines} from './interlock/media.ts'

export function hub(b:Model){
 for(const id of ['tape','vote'] as const)station(b,id,()=>{
  housing(b,id==='vote')
  desk(b,id)
  if(id==='vote')voteCells(b)
  else magazines(b)
 })
}

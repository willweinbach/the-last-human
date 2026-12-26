import {intake} from './intake.ts'
import type {Model} from '../geometry.ts'
import {plant} from './plant.ts'

export function services(b:Model){
 plant(b)
 intake(b)
}

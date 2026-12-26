import type {Model} from '../geometry.ts'
import {recording,order} from './records.ts'
import {dispatch,routes} from './dispatch.ts'
import {staffRig,operationsRig} from './rig.ts'

import {office,operations} from './rooms.ts'
import {officeIsland,dispatchFloor} from './operators.ts'

export function humans(b:Model){
 staffRig(b)
 recording(b)
 order(b)
 officeIsland(b)
 office(b)
 operationsRig(b)
 dispatch(b)
 routes(b)
 dispatchFloor(b)
 operations(b)
}

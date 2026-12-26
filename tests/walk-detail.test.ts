import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {Walking,still,RADIUS} from '../shared/walk.ts'
import {Wayfinding,pathLength} from '../shared/paths.ts'
import type {Solid} from '../shared/level.ts'

function aisle(gap:number){
 const solids:Solid[]=[]
 for(const side of [-1,1]){
  // Keep the aisle centre on the waypoint grid.
  const shell={x:-.075+side*.55,z:-1,angle:0,hw:.2,hd:1.65,low:0,high:1.1}
  solids.push(shell)
  solids.push({...shell,x:-.075+side*(gap/2+.08),hw:.08,low:.72,high:.85,kind:'trim'})
 }
 return new Walking(solids)
}

test('A planner can omit extra padding around pulls without reducing the physical player radius',()=>{
 const w=aisle(.48)
 assert(w.clear(-.075,-1))
 assert(!w.clear(-.075,-1,RADIUS+.058))
 assert(w.clear(-.075,-1,RADIUS+.058,undefined,RADIUS))
 const path=new Wayfinding(w).plan([-.075,1.4],[-.075,-3.4])
 assert(path.length>1&&pathLength(path)<5.2)
 w.set(-.075,1.4)
 for(let j=0;j<90;j++)w.step(1/60,{...still,forward:1,run:true},{})
 assert(w.z< -3.4)
})

test('Trim still stops a walker when the gap is narrower than the capsule',()=>{
 const w=aisle(.472)
 assert(!w.clear(-.075,-1,RADIUS+.058,undefined,RADIUS))
 w.set(-.075,1.4)
 for(let j=0;j<90;j++)w.step(1/60,{...still,forward:1,run:true},{})
 assert(w.z>.65&&w.clear(w.x,w.z,RADIUS-2e-6))
})

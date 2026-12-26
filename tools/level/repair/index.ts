/** The crew stopped after extracting fan two. The machine, removed part,
 * hardware and service slip all refer to that same interrupted operation. */
import type {Model} from '../geometry.ts'
import {bench} from './stock.ts'
import {trolley} from './trolley.ts'
import {server,cover} from './server.ts'
import {kit} from './kit.ts'
import {tools} from './tools.ts'
import {lifted} from './blower.ts'

export function repair(b:Model){
 b.room='spine'
 b.part('North / cold repair',()=>b.piece('repair/B21',()=>{
  b.at([1.10,0,8.9],-Math.PI/2+.026,()=>{
   // The brake pedals and hanging ear defenders protrude. Keep those
   // contacts local so the operator can get close to the bench itself.
   b.solid([0,.598,0],[.88,.854,.532])
   b.solid([-.0035,.086,.013],[.966,.172,.596])
   b.solid([.24,.751,.302],[.178,.274,.101])
   b.solid([.383,1.097,-.126],[.100,.153,.076])
   trolley(b)
   cover(b)
   kit(b)
   b.at([0,bench,0],0,()=>{
    server(b)
    lifted(b)
    tools(b)
   })
  })
 }))
}

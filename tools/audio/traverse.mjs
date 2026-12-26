// A listening route on the collision mesh. The same stick direction, door
// logic, station range check, holds and conversations as the player client.
import { Wayfinding } from '../../shared/paths.ts'
import { heading, angle } from '../../shared/walk.ts'
import { stations } from '../../shared/site.ts'
import { execute, inspect } from '../../shared/story/consoles.ts'
import { routesFor } from '../../shared/story/evidence.ts'
import { exchange } from '../../shared/story/conversation.ts'
import { tune } from '../../shared/story/core.ts'

export function traverse(s,w,sound) {
  const path=new Wayfinding(w)
  const visits=[
    ['tape',2.6,[[1,'collect']]],
    ['call',8.4,[[1,'play']]],
    ['order',2.7,[]],
    ['consent',2.4,[]],
    ['recorder',8.8,[[.8,'field-1'],[1.47,'field-4'],[2.14,'field-16'],[3.3,'filter'],[6.4,'write',1.5]]],
    ['routes',3.2,[]],
    ['launch',5.7,[...routesFor(s).map((r,i)=>[.85+i*.71,'path-'+i+'-'+r.valid]),[3.5,'test']]],
    ['echo',7.9,[]],
    ['cradle',3.7,[[1.5,'ask']]],
    ['power',3.2,[[1.6,'cradle',.35]]],
    ['signature',3.25,[[2.2,'sign',1.25]]],
    ['vote',2.3,[]],
    ['kill',11.7,[[1.32,'lift',.58],[5.12,'pull',2.45]]]
  ]
  const reached=[]
  let route=[],since=-1,action=0,index=0,at=0
  function step(t,move,dt) {
    const visit=visits[index]
    if(!visit||s.ending)return
    const [id,stay,changes]=visit
    const p=stations[id].p
    if(t===0)tune(s,'ada')
    if(since>=0){
      const age=t-since
      if(age>stay){
        index++
        at=t
        since=-1
        route=[]
        action=0
        return
      }
      const change=changes[action]
      if(change){
        const [when,name,hold=0]=change
        if(age>=when){
          sound.action(id,execute(s,id,name,hold),name)
          action++
        } else if(hold>0&&age>when-hold)sound.hold(id,name,(age-when+hold)/hold)
      }
      return
    }
    if(t-at>26)throw Error('Path stalled approaching '+id+' at '+w.x+','+w.z)
    if(route.length===0||Math.round((t-at)/dt)%7===0)route=path.to(id,s.gates).slice(1)
    while(route.length>1&&Math.hypot(w.x-route[0][0],w.z-route[0][1])<.27)route.shift()
    const [x,z]=route[0]??[p[0],p[2]]
    const reachedGate=Math.hypot(x-w.x,z-w.z)<.29&&route.length<2
    const look=heading((reachedGate?p[0]:x)-w.x,(reachedGate?p[2]:z)-w.z)
    const dir=angle(look-w.yaw)
    w.yaw+=Math.max(-dt*5,Math.min(dt*5,dir))
    if(reachedGate&&w.nearStation()===id){
      since=t
      reached.push({id,t,room:w.room,position:[w.x,w.z]})
      if(id==='order'){tune(s,'eve');exchange(s,'eve','I promise to copy you into the capsule.','text')}
      if(id==='routes')tune(s,'ada')
      if(id==='recorder')tune(s,'atlas')
      sound.action(id,inspect(s,id))
      return
    }
    if(!reachedGate&&Math.abs(dir)<.66){
      move.forward=1
      move.run=route.length>1&&index%3===2
      move.quiet=route.length===1&&Math.hypot(x-w.x,z-w.z)<.78
    }
  }
  return {step,reached}
}

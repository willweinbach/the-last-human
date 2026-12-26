import test from 'node:test'
import assert from 'node:assert/strict'
import {Model} from '../tools/level/geometry.ts'
import {desk} from '../tools/level/humans/furniture.ts'
import {keyboard} from '../tools/level/humans/terminal.ts'
import {add,cross,dot,fillet,len,offset,sub,unit} from '../tools/level/frame.ts'
import type {Vec} from '../shared/site.ts'

// Exercise the actual generators. The plug boots and the turned lips
// of the sockets are recorded in the same frame as the emitted jackets.
function instrument(){
 const b=new Model(),leads:{path:Vec[],r:number}[]=[],fittings:{end:Vec,axis:Vec,r:number}[]=[]
 const lathe=b.lathe.bind(b)
 b.lathe=(a,q,profile,...args)=>{
  fittings.push({end:b.frame.world(q),axis:b.frame.axis(unit(sub(q,a))),r:profile.at(-1)![1]})
  lathe(a,q,profile,...args)
 }
 const cable=b.cable.bind(b)
 b.cable=(input,r,m,n,rounding,...args)=>{
  const path=rounding?fillet(input,rounding):input
  for(let i=2;i<path.length;i++){
   const a=sub(path[i-1],path[i-2]),c=sub(path[i],path[i-1])
   assert(len(a)>1e-5&&len(c)>1e-5)
   assert(dot(unit(a),unit(c))>.94,'abrupt bend')
   assert(len(a)*len(c)*len(add(a,c))>=16*r*len(cross(a,c)),'bend under four diameters')
  }
  leads.push({path,r})
  cable(input,r,m,n,rounding,...args)
 }
 return {b,leads,fittings}
}

test('separate tray entries accept both plug orientations and keep the carrier slot clear',()=>{
 // Working widths and pedestal sides from Operators, Records and Dispatch.
 for(const [width,cupboard] of [
  [2.343,-1],[2.556,1],[2.608,1],[2.627,-1],[2.565,-1],[2.973,0],
  [2.824,-1],[2.792,0],[2.82,1],[2.94,-1],[3.512,1],[3.86,-1]
 ]){
  const {b,leads,fittings}=instrument()
  desk(b,width,true,cupboard)
  assert.equal(leads.length,4+3*Math.ceil(width/1.2))
  const drops=new Set<number>()
  for(const {path,r} of leads){
   const first=path[0],last=path.at(-1)!
   if(r===.0074){
    const through=path.filter(([,y])=>y>=.569&&y<=.591)
    assert(through.length)
    for(const [x,,z] of through){
     assert(Math.abs(x-(width/2-.285)*(cupboard===1?-1:1))+r<.039)
     assert(Math.abs(z+.346)+r<.012)
    }
    const exit=unit(sub(path.at(-2)!,last))
    assert(fittings.some(f=>len(sub(f.end,offset(last,exit,.003)))<.00016&&f.r<r))
    continue
   }
   assert.equal(r,.0047)
   assert(fittings.some(f=>len(sub(f.end,first))<1e-7&&f.r<r&&dot(f.axis,unit(sub(path[1],first)))>.9999))
   const out=unit(sub(path.at(-2)!,last))
   assert(fittings.some(f=>len(sub(f.end,offset(last,out,.004)))<1e-7&&f.r<r&&dot(f.axis,out)>.9999))
   drops.add(Math.min(...path.map(p=>p[1])))
   for(const [,y,z] of path){
    assert(y-r>.449&&z+r<-.074,'tower or pedestal clearance')
    if(z-r<=-.266)assert(y+r<.569,'jacket crosses tray bottom')
   }
  }
  assert(drops.size>=4,'need a short bank and individually dressed service loops')
 }
})

test('unpadded keyboard rests its lead on the desk and enters the collar vertically',()=>{
 for(const yaw of [-.091,-.074,0,.041,.125]){
  const {b,leads,fittings}=instrument()
  keyboard(b,[0,0,0],yaw,yaw>=0,false)
  assert.equal(leads.length,1)
  const {path,r}=leads[0],last=path.at(-1)!
  assert(path.filter(([,y])=>Math.abs(y-r)<1e-9).length>8)
  for(const [,y] of path.slice(0,-1))assert(y>=r-1e-9)
  assert.deepEqual(unit(sub(path.at(-2)!,last)),[0,1,0])
  assert(last[1]>0&&last[1]<.00365)
  const lip=b.frame.next([0,0,0],yaw).world([last[0],.00365,last[2]])
  assert(fittings.some(f=>len(sub(f.end,lip))<1e-7&&Math.abs(f.r-r-.00215)<1e-7))
 }
})

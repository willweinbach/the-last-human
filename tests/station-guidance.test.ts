import test from 'node:test'
import assert from 'node:assert/strict'
import {stationNames,stations,approach} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {HEIGHT, Walking} from '../shared/walk.ts'
import {aimTilt, inReach, nearbyStation} from '../src/play/aim.ts'
import {trail} from '../src/play/view.ts'

test('level gaze or a single pitch correction acquires every station',()=>{
 const s=newIncident(41)
 assert.equal(stationNames.length,13)
 const turned=new Set()
 for(const id of stationNames)for(const touch of [false,true]){
  const w=new Walking([])
  const {p}=stations[id]
  for(const d of [1.2,.52,.29]){
   const [x,z]=approach(id,d)
   const yaw=Math.atan2(p[0]-x,z-p[2])
   const pitch=Math.atan2(p[1]-HEIGHT,d)
   for(const start of [0,.7,-1.3]){
    w.set(x,z,yaw,start)
    if(inReach(s,w,touch)===id)continue
    const tilt=aimTilt(s,w,touch)
    assert.equal(tilt,pitch>start?'up':'down',id+' · '+d+' '+start)
    assert.equal(w.pitch,start)
    w.look(0,pitch-start)
    assert.equal(inReach(s,w,touch),id)
    turned.add(id)
   }
   w.set(x,z,yaw+Math.PI,0)
   const opposite=inReach(s,w,touch)
   if(opposite)assert.notEqual(opposite,id)
   else assert(!aimTilt(s,w,touch),id)
   assert.equal(nearbyStation(s,w),id)
  }
 }
 assert.equal(turned.size,13)
})

test('pitch hints respect consumed inventory, the front face and occlusion',()=>{
 const s=newIncident(41),w=new Walking([])
 for(const id of stationNames){
  const {p}=stations[id]
  const [x,z]=approach(id,.4)
  const yaw=Math.atan2(p[0]-x,z-p[2])
  w.set(x,z,yaw,.98)
  w.occluded=()=>true
  assert(!aimTilt(s,w,false))
  assert(!nearbyStation(s,w))
  w.occluded=()=>false
  if(id==='tape'){
   s.tape='held'
   assert(!aimTilt(s,w,false))
   assert(!nearbyStation(s,w))
  }
  const [a,b]=approach(id,-.52)
  w.set(a,b,yaw+Math.PI,.98)
  assert(!aimTilt(s,w,false))
 }
})

test('log summaries render the name once and keep first person speech intact',()=>{
 const html=trail([{type:'stance',from:'ada',at:81,text:'Ada sees the risk.'},
  {type:'call',from:'eve',at:86,text:'I can hear Ada.'}])
 assert.equal(html.replace(/<[^>]+>/g,''),'08:39Ada sees the risk.08:34Eve I can hear Ada.')
})

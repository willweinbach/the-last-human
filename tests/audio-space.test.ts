import test from 'node:test'
import assert from 'node:assert/strict'
import { gates, gateNames, locations, rooms, stations, stationNames } from '../shared/site.ts'
import { cartBounds } from '../tools/audio/fixture.ts'
import { Hardware, intakes, Trolley } from '../src/audio/contacts.ts'
import { Walking, still } from '../shared/walk.ts'
import { arrival, between, finishes, place, station, windowSpot } from '../src/audio/space.ts'

test('Listener yaw maps east to right facing north and left facing south',()=>{
  const w=new Walking([])
  w.set(0,0)
  const origin={x:2,z:0}
  const east=place(w,origin)
  assert.ok(east.pan>.8)
  w.yaw=Math.PI
  assert.ok(place(w,origin).pan<-.8)
  w.yaw=Math.PI/2
  assert.ok(Math.abs(place(w,origin).pan)<.00001)
  const front=place(w,origin)
  w.yaw=-Math.PI/2
  const behind=place(w,origin)
  assert.ok(behind.hz<front.hz*.48&&behind.level<front.level)
})

test('Every physical gate transmits more sound and detail as the opening grows',()=>{
  const w=new Walking([])
  for(const id of gateNames){
    const g=gates[id],dx=g.axis==='x'?1:0,dz=g.axis==='z'?1:0
    assert.equal(between(g.low,g.high),id)
    assert.equal(between(g.high,g.low),id)
    w.set(g.x-dx,g.z-dz)
    const source={x:g.x+dx,z:g.z+dz,room:g.high}
    let level=0,hz=0
    for(const aperture of [0,.2,.5,.8,1]){
      w.doors[id].open=aperture
      const field=place(w,source)
      assert.ok(field.hz>hz&&field.level>level,id)
      level=field.level;hz=field.hz
    }
    assert.ok(level>.68)
  }
})

test('Station sources track site positions and produce finite results at zero distance',()=>{
  const w=new Walking([])
  for(const id of stationNames){
    const spot=station(id)
    assert.equal(spot.room,stations[id].room)
    w.set(spot.x,spot.z)
    for(const yaw of [0,-1,Math.PI,66]){
      w.yaw=yaw
      const v=place(w,spot)
      assert.equal(Math.abs(v.pan),0)
      assert.equal(v.level,1)
      assert.ok(Number.isFinite(v.hz))
    }
  }
})

test('Room materials, airborne loss, obstruction and glass coverage',()=>{
  const w=new Walking([])
  for(const id of locations){
    const [x,z,X,Z]=rooms[id].bounds
    w.set((x+X)/2,(z+Z)/2)
    const close=place(w,{x:w.x,z:w.z-1})
    const distant=place(w,{x:w.x,z:w.z-8})
    const blocked=place(w,{x:w.x,z:w.z-8},true)
    assert.ok(close.level>distant.level&&distant.level>blocked.level)
    assert.ok(close.hz>distant.hz&&distant.hz>blocked.hz)
    assert.equal(!!windowSpot(id),['ops','lobby','staff','plant'].includes(id))
    assert.ok(finishes[id].wet>0)
  }
})


test('Interaural offset has correct direction, centre and physical range',()=>{
  assert.equal(arrival(0),0)
  for(let p=.01;p<=1;p+=.01){
    const lag=arrival(p)
    assert.equal(lag,-arrival(-p))
    assert.ok(lag>0&&lag<=.00066)
  }
  assert.ok(arrival(.92)>.00061)
})


test('Fan banks across the service aisle stay separate and follow their actual signed rates',()=>{
  // Match the two facing arrays' drive setpoints and signed angular units.
  const rpm=[1041.5,1050.5]
  const fans=[5.065,8.115].flatMap((z,row)=>[1.906,2.223,2.54].map((x,i)=>({
    room:'spine' as const,p:[x,.346,z] as [number,number,number],rest:0,
    spec:{type:'fan' as const,id:'intake-'+row+'-'+i,rate:(row?-1:1)*(rpm[row]+i*1.2)*Math.PI/30,axis:'z' as const}
  })))
  const rows=intakes(fans)
  assert.equal(rows.length,2)
  for(const {pos} of rows)assert.ok(Math.abs(pos.x-2.223)<.00001)
  for(const [i,row] of rows.entries())assert.ok(Math.abs(row.pitch*107-(rpm[i]+1.2)*7/60)<.001)
  assert.ok(rows[1].pitch>rows[0].pitch)
  assert.ok(rows[1].pos.z-rows[0].pos.z>3)
})

test('Braked repair trolley hardware moves only on a physical impact',()=>{
  for(const hz of [10,15,30,60,120]){
    const w=new Walking(cartBounds()),trolley=new Trolley()
    const move=(forward:number,seconds:number)=>{
      let impacts=0
      for(let i=0;i<seconds*hz;i++){
        w.step(1/hz,{...still,forward},{})
        const hit=trolley.contact(w)
        if(hit){
          impacts++
          assert.equal(hit.at.y,.892)
          assert.ok(Math.hypot(hit.at.x-1.05,hit.at.z-9.1)<.012)
        }
      }
      return impacts
    }
    w.set(0,11,0)
    assert.equal(move(1,2),0)
    w.set(-.75,8.9,Math.PI/2)
    assert.equal(move(1,2),1)
    assert.equal(move(1,1),0)
    assert.equal(move(-1,.5),0)
    assert.equal(move(1,1),1)
    w.set(2.7,9.15,-Math.PI/2)
    assert.equal(move(1,1),1)
    w.set(-.75,9.15,Math.PI/2)
    assert.equal(move(1,1),1)
  }
})


test('A panel contact is located on its physical actor, with distinct central and remote relays',()=>{
  const hardware=new Hardware()
  assert.deepEqual(hardware.at('signature','paper'),station('signature'))
  hardware.install([
    {spec:{type:'station',id:'signature',part:'paper'},room:'lobby',p:[.487,1.024,18.922],rest:0},
    {spec:{type:'station',id:'kill',part:'lever'},room:'plant',p:[19.904,1.317,6.6],rest:0},
    {spec:{type:'station',id:'kill',part:'lever'},room:'plant',p:[19.906,1.633,7.249],rest:0},
    {spec:{type:'uplink',id:'ada'},room:'ops',p:[.59305,1.28,-19.20069],rest:0},
    {spec:{type:'uplink',id:'ada'},room:'spine',p:[1.532,.91,1.746],rest:0},
    {spec:{type:'uplink',id:'eve'},room:'spine',p:[1.532,.91,2.454],rest:0}
  ])
  assert.equal(hardware.at('signature','paper').x,.487)
  assert.equal(hardware.at('kill','lever').z,6.6)
  assert.equal(hardware.relay('ada','launch').room,'ops')
  assert.equal(hardware.relay('ada','vote',true).z,1.746)
  assert.equal(hardware.relay('eve','vote',true).z,2.454)
  hardware.install([])
  assert.deepEqual(hardware.at('signature','paper'),station('signature'))
})

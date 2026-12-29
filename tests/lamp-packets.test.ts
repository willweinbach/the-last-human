import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packets} from '../src/scene/lamp-packets.ts'
import {across,lampSide} from '../shared/fixture-depth.ts'

type Cell=[number,number,number]
const center:Cell=[46,2,52] // [0, .5] m along each axis
function fixture(){
 const keys=new Uint16Array(24*4*25*12).fill(65535)
 const light=new Float32Array(512*8),axes=new Float32Array(512*8)
 function down(id:number,y=1,r=10,x=.25,z=.25){
  light.set([x,y,z,r],8*id)
  axes.set([1,0,0,.1,0,0,1,.25],8*id)
 }
 function assign([x,y,z]:Cell,ids:number[]){
  keys.set(ids,12*((x>>2)+24*((y>>2)+4*(z>>2))))
 }
 function read(diffuseOnly?:Uint8Array,depth?:Uint16Array){
  const {width,height,data}=packets(keys,light,axes,diffuseOnly,depth)
  assert.equal(width,96)
  assert.equal(height,1600)
  return ([x,y,z]:Cell,limit=3)=>{
   const p=4*(x+width*(y+16*z))
   const lanes=data.slice(p,p+4)
   const n=lanes[limit===1?1:limit===2?2:0]>>>27
   const result:number[]=[]
   for(let j=0;j<n;j++){
    if(j&&j%4===0)for(let k=0;k<4;k++)lanes[k]>>>=9
    result.push(lanes[j%4]&511)
   }
   return result
  }
 }
 return {down,assign,read}
}
test('lamp packet carries all twelve nine-bit IDs, including zero and 511',()=>{
 const bank=fixture()
 const ids=[1,0,511,259,510,253,320,98,301,474,31,456]
 ids.forEach(i=>bank.down(i))
 bank.assign(center,ids)
 const read=bank.read()
 for(const n of [1,2,3])assert.deepEqual(read(center,n),ids.slice(0,n*4))
 assert.deepEqual(read([0,0,0]),[])
})
test('a rejected light does not promote a later fixture above its original quality limit',()=>{
 const bank=fixture()
 const ids=[9,10,11,12,13,14,15,16,17,18,19,20]
 // A plane below the cell and a light whose radius stops short both fail.
 for(const id of ids)bank.down(id)
 bank.down(9,-.003)
 bank.down(11,1,.497)
 bank.down(16,-.02)
 bank.down(19,12)
 // Candidates within two millimetres of either boundary must survive.
 bank.down(10,-.001)
 bank.down(12,1,.499)
 bank.assign(center,ids)
 const read=bank.read()
 assert.deepEqual(read(center,1),[10,12])
 assert.deepEqual(read(center,2),[10,12,13,14,15])
 assert.deepEqual(read(center,3),[10,12,13,14,15,17,18,20])
})
test('each outer face retains the complete list for geometry outside the lookup field',()=>{
 const bank=fixture()
 bank.down(390,100,.01)
 const faces:Cell[]=[[0,2,52],[95,2,52],[46,0,52],[46,15,52],[46,2,0],[46,2,99]]
 for(const p of faces)bank.assign(p,[390])
 const read=bank.read()
 for(const p of faces)assert.deepEqual(read(p),[390])
 assert.deepEqual(read(center),[])
})

test('window cards stay out of reflections without promoting a lower-ranked light',()=>{
 const bank=fixture()
 const ids=[5,7,8,22,26,28,47,48,310,402,0,511]
 for(const id of ids)bank.down(id)
 bank.assign(center,ids)
 const cards=new Uint8Array(512)
 for(const i of [0,2,5,9,11])cards[ids[i]]=1
 const read=bank.read(cards)
 for(const n of [1,2,3])assert.deepEqual(read(center,n),ids.slice(0,n*4).filter(id=>!cards[id]))
})

test('static shadow depth culls fully occluded interior voxels without promoting lower-ranked lights',()=>{
 const bank=fixture()
 const ids=[0,1,2,3,4,5]
 for(const id of ids)bank.down(id,3.5,10,1.5,1.5)
 bank.assign(center,ids)
 const edge:Cell=[0,2,52]
 bank.assign(edge,[0,1])
 // Depth texture covers lamps 0..5 on the first row of tiles.
 const rowW=across*lampSide
 const depth=new Uint16Array(rowW*lampSide).fill(65535)
 // Occlude lamp 1 and lamp 4 with a shallow wall at ~0.5 m (500/65535 * 10m = 0.076m).
 for(const blocked of [1,4]){
  const x0=blocked*lampSide
  for(let y=0;y<lampSide;y++)depth.fill(500,y*rowW+x0,y*rowW+x0+lampSide)
 }
 const read=bank.read(undefined,depth)
 // Quality limit 1 only inspected indices 0..3; lamp 4/5 must not be promoted into limit 1.
 assert.deepEqual(read(center,1),[0,2,3])
 assert.deepEqual(read(center,2),[0,2,3,5])
 assert.deepEqual(read(center,3),[0,2,3,5])
 // Edge cells stay unculled for exterior geometry.
 assert.deepEqual(read(edge,3),[0,1])
})


test('keep a lamp when the nearest face or edge is lit even though its corners lie in shadow',()=>{
 const bank=fixture()
 bank.down(0,1)
 bank.down(1,1,10,1,.25)
 bank.assign(center,[0,1])
 // At (.25, .499, .25), lamp zero has reference depth .04945.
 // The eight corners instead suggest that depth .052 blocks it.
 const depth=new Uint16Array(across*lampSide*lampSide).fill(Math.round(.052*65535))
 for(let y=0;y<lampSide;y++)depth.fill(Math.round(.073*65535),y*across*lampSide+lampSide,y*across*lampSide+2*lampSide)
 assert.deepEqual(bank.read(undefined,depth)(center),[0,1])
})

test('missing shadow data cannot remove a fixture',()=>{
 const bank=fixture()
 bank.down(0,3.5,10,1.5,1.5)
 bank.assign(center,[0])
 assert.deepEqual(bank.read(undefined,new Uint16Array(lampSide*lampSide))(center),[0])
})

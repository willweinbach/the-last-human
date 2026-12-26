import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {sheets,type LevelIndex,type Light,STRIDE,ATTR} from '../shared/level.ts'
import {PRINT,plates} from '../shared/plates.ts'
import {encodedBus,sheetID} from '../shared/surface-id.ts'
import type {Vec} from '../shared/site.ts'
import {fixtureCorners} from '../tools/light/interiors.ts'
import {applyReceivers,residualDiffuse,stageReceivers} from '../tools/light/receiver.ts'

function scene(t:TestContext,n:number){
 const root=mkdtempSync(join(tmpdir(),'kestrel-light-'))+'/'
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 const d:LevelIndex={stride:STRIDE,nVerts:n,version:5,manifest:'',schema:'',prints:'',lightWidth:64,lightHeight:64,
  pitch:1,nIndices:0,atlasDim:0,labelDim:0,pages:0,actors:[],solids:[],lamps:[],
  batches:[{room:'staff',first:0,count:0,start:0,vertices:n,fade:0,mode:'surface',bounds:[[-1,-1,-1],[1,2,1]]}]}
 const buffer=Buffer.alloc(STRIDE*n)
 function vertex(i:number,p:Vec,id:number,N:Vec=[0,0,127],emission=0){
  const k=i*STRIDE
  for(let j=0;j<3;j++){
   buffer.writeFloatLE(p[j],k+4*j)
   buffer.writeInt8(N[j],k+ATTR.normal+j)
   buffer[k+ATTR.color+j]=255
  }
  buffer[k+ATTR.layer]=id&255
  buffer[k+ATTR.properties+1]=emission
  buffer[k+ATTR.properties+2]=encodedBus(id,0)
 }
 function save(tris:number[]){
  d.nIndices=tris.length;d.batches[0].count=tris.length
  writeFileSync(root+'indices.bin',new Uint32Array(tris))
  writeFileSync(root+'vertices.bin',buffer)
 }
 return {root,vertex,d,buffer,save}
}

test('an inward ceramic lining returns light from the measured bulb only',t=>{
 const {d,vertex,save,root}=scene(t,7)
 const lamp:Light={room:'staff',p:[0,1,0],u:[1,0,0],n:[0,-1,0],color:[1,1,1],watts:4,size:[.134,.134],range:1.89,circuit:'work'}
 d.lamps.push(lamp)
 const frosted=sheetID(sheets.indexOf('frost')),china=sheetID(sheets.indexOf('pearlCeramic'))
 vertex(0,[0,1.018,0],frosted,[0,-127,0],140)
 vertex(1,[.044,1.074,0],frosted,[127,0,0],140)
 vertex(2,[0,1.13,0],frosted,[0,127,0],140)
 vertex(3,[.098,1.034,0],china,[-127,0,0])
 vertex(4,[.099,1.034,0],china,[127,0,0])
 vertex(5,[.032,1.141,0],china,[-127,0,0])
 vertex(6,[.185,1.034,0],china,[-127,0,0])
 save([])
 const raw=new Uint8Array(7*4).fill(80)
 assert.deepEqual(fixtureCorners(root,d,raw),{pages:0,liners:1})
 for(let i=0;i<raw.length;i++)if(i>=12&&i<15)assert(raw[i]>140&&raw[i]<190)
 else assert.equal(raw[i],80)
})

test('one buried edge sample may be replaced, but a continuous shadow stays',t=>{
 const {root,d,save,vertex}=scene(t,5)
 const points:Vec[]=[[0,0,0],[-.05,0,0],[-.05,-.05,0],[0,-.05,0],[.05,0,0]]
 for(const [i,p] of points.entries())vertex(i,p,PRINT+plates.indexOf('juneArt'))
 save([0,1,2,0,2,3,0,3,4])
 const a=new Uint8Array([9,9,9,26, 110,100,90,248, 100,100,90,249, 105,101,91,250, 114,104,94,250])
 const b=a.slice()
 assert.equal(fixtureCorners(root,d,a).pages,1)
 assert.deepEqual([...a.slice(0,4)],[112,102,92,249])
 assert.deepEqual(a.slice(4),b.slice(4))
 b.set([11,10,11,27],4)
 const original=b.slice()
 assert.equal(fixtureCorners(root,d,b).pages,0)
 assert.deepEqual(b,original)
})

test('bare socket solve excludes the removable actor and preserves unrelated surfaces',t=>{
 const {d,root,vertex,save,buffer}=scene(t,7)
 d.actors=[{room:'staff',p:[0,0,0],rest:0,spec:{type:'station',id:'tape',part:'cassette'}}]
 const layer=sheetID(sheets.indexOf('induction'))
 for(let i=0;i<3;i++)vertex(i,[-.034,0,0],layer,[127,0,0])
 vertex(3,[-.033,0,0],layer,[127,0,0])
 buffer[3*STRIDE+ATTR.properties]=217
 vertex(4,[-.0378,0,0],layer,[127,0,0])
 for(const [k,n] of [7,5].entries())buffer.writeUInt16LE(Math.round((n+.5)/64*65535),4*STRIDE+ATTR.light+2*k)
 vertex(5,[-.006,-.079,0],sheetID(sheets.indexOf('drawnCopper')))
 vertex(6,[-.033,.22,0],layer,[127,0,0])
 const tris=[0,1,2,3,4,5]
 save(tris)
 const b=d.batches[0]
 d.batches=[{...b,vertices:3,count:3,actor:0},{...b,start:3,first:3,count:3,vertices:4}]
 writeFileSync(root+'static.bin',new Uint32Array(tris))
 writeFileSync(root+'charts.bin',new Float32Array([5,3,6,6, -.0378,-.001,0,0, 0,0,-.212,0, 0,.15,0,0, 1,0,0,0]))
 const address=stageReceivers(root,d,root)
 assert.deepEqual(address.corners,[3,5])
 assert.equal(address.texels.length,36)
 assert.equal(address.fallback.get(4),5*64+7)
 assert.equal(readFileSync(root+'input.bin').readUInt32LE(20),38)
 assert.deepEqual(readFileSync(root+'open.bin'),Buffer.from(new Uint32Array([3,4,5]).buffer))
 assert.equal(readFileSync(root+'static.bin').length,24)
 const targets=readFileSync(root+'targets.bin')
 assert.equal(targets.length,38*32)
 assert(Math.abs(targets.readFloatLE(28)-residualDiffuse(217/255))<1e-6)
 const rgba=new Uint8Array(28),tex=new Uint8Array(64*64*4)
 const sample=new Uint8Array(38*4).fill(100)
 sample[4*(2+14)]=121
 applyReceivers(address,sample,rgba,tex)
 assert.deepEqual([...rgba.filter((_,i)=>i%4===0)],[0,0,0,100,91,100,0])
 assert.equal(rgba[4*4+3],100)
 assert.equal(tex[4*(5*64+7)],91)
 assert.equal(tex.filter(v=>v!==0).length,36*4)
 assert.throws(()=>applyReceivers(address,sample.slice(1),rgba,tex),/Truncated/)
})

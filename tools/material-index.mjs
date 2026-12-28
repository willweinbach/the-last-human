/**
 * Read-only material inventory for an exported Kestrel site.
 *
 * From a matching game root (Node 24 or newer)
 *   nice -n 18 node tools/material-index.mjs .local/site
 *   nice -n 18 node tools/material-index.mjs .local/site --hash --json
 *
 * Use the source tree that built the site. Files are read a block at a time.
 * --hash also verifies original PNG and published page contents.
 * --json includes per-room, per-layer face counts and selected UV bounds.
 */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {closeSync, openSync, readFileSync, readSync, statSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const args=process.argv.slice(2)
const siteFolder=args.find(a=>!a.startsWith('-'))||'.local/site'
const hashFiles=args.includes('--hash')
const source=path=>import(pathToFileURL(resolve(path)))
const {finish}=await source('shared/finish.ts')
const {surfaceID,sheetIndex,isPrint,isSheet,SURFACE_CAPACITY}=await source('shared/surface-id.ts')
const {SKY,WINDOW,STRIDE}=await source('shared/level.ts')
const {PRINT}=await source('shared/plates.ts')
const {productionSource,sourceFile}=await source('tools/source-registry.ts')
const json=path=>JSON.parse(readFileSync(path,'utf8'))
const site=json(join(siteFolder,'site.json'))
const catalog=json(join(siteFolder,'layers.json'))
const native=json('design/native/verified.json').certified
const published=json('public/surfaces/manifest.json')
const certs=new Map(native.map(x=>[x.id,productionSource(x.id)]))
const layers=new Map(catalog.layers.map(x=>[x.id,x]))
const pageNames=new Set([...catalog.sheets,...catalog.plates])
const banks=new Set(Object.keys(catalog.semantic).map(Number))
const block=Buffer.alloc(1<<20)
const digest=()=>createHash('sha256')
function readBlocks(path,hash,expected,stride=1,processBlock=null){
 const size=statSync(path).size
 if(expected!==undefined)assert.equal(size,expected,path)
 assert.equal(size%stride,0,path)
 const fd=openSync(path,'r')
 try{
  const step=block.length-block.length%stride
  for(let offset=0;offset<size;offset+=step){
   const n=Math.min(step,size-offset)
   let got=0
   while(got<n){
    const count=readSync(fd,block,got,n-got,offset+got)
    if(!count)throw Error('Short read '+path)
    got+=count
   }
   hash.update(block.subarray(0,n))
   if(processBlock)processBlock(n,offset)
  }
 }finally{closeSync(fd)}
 return size
}

assert.equal(catalog.sheets.join(','),site.schema)
assert.equal(catalog.plates.join(','),site.prints)
assert.equal(site.stride,32)
assert.equal(STRIDE,32)
assert.equal(site.fingerprint,'stage')
assert.equal(certs.size,native.length)
assert.equal(layers.size,catalog.layers.length)
assert.equal(pageNames.size,catalog.sheets.length+catalog.plates.length)
assert.equal(pageNames.size,Object.keys(published.entries).length)
let sourceBytes=0,landscape=0,packedBytes=0,pressCount=0
const distinct=new Set()
function checkMaster(item,file){
 const fd=openSync(file,'r')
 try{
  assert.equal(readSync(fd,block,0,24,0),24,file)
  assert.equal(block.toString('hex',0,8),'89504e470d0a1a0a',file)
  assert.equal(block.toString('ascii',12,16),'IHDR',file)
  const w=block.readUInt32BE(16),h=block.readUInt32BE(20)
  assert.deepEqual([w,h],[item.width,item.height],file)
  assert.deepEqual([Math.min(w,h),Math.max(w,h)],[2160,3840],file)
  if(w>h)landscape++
 }finally{closeSync(fd)}
 distinct.add(item.sourceDigest)
 if(hashFiles){
  const sha=digest()
  sourceBytes+=readBlocks(file,sha)
  assert.equal(sha.digest('hex'),item.sourceDigest,file)
 }else sourceBytes+=statSync(file).size
}
// Keep verifying the original photographs. Where the player uses a new
// printed prop, verify its source too and match the pages to that print.
for(const item of native){
 checkMaster(item,join('output/imagegen',item.id+'.png'))
 const active=certs.get(item.id)
 if('renderer' in active){
  checkMaster(active,sourceFile(item.id))
  pressCount++
 }
}
for(const name of pageNames){
 const entry=published.entries[name],cert=certs.get(name)
 assert(entry&&cert,name)
 assert.equal(entry.sourceDigest,cert.sourceDigest,name)
 assert.equal(entry.portrait,cert.width<cert.height,name)
 if(hashFiles){
  const dir=join('public/surfaces',name),sha=digest()
  let bytes=0
  for(let i=0;i<published.columns*published.rows;i++)bytes+=readBlocks(join(dir,i+'.bin'),sha)
  if(catalog.plates.includes(name))bytes+=readBlocks(join(dir,'base.webp'),sha)
  assert.equal(bytes,entry.bytes,name)
  assert.equal(sha.digest('hex'),entry.outputDigest,name)
 }
 packedBytes+=entry.bytes
}
for(const [id,item] of layers){
 assert.deepEqual(item.finish,finish(id),item.name)
 assert(certs.has(item.finish.image)&&pageNames.has(item.finish.image),item.finish.image)
 assert(item.finish.span>0&&item.finish.strength>0,item.name)
 if(banks.has(id))assert.equal(catalog.semantic[id],item.name)
 else{
  assert(isSheet(id)||isPrint(id),item.name)
  const actual=isPrint(id)?catalog.plates[id-PRINT]:catalog.sheets[sheetIndex(id)]
  assert.equal(item.name,actual)
  assert.notEqual(certs.get(actual).sourceDigest,certs.get(item.finish.image).sourceDigest,item.name)
 }
}

const rooms={},materials={},seen=new Set()
const ids=new Uint16Array(site.nVerts),verts=new Uint32Array(SURFACE_CAPACITY)
const uv={}
const examples=new Set(['dispatchCork','officeCork','trivetGranules','peaSkin','carrotFibre','riceStarch','oxideWind'])
const exampleIds=new Map(catalog.layers.filter(q=>examples.has(q.name)).map(q=>[q.id,q.name]))
function half(x){
 const e=x>>10&31,m=x&1023
 assert(e<31,'Nonfinite coordinate')
 return (x&32768?-1:1)*(e?(1024+m)*2**(e-25):m*2**-24)
}
function recordUV(name,offset){
 const u=half(block.readUInt16LE(offset+16)),v=half(block.readUInt16LE(offset+18))
 const k=name+(name==='trivetGranules'?(u>.5?' right':' left'):'')
 const r=uv[k]??={vertices:0,minU:Infinity,maxU:-Infinity,minV:Infinity,maxV:-Infinity}
 r.vertices++
 r.minU=Math.min(r.minU,u);r.maxU=Math.max(r.maxU,u)
 r.minV=Math.min(r.minV,v);r.maxV=Math.max(r.maxV,v)
}
const sceneHash=digest()
readBlocks(join(siteFolder,'vertices.bin'),sceneHash,site.nVerts*STRIDE,STRIDE,(n,pos)=>{
 for(let j=0,k=pos/STRIDE;j<n;j+=STRIDE,k++){
  const id=surfaceID(block[j+15],block[j+30])
  ids[k]=id
  verts[id]++
  if(exampleIds.has(id))recordUV(exampleIds.get(id),j)
 }
})
for(const [id,item] of layers)assert.equal(verts[id],item.vertices,item.name)
assert.equal(catalog.layers.reduce((s,x)=>s+x.vertices,0),site.nVerts)
let boundary=0
for(const batch of site.batches){
 assert.equal(batch.first,boundary)
 assert(batch.count>0&&batch.count%3===0)
 boundary+=batch.count
 rooms[batch.room]??={triangles:0,backdrop:0,trianglesByLayer:{},movingParts:0}
}
assert.equal(boundary,site.nIndices)
for(const actor of site.actors)rooms[actor.room].movingParts++
let batchIndex=0
readBlocks(join(siteFolder,'indices.bin'),sceneHash,site.nIndices*4,12,(n,pos)=>{
 const indices=new Uint32Array(block.buffer,block.byteOffset,n/4)
 for(let j=0,k=pos/4;j<indices.length;j+=3,k+=3){
  let batch=site.batches[batchIndex]
  if(k===batch.first+batch.count)batch=site.batches[++batchIndex]
  const a=indices[j],b=indices[j+1],c=indices[j+2],id=ids[a]
  if(!layers.has(id)||id!==ids[b]||id!==ids[c])throw Error('Unbound or mixed triangle '+k/3)
  if(Math.min(a,b,c)<batch.start||Math.max(a,b,c)>=batch.start+batch.vertices)throw Error('Cross-batch triangle '+k/3)
  const item=layers.get(id),name=item.name,room=rooms[batch.room]
  seen.add(id)
  const q=materials[name]??={id,kind:banks.has(id)?'bank':isPrint(id)?'plate':'sheet',
   registeredFinish:item.finish.image,triangles:0,rooms:{},modes:{}}
  room.triangles++
  if(id===SKY)room.backdrop++
  room.trianglesByLayer[name]=(room.trianglesByLayer[name]??0)+1
  q.triangles++
  q.rooms[batch.room]=(q.rooms[batch.room]??0)+1
  q.modes[batch.mode]=(q.modes[batch.mode]??0)+1
 }
})
assert.equal(seen.size,layers.size)
assert.equal(batchIndex,site.batches.length-1)
assert.equal(sceneHash.update(JSON.stringify({...site,manifest:undefined})).digest('hex').slice(0,16),site.manifest)

function coverage(items){
 const ordinary=items.filter(q=>q.kind!=='bank')
 const sheets=ordinary.filter(q=>q.kind==='sheet').length
 const names=new Set(ordinary.map(q=>layers.get(q.id).name))
 const secondaries=new Set(ordinary.map(q=>q.registeredFinish))
 const special=items.filter(q=>q.kind==='bank').map(q=>layers.get(q.id).name)
 return {sheets,plates:ordinary.length-sheets,primaries:names.size,secondaries:secondaries.size,
  extraSecondary:[...secondaries].filter(s=>!names.has(s)).sort(),special}
}
for(const room of Object.values(rooms)){
 Object.assign(room,coverage(Object.keys(room.trianglesByLayer).map(k=>materials[k])))
 room.nonBackdrop=room.triangles-room.backdrop
}
const all=Object.values(materials)
const totals=coverage(all)
const backdrop=materials[catalog.semantic[SKY]]?.triangles??0
const referencedPages=new Set()
for(const q of all){
 const name=layers.get(q.id).name
 if(q.kind!=='bank'||q.id===WINDOW)referencedPages.add(name)
 // Browser SKY samples a separate forest image and ignores its nominal finish.
 if(q.id!==SKY)referencedPages.add(q.registeredFinish)
}
for(const name of referencedPages)assert(pageNames.has(name),name)
const result={
 manifest:site.manifest,vertices:site.nVerts,triangles:site.nIndices/3,backdrop,
 nonBackdrop:site.nIndices/3-backdrop,movingParts:site.actors.length,
 checkedFileHashes:hashFiles,masters:native.length+pressCount,landscape,portrait:native.length+pressCount-landscape,
 distinctSourceDigests:distinct.size,sourceBytes,packedBytes,
 published:pageNames.size,availableSheets:catalog.sheets.length,availablePlates:catalog.plates.length,
 referencedPages:referencedPages.size,
 unassignedPages:[...pageNames].filter(n=>!referencedPages.has(n)).sort(),
 outsidePages:native.map(x=>x.id).filter(n=>!pageNames.has(n)).sort(),
 ...totals,rooms,uv,materials
}
if(args.includes('--json'))console.log(JSON.stringify(result,null,2))
else{
 const fmt=n=>n.toLocaleString('en-US')
 console.log('Mesh '+site.manifest+' · '+fmt(result.triangles)+' triangles including '+fmt(backdrop)+' backdrop triangles')
 console.log(result.masters+' 4K PNG headers · '+landscape+' landscape · '+result.portrait+' portrait · '+result.published+' published page sets')
 console.log(hashFiles?'Verified source PNG and published page digests':'For full source and page content verification add --hash')
 console.log('')
 console.log('| Room | Triangles excluding backdrop | Sheets | Plates | Primaries | Distinct secondary images |')
 console.log('| --- | ---: | ---: | ---: | ---: | ---: |')
 function row(name,q){
  console.log('| '+[name,fmt(q.nonBackdrop),q.sheets,q.plates,q.primaries,q.secondaries].join(' | ')+' |')
 }
 for(const [id,name] of Object.entries({lobby:'Intake',spine:'North Hall',staff:'Shift Office',ops:'Operations',archive:'Archive',compute:'Compute',plant:'Plant'}))row(name,rooms[id])
 row('All rooms',result)
 console.log('')
 console.log('Secondary images outside the primary list · '+result.extraSecondary.join(', '))
 console.log('Special layers · '+result.special.join(', '))
 console.log('Page sets without a primary, finish or rain assignment · '+result.unassignedPages.join(', '))
}

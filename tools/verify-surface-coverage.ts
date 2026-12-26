/** From the game directory run
 * node tools/verify-surface-coverage.ts .local/site --json .local/coverage.json
 * Optional --masters checks source SHA-256 in addition to header + registry.
 * Optional --fail-collapse fails on degenerate physical faces or UVs.
 * Distortion is the ratio of principal texel densities, with >4 reported
 * as anisotropic and >32 as stretched. Sparse means <512 texels/metre
 * at nominal source resolution. Mirrored records a signed orientation
 * only. Intrinsic distortion and seam offsets are informational.
 * Audits every exported triangle, including actor states that may be temporarily
 * hidden by gameplay. No cancellation by back faces or duplicate surfaces. */
import {existsSync,openSync,closeSync,readFileSync,readSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {fingerprint} from './level/fingerprint.ts'
import {LEVEL_VERSION,STRIDE,WINDOW,SKY,LETTERS,DISPLAY,AMBIENT,ACTOR,TAPE,type LevelIndex} from '../shared/level.ts'
import {SCREEN_W,SCREEN_H} from '../shared/readout.ts'
import {isSheet,isPrint,sheetIndex,surfaceID} from '../shared/surface-id.ts'
import {tally,values,metric,inspect,combine,type Values} from './coverage/metric.ts'
import {patterns,patternsFor} from './coverage/shape.ts'

type Layers={sheets:string[];plates:string[];semantic:Record<number,string>;layers:{id:number;name:string;vertices:number;finish:{image:string;span:number;strength:number}}[]}
type Master={id:string;width:number;height:number;sourceDigest:string}
const args=process.argv.slice(2)
const root=args[0]&&!args[0].startsWith('-')?args[0]:'.local/site'
const raw=(path:string)=>readFileSync(join(root,path))
const site:LevelIndex=JSON.parse(raw('site.json').toString())
const layers:Layers=JSON.parse(raw('layers.json').toString())
if(site.stride!==STRIDE||STRIDE!==32||site.version!==LEVEL_VERSION)throw Error('Unrecognized level layout')
const data=raw('vertices.bin'),indices=raw('indices.bin')
if(data.byteLength!==32*site.nVerts||indices.byteLength!==4*site.nIndices||site.nIndices%3)throw Error('Truncated mesh')
if(fingerprint(site,data,indices)!==site.manifest)throw Error('Manifest does not match this mesh')
const index=new Uint32Array(indices.buffer,indices.byteOffset,site.nIndices)
const xyz=new Float32Array(data.buffer,data.byteOffset,site.nVerts*8)
const normal=new Int8Array(data.buffer,data.byteOffset,data.length)
const shorts=new Uint16Array(data.buffer,data.byteOffset,data.length/2)
const uv=new Float32Array(site.nVerts*2)
const ids=new Uint16Array(site.nVerts)
const records=new Map(layers.layers.map(s=>[s.id,s]))
const sources:Master[]=JSON.parse(readFileSync('design/native/verified.json','utf8')).certified
const negatives=new Map(sources.map(s=>[s.id,s]))
const checked=new Set<string>()
const problems=new Set<string>()
if(records.size!==layers.layers.length)problems.add('Duplicate surface ID in registry')
function checkFile(name:string){
 if(checked.has(name))return
 checked.add(name)
 const file='output/imagegen/'+name+'.png',proof=negatives.get(name)
 if(!proof||!existsSync(file)){problems.add('Unregistered or missing master '+name);return}
 const head=Buffer.alloc(24)
 const fd=openSync(file,'r')
 try{readSync(fd,head)}finally{closeSync(fd)}
 const w=head.readUInt32BE(16),h=head.readUInt32BE(20)
 if(head.readUInt32BE(0)!==0x89504e47||w!==proof.width||h!==proof.height||Math.max(w,h)!==3840||Math.min(w,h)!==2160)
  problems.add('Invalid native dimensions '+name)
 if(args.includes('--masters')&&createHash('sha256').update(readFileSync(file)).digest('hex')!==proof.sourceDigest)
  problems.add('Master digest mismatch '+name)
}
const seen=new Uint32Array(2048)
const halves=new Float32Array(65536)
for(let k=0;k<halves.length;k++){
 const s=k>>15?-1:1,e=(k>>10)&31,m=k&1023
 halves[k]=e===31?NaN:s*(e?(1024+m)*2**(e-25):m*2**-24)
}
let high=0,zeroLength=0
for(let k=0;k<site.nVerts;k++){
 const pos=k*32
 const id=surfaceID(data[pos+15],data[pos+30]);seen[id]++;ids[k]=id
 if(id>=256)high++
 if(!id||!records.has(id))problems.add('Missing registered primary ID '+id)
 if(!Number.isFinite(xyz[8*k]+xyz[8*k+1]+xyz[8*k+2]))problems.add('Invalid position at vertex '+k)
 const a=shorts[k*16+8],b=shorts[k*16+9],half=isSheet(id)
 uv[2*k]=half?halves[a]:a/65535;uv[2*k+1]=half?halves[b]:b/65535
 if(!Number.isFinite(uv[2*k]+uv[2*k+1]))problems.add('Invalid coordinate at vertex '+k)
 if(!(normal[pos+12]||normal[pos+13]||normal[pos+14]))zeroLength++
}
if(zeroLength)problems.add('Missing normals on '+zeroLength+' vertices')
const cols=new Uint16Array(2048),rows=new Uint16Array(2048)
// Use the full quality browser atlas sizes for dynamic banks. The portrait
// shader converts the three packed slots to frames on a 6 by 8 contact sheet.
const portrait='public/instruments/relay.webp'
const cast=seen[ACTOR]&&existsSync(portrait)
 ?await (await import('sharp')).default(portrait).metadata():{width:4032,height:3024}
for(const item of layers.layers){
 const id=item.id
 const s=isSheet(id)?layers.sheets[sheetIndex(id)]:isPrint(id)?layers.plates[id-128]:layers.semantic[id]
 if(item.name!==s||!s||seen[id]!==item.vertices)problems.add('Index/registry mismatch at ID '+id)
 if(!item.finish?.image||item.finish.image===s||!(item.finish.strength>0&&item.finish.span>0))problems.add('Missing independent finish '+s)
 else checkFile(item.finish.image)
 if(isSheet(id)||isPrint(id)||id===WINDOW||id===SKY)checkFile(s)
 const source=negatives.get(s)
 if(id===LETTERS)cols[id]=rows[id]=site.labelDim
 else if(id===DISPLAY||id===AMBIENT||id===TAPE){cols[id]=SCREEN_W*4;rows[id]=SCREEN_H*4}
 else if(id===ACTOR){cols[id]=cast.width/6;rows[id]=3*cast.height/8}
 else if(source){cols[id]=source.width;rows[id]=source.height}
 else {problems.add('No source dimensions for '+s);cols[id]=rows[id]=1}
}
const shape=new Uint8Array(site.nIndices/3)
const closures={rings:0,closed:0,normalBreaks:0,uvCuts:0,openGrid:0,byLayer:{} as Record<string,{count:number;normal:number;cut:number}>}
const measured=new Set<number>()
const seamCosine=Math.cos(Math.PI/36)
function close(first:number,n:number){
 // A quad grid may represent an open belt or a cylindrical strip. Only
 // test normal continuity on coincident ends, allowing a 0.01 mm weld.
 for(const a of [first,first+n+1]){
  if(measured.has(a))continue
  measured.add(a);closures.rings++
  const b=a+n
  if(ids[a]!==ids[b]||Math.hypot(xyz[8*a]-xyz[8*b],xyz[8*a+1]-xyz[8*b+1],xyz[8*a+2]-xyz[8*b+2])>1e-5){
   closures.openGrid++;continue
  }
  closures.closed++
  const name=records.get(ids[a])?.name??String(ids[a])
  const stats=closures.byLayer[name]??={count:0,normal:0,cut:0}
  stats.count++
  const ax=normal[a*32+12],ay=normal[a*32+13],az=normal[a*32+14]
  const bx=normal[b*32+12],by=normal[b*32+13],bz=normal[b*32+14]
  if(ax*bx+ay*by+az*bz<seamCosine*Math.hypot(ax,ay,az)*Math.hypot(bx,by,bz)){
   closures.normalBreaks++;stats.normal++
  }
  const u=uv[2*a]-uv[2*b],v=uv[2*a+1]-uv[2*b+1]
  if(Math.max(Math.abs(u-Math.round(u)),Math.abs(v-Math.round(v)))>.002){
   closures.uvCuts++;stats.cut++
  }
 }
}
const total=values(),byMode:Record<string,Values>={},byKind:Record<string,Values>={},byRoom:Record<string,Values>={},byLayer:Record<string,Values>={},byGroup:Record<string,Values>={},bySurfacePattern:Record<string,Values>={}
const extremes:Record<string,{area:number;tri:number;room:string;stretch:number;normal:number;center:number[]}>={}
const sizes:Record<string,number>={}
const tri=metric()
let first=0
for(const batch of site.batches){
 const end=batch.first+batch.count
 if(first!==batch.first||batch.count%3||end>site.nIndices)throw Error('Invalid batch indices')
 first=end
 const mode=byMode[batch.mode]??=values(),room=byRoom[batch.room]??=values()
 patternsFor(index,batch.first,end,shape,close)
 let id=-1,k=-1,emission=-1,pattern='',name='',composite=''
 let group:Values,layer:Values,kind:Values,pair:Values
 for(let n=batch.first;n<end;n+=3){
  const a=index[n],b=index[n+1],c=index[n+2]
  if(Math.min(a,b,c)<batch.start||Math.max(a,b,c)>=batch.start+batch.vertices)throw Error('Batch boundary crossed at '+n)
  if(ids[a]!==ids[b]||ids[a]!==ids[c])problems.add('Mixed layer in batch at '+n)
  const j=shape[n/3]
  if(ids[a]!==id||j!==k||data[a*32+29]!==emission){
   emission=data[a*32+29]
   id=ids[a];k=j
   pattern=patterns[k];name=records.get(id)?.name??String(id)
   const role=!isSheet(id)&&!isPrint(id)?'bank-'+name:batch.mode==='glass'?'glass':data[a*32+29]?'illuminated':isPrint(id)?'print':'stock'
   group=byGroup[role]??=values();layer=byLayer[name]??=values();kind=byKind[pattern]??=values()
   composite=pattern+'/'+name
   pair=bySurfacePattern[composite]??=values()
  }
  inspect(tri,xyz,normal,uv,a,b,c,cols[id],rows[id])
  tally(total,tri);tally(mode,tri);tally(room,tri);tally(group!,tri);tally(layer!,tri);tally(kind!,tri);tally(pair!,tri)
  if(!tri.uvArea||tri.stretch>32||tri.normal<0){
   const category=!tri.uvArea?'collapsed':tri.stretch>32?'stretched':'opposed'
   const key=category+'/'+composite
   if(!(sizes[key]>=tri.area)){
    sizes[key]=tri.area
    extremes[key]={area:tri.area,tri:n/3,room:batch.room,stretch:tri.stretch,normal:tri.normal,
     center:[0,1,2].map(d=>(xyz[8*a+d]+xyz[8*b+d]+xyz[8*c+d])/3)}
   }
  }
 }
}
if(first!==site.nIndices)throw Error('Unexamined triangles')
const physical=values()
for(const [label,t] of Object.entries(byMode))if(label!=='void')combine(physical,t)
const summary={manifest:site.manifest,vertices:site.nVerts,extended:high,zeroLength,masters:checked.size,layers:records.size,problems:[...problems],total,physical,closures,byRoom,byKind,byGroup,byMode,byLayer,bySurfacePattern,extremes}
if(args.includes('--json'))writeFileSync(args[args.indexOf('--json')+1],JSON.stringify(summary,null,1)+'\n')
console.log(site.manifest,site.nVerts,'vertices,',high,'extended,',total.all.n,'triangles,',records.size,'layers,',checked.size,'masters,',problems.size,'integrity failures')
for(const warning of [...problems].slice(0,8))console.error(warning)
console.log('Non-backdrop triangles,',physical.empty.n,'zero-area,',physical.collapsed.n,'UV collapses,',physical.stretched.n,'above 32:1,',physical.backward.n,'opposed normals,',physical.mirrored.n,'positive signed UV area')
console.log(closures.closed,'geometrically closed rows,',closures.normalBreaks,'with a normal step over 5°,',closures.uvCuts,'with intentional or possible seam offsets')
console.log('Name                    triangles    m² total    UV collapse       UV >32:1    opposed      U/V+')
for(const [key,r] of Object.entries({all:total,nonVoid:physical,...byKind,...byGroup})){
 console.log(key.padEnd(24),String(r.all.n).padStart(8),...[r.all,r.collapsed,r.stretched,r.backward,r.mirrored].map(t=>t.m2.toFixed(4).padStart(12)))
}
if(problems.size||args.includes('--fail-collapse')&&(physical.empty.n||physical.collapsed.n))process.exitCode=1

import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {openSync,readSync,closeSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {agents,type Vec,type Room} from '../../shared/site.ts'
import {ATTR,STRIDE,sheets,type LevelIndex,type Sheet} from '../../shared/level.ts'
import {PRINT,plates} from '../../shared/plates.ts'
import {surfaceID,sheetID} from '../../shared/surface-id.ts'

type Address={index:number,x:number,y:number,agent:number}
type Chart={origin:Vec,low:number,high:number,layer:number,pitch:number,columns:number,agent:number,
 room:Room,x:number,normal:Vec,radius:number,records:Address[],first:number}
const sheet=(name:Sheet)=>sheetID(sheets.indexOf(name))
const height=56,footprint=512
const angle=Math.PI*2
const copper=PRINT+plates.indexOf('hubCuTrace'),rail=PRINT+plates.indexOf('hubRails')

// Match the measured faces and full-height guides. Check all their
// corners against the actual level before assigning a moving lightmap.
function links(d:LevelIndex){
 const layouts:Chart[]=[]
 for(const a of d.actors){
  if(a.spec.type!=='uplink')continue
  const agent=agents.indexOf(a.spec.id),room=a.room,[x,y,z]=a.p
  const board=room==='spine',desk=room==='ops'
  const yaw=desk?-.338:room==='archive'?Math.PI/2:-Math.PI/2
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const start=board?agent*72:desk?432:216+108*(agent-1)
  function panel(layer:number,u:number,v:number,lo:number,hi:number,pitch:number,slot:number,columns:number,radius=0){
   layouts.push({agent,room,layer,origin:[x+c*u+s*v,y,z-s*u+c*v],low:y+lo,high:y+hi,
    pitch,radius,columns,x:start+slot,normal:[s,0,c],records:[],first:0})
  }
  if(board){
   panel(copper,0,-.20121,-.294,.294,.318,3,22)
   panel(sheet('zinc'),0,-.162,-.221,.209,0,43,9,.0087)
   for(const side of [-1,1]){
    panel(rail,.112*side,-.14233,-.2545,.2545,.019,side<0?28:35,3)
    panel(sheet('copperBraid'),.08*side,-.1304,-.185,.185,.0087,side<0?56:64,3)
   }
  }else if(desk){
   panel(sheet('abs'),0,-.011,-.27154,.05154,.05508,3,20)
   for(const side of [-1,1])panel(sheet('swirls'),.023*side,-.004,-.258,.038,0,side<0?29:50,13,.0038)
  }else if(room==='archive'||room==='compute'){
   panel(sheet('busbar'),0,-.068,-.338,.146,.542,3,54)
   for(const side of [-1,1])panel(sheet('chrome'),.193*side,-.004,-.311,.115,0,side<0?63:86,17,.014)
  }
 }
 return layouts
}
function locate(d:LevelIndex,root:string,layouts:Chart[]){
 const file=openSync(root+'vertices.bin','r'),index=openSync(root+'indices.bin','r')
 try{
  for(const b of d.batches){
   if(b.actor!==undefined||b.mode!=='surface')continue
   const charts=layouts.filter(q=>q.room===b.room&&q.origin.every((x,j)=>x>=b.bounds[0][j]-.4&&x<=b.bounds[1][j]+.4))
   if(!charts.length)continue
   const bytes=Buffer.allocUnsafe(b.vertices*STRIDE)
   if(readSync(file,bytes,0,bytes.length,b.start*STRIDE)!==bytes.length)throw Error('Truncated guide vertices')
   for(let j=0,k=0;j<b.vertices;j++,k+=STRIDE){
    if(bytes[k+ATTR.normal+1]!==0)continue
    const id=surfaceID(bytes[k+ATTR.layer],bytes[k+ATTR.properties+2])
    for(const q of charts){
     if(q.layer!==id)continue
     const y=bytes.readFloatLE(k+4)
     const high=Math.abs(q.high-y)<.00004
     if(!high&&Math.abs(q.low-y)>.00004)continue
     const dx=bytes.readFloatLE(k)-q.origin[0],dz=bytes.readFloatLE(k+8)-q.origin[2]
     let u
     if(q.radius){
      if(Math.abs(Math.hypot(dx,dz)-q.radius)>.00004)continue
      u=Math.atan2(-dz,dx)/angle
      if(Math.abs(u)<.001)u=bytes.readUInt16LE(k+ATTR.uv)?1:0
      else if(u<0)u++
     }else{
      const [s,,c]=q.normal,along=c*dx-s*dz
      if(Math.abs(s*dx+c*dz)>.00004||Math.abs(Math.abs(along)-q.pitch/2)>.00004)continue
      u=+(along>0)
     }
     q.records.push({index:b.start+j,x:q.x+u*(q.columns-1),y:high?height-1:0,agent:q.agent})
    }
   }
   // The molded backplate shares four positions with a surrounding
   // fillet, which is a separate draw surface. Only accept complete faces.
   const tagged=new Map<number,Chart>()
   for(const q of charts)for(const a of q.records)if(a.index>=b.start&&a.index<b.start+b.vertices)tagged.set(a.index,q)
   if(!tagged.size)continue
   const tris=new Uint32Array(b.count)
   if(readSync(index,tris,0,tris.byteLength,b.first*4)!==tris.byteLength)throw Error('Truncated guide indices')
   const skip=new Set<number>(),neighbours=new Map<number,number[]>()
   for(let i=0;i<tris.length;i+=3){
    const a=tris[i],b=tris[i+1],c=tris[i+2],qa=tagged.get(a)
    if(qa!==tagged.get(b)||qa!==tagged.get(c)){skip.add(a);skip.add(b);skip.add(c)}
    else if(qa)for(let k=0;k<3;k++){
     const v=tris[i+k],adj=neighbours.get(v)??[]
     adj.push(tris[i+(k+1)%3])
     neighbours.set(v,adj)
    }
   }
   // Removing a shared corner can invalidate an otherwise complete
   // adjacent triangle. Propagate to the whole connected surface.
   for(const i of skip)for(const j of neighbours.get(i)??[])skip.add(j)
   if(skip.size)for(const q of charts)q.records=q.records.filter(a=>!skip.has(a.index))
  }
 }finally{closeSync(file);closeSync(index)}
}

export function planLinks(d:LevelIndex,root:string){
 const charts=links(d)
 locate(d,root,charts)
 const size=charts.reduce((n,q)=>n+q.columns*height,0)
 const probes=new Float32Array(size*8),ids=new Uint32Array(probes.buffer)
 let i=0
 for(const q of charts){
  const [x,,z]=q.origin,[s,,c]=q.normal
  q.first=i
  for(let y=0;y<height;y++)for(let j=0;j<q.columns;j++,i++){
   const u=j/(q.columns-1),a=angle*u,side=(u-.5)*Math.max(0,q.pitch-.0007)
   const dx=q.radius?Math.cos(a):s,dz=q.radius?-Math.sin(a):c
   // Keep radial samples on the polygon and in front of any shared edge.
   probes.set([x+side*c+q.radius*dx,q.low+.00035+y*(q.high-q.low-.0007)/(height-1),z-side*s+q.radius*dz,0,dx,0,dz,1],8*i)
   ids[8*i+3]=d.nVerts+i
  }
 }
 return {charts,probes,size}
}

// Transport visibility starts at 0.1, or code 26. Values 1–24 carry
// the contact id and the top three bits of a 27-bit address. Store a
// half-pixel column, a 16-row-aligned strip, the guide end and the travel
// between keyframes measured in half texels. Frame stride is 1/8 the map.
export function address(x:number,row:number,top:boolean,agent:number,span:number){
 const u=Math.round(2*x+1),v=row/16,travel=Math.round(2*.055*(height-1)/span)
 if(u<0||u>=4096||v<0||v>=512||!Number.isInteger(v)||agent<0||agent>2||travel<1||travel>31)
  throw Error('Invalid contact chart')
 const p=u|(v<<12)|(+top<<21)|(travel<<22)
 return [p&255,(p>>8)&255,(p>>16)&255,1+8*agent+(p>>24)]
}
// The same address remains valid in the half-resolution fallback.
// Search blank rows, including a two-pixel gutter around every chart.
export function vacancy(w:number,h:number,atlas:Uint8Array){
 if(w!==4096||h>8192||h<64||atlas.byteLength!==4*w*h)return
 const free=new Uint16Array(w)
 for(let y=0;y<h;y++){
  let run=0
  for(let x=0;x<w;x++){
   free[x]=atlas[4*(y*w+x)+3]?0:free[x]+1
   run=free[x]>=64?run+1:0
   if(run>=footprint*5&&y%16===15&&x%2)return [x+1-footprint*5,y-63]
  }
 }
}
export function applyLinks(layout:ReturnType<typeof planLinks>,data:Uint8Array[],rgba:Uint8Array,atlas:Uint8Array,w:number,h:number){
 const {charts,size}=layout
 if(!size)return 0
 if(data.length!==5||data.some(bytes=>bytes.length!==4*size))throw Error('Truncated moving contact exposure')
 const at=vacancy(w,h,atlas)
 if(!at)return 0
 const [ox,oy]=at
 let count=0
 for(const q of charts){
  if(!q.records.length)continue
  for(const [frame,samples] of data.entries()){
   for(let y=-2;y<height+2;y++)for(let x=-2;x<q.columns+2;x++){
    const dest=4*((y+oy+4)*w+frame*footprint+q.x+x+ox)
    const src=4*(q.first+Math.max(0,Math.min(y,height-1))*q.columns+Math.max(0,Math.min(x,q.columns-1)))
    atlas[dest]=samples[src];atlas[dest+1]=samples[src+1];atlas[dest+2]=samples[src+2];atlas[dest+3]=samples[src+3]
   }
  }
  for(const a of q.records){
   rgba.set(address(ox+a.x,oy,a.y>0,a.agent,q.high-q.low),4*a.index)
   count++
  }
 }
 return count
}

// The same immutable scene feeds a second, much smaller solve. Only the
// six moving contact blocks translate between acceleration structures.
export function stageLinks(root:string,d:LevelIndex,tmp:string){
 const plan=planLinks(d,root)
 if(!plan.size)return plan
 const moving=d.batches.filter(b=>b.mode==='surface'&&b.actor!==undefined&&d.actors[b.actor].spec.type==='uplink')
 const header=Buffer.alloc(52)
 const rays=Math.max(1,Number(process.env.SHADOW??96)),indirect=Math.max(8,Number(process.env.BOUNCE??256))
 new Uint32Array(header.buffer,header.byteOffset,8).set([d.lightWidth,d.lightHeight,0,d.nVerts,0,plan.size,rays,indirect])
 new Float32Array(header.buffer,header.byteOffset+32,4).set([Number(process.env.GAIN??1.35),Number(process.env.WHITE??.28),Number(process.env.OCCLUSION??.28),0])
 header.writeUInt32LE(1,48)
 mkdirSync(tmp,{recursive:true})
 writeFileSync(tmp+'input.bin',header)
 writeFileSync(tmp+'targets.bin',plan.probes)
 writeFileSync(tmp+'addresses.bin',new Uint32Array(moving.flatMap(b=>[b.start,b.vertices])))
 return plan
}

export function contactLight(root:string,d:LevelIndex,rgba:Uint8Array,atlas:Uint8Array,tmp=root+'contacts/',exe='.local/bin/receiver'){
 if(!vacancy(d.lightWidth,d.lightHeight,atlas))return 0
 const plan=stageLinks(root,d,tmp)
 if(!plan.size)return 0
 execFileSync(exe,[fileURLToPath(new URL('.',import.meta.url)),root,tmp,'contacts'],{stdio:'inherit'})
 const samples=Array.from({length:5},(_,i)=>readFileSync(tmp+'pose-'+i+'.raw'))
 return applyLinks(plan,samples,rgba,atlas,d.lightWidth,d.lightHeight)
}

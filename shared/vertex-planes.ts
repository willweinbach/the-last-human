import {STRIDE,VERTICES_PER_BLOCK} from './level.ts'

/**
 * LH72 transports the original 32 bytes of a vertex without interpreting
 * any floating point values. Coordinates, UVs and chart addresses benefit
 * from small signed differences. Normals, colour and switches use literals.
 * Split U and V because corners in a strip often repeat only one of them.
 */
type Column=Uint32Array|Uint16Array
function columns(bytes:Uint8Array,rows:number,stride:number,visit:(a:Column,start:number,delta:boolean)=>void){
 if(stride!==32||STRIDE!==32||rows<1||rows>VERTICES_PER_BLOCK||bytes.length!==rows*stride||bytes.byteOffset%4)
  throw Error('Invalid vertex layout')
 const words=new Uint32Array(bytes.buffer,bytes.byteOffset,rows*8)
 const halves=new Uint16Array(bytes.buffer,bytes.byteOffset,rows*16)
 visit(words,0,true);visit(words,1,true);visit(words,2,true);visit(words,3,false)
 visit(halves,8,true);visit(halves,9,true)
 visit(words,5,true);visit(words,6,false);visit(words,7,false)
}

/**
 * A four-bit tag per row selects a literal (0), one of the preceding
 * 14 rows or a longer distance (15, followed in a separate byte stream).
 * The long distances and the low through high bytes of each literal are
 * contiguous to preserve repeated patterns through ordinary gzip.
 */
export function packPlanes(input:Uint8Array,rows:number,stride:number){
 const tags=Math.ceil(rows/2)
 // Every long distance replaces a literal of at least two bytes.
 const data=new Uint8Array(input.length+9*(8+tags))
 const lengths=new DataView(data.buffer)
 const recent=new Uint32Array(65536),literal=new Uint32Array(rows)
 let offset=0
 columns(input.byteOffset%4?new Uint8Array(input):input,rows,stride,(a,slot,delta)=>{
  const size=a.BYTES_PER_ELEMENT,step=stride/size,shift=size===2?16:0
  const header=offset,start=header+8
  offset=start+tags
  let count=0,previous=0
  recent.fill(0)
  for(let i=0,at=slot;i<rows;i++,at+=step){
   const value=a[at],key=size===2?value:Math.imul(value,0x9e3779b1)>>>16
   const seen=recent[key],age=i+1-seen
   recent[key]=i+1
   // A collision may cost a literal. It can never make a false match.
   if(seen&&age<=255&&a[at-age*step]===value){
    data[start+(i>>1)]|=Math.min(15,age)<<((i&1)*4)
    if(age>=15)data[offset++]=age
   }else{
    const d=(value-previous)<<shift>>shift
    literal[count++]=delta?(d<<1)^(d>>31):value
   }
   previous=value
  }
  lengths.setUint32(header,count,true)
  lengths.setUint32(header+4,offset-start-tags,true)
  for(let b=0;b<size;b++)for(let j=0;j<count;j++)data[offset++]=literal[j]>>>(b*8)
 })
 return data.slice(0,offset)
}

function invalid():never{throw Error('Invalid vertex data')}

/** Decode directly into the final GPU byte buffer, one bounded block at a time. */
export function unpackPlanes(output:Uint8Array,rows:number,stride:number,input:Uint8Array){
 const lengths=new DataView(input.buffer,input.byteOffset,input.byteLength)
 const tags=Math.ceil(rows/2)
 let offset=0
 columns(output,rows,stride,(a,slot,delta)=>{
  const size=a.BYTES_PER_ELEMENT,step=stride/size,mask=size===2?65535:-1
  if(offset+8>input.length)invalid()
  const count=lengths.getUint32(offset,true),long=lengths.getUint32(offset+4,true)
  const start=offset+8,base=start+tags+long
  offset=base+size*count
  if(!count||count+long>rows||offset>input.length||((rows&1)&&(input[start+tags-1]&0xf0)))invalid()
  let link=start+tags,p=base,previous=0
  for(let i=0,at=slot;i<rows;i++,at+=step){
   let age=(input[start+(i>>1)]>>>((i&1)*4))&15
   if(age===15){
    if(link===base||input[link]<15)invalid()
    age=input[link++]
   }
   if(age>i)invalid()
   if(age===0){
    if(p===base+count)invalid()
    let v=input[p]|(input[p+count]<<8)
    if(size===4)v|=(input[p+2*count]<<16)|(input[p+3*count]<<24)
    p++
    previous=delta?(previous+((v>>>1)^-(v&1)))&mask:v
   }else if(age!==1)previous=a[at-age*step]
   a[at]=previous
  }
  if(link!==base||p!==base+count)invalid()
 })
 if(offset!==input.length)invalid()
}

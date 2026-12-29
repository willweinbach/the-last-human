import {holdSeconds,hz} from './wire.ts'

// Lossless transport for one released PCM16 hold. Each block of 32
// consecutive sample differences uses one signed bit width (1..16).
// That gives exactly four bytes per bit of width. Leave the final
// incomplete block verbatim, even if it is just one sample.
const block=32
const validSize=(bytes:number)=>Number.isInteger(bytes)&&bytes%2===0&&bytes>=hz*.2&&bytes<=holdSeconds*hz*2

export function packVoice(pcm:ArrayBuffer):ArrayBuffer|undefined {
 if(!validSize(pcm.byteLength))return
 const samples=new Int16Array(pcm)
 const packed=new Uint8Array(pcm.byteLength)
 const end=samples.length-samples.length%block
 let offset=0,previous=0
 for(let base=0;base<end;base+=block){
  let magnitude=0,last=previous
  for(let i=base;i<base+block;i++){
   // Wrap around the signed 16-bit range, including a jump from
   // -32768 to 32767. The decoder wraps the sum the same way.
   const delta=(samples[i]-last)<<16>>16
   magnitude|=delta<0?~delta:delta
   last=samples[i]
  }
  // Include a sign bit, even when the differences are all zero.
  const width=1+(32-Math.clz32(magnitude))
  if(offset+1+4*width>=packed.length)return
  packed[offset++]=width
  const mask=(1<<width)-1
  let bits=0,count=0
  for(let i=base;i<base+block;i++){
   bits|=((samples[i]-previous)&mask)<<count
   previous=samples[i]
   count+=width
   while(count>=8){
    packed[offset++]=bits
    bits>>>=8
    count-=8
   }
  }
 }
 const tail=new Uint8Array(pcm,end*2)
 if(offset+tail.length>=packed.length)return
 packed.set(tail,offset)
 return packed.buffer.slice(0,offset+tail.length)
}

export function unpackVoice(packed:Uint8Array,bytes:number):ArrayBuffer|undefined {
 // Allocate from the signed recording size only. Do not release a
 // prefix to recognition while the rest of the frame is unverified.
 if(!validSize(bytes)||packed.length>=bytes)return
 const blocks=Math.floor(bytes/(2*block))
 const end=blocks*block
 const tail=bytes-end*2
 // Each width byte must be followed by at least four bytes of data.
 if(packed.length<blocks*5+tail)return
 const samples=new Int16Array(bytes/2)
 let offset=0,previous=0
 for(let base=0;base<end;base+=block){
  const width=packed[offset++]
  if(!width||width>16||offset+4*width>packed.length)return
  let bits=0,count=0
  for(let i=base;i<base+block;i++){
   while(count<width){
    bits|=packed[offset++]<<count
    count+=8
   }
   const delta=bits<<(32-width)>>(32-width)
   samples[i]=previous+delta
   previous=samples[i]
   bits>>>=width
   count-=width
  }
 }
 if(packed.length-offset!==tail)return
 new Uint8Array(samples.buffer,end*2).set(packed.subarray(offset))
 return samples.buffer
}

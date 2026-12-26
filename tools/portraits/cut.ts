import type {Agent} from '../../shared/site.ts'

// Separate extractions of the DCI master. Leave looking room in front of
// the eyes and preserve the halo, vanes and ceramic fragments on the right.
export const takes={
 ada:  {first:1,last:120,width:2624,top:154},
 atlas:{first:1,last:132,width:2752,top:160},
 eve:  {first:1,last:132,width:2688,top:220}
} as const
export function crop(agent:Agent){
 const {width,top}=takes[agent]
 return {left:4096-width,top,width,height:width*9/16}
}

// The middle posture opens the movie and is shared with the compact
// and reduced-motion still. Both reversals and the loop seam advance
// exactly one physical Cycles frame. No repeated handles or interpolation.
export function cut(first:number,last:number){
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last-first<15)
  throw Error('Expected at least sixteen contiguous portrait frames')
 const sheet=Array.from({length:16},(_,i)=>first+Math.round(i*(last-first)/15))
 const still=sheet[8]
 const loop:number[]=[]
 for(let n=still;n<=last;n++)loop.push(n)
 for(let n=last-1;n>first;n--)loop.push(n)
 for(let n=first;n<still;n++)loop.push(n)
 return {sheet,still,loop}
}

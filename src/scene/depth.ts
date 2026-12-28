import type {Matrix4} from 'three'

type ClipControl={
  LOWER_LEFT_EXT:number
  NEGATIVE_ONE_TO_ONE_EXT:number
  ZERO_TO_ONE_EXT:number
  clipControlEXT(origin:number,depth:number):void
}

export function depthMode(gl:WebGL2RenderingContext){
  const ext=gl.getExtension('EXT_clip_control') as ClipControl|null
  return ext&&typeof ext.clipControlEXT==='function'&&
    Number.isInteger(ext.ZERO_TO_ONE_EXT)&&Number.isInteger(ext.NEGATIVE_ONE_TO_ONE_EXT)?ext:undefined
}

// Preserve the original double-precision frustum for CPU culling. In
// zero-to-one clip space, z = (w-z)/2 places near objects at 1 and far
// objects at 0. Do this before rounding to float for the GPU, including
// the mirror's oblique clipping plane and the surface feedback pass.
export function reverseProjection(clip:Matrix4,output:Matrix4){
  const m=output.copy(clip).elements
  for(let i=2;i<16;i+=4)m[i]=(m[i+1]-m[i])*.5
  return output
}

export function mirrorSide(n:number,limit:number){
  return Math.min(limit,Math.ceil(Math.max(1,n)/128)*64)
}

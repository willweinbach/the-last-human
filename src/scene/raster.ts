import type {Quality} from './assets.ts'

/** High + 4K is a native render, independent of CSS scaling. Fill the UHD
 * pixel budget on ordinary displays. For a wider scope frame use up to the
 * DCI long side. Constrain the long side on narrow and portrait displays.
 * The camera still sees exactly the same field of view at every resolution. */
export function raster(w:number,h:number,q:Quality,fourK=false,limit=8192):[number,number]{
 const hi=q==='high',print=hi&&fourK
 const normal=hi?4450000:q==='compact'?1450000:2860000
 const long=Math.max(w,h,1),short=Math.max(Math.min(w,h),1)
 const factor=print?Math.min(
  Math.min(4096,limit)/long,
  Math.max(2160/short,Math.sqrt(3840*2160/(long*short)))
 ):Math.min(1,limit/long,Math.sqrt(normal/(long*short)))
 const pixels=print?Math.round:Math.floor
 return [Math.max(4,pixels(w*factor)),Math.max(4,pixels(h*factor))]
}

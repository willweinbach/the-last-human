import type {Quality} from './assets.ts'

export type Sizing='fixed'|'native'|'reduced'
export const highPixels=4450000
export const pixelRatio=(q:Quality,ratio:number)=>Math.min(ratio||1,q==='compact'?1:q==='high'?2:1.5)

/** High + 4K is a native render, independent of CSS scaling. Fill the UHD
 * pixel budget on ordinary displays. For a wider scope frame use up to the
 * DCI long side. Constrain the long side on narrow and portrait displays.
 * The camera still sees exactly the same field of view at every resolution. */
export function raster(w:number,h:number,q:Quality,fourK=false,limit=8192,sizing:Sizing='fixed'):[number,number]{
 const hi=q==='high',print=hi&&(sizing==='native'||sizing==='fixed'&&fourK)
 const normal=hi?highPixels:q==='compact'?1450000:2860000
 const long=Math.max(w,h,1),short=Math.max(Math.min(w,h),1)
 const factor=print?Math.min(
  sizing==='native'?1:Infinity,
  Math.min(4096,limit)/long,
  Math.max(2160/short,Math.sqrt(3840*2160/(long*short)))
 ):Math.min(sizing==='reduced'?.8:1,limit/long,Math.sqrt(normal/(long*short)))
 const pixels=print?Math.round:Math.floor
 return [Math.max(4,pixels(w*factor)),Math.max(4,pixels(h*factor))]
}

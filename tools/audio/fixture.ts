import type { Solid } from '../../shared/level.ts'

/** Snapshot of the four independent bounds in tools/level/repair/index.ts.
 * Used only for CPU tests and when no compiled site is available. */
export function cartBounds():Solid[] {
  const angle=-Math.PI/2+.026,c=Math.cos(angle),s=Math.sin(angle)
  return [
    [0,.598,0,.88,.854,.532],
    [-.0035,.086,.013,.966,.172,.596],
    [.24,.751,.302,.178,.274,.101],
    [.383,1.097,-.126,.100,.153,.076]
  ].map(([x,y,z,w,h,d])=>({
    x:1.10+x*c+z*s,z:8.9-x*s+z*c,hw:w/2,hd:d/2,
    angle,low:y-h/2,high:y+h/2,object:'repair/B21'
  }))
}

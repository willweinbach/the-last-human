/** Camera matches for the Blender production. Run scout.mjs with 'interiors'
 * at 4096×2160 and EXTRA='&poster&fourK=1' to compare to the 16-bit midpoints.
 * Reproduces unit.py camera_at and horizontal 36 mm sensor fit in game units.
 * Blocking, incident state, light cues and monitor animation remain in play. */
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
export type NegativeSetup={name:string;start:number;end:number;room:string;from:number[];to:number[];lens:number}
type Mark={name:string;frame:number;room:string;camera:number[];cutFrame:number}
export function lensMark(s:NegativeSetup,frame=Math.ceil((s.end-s.start)/2),width=4096,height=2160):Mark {
 const count=s.end-s.start
 assert(Number.isInteger(frame)&&count>1&&frame>=1&&frame<=count,'Outside cut '+s.name)
 assert(s.from.length===6&&s.to.length===6&&s.lens>=24&&s.lens<=85&&width>0&&height>0)
 const q=(frame-1)/(count-1),curve=.64*q+.36*q*q*(3-2*q)
 const pose=s.from.map((x,i)=>x+curve*(s.to[i]-x))
 const vfov=360/Math.PI*Math.atan(18*height/(width*s.lens))
 assert(pose.every(Number.isFinite)&&Number.isFinite(vfov))
 return {name:'film-'+s.name,room:s.room,frame,cutFrame:s.start+frame-1,camera:[...pose,vfov]}
}
export function interiors(width=4096,height=2160):Mark[]{
 const {shots}=JSON.parse(readFileSync(new URL('../Cinema/edit.json',import.meta.url),'utf8'))
 return (shots as NegativeSetup[]).filter(shot=>shot.room).map(shot=>lensMark(shot,undefined,width,height))
}

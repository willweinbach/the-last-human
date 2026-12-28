// Use the player's visible route and interaction prompt, including braking
// distance. No access to world coordinates or game internals.
import assert from 'node:assert/strict'
import {standard} from '../../src/play/keyboard.ts'
import {tail} from '../../src/play/navigation.ts'
import {clueFile,isClue,mapNode} from '../../src/play/map-targets.ts'
import {pathLength} from '../../shared/paths.ts'
import {clamp,mix} from '../../shared/site.ts'
import {angle,heading} from '../../shared/walk.ts'

const {ArrowLeft:lookLeft,ArrowRight:lookRight,ArrowUp:lookUp,ArrowDown:lookDown}=standard()
export const markedMap='#minimap:has(.mini-route[points]:not([points=""]))'

export async function approach(page,id,{station=id,report,sprint=true,lookCloser=false}={}){
 // The loose record and its source console can be in different rooms.
 const prompt=isClue(id)?'item-'+clueFile(id):id
 const {p}=mapNode(id)
 const element=selector=>page.locator(selector+':visible').first()
 const ticks=n=>page.evaluate(n=>new Promise(resolve=>{
  const tick=()=>--n>0?requestAnimationFrame(tick):resolve(true)
  requestAnimationFrame(tick)
 }),n)
 const down=new Set()
 const key=async(k,v)=>{
  if(down.has(k)===v)return
  if(v){await page.keyboard.down(k);down.add(k)}
  else{await page.keyboard.up(k);down.delete(k)}
 }
 const stop=async()=>{await Promise.all([...down].map(k=>key(k,false)))}
 const t0=Date.now()
 let last=0,arrived=false,latest
 const walk=[]
 report?.route.push({station,walk})
 try{
  while(Date.now()-t0<38500){
   const {path,yaw,...hud}=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const map=document.querySelector('#minimap'),p=document.querySelector('#prompt')
    const points=map.querySelector('.mini-route').points
    const path=Array.from({length:points.numberOfItems},(_,i)=>{
     const {x,y}=points.getItem(i)
     return [x,y]
    })
    const rotation=map.querySelector('.map-player-heading').transform.baseVal.getItem(1).angle
    resolve({path,yaw:rotation*Math.PI/180,target:map.querySelector('#minimap-destination').innerText,
     prompt:p.hidden?'':p.dataset.id,time:document.querySelector('.timer time').innerText})
   })))
   const metres=pathLength(path),guide=path.length>1
   let bearing=null
   if(guide){
    const [[x,z]]=path,[nextX,nextZ]=tail(path,1.65)
    const near=clamp((1.65-metres)/.45)
    bearing=angle(heading(mix(nextX,p[0],near)-x,mix(nextZ,p[2],near)-z)-yaw)
   }
   const info={...hud,angle:bearing,metres,guide}
   latest=info
   const clock=Date.now()
   if(clock-last>275||info.prompt===prompt){walk.push({ms:clock-t0,...info});last=clock}
   if(info.prompt===prompt){
    // Brake, let the camera settle and reacquire visually if the player
    // coasted past the edge of the instrument's interaction cone.
    await stop()
    await ticks(2)
    if(await element('#prompt[data-id="'+prompt+'"]').count()){arrived=true;break}
    continue
   }
   if(!info.guide||info.angle===null)throw Error('Lost the route to '+id)
   // Moving from a high terminal to a low document can leave the next
   // instrument below the reticle. Read the same cue the operator sees.
   const tilt=info.metres<2.4&&(info.prompt==='look-up'||info.prompt==='look-down')
   await key(lookUp,tilt&&info.prompt==='look-up')
   await key(lookDown,tilt&&info.prompt==='look-down')
   if(tilt){
    for(const k of [lookLeft,lookRight,'Shift','w'])await key(k,false)
    continue
   }
   const a=info.angle,steer=Math.abs(a)>.108,walkForward=Math.abs(a)<.65
   await key(lookLeft,steer&&a<0)
   await key(lookRight,steer&&a>0)
   await key('Shift',sprint&&walkForward&&info.metres>4&&Math.abs(a)<.3)
   await key('w',walkForward)
  }
 }finally{await stop()}
 if(!arrived)throw Error('Could not reach '+id+' using the route. '+JSON.stringify(latest))
 if(lookCloser){
  // The route prompt appears at arm's reach from the aisle. Take one
  // more step toward each instrument in the recording, using normal
  // movement and look keys. Read the result before opening the drawer.
  const step={
   call:[['w',234],[lookDown,175]],
   signature:[['w',274],[lookRight,328]],
   power:[['w',269],[lookRight,352]],
   cradle:[['w',265],[lookRight,125]],
   tape:[['w',268],[lookRight,354]],
   consent:[['w',270],[lookRight,302]],
   recorder:[['w',263],[lookRight,135]],
   routes:[['w',265],[lookRight,120]],
   launch:[['w',255]],
   vote:[['w',270],[lookRight,330],[lookUp,95]]
  }[id]
  assert(step,'No closer approach for '+id)
  await page.waitForTimeout(310)
  await Promise.all(step.map(async([k,ms])=>{
   await key(k,true)
   try{await page.waitForTimeout(ms)}finally{await key(k,false)}
  }))
  await page.waitForTimeout(320)
  assert(await element('#prompt[data-id="'+id+'"]').count(),'Lost sight of '+id+' on the final step')
 }
 return walk
}

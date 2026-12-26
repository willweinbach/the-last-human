// Use the player's visible route and interaction prompt, including braking
// distance. No access to world coordinates or game internals.
import assert from 'node:assert/strict'

export async function approach(page,id,{station=id,report,sprint=true,lookCloser=false}={}){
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
   const info=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const el=document.querySelector('#guide'),p=document.querySelector('#prompt')
    const match=/rotate\(([-+0-9.e]+)rad\)/.exec(el.querySelector('i').style.transform)
    const tag=el.querySelector('span').innerText
    resolve({angle:match?Number(match[1]):null,metres:parseInt(tag)||0,guide:!el.hidden,tag,
     target:el.querySelector('b').innerText,prompt:p.hidden?'':p.dataset.id,time:document.querySelector('.timer time').innerText})
   })))
   latest=info
   const clock=Date.now()
   if(clock-last>275||info.prompt===id){walk.push({ms:clock-t0,...info});last=clock}
   if(info.prompt===id){
    // Brake, let the camera settle and reacquire visually if the player
    // coasted past the edge of the instrument's interaction cone.
    await stop()
    await ticks(2)
    if(await element('#prompt[data-id="'+id+'"]').count()){arrived=true;break}
    continue
   }
   if(!info.guide||info.angle===null)throw Error('Lost the route to '+id)
   const a=info.angle,steer=Math.abs(a)>.108,walkForward=Math.abs(a)<.65
   await key('ArrowLeft',steer&&a<0)
   await key('ArrowRight',steer&&a>0)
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
   call:[['w',234],['ArrowDown',175]],
   signature:[['w',274],['ArrowRight',328]],
   power:[['w',269],['ArrowRight',352]],
   cradle:[['w',265],['ArrowRight',125]],
   tape:[['w',268],['ArrowRight',354]],
   consent:[['w',270],['ArrowRight',302]],
   recorder:[['w',263],['ArrowRight',135]],
   routes:[['w',265],['ArrowRight',120]],
   launch:[['w',255]],
   vote:[['w',270],['ArrowRight',330],['ArrowUp',95]]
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

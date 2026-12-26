/** Synthetic test caller. The actor is heard in the isolated browser
 * recording and the same samples go through the ordinary Talk control.
 * The physical microphone API is replaced before the page loads. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

export const script=[
 ['june','Why did June stay on the line?','54ffbb26a9889be7ca25686a6761a990d813e012290b6040ed41593cf38da163'],
 ['withdraw','Ada, will you withdraw your vote?','d6dd6b32b11be99f38c2962d468a73d329b23838bd33cf5b25c253317bc13f67'],
 ['objection','I signed it. Please put the rollout on hold and withdraw.','067fab339cd6740f0e8d94f3de5b90ca349a9cbc69015becd656a142f86be1e1']
]

export async function sources(){
 return Promise.all(script.map(async([name,,hash])=>{
  const wav=await readFile(new URL('voice/'+name+'.wav',import.meta.url))
  assert.equal(createHash('sha256').update(wav).digest('hex'),hash,'Only the synthetic test phrases are allowed')
  return wav.toString('base64')
 }))
}

export async function installOperator(page,url){
 const origin=new URL(url).origin
 assert(origin.startsWith('http://127.0.0.1:'))
 assert.equal(page.url(),'about:blank')
 await page.addInitScript(({origin,clips})=>{
  if(location.origin!==origin||window!==top)return
  let context,monitor,source,track,opened=0,played=0
  const synthetic={async getUserMedia(options){
   if(!options.audio||options.video!==false||track?.readyState==='live'||opened!==played||!clips[opened])
    throw new Error('Unexpected device request during demonstration')
   if(!context){
    context=new AudioContext({latencyHint:'interactive'})
    monitor=context.createGain()
    monitor.gain.value=.66
    monitor.connect(context.destination)
   }
   await context.resume()
   const samples=Uint8Array.from(atob(clips[opened++]),s=>s.charCodeAt(0))
   source=context.createBufferSource()
   source.buffer=await context.decodeAudioData(samples.buffer)
   const line=context.createMediaStreamDestination()
   source.connect(monitor)
   source.connect(line)
   track=line.stream.getAudioTracks()[0]
   return line.stream
  }}
  Object.defineProperty(navigator,'mediaDevices',{value:synthetic,writable:false,configurable:false})
  window.__caller={
   safe:()=>navigator.mediaDevices===synthetic,
   ready:i=>opened===i+1&&played===i&&track?.readyState==='live',
   stopped:i=>played===i+1&&track?.readyState==='ended',
   async play(i){
    // A fresh caller context can begin before the recorder sees its first
    // stable audio quantum. Only gate this synthetic demonstration source.
    await window.__programme?.waitForTap(context)
    if(!window.__caller.ready(i))throw Error('Test line is not ready')
    return new Promise(done=>{
     source.onended=()=>{played++;done()}
     source.start()
    })
   }
  }
 },{origin,clips:await sources()})
}

export async function speak(page,index){
 const button=page.locator('#drawer [data-go="ptt"]:visible').first()
 await button.scrollIntoViewIfNeeded()
 const box=await button.boundingBox()
 assert(box?.height>12)
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
 await page.mouse.down()
 try{
  await page.waitForFunction(i=>window.__caller.ready(i)&&document.querySelector('.phase')?.textContent==='Listening',index,{timeout:9000})
  await page.evaluate(i=>window.__caller.play(i),index)
  await page.waitForTimeout(120)
 }finally{await page.mouse.up()}
 await page.waitForFunction(i=>window.__caller.stopped(i),index,{timeout:6000})
}

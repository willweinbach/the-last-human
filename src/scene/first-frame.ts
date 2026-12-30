// Keep the facility resident across the tail of the film. Leave enough
// room between draws for the decoder, and the final few frames for the cut.
export function readyForRehearsal(secondsLeft:number,now:number,previous:number){
 return secondsLeft>0.16&&secondsLeft<=3&&now-previous>=350
}

export type SceneSetup<Mesh,Records>={geo?:Mesh;check?:(triangles?:number)=>boolean;records?:Records}

// If the mesh arrives last, no more image callbacks can spread this work
// out. Leave time for film controls and captions before each remaining job.
// A zero-delay timer can run back to back with the next expensive step.
// The camera constructor finishes anything left when the film is skipped.
export async function prepareUnderFilm<Mesh,Records>(
 setup:SceneSetup<Mesh,Records>,current:()=>boolean,upload:()=>Mesh,records:()=>Records,
 yieldToBrowser:()=>Promise<void>=()=>new Promise(resolve=>setTimeout(resolve,12))
){
 if(setup.records||!current())return
 if(!setup.geo){
  setup.geo=upload()
  await yieldToBrowser()
 }
 if(!current())return
 if(setup.check){
  // The incremental check remembers its verdict, including a rejection.
  setup.check()
  await yieldToBrowser()
  if(!current())return
 }
 setup.records=records()
 await yieldToBrowser()
}

/** The first real frame can still be compiling in the driver after draw()
 * returns. Wait off the main thread's critical path before starting a shift.
 * Avoid a blocking readback or gl.finish(), especially during film playback. */
export async function firstFrame(
 gl:WebGL2RenderingContext,
 current:()=>boolean,
 yieldToBrowser:()=>Promise<void>=()=>new Promise(resolve=>setTimeout(resolve,16))
){
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!fence)return
 try{
  gl.flush()
  // Poll once per nominal refresh. A lost device has its own recovery
  // screen. A superseded shift must never open the HUD for its replacement.
  for(let i=0;i<300&&current()&&!gl.isContextLost();i++){
   const status=gl.clientWaitSync(fence,0,0)
   if(status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED)return
   if(status===gl.WAIT_FAILED)return
   await yieldToBrowser()
  }
 }finally{gl.deleteSync(fence)}
}

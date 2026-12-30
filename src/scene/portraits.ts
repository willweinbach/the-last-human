import {agentAt,type Agent,type Room} from '../../shared/site.ts'
import {filtering,type GL} from './assets.ts'

// Accept the original monitor files too. A restored media library can
// predate the 1440p set and should keep animating during an upgrade.
function monitorSize(w:number,h:number){
 return (w===2560&&h===1440)||(w===1024&&h===576)
}

/** One silent optical loop per *occupied* agent room. The caller keeps the
 * still or relay sheet bound for all other rooms, including through doors
 * and in the floor reflection. Video callbacks never mutate WebGL state. */
export interface MovieTexture<T>{
 limit:number
 upload:(source:HTMLVideoElement,previous?:T)=>T
 dispose:(texture:T)=>void
}

function referenceVideo(gl:GL,enabled:boolean):MovieTexture<WebGLTexture>{
 return {
  limit:enabled?gl.getParameter(gl.MAX_TEXTURE_SIZE):0,
  upload(v,previous){
   if(gl.isContextLost())throw Error('Lost monitor')
   const t=previous??gl.createTexture()
   if(!t)throw Error('Monitor unavailable')
   const target=gl.TEXTURE_2D
   gl.bindTexture(target,t)
   if(!previous)filtering(gl,target,true,false,2)
   gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v)
   gl.generateMipmap(target)
   return t
  },
  dispose:t=>gl.deleteTexture(t)
 }
}

export class PortraitStream<T> {
 private output:MovieTexture<T>
 private enabled:boolean
 private readonly textureLimit:number
 private room?:Room
 private video?:HTMLVideoElement
 private texture?:T
 private ready=false
 private dirty=false
 private sample=-1
 private callback?:number
 private lastDraw=0
 private shown=0
 private pendingTime?:number
 private held?:{room:Room;time:number}
 private idle?:ReturnType<typeof setInterval>
 constructor(output:MovieTexture<T>,enabled:boolean){
  this.enabled=enabled
  this.output=output
  this.textureLimit=this.output.limit
 }
 // Hold the sheet at the movie's matching first pose during startup.
 get waiting(){return !!this.video&&!this.ready}
 forRoom(room:Room){
  if(this.ready&&this.room===room)return this.texture
 }
 // Stop decoding immediately on pause. The existing texture stays valid
 // while the same room seeks back to its last presented frame.
 suspend(){
  if(this.room&&this.ready)this.held={room:this.room,time:this.shown}
  this.close()
  this.room=undefined
 }
 /** Call once before binding the scene samplers, with texture unit 0 active. */
 update(room:Room,reduced=false){
  if(!this.enabled)return
  if(reduced)this.held=undefined
  if(document.hidden&&!reduced){this.suspend();return}
  const selected=reduced?undefined:room
  if(this.room!==selected){
   const resume=this.held&&this.held.room===selected?this.held.time:undefined
   this.held=undefined
   this.close()
   this.room=selected
   const agent=selected&&agentAt(selected)
   if(agent)try{this.open(agent,resume)}catch{this.close()}
  }
  const v=this.video
  if(!v)return
  this.lastDraw=performance.now()
  if(v.readyState<2||v.seeking||v.paused)return
  if(typeof v.requestVideoFrameCallback!=='function'){
   const sample=Math.floor(v.currentTime*24)
   if(sample!==this.sample)this.dirty=true
   this.sample=sample
  }
  if(!this.dirty)return
  this.dirty=false
  // A decoder may support a larger frame than the GPU can upload. Keep
  // the relay visible on those devices instead of binding a blank texture.
  if(!monitorSize(v.videoWidth,v.videoHeight)||v.videoWidth>this.textureLimit){
   this.close()
   return
  }
  try{
   this.texture=this.output.upload(v,this.texture)
   this.shown=this.pendingTime??v.currentTime
   this.ready=true
  }catch{this.close()}
 }
 private open(agent:Agent,resume?:number){
  const video=document.createElement('video')
  if(!video.canPlayType('video/mp4; codecs="avc1.640032"')&&
     !video.canPlayType('video/mp4; codecs="avc1.64001f"'))return
  this.video=video
  video.defaultMuted=video.muted=video.playsInline=video.loop=true
  video.disablePictureInPicture=true
  video.disableRemotePlayback=true
  video.preload='auto'
  // Retain the attempted room after a denial. Do not issue another
  // request on every draw if a clip is unavailable or autoplay is off.
  const fail=()=>{if(this.video===video)this.close()}
  video.onerror=video.onpause=fail
  const mark:VideoFrameRequestCallback=(_,frame)=>{
   if(this.video!==video)return
   this.pendingTime=frame?.mediaTime
   this.dirty=true
   this.callback=video.requestVideoFrameCallback(mark)
  }
  if(typeof video.requestVideoFrameCallback==='function')
   this.callback=video.requestVideoFrameCallback(mark)
  video.src='/instruments/'+agent+'.mp4'
  if(resume!==undefined){
   video.currentTime=resume
   this.ready=true
  }
  this.idle=setInterval(()=>{
   // Rendering stops entirely in the pause menu and on the report.
   if(document.hidden||performance.now()-this.lastDraw>1000)this.suspend()
  },1000)
  void video.play().catch(fail)
 }
 private close(){
  const v=this.video
  this.video=undefined
  this.ready=this.dirty=false
  this.sample=-1
  this.pendingTime=undefined
  if(!v)return
  clearInterval(this.idle)
  if(this.callback!==undefined)v.cancelVideoFrameCallback(this.callback)
  this.callback=undefined
  v.onerror=v.onpause=null
  v.pause()
  v.removeAttribute('src')
  v.load()
 }
 dispose(){
  this.enabled=false
  this.held=undefined
  this.close()
  if(this.texture)this.output.dispose(this.texture)
  this.texture=undefined
 }
}

export class Portraits extends PortraitStream<WebGLTexture> {
 constructor(gl:GL,enabled:boolean){super(referenceVideo(gl,enabled),enabled)}
}

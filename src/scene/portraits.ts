import {agentAt,type Agent,type Room} from '../../shared/site.ts'
import type {GL} from './assets.ts'

const width=1024,height=576

/** One silent optical loop per *occupied* agent room. The caller keeps the
 * still or relay sheet bound for all other rooms, including through doors
 * and in the floor reflection. Video callbacks never mutate WebGL state. */
export class Portraits {
 private gl:GL
 private enabled:boolean
 private room?:Room
 private video?:HTMLVideoElement
 private texture?:WebGLTexture
 private ready=false
 private dirty=false
 private sample=-1
 private callback?:number
 private lastDraw=0
 private idle?:ReturnType<typeof setInterval>
 constructor(gl:GL,enabled:boolean){
  this.gl=gl
  this.enabled=enabled
 }
 // Hold the sheet at the movie's matching first pose during startup.
 get waiting(){return !!this.video&&!this.ready}
 forRoom(room:Room){
  if(this.ready&&this.room===room)return this.texture
 }
 /** Call once before binding the scene samplers, with texture unit 0 active. */
 update(room:Room,reduced=false){
  if(!this.enabled)return
  const selected=reduced||document.hidden?undefined:room
  if(this.room!==selected){
   this.close()
   this.room=selected
   const agent=selected&&agentAt(selected)
   if(agent)try{this.open(agent)}catch{this.close()}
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
  const gl=this.gl,target=gl.TEXTURE_2D
  if(v.videoWidth!==width||v.videoHeight!==height||gl.isContextLost()){
   this.close()
   return
  }
  try{
   if(!this.texture){
    const texture=gl.createTexture()
    if(!texture){this.close();return}
    this.texture=texture
    gl.bindTexture(target,texture)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   }else gl.bindTexture(target,this.texture)
   // Direct whole-frame uploads avoided the synchronous stall measured
   // on WebKit when copying video into immutable subimage storage.
   gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v)
   gl.generateMipmap(target)
   this.ready=true
  }catch{this.close()}
 }
 private open(agent:Agent){
  const video=document.createElement('video')
  if(!video.canPlayType('video/mp4; codecs="avc1.64001f"'))return
  this.video=video
  video.defaultMuted=video.muted=video.playsInline=video.loop=true
  video.disablePictureInPicture=true
  video.disableRemotePlayback=true
  video.preload='auto'
  // Retain the attempted room after a denial. Do not issue another
  // request on every draw if a clip is unavailable or autoplay is off.
  const fail=()=>{if(this.video===video)this.close()}
  video.onerror=video.onpause=fail
  const mark=()=>{
   if(this.video!==video)return
   this.dirty=true
   this.callback=video.requestVideoFrameCallback(mark)
  }
  if(typeof video.requestVideoFrameCallback==='function')
   this.callback=video.requestVideoFrameCallback(mark)
  video.src='/instruments/'+agent+'.mp4'
  this.idle=setInterval(()=>{
   // Rendering stops entirely in the pause menu and on the report.
   if(document.hidden||performance.now()-this.lastDraw>1000){
    this.close()
    this.room=undefined
   }
  },1000)
  void video.play().catch(fail)
 }
 private close(){
  const v=this.video
  this.video=undefined
  this.ready=this.dirty=false
  this.sample=-1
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
  this.close()
  if(this.texture)this.gl.deleteTexture(this.texture)
  this.texture=undefined
 }
}

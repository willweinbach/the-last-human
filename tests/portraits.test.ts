import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {Portraits} from '../src/scene/portraits.ts'
import {crop,cut,takes} from '../tools/portraits/cut.ts'

test('each DCI take fills the panel and advances one rendered pose through both reversals and the seam',()=>{
 for(const name of agents){
  const {first,last}=takes[name]
  const {still,sheet,loop}=cut(first,last)
  const {width,height,left,top}=crop(name)
  assert.equal(width*9,height*16)
  assert.ok(width>=2560&&height>=1440,'Monitor print must not enlarge its source')
  assert.ok(left>=0&&top>=0&&left+width<=4096&&top+height<=2160)
  assert.equal(new Set(sheet).size,16)
  assert.equal(sheet[8],still)
  assert.equal(loop[0],still)
  assert.equal(loop.length,name==='ada'?238:262)
  assert.equal(Math.min(...loop),first)
  assert.equal(Math.max(...loop),last)
  for(const [i,n] of loop.entries())assert.equal(Math.abs(n-loop[(i+1)%loop.length]),1)
 }
 assert.throws(()=>cut(5,18))
})

class Clip {
 src='';paused=true;currentTime=0;readyState=2;seeking=false
 muted=false;defaultMuted=false;playsInline=false;loop=false
 videoWidth=2560;videoHeight=1440;released=0;cancelled=0
 cb?:(now?:number,frame?:{mediaTime:number})=>void
 onerror?:(()=>void)|null
 canPlayType(){return 'probably'}
 play(){this.paused=false;return Promise.resolve()}
 pause(){this.paused=true}
 load(){this.released++}
 removeAttribute(name:string){assert.equal(name,'src');this.src=''}
 requestVideoFrameCallback(fn:()=>void){this.cb=fn;return 0}
 cancelVideoFrameCallback(handle:number){assert.equal(handle,0);this.cancelled++;this.cb=undefined}
}
function fixture(t:TestContext,init?:(video:Clip)=>void,textureLimit=4096){
 const clips:Clip[]=[]
 const page={hidden:false,createElement(name:string){
  assert.equal(name,'video')
  const clip=new Clip()
  clips.push(clip)
  init?.(clip)
  return clip
 }}
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document')
 Object.defineProperty(globalThis,'document',{value:page,configurable:true})
 const gl={
  textures:0,copies:0,mips:0,deletes:0,lost:false,
  MAX_TEXTURE_SIZE:3379,
  getParameter(key:number){assert.equal(key,this.MAX_TEXTURE_SIZE);return textureLimit},
  createTexture(){this.textures++;return {}},
  bindTexture(){},texParameteri(){},getExtension(){return null},
  texImage2D(...args:unknown[]){assert.equal(args.at(-1),clips.at(-1));this.copies++},
  generateMipmap(){this.mips++},
  isContextLost(){return this.lost},
  deleteTexture(){this.deletes++}
 }
 const relay=new Portraits(gl as unknown as WebGL2RenderingContext,true)
 t.after(()=>{
  relay.dispose()
  if(descriptor)Object.defineProperty(globalThis,'document',descriptor)
  else Reflect.deleteProperty(globalThis,'document')
 })
 return {gl,clips,relay,page}
}

test('silent video advances only on a fresh decoder callback, with one upload shared by both render passes',t=>{
 const {gl,clips,relay}=fixture(t)
 relay.update('ops')
 const a=clips[0]
 assert.equal(a.src,'/instruments/ada.mp4')
 assert.ok(a.muted&&a.defaultMuted&&a.playsInline&&a.loop)
 assert.ok(relay.waiting)
 assert.equal(relay.forRoom('ops'),undefined)
 a.cb!()
 assert.equal(gl.copies,0)
 relay.update('ops')
 const first=relay.forRoom('ops')
 assert.ok(first)
 assert.ok(!relay.waiting)
 assert.equal(relay.forRoom('archive'),undefined)
 assert.equal(relay.forRoom('compute'),undefined)
 for(let i=0;i<25;i++)relay.update('ops')
 assert.equal(gl.copies,1)
 a.cb!();a.cb!()
 a.seeking=true
 relay.update('ops')
 assert.equal(gl.copies,1)
 a.seeking=false
 relay.update('ops')
 assert.equal(gl.copies,2)
 assert.equal(gl.mips,2)
 assert.equal(gl.textures,1)
 assert.equal(relay.forRoom('ops'),first)
})

test('a tilted monitor can use two anisotropic samples without changing its upload schedule',t=>{
 const {relay,gl,clips}=fixture(t)
 const applied:number[]=[]
 Object.assign(gl,{
  getExtension:(name:string)=>name==='EXT_texture_filter_anisotropic'
   ?{MAX_TEXTURE_MAX_ANISOTROPY_EXT:1,TEXTURE_MAX_ANISOTROPY_EXT:2}:null,
  getParameter:()=>8,
  texParameterf:(_:number,param:number,value:number)=>{assert.equal(param,2);applied.push(value)}
 })
 relay.update('archive')
 for(let n=0;n<3;n++){clips[0].cb!();relay.update('archive')}
 assert.deepEqual(applied,[2])
 assert.equal(gl.copies,3)
 assert.equal(gl.textures,1)
})

test('a room switch retires the old decoder and stale results cannot overwrite a new actor or survive disposal',t=>{
 const {gl,clips,relay}=fixture(t)
 relay.update('ops')
 const a=clips[0],late=a.cb!,error=a.onerror!
 a.cb!()
 relay.update('ops')
 const texture=relay.forRoom('ops')
 relay.update('archive')
 const b=clips[1]
 assert.equal(b.src,'/instruments/atlas.mp4')
 assert.ok(a.paused&&a.released===1&&a.cancelled===1)
 late();error()
 relay.update('archive')
 assert.equal(relay.forRoom('archive'),undefined)
 assert.equal(gl.copies,1)
 b.cb!()
 relay.update('archive')
 assert.equal(relay.forRoom('archive'),texture)
 relay.update('compute')
 const c=clips[2],last=c.cb!
 assert.equal(c.src,'/instruments/eve.mp4')
 relay.dispose();relay.dispose()
 last()
 relay.update('compute')
 assert.equal(clips.length,3)
 assert.equal(c.released,1)
 assert.equal(gl.textures,1)
 assert.equal(gl.deletes,1)
 assert.equal(gl.copies,2)
})

test('compact, hidden, unoccupied and reduced-motion views require no decoder or additional texture',t=>{
 const {gl,page,clips,relay}=fixture(t)
 const compact=new Portraits(gl as unknown as WebGL2RenderingContext,false)
 compact.update('archive')
 compact.dispose()
 relay.update('lobby')
 relay.update('staff')
 relay.update('plant')
 relay.update('spine')
 relay.update('compute',true)
 page.hidden=true
 relay.update('ops')
 assert.equal(clips.length,0)
 page.hidden=false
 relay.update('ops')
 relay.update('ops',true)
 assert.equal(clips[0].released,1)
 assert.equal(gl.textures,0)
})

test('blocked autoplay and a missing file return to the relay without a retry every draw',async t=>{
 const {relay,gl,clips}=fixture(t,v=>{v.play=()=>Promise.reject(new Error('Autoplay denied'))})
 relay.update('compute')
 await Promise.resolve()
 for(let n=0;n<20;n++)relay.update('compute')
 assert.equal(clips.length,1)
 assert.equal(clips[0].released,1)
 assert.equal(gl.copies,0)
 assert.ok(!relay.waiting)
 relay.update('archive')
 clips[1].onerror!()
 relay.update('archive')
 assert.equal(clips.length,2)
 assert.equal(clips[1].released,1)
 assert.ok(!relay.forRoom('archive'))
})

test('a browser without frame callbacks samples the 24 fps playhead, including its wraparound',t=>{
 const {gl,clips,relay}=fixture(t,v=>Object.defineProperty(v,'requestVideoFrameCallback',{value:undefined}))
 relay.update('ops')
 const a=clips[0]
 a.currentTime=.012
 relay.update('ops')
 assert.equal(gl.copies,1)
 a.currentTime=.047
 relay.update('ops')
 a.currentTime=0
 relay.update('ops')
 assert.equal(gl.copies,3)
})

test('restored 576p monitor media continues playing until the 1440p movies are installed',t=>{
 const {gl,clips,relay}=fixture(t,v=>{v.videoWidth=1024;v.videoHeight=576},2048)
 relay.update('ops')
 clips[0].cb!()
 relay.update('ops')
 assert.equal(gl.copies,1)
 assert.ok(relay.forRoom('ops'))
})

test('a decoder with a 2048-pixel texture limit leaves the fallback visible for 1440p media',t=>{
 const {gl,clips,relay}=fixture(t,undefined,2048)
 relay.update('ops')
 clips[0].cb!()
 relay.update('ops')
 assert.equal(gl.copies,0)
 assert.equal(gl.textures,0)
 assert.equal(clips[0].released,1)
 assert.ok(!relay.forRoom('ops'))
})

test('bad media dimensions, failed uploads and WebGL loss leave a usable fallback',t=>{
 const {gl,relay,clips}=fixture(t)
 relay.update('compute')
 clips[0].videoWidth=400
 clips[0].cb!()
 relay.update('compute')
 assert.equal(gl.copies,0)
 assert.equal(clips[0].released,1)
 relay.update('archive')
 clips[1].cb!()
 gl.texImage2D=()=>{throw new Error('Upload refused')}
 relay.update('archive')
 assert.ok(!relay.forRoom('archive'))
 assert.equal(clips[1].released,1)
 relay.update('ops')
 clips[2].cb!()
 gl.lost=true
 relay.update('ops')
 assert.equal(clips[2].released,1)
 assert.equal(gl.mips,0)
})

test('an unsupported H.264 profile keeps the existing sheet without setting a media URL',t=>{
 const {relay,gl,clips}=fixture(t,v=>{v.canPlayType=()=>''})
 for(let i=0;i<10;i++)relay.update('archive')
 assert.equal(clips.length,1)
 assert.equal(clips[0].src,'')
 assert.equal(gl.textures,0)
 assert.ok(!relay.waiting)
})

test('an abandoned menu releases its decoder, and returning to the same room starts a fresh one',t=>{
 const {relay,clips}=fixture(t)
 let now=1
 t.mock.method(performance,'now',()=>now)
 t.mock.timers.enable({apis:['setInterval']})
 relay.update('ops')
 now+=1600
 t.mock.timers.tick(1600)
 assert.equal(clips[0].released,1)
 relay.update('ops')
 assert.equal(clips.length,2)
 assert.equal(clips[1].src,'/instruments/ada.mp4')
 relay.dispose()
})

test('same-room resume holds the uploaded pose through the seek, ignoring later undrawn frames',t=>{
 const {relay,clips,gl}=fixture(t)
 relay.update('ops')
 const a=clips[0]
 a.currentTime=2.35
 a.cb!(0,{mediaTime:56/24})
 relay.update('ops')
 const pose=relay.forRoom('ops')
 assert.ok(pose)
 a.currentTime=3.1
 a.cb!()
 relay.suspend()
 assert.equal(a.released,1)
 assert.equal(relay.forRoom('ops'),undefined)
 relay.update('ops')
 const b=clips[1]
 assert.equal(b.currentTime,56/24)
 assert.equal(relay.forRoom('ops'),pose)
 assert.equal(gl.textures,1)
 b.seeking=true
 b.cb!()
 relay.update('ops')
 assert.equal(gl.copies,1)
 b.seeking=false
 relay.update('ops')
 assert.equal(gl.copies,2)
 assert.equal(relay.forRoom('ops'),pose)
})

test('a held pose never leaks into another room or survives reduced motion or a failed restart',t=>{
 const {relay,clips}=fixture(t)
 relay.update('ops')
 clips[0].currentTime=4
 clips[0].cb!()
 relay.update('ops')
 relay.suspend()
 relay.update('archive')
 assert.equal(clips[1].currentTime,0)
 assert.equal(relay.forRoom('archive'),undefined)
 clips[1].currentTime=5
 clips[1].cb!()
 relay.update('archive')
 relay.suspend()
 relay.update('archive',true)
 relay.update('archive')
 assert.equal(clips[2].currentTime,0)
 assert.equal(relay.forRoom('archive'),undefined)
 clips[2].currentTime=3
 clips[2].cb!()
 relay.update('archive')
 relay.suspend()
 relay.update('archive')
 assert.equal(clips[3].currentTime,3)
 clips[3].onerror!()
 assert.equal(relay.forRoom('archive'),undefined)
 assert.ok(!relay.waiting)
})

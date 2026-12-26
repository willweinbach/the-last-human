import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/chakra-petch/latin-600.css'
import {Camera,type Quality} from './scene/camera.ts'
import {Walking,basis,type Pose} from '../shared/walk.ts'
import {newIncident} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {approach,roomAt,gates,stationNames,stations,type StationID} from '../shared/site.ts'
import {Wayfinding} from '../shared/paths.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {exchange} from '../shared/story/conversation.ts'
const read=document.querySelector('output')!
const query=new URLSearchParams(location.search)
const number=(id:string,def:number)=>query.has(id)?Number(query.get(id)):def
const canvas=document.querySelector('canvas')!
async function main(){
 const camera=await Camera.ready(canvas,(query.get('q')??'high') as Quality,(v,m)=>read.textContent=Math.floor(100*v)+'   '+m,{
  fourK:query.get('fourK')==='1',pages:!query.has('base'),gloss:number('gloss',1),aa:number('aa',(query.get('q')??'high')==='high'?4:0),mirror:!query.has('flat'),exposure:number('ev',1.26),lux:number('lux',2.78),scale:number('pixel',1),glow:number('glow',.38),contact:!query.has('na')
 })
 const gl=camera.gl
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const story=newIncident(4107),w=new Walking(camera.level.solids)
 const paths=new Wayfinding(w)
 const perf:number[]=[]
 let fov=number('lens',query.has('match')?44.096:66),time=0,last=performance.now(),running=!query.has('still'),lamp=false,manual:Pose|null=null,step=0
 const put=(x:number,y:number,z:number,tx:number,ty:number,tz:number,lens=fov)=>{
  const yaw=Math.atan2(tx-x,z-tz),pitch=Math.atan2(ty-y,Math.hypot(tx-x,tz-z))
  w.set(x,z,yaw,pitch)
  manual={...w.pose(0),y};fov=lens
 }
 const key=new Set<string>()
 addEventListener('keydown',e=>{key.add(e.code);if(e.code==='KeyF')lamp=!lamp})
 addEventListener('keyup',e=>key.delete(e.code))
 window.addEventListener('blur',()=>key.clear())
 canvas.addEventListener('click',()=>canvas.requestPointerLock().catch(()=>{}))
 addEventListener('mousemove',e=>{if(document.pointerLockElement||e.buttons){w.look(e.movementX*.002,-e.movementY*.002);manual=null}})
 addEventListener('resize',()=>camera.resize())
 // Use the reduced-motion pose to hold monitor loops for optical checks.
 // An ordinary visit to the lab still plays the in-world video.
 const poster=query.has('poster')
 const shot=(dt=0)=>{
  time+=dt
  if(!manual){
   const k=(name:string)=>+key.has(name)
   w.step(dt,{forward:k('KeyW')-k('KeyS'),right:k('KeyD')-k('KeyA'),run:key.has('ShiftLeft'),quiet:key.has('AltLeft')},story.gates)
   w.cues=[]
  }
  // Optical test only. The location scout has no microphone or network link.
  camera.draw({walking:w,frame:manual??w.pose(),story,time,dt,torch:lamp,fov,lowMotion:poster,
   transmitting:key.has('KeyV')||query.has('talkLamp')})
  step++
 }
 const run=(now:number)=>{
  const elapsed=now-last;last=now
  if(running){shot(Math.max(0,Math.min(elapsed,80))/1000);perf.push(elapsed);if(perf.length>1500)perf.shift()}
  requestAnimationFrame(run)
 }
 if(query.has('match'))put(0,1.617,11.62,0,1.73,-8.45)
 if(query.has('station')){
  const id=query.get('station')! as StationID
  const [x,z]=approach(id,number('distance',1.5)),p=stations[id].p
  put(x,1.61,z,p[0],p[1],p[2])
 }
 const data=()=>({stream:camera.pages.stats(),draws:camera.drawCalls,tris:camera.physical,width:canvas.width,height:canvas.height,gl:gl.getError(),frame:step,eye:w.pose(),room:w.room,seen:[...camera.rig.rooms]})
 await Promise.all([document.fonts.load('500 18px "IBM Plex Mono"'),document.fonts.load('600 21px "Chakra Petch"')])
 shot(.016)
 const metrics={samples:camera.targets[0].samples,hdr:camera.hdr,renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'WebGL 2',...data()}
 read.textContent=''
 document.title='Scout ready'
 Object.assign(window,{lab:{camera,w,story,paths,gl,perf,data,metrics,put,shot,get step(){return step},run:(yes:boolean)=>running=yes,move:(x:number,z:number,yaw:number,pitch:number)=>{w.set(x,z,yaw,pitch);manual=null},lock:(x:boolean)=>lamp=x,advance,inspect,exchange,execute}})
 console.log(JSON.stringify(metrics))
 requestAnimationFrame(run)
}
main().catch(e=>{read.textContent=String(e);console.error(e);document.title='Scout error'})

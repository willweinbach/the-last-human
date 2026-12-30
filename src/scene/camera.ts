import {depthMode,mirrorSide,reverseProjection} from './depth.ts'
import {filmCube} from './film-cube.ts'
import {trayLight} from './receipt.ts'
import {atlasShader} from './atlas-layers.ts'
import {sheetID,SURFACE_CAPACITY} from '../../shared/surface-id.ts'
import {Matrix4,PerspectiveCamera,Frustum,Vector3} from 'three'
import {circuits,type LevelIndex} from '../../shared/level.ts'
import {clamp,agentAt,agents,gateNames,gates,roomAt,locations,type Room,type Vec} from '../../shared/site.ts'
import {finishSlot} from './finish-slot.ts'
import {sheets,type Sheet} from '../../shared/library.ts'
import {finish,finishIndex} from '../../shared/finish.ts'
import {plates,PRINT} from '../../shared/plates.ts'
import {finalMinute} from './set.ts'
import {probes,type Grid} from '../../shared/probe.ts'
import {basis} from '../../shared/walk.ts'
import {prepareScene,startEarly} from './open-scene.ts'
import {prepareUnderFilm,type SceneSetup} from './first-frame.ts'
import {prepare,required,type Bundle,type Textures,type Quality,type GL,type Progress} from './assets.ts'
import {Rig,type Shot} from './set.ts'
export {Rig}
import {Portraits} from './portraits.ts'
import {Records} from './records.ts'
import {PagePool} from './pages.ts'
import {leafPhases} from './page-view.ts'
import {Visibility} from './visibility.ts'
import {Program,Target,cluster,geometry,equalFaceData,faceCheck} from './gpu.ts'
import {pixelRatio,raster,type Sizing} from './raster.ts'
import fullVS from './full.vert?raw'
import siteVS from './site.vert?raw'
import siteFS from './site.frag?raw'
import shineFS from './light.frag?raw'
import finishFS from './finish.frag?raw'
export type {Shot,Quality}
type Options={fourK?:boolean;sizing?:Sizing;scale?:number;exposure?:number;lux?:number;glow?:number;mirror?:boolean;detail?:number;contact?:boolean;aa?:number;gloss?:number;pages?:boolean}
type LoadOptions=Options&{direct?:boolean;duringFilm?:()=>boolean}
const defineShader=(source:string,...defs:string[])=>
 defs.length?source.replace('#version 300 es','#version 300 es\n'+defs.map(d=>'#define '+d).join('\n')):source
const isIdentityPose=(pose:Matrix4,id:Matrix4)=>{
 if(pose===id)return true
 const e=pose.elements
 return e[0]===1&&e[5]===1&&e[10]===1&&e[15]===1&&
  e[12]===0&&e[13]===0&&e[14]===0&&e[1]===0&&e[2]===0&&e[3]===0&&
  e[4]===0&&e[6]===0&&e[7]===0&&e[8]===0&&e[9]===0&&e[11]===0
}
const vertexMode=()=>typeof location==='undefined'?null:new URLSearchParams(location.search).get('motion17')
type Mesh=ReturnType<typeof geometry>
type Staged=SceneSetup<Mesh,Records>
function releaseMesh(gl:GL,mesh:Mesh){
 for(const view of mesh.views)gl.deleteVertexArray(view)
 for(const buffer of mesh.buffers)gl.deleteBuffer(buffer)
}
export class Camera {
 readonly firstVertex:boolean
 readonly motion17:boolean
 private corner?:{provokingVertexWEBGL(mode:number):void;LAST_VERTEX_CONVENTION_WEBGL:number}
 private readonly clipControl:ReturnType<typeof depthMode>
 private readonly negative=new Matrix4()
 private readonly agx:WebGLTexture
 canvas:HTMLCanvasElement;gl:GL;q:Quality;hdr:boolean
 rig:Rig;level:LevelIndex;set:Program;setOpaque:Program;setMirror:Program;glow:Program;grade:Program;textures:Textures
 private receipt?:{pose:Matrix4,roller:number}
 private reflectedClip=new Matrix4()
 private guideP:[number,number,number,number]=[0,0,0,0]
 private guideC:[number,number,number]=[0,0,0]
 private torchLevel=0
 private forwardDir:[number,number,number]=[0,0,-1]
 private panelLayout:[number,number,number,number]=[1,1,-1,0]
 private panelRows:[number,number,number,number]=[-1,0,1,0]
 groups:WebGLTexture;shadow:WebGLTexture;geo:Mesh;pack:WebGLTexture
 camera=new PerspectiveCamera(69,1,.041,94)
 clip=new Matrix4();eye=new Vector3();test=new Frustum();flip=new Matrix4().makeScale(1,-1,1)
 visibility:Visibility;pages:PagePool;portraits:Portraits
 private records:Records
 fields:Record<Room,Grid>
 targets:Target[]=[]
 physical=0;drawCalls=0;w=0;h=0
 options:Required<Options>
 constructor(canvas:HTMLCanvasElement,gl:GL,q:Quality,b:Bundle,textures:Textures,options:Options,pages?:PagePool,staged?:Staged){
  this.canvas=canvas;this.gl=gl;this.q=q
  this.clipControl=depthMode(gl)
  this.hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
  this.options={fourK:false,sizing:'fixed',scale:1,exposure:1.34,lux:2.78,glow:.38,mirror:q!=='compact',detail:q==='high'?3:q==='compact'?1:2,contact:q!=='compact',aa:q==='high'?4:0,gloss:1,pages:true,...options}
  this.fields=probes(b.level.solids).grids
  this.textures=textures;this.level=b.level;this.rig=new Rig(b.level)
  this.visibility=new Visibility(gl,b)
  const runs=this.visibility.pack(b)
  this.geo=staged?.geo??geometry(gl,b,runs)
  if(runs)this.visibility.views=this.geo.views
  // Packing needs consistent flat face fields, independent of which
  // corner the driver uses. The extension only avoids index translation.
  const mode=vertexMode()
  const ext=mode==='0'||mode==='shader'?null:gl.getExtension('WEBGL_provoking_vertex')
  const usable=!!(ext&&typeof ext.provokingVertexWEBGL==='function'&&
   Number.isInteger(ext.FIRST_VERTEX_CONVENTION_WEBGL)&&Number.isInteger(ext.LAST_VERTEX_CONVENTION_WEBGL))
  const compatible=mode!=='0'&&(staged?.check?.()??equalFaceData(b.vertices,b.indices))
  const fragment=atlasShader(siteFS,textures.maps)
  // Queue all shader compilations up front so ANGLE/Metal can compile
  // variants in parallel across CPU cores before checking link status.
  const pending:Program[]=[]
  const queue=(vert:string,frag:string)=>{
   const program=new Program(gl,vert,frag,true)
   pending.push(program)
   return program
  }
  const buildScene=(packed:boolean)=>{
   const defs=packed?['PACKED_SCENE']:[]
   const vs=defineShader(siteVS,...defs)
   const set=queue(vs,defineShader(fragment,...defs,'PASS_PRIMARY'))
   const setOpaque=queue(defineShader(siteVS,...defs,'PASS_OPAQUE'),defineShader(fragment,...defs,'PASS_OPAQUE'))
   const setMirror=queue(vs,defineShader(fragment,...defs,'PASS_MIRROR'))
   set.verify();setOpaque.verify();setMirror.verify()
   return {set,setOpaque,setMirror}
  }
  try{
   const glow=queue(fullVS,shineFS),grade=queue(fullVS,finishFS)
   let fast:ReturnType<typeof buildScene>|undefined
   if(compatible&&mode!=='first'){
    const start=pending.length
    try{fast=buildScene(true)}
    catch{
     // Later variants may still be linking. Drop those too before retrying.
     for(const program of pending.splice(start))program.dispose()
    }
   }
   this.motion17=!!fast
   this.firstVertex=compatible&&usable&&(this.motion17||mode==='first')
   const active=fast??buildScene(false)
   this.set=active.set;this.setOpaque=active.setOpaque;this.setMirror=active.setMirror
   this.glow=glow.verify()
   this.grade=grade.verify()
  }catch(error){
   for(const program of pending)program.dispose()
   throw error
  }
  const lamps=cluster(gl,b.level,[this.set.id,this.setOpaque.id,this.setMirror.id],this.motion17,b.depth)
  this.shadow=lamps.shadow
  this.groups=lamps.groups;this.geo.buffers.push(...lamps.buffers)
  this.agx=filmCube(gl)
  this.pages=pages??new PagePool(gl,q,textures.catalog)
  this.portraits=new Portraits(gl,q!=='compact'&&b.used.has(117))
  this.records=staged?.records??new Records(gl,q==='compact',b.level.lamps)
  const tray=trayLight(b)
  if(tray)this.receipt={pose:this.rig.transforms[tray.actor],roller:tray.roller}
  // One lookup per vertex, independent of the browser's uniform vector
  // limit. Unit 16 is a vertex texture unit, leaving 0..15 for fragments.
  const lookup=new Float32Array(SURFACE_CAPACITY*4)
  const coat=(id:number)=>[textures.ids[finishIndex(id)]+finish(id).strength,1/finish(id).span]
  for(let k=0;k<sheets.length;k++){
   const i=sheetID(k)
   lookup.set([finishSlot(i,textures.ids[i]),textures.layers[i],...coat(i)],4*i)
  }
  for(let i=0;i<plates.length;i++)lookup.set([finishSlot(i+PRINT,textures.photoIDs[i]),1,...coat(i+PRINT)],4*(i+PRINT))
  // The sign of the normalization factor indicates native US/VS order.
  // It is constant across the face and costs no varying or sampler.
  for(const [id,master] of textures.catalog.entries())if(master?.portrait)lookup[id*4+1]*=-1
  this.pack=required(gl.createTexture(),'surface registration')
  gl.bindTexture(gl.TEXTURE_2D,this.pack)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,SURFACE_CAPACITY,1,0,gl.RGBA,gl.FLOAT,lookup)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  const layer=(n:Sheet)=>textures.ids[sheetID(sheets.indexOf(n))]||0
  // Keep the room's original shader if a strip array has changed.
  const strips=(room:Room,length:number,x:number[],z:number[],office=false)=>{
   const ls=b.level.lamps.map((l,i)=>({l,i})).filter(({l})=>
    l.room===room&&l.circuit==='house'&&Math.abs(l.size[1]-length)<.001)
   const aligned=ls.length===x.length*z.length&&ls.every(({l,i},k)=>{
    const col=room==='plant'?k%x.length:Math.floor(k/z.length)
    const row=room==='plant'?Math.floor(k/x.length):k%z.length
    return i===ls[0].i+k&&Math.abs(l.p[0]-x[col])<.32&&Math.abs(l.p[2]-z[row])<.001&&
     l.n[1]<-.999&&(office?l.u[0]>.999:l.u[2]<-.999)
   })
   return aligned?ls[0].i:-1
  }
  const stripBanks:[number,number,number,number]=[
   strips('ops',2.651,[-9.64,-5.77,-1.84,1.84,5.77,9.64],[-14.989,-18.402,-22.18]),
   strips('staff',2.182,[-5.54,-9.31,-13.49,-17.59],[2.275,6.58,10.832],true),
   strips('plant',2.42,[5.34,9.82,14.39,18.62],[2.18,5.52,7.69,11.61]),
   strips('lobby',6.466,[0],[18.262,19.812])
  ]
  const invShadow:[number,number]=[1/lamps.shadowSize[0],1/lamps.shadowSize[1]]
  const staticSamplers:[string,number][]=[
   ['uBase',0],['uDetail',1],['uText',2],['uIrradiance',3],['uSky',4],['uPanels',5],['uMachines',6],
   ['uFixtures',7],['uGroups',8],['uMirror',9],['uField',10],['uPhotographs',11],['uCast',12],
   ['uAddress',13],['uNative',14],['uRelief',15],['uStock',16]
  ]
  for(const program of [this.set,this.setOpaque,this.setMirror]){
   program.bind()
   for(const [name,unit] of staticSamplers)program.i(name,unit)
   program.f('uResident',this.pages.size)
   program.xy('uFixturesInvSize',...invShadow)
   if(tray){program.v4('uPaperFace',...tray.face);program.v4('uPaperEdge',...tray.edge)}
   program.v4('uStripBanks',...stripBanks)
   program.xy('uLightStep',1/b.level.lightWidth,1/b.level.lightHeight)
   program.f('uFloorWear',layer('floorWear'))
   program.v4('uWear',layer('grime'),layer('screen'),layer('rain'),layer('glass'))
   program.v4('uExtra',layer('vinyl'),layer('pigment'),layer('optical'),layer('charcoal'))
   program.v4('uTouch',layer('swirls'),layer('fingerprint'),layer('scuff'),layer('ventDust'))
  }
  this.glow.bind().i('uFrame',0)
  const gradeProgram=this.grade.bind()
  gradeProgram.i('uFrame',0);gradeProgram.i('uGlow',1);gradeProgram.i('uWide',2);gradeProgram.i('uDepth',3);gradeProgram.i('uAgX',4)
  const control=this.clipControl
  gradeProgram.xy('uDepthAB',control?.041/94:1,control?1-.041/94:.041/94-1)
  gl.clearColor(.003,.005,.009,1)
  control?.clipControlEXT(control.LOWER_LEFT_EXT,control.ZERO_TO_ONE_EXT)
  gl.clearDepth(control?0:1)
  gl.cullFace(gl.BACK);gl.depthFunc(control?gl.GEQUAL:gl.LEQUAL)
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  this.resize()
  if(this.firstVertex){
   ext.provokingVertexWEBGL(ext.FIRST_VERTEX_CONVENTION_WEBGL)
   // A constructor closure also retains the decoded level and all
   // three upload buffers. Keep only the extension for restoration.
   this.corner=ext
  }
 }
 static async ready(canvas:HTMLCanvasElement,q:Quality,on:Progress,{direct=false,duringFilm,...opts}:LoadOptions={},cached?:Bundle){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
  if(!gl)throw Error('Enable WebGL 2 to enter the facility.')
  on(.04,'Opening Kestrel')
  let pages:PagePool|undefined,pending:Bundle|undefined
  const staged:Staged={}
  try{
   // Keep the compact retry and touch-first path at their previous peak.
   const early=q!=='compact'&&startEarly(direct||!!duringFilm?.(),document.hidden,navigator)
   const [b,tex]=await prepareScene(on,cached,early,(source,controller,report)=>{
    const pulse:Progress=(v,m)=>{
     if(controller.signal.aborted)return
     report(v,m)
     if(pages&&!document.hidden)pages.warm(performance.now())
     // A completed image gives other decodes time to run while the
     // main thread prepares the original mesh and checks its flat data.
     if(!pending)return
     if(!staged.geo)staged.geo=geometry(gl,pending,pending.visibilityPlan?.pages)
     else if(staged.check?.(65536)&&document.fonts.status==='loaded'){
      // Keep the twelve canvas-to-array transfers out of the same
      // task as the mesh upload or camera shader compilation.
      const lamps=pending.level.lamps
      pending=undefined
      staged.records=new Records(gl,false,lamps)
     }
    }
    const lead=direct&&q==='high'&&opts.fourK&&opts.pages!==false&&!document.hidden
    return prepare(gl,q,source,pulse,opts.fourK,lead?(catalog,admit)=>{
     pages=new PagePool(gl,q,catalog)
     pages.prime(admit)
    }:undefined,controller)
   },stale=>{
    pages?.dispose()
    pages=undefined
    if(stale)for(const t of stale.stack)gl.deleteTexture(t)
   },bundle=>{
    // Only the final bundle has a verified visibility plan. Leave the
    // compact retry and main-thread index packing at their previous peak.
    if(q==='compact'||!bundle.visibilityPlan)return
    pending=bundle
    if(vertexMode()!=='0')staged.check=faceCheck(bundle.vertices,bundle.indices)
   })
   on(.93,'Focusing the camera')
   if(pending&&duringFilm){
    await prepareUnderFilm(staged,()=>!document.hidden&&duringFilm(),
     ()=>geometry(gl,b,b.visibilityPlan?.pages),()=>new Records(gl,false,b.level.lamps))
   }
   const c=new Camera(canvas,gl,q,b,tex,opts,pages,staged)
   const error=gl.getError()
   if(error!==gl.NO_ERROR)throw Error('Graphics initialization failed ('+error+').')
   on(1,'Ready for entry')
   return c
  }catch(error){
   pages?.dispose()
   staged.records?.dispose()
   if(staged.geo)releaseMesh(gl,staged.geo)
   throw error
  }
 }
 resize(width?:number,height?:number,supersample:1|2=1){
  const q=this.q
  const ratio=pixelRatio(q,devicePixelRatio)
  const rect=this.canvas.getBoundingClientRect()
  const w=width||Math.floor((rect.width||innerWidth)*ratio*this.options.scale)
  const h=height||Math.floor((rect.height||innerHeight)*ratio*this.options.scale)
  const limit=Math.min(this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE),this.gl.getParameter(this.gl.MAX_RENDERBUFFER_SIZE))
  const [baseWidth,baseHeight]=raster(w,h,q,this.options.fourK,limit,this.options.sizing)
  // Only the offline gallery camera requests a double-size negative.
  const W=baseWidth*supersample,H=baseHeight*supersample
  if(Math.max(W,H)>limit)throw Error('Capture exceeds this GPU’s render limit')
  if(W===this.w&&H===this.h)return
  const gl=this.gl
  this.canvas.width=this.w=W;this.canvas.height=this.h=H
  for(const target of this.targets)target.dispose()
  const small=(k:number)=>new Target(gl,Math.max(2,W>>k),Math.max(2,H>>k),this.hdr)
  this.targets=[new Target(gl,W,H,this.hdr,true,false,this.options.aa),new Target(gl,mirrorSide(W,limit),mirrorSide(H,limit),this.hdr,true,true),small(2),small(2),small(3),small(3)]
 }
 private bindSceneTextures(){
  const {gl,textures,pages}=this,stack=textures.stack,t2d=gl.TEXTURE_2D,tArr=gl.TEXTURE_2D_ARRAY
  const bind=(unit:number,tex:WebGLTexture,target:number=t2d)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target,tex)}
  bind(0,stack[0],tArr);bind(1,stack[1],tArr);bind(2,stack[2],t2d)
  bind(3,stack[3],textures.maps.light?tArr:t2d);bind(4,stack[4],t2d);bind(5,stack[5],t2d);bind(6,stack[6],t2d)
  bind(7,this.shadow,t2d);bind(8,this.groups,t2d)
  bind(10,stack[7],textures.maps.field?tArr:t2d);bind(11,stack[8],tArr)
  bind(13,pages.index,t2d);bind(14,pages.arrays[0],tArr);bind(15,pages.arrays[1],tArr)
  bind(16,this.pack,t2d)
 }
 private syncFrameUniforms(p:Program,shot:Shot,mirror:boolean){
  const {gl,rig}=this,{story,time}=shot
  p.v4('uPanelLayout',...this.panelLayout)
  p.v4('uPanelRows',...this.panelRows)
  p.f('uSpecular',this.options.gloss)
  p.f('uTime',time);p.f('uGainLight',this.options.lux)
  p.f('uBlackout',rig.blackout)
  p.f('uRestored',story.ending==='isolated'?1:0)
  const failure=story.ending==='released'
  p.xy('uFailure',failure?rig.end:-1,shot.lowMotion?1:0)
  if(failure){
   const battery=rig.reserve
   if(battery){
    p.v4('uBattery',...battery.p,battery.width)
    p.v4('uStrip',...battery.axis,battery.length)
   }else p.v4('uBattery',0,0,0,0)
  }
  gl.uniform1fv(p.u('uPower[0]'),rig.circuits)
  gl.uniform3fv(p.u('uContactStroke'),rig.contactStroke)
  if(!mirror){
   p.xyz('uForward',...this.forwardDir)
   p.f('uTorch',this.torchLevel)
   p.v4('uGuide',...this.guideP)
   if(this.guideP[3]>0)p.xyz('uGuideColor',...this.guideC)
  }
 }
 draw(shot:Shot,interactive=false){
  this.drawCalls=this.physical=0
  const {gl,camera,rig}=this,{frame,story,time}=shot
  rig.frame(shot)
  // Input, radio and rig have advanced. Only defer a live render,
  // never a one-off capture, first frame or resize.
  if(!this.pages.beginDraw(this.w,this.h,interactive?shot.dt:0))return
  const [primary,reflected,a,b,c,d]=this.targets
  this.portraits.update(roomAt(frame.x,frame.z)??shot.walking.room,shot.lowMotion)
  this.textures.displays.update(story,time,false,shot.tapeTime,frame)
  camera.position.set(frame.x,frame.y,frame.z)
  camera.rotation.set(frame.pitch,-frame.yaw,frame.roll,'YXZ')
  camera.aspect=this.w/this.h
  camera.fov=(shot.fov??(camera.aspect<1.1?80:66))+frame.rush*3.9
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  this.eye.copy(camera.position)
  gl.bindVertexArray(this.geo.mesh)
  const panel=this.textures.displays
  this.panelLayout=[panel.ratioX,panel.ratioY,panel.selected,Math.min(1,panel.scale/4)]
  const {companion,split}=panel.layout
  const first=(1-panel.ratioY)*split
  this.panelRows=[companion,first,panel.ratioY+first,1-panel.ratioY-first]
  this.bindSceneTextures()
  const L=basis(frame.yaw,frame.pitch)
  this.forwardDir=L
  // The operator's battery lamp comes on as the ceiling lights go out.
  // Keep a manual lamp setting authoritative when the caller provides it.
  this.torchLevel=shot.torch===undefined?(shot.walking.room==='compute'?.55:.42)*rig.blackout:+shot.torch
  const caller=!story.ending&&rig.blackout<.02&&(shot.dialogue||!shot.phone&&shot.caller)
  if(shot.guide){
   this.guideP=[...shot.guide.p,1];this.guideC=shot.guide.color
  }else if(caller){
   const strength=shot.dialogue?8+2*(shot.strength??0):1.6
   if(caller==='ada'){
    this.guideP=[0,2.25,-12.5,strength];this.guideC=[1,.5,.17]
   }else{
    this.guideP=[caller==='eve'?2.3:-2.3,2.25,-6.6,strength]
    this.guideC=caller==='eve'?[.51,.22,1]:[.11,.73,1]
   }
  }else if(shot.phone&&!story.ending&&rig.blackout<.02){
   this.guideP=shot.phone==='office'?[-2.45,1,6.6,2.6]:[0,1.6,-13,2.6]
   this.guideC=[1,.6,.27]
  }else this.guideP=[0,0,0,0]
  const reflection=this.options.mirror&&frame.pitch<camera.fov*.00873
  if(reflection){
   // Do not sample an attached render target, even on conditional branches.
   gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,this.textures.stack[4])
   this.pass(reflected,shot,true)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,reflected.tex)
   gl.generateMipmap(gl.TEXTURE_2D)
  }else{
   gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,this.textures.stack[4])
  }
  this.pass(primary,shot,false,reflection)
  primary.resolve()
  let read=false
  if(this.options.pages){
   const leaves=leafPhases(shot.walking.doors,rig.bridge)
   read=this.pages.feedback(this.visibility,this.clipControl?this.negative:this.clip,this.pack,this.w,this.h,false,leaves)
  }
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND)
  gl.bindVertexArray(null)
  const shine=this.glow.bind()
  const blur=(from:Target,to:Target,x:number,y:number,extract=0)=>{
   to.bind();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,from.tex)
   shine.xy('stepUV',x/to.w,y/to.h);shine.i('start',extract)
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
  blur(primary,a,.71,0,1);blur(a,b,0,.98);blur(b,c,1.72,0);blur(c,d,0,1.55)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.w,this.h)
  const finish=this.grade.bind()
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,primary.tex)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,b.tex)
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,d.tex)
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,primary.depth!)
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_3D,this.agx)
  finish.xy('uSize',this.w,this.h)
  finish.f('uPixelScale',2*Math.tan(camera.fov*Math.PI/360)/this.h)
  finish.f('uSmooth',primary.samples>1?1:0)
  finish.f('uSeconds',time);finish.f('uFlag',this.options.contact?2:this.q==='compact'?0:1)
  finish.f('uEmergency',(shot.emergency??0)*(1-rig.blackout))
  finish.v4('uGrade',this.options.exposure,shot.intro??1,this.options.glow,finalMinute(story))
  gl.drawArrays(gl.TRIANGLES,0,3)
  this.pages.endDraw(read,interactive&&shot.dt>0)
 }
 pass(target:Target,shot:Shot,mirror:boolean,floor=true){
  const {gl,rig,eye,camera,clip,test}=this
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(mirror)clip.multiply(this.flip)
  target.bind();gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND)
  gl.frontFace(mirror?gl.CW:gl.CCW)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  let projection=clip
  if(mirror){
   // Make the floor the reflected camera's near plane. Projected XY is
   // unchanged. The original clip is kept for conservative CPU culling.
   // In view space every visible elevation above the reflected eye is <=
   // w * (up.z + abs(up.x)*tan(horizontal/2) + abs(up.y)*tan(vertical/2)).
   const up=camera.matrixWorld.elements,ty=Math.tan(camera.fov*Math.PI/360)
   const scale=1.99/Math.max(.03,up[9]+ty*(Math.abs(up[5])+Math.abs(up[1])*camera.aspect))
   projection=this.reflectedClip.copy(clip)
   const m=projection.elements
   // z + w = scale * (world.y - .024). Clip before rasterization to allow
   // the tile renderer to reject hidden pixels ahead of texture filtering.
   m[2]=-m[3];m[6]=scale-m[7];m[10]=-m[11];m[14]=-.024*scale-m[15]
  }
  if(this.clipControl)projection=reverseProjection(projection,this.negative)
  test.setFromProjectionMatrix(clip)
  rig.visibility(shot,test)
  this.visibility.begin(rig,test,clip,eye,mirror)
  const idPose=this.visibility.identity
  const pulse=shot.dialogue?agents.indexOf(shot.dialogue):-1
  const setupProgram=(p:Program,isMirror:boolean)=>{
   p.bind()
   this.syncFrameUniforms(p,shot,isMirror)
   p.xy('uScreen',target.w,target.h)
   if(!isMirror)p.xyz('uVertical',clip.elements[4],clip.elements[5],clip.elements[7])
   p.matrix('uClip',projection);p.xyz('uEye',eye.x,isMirror?-eye.y:eye.y,eye.z)
   p.i('uLimit',this.options.detail);p.i('uFloor',+floor)
  }
  const makeBinder=(p:Program)=>{
   let previous:Matrix4|undefined
   let prior:Room|undefined
   let cast:WebGLTexture|undefined
   const bind=(room:Room,pose:Matrix4)=>{
    if(pose!==previous){
     const page=this.receipt
     if(page&&(pose===page.pose||previous===page.pose))p.f('uRoller',pose===page.pose?page.roller:0)
     if(this.motion17)p.i('uStationary',+isIdentityPose(pose,idPose))
     p.matrix('uWorld',pose);previous=pose
    }
    if(prior!==room){
     // Both passes share one uploaded frame. Through a doorway the
     // adjacent terminal still shows its own recording on the same unit.
     const movie=this.portraits.forRoom(room)
     const face=movie??this.textures.stack[9]
     if(face!==cast){
      gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_2D,face)
      const motion=shot.lowMotion||this.portraits.waiting?0:1
      p.v4('uCastFrame',movie?2:this.q==='compact'?0:1,pulse,shot.strength??0,motion)
      cast=face
     }
     const field=this.fields[room]
     p.v4('uGrid',field.x,field.z,1/field.dx,1/field.dz)
     p.v4('uShape',field.nx,field.nz,field.first,field.positions.length/3)
     p.xyz('uLow',...field.lo);p.xyz('uHigh',...field.hi)
     gl.uniform3fv(p.u('uSites[0]'),field.positions)
     p.f('uSpine',room==='spine'?1:0)
     p.f('uDim',rig.dim.get(room)??1);prior=room
    }
   }
   const finish=()=>{if(this.receipt&&previous===this.receipt.pose)p.f('uRoller',0)}
   return {bind,finish}
  }
  if(mirror){
   const p=this.setMirror
   setupProgram(p,true)
   const {bind,finish}=makeBinder(p)
   for(const kind of [0,3,2,1]){
    if(kind===2){
     this.records.draw(shot,rig,projection,test,true)
     if(this.records.draws){
      this.physical+=this.records.triangles
      this.drawCalls+=this.records.draws
      gl.bindVertexArray(this.geo.mesh);p.bind()
     }
     gl.depthMask(false);gl.enable(gl.BLEND)
     const bias=this.clipControl?1:-1
     gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(bias,bias)
    }
    if(kind===1){
     gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.CULL_FACE)
    }
    p.i('uKind',kind)
    this.visibility.draw(kind,bind)
   }
   finish()
  }else{
   // Use one linked program for both passes so the depth comparison uses
   // the same rounded positions, including the offsets at the tile edges.
   // Record the visible runs once, then shade only the frontmost samples.
   const opaque=this.setOpaque
   setupProgram(opaque,false)
   opaque.i('uDepthOnly',1)
   gl.colorMask(false,false,false,false)
   let prevDepthPose:Matrix4|undefined
   this.visibility.draw(0,(_,pose)=>{
    if(pose!==prevDepthPose){
     if(this.motion17)opaque.i('uStationary',+isIdentityPose(pose,idPose))
     opaque.matrix('uWorld',pose);prevDepthPose=pose
    }
   },true)
   gl.colorMask(true,true,true,true)
   gl.depthFunc(gl.EQUAL);gl.depthMask(false)
   opaque.i('uDepthOnly',0)
   const opaqueBind=makeBinder(opaque)
   this.visibility.replay(opaqueBind.bind)
   opaqueBind.finish()
   gl.depthFunc(this.clipControl?gl.GEQUAL:gl.LEQUAL);gl.depthMask(true)

   // Draw void (3), loose records, decals (2), and glass (1) with PASS_PRIMARY.
   const p=this.set
   let synced=false
   const genBind=makeBinder(p)
   const ensureGeneral=()=>{
    if(!synced){setupProgram(p,false);synced=true}
    else p.bind()
   }
   for(const kind of [3,2,1]){
    if(kind===2){
     // Loose evidence shares the site's depth, reflections and colour
     // grade. Draw before decals and glass so both remain in front.
     this.records.draw(shot,rig,projection,test,false)
     if(this.records.draws){
      this.physical+=this.records.triangles
      this.drawCalls+=this.records.draws
      gl.bindVertexArray(this.geo.mesh)
     }
     gl.depthMask(false);gl.enable(gl.BLEND)
     const bias=this.clipControl?1:-1
     gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(bias,bias)
    }
    if(kind===1){
     gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.CULL_FACE)
    }
    ensureGeneral()
    p.i('uKind',kind)
    this.visibility.draw(kind,genBind.bind)
   }
   if(synced)genBind.finish()
  }
  this.physical+=this.visibility.triangles
  this.drawCalls+=this.visibility.draws
  gl.depthMask(true);gl.disable(gl.BLEND);gl.frontFace(gl.CCW)
 }
 dispose(){
  this.corner?.provokingVertexWEBGL(this.corner.LAST_VERTEX_CONVENTION_WEBGL)
  const control=this.clipControl
  if(control&&!this.gl.isContextLost()){
   control.clipControlEXT(control.LOWER_LEFT_EXT,control.NEGATIVE_ONE_TO_ONE_EXT)
   this.gl.clearDepth(1)
   this.gl.depthFunc(this.gl.LEQUAL)
  }
  const gl=this.gl
  for(const tex of new Set([...this.textures.stack,this.groups,this.shadow,this.pack,this.agx]))gl.deleteTexture(tex)
  for(const target of this.targets)target.dispose()
  this.portraits.dispose()
  this.records.dispose()
  this.pages.dispose()
  this.set.dispose();this.setOpaque.dispose();this.setMirror.dispose()
  this.glow.dispose();this.grade.dispose()
  releaseMesh(gl,this.geo)
 }
}

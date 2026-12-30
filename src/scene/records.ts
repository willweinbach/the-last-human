import {Frustum,Matrix4,Sphere,Vector3} from 'three'
import type {Discovery} from '../../shared/discoveries.ts'
import {props,isNote} from '../../shared/room-notes.ts'
import {circuits,type Light} from '../../shared/level.ts'
import {basis} from '../../shared/walk.ts'
import {required,type GL} from './assets.ts'
import {Program} from './gpu.ts'
import {type Rig,type Shot} from './set.ts'
import {recordMesh,recordStride,type Piece} from './record-mesh.ts'
import {recordLabels} from './record-labels.ts'

const vertex=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 coord;
layout(location=3) in vec3 pigment;
layout(location=4) in vec2 properties;
uniform mat4 clip;
out vec3 wp,normal,base;
out vec2 uv;
flat out vec2 material;
void main(){
 gl_Position=clip*vec4(p,1.);
 wp=p;normal=n;uv=coord;base=pigment;material=properties;
}`
const fragment=`#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray labels;
uniform vec3 eye,forward;
uniform float layer,torch,dim,phase,reading;
uniform vec3 source[2],radiant[2];
in vec3 wp,normal,base;
in vec2 uv;
flat in vec2 material;
out vec4 color;
void main(){
 if(material.y<-.5){
  vec2 edge=smoothstep(vec2(.35),vec2(.50),abs(uv-.5));
  color=vec4(.005,.008,.012,.62*(1.-max(edge.x,edge.y)));
  return;
 }
 float coat=min(1.,material.x);
 vec3 albedo=base;
 if(material.y>.5)albedo=texture(labels,vec3(uv,layer),-.5*reading).rgb;
 vec3 sight=eye-wp;
 float distanceToEye=length(sight);
 vec3 V=sight/distanceToEye,N=normalize(normal);
 float facing=max(.0,dot(N,V));
 vec3 light=albedo*vec3(.145,.173,.193)*dim;
 float gloss=6.+coat*55.;
 for(int i=0;i<2;i++){
  vec3 L=normalize(source[i]-wp),H=normalize(L+V);
  float spec=pow(max(dot(N,H),0.),gloss)*(.013+.55*coat);
  light+=radiant[i]*(albedo*max(0.,dot(N,L))+spec);
 }
 float cone=smoothstep(.83,.986,dot(-V,forward))/(1.+distanceToEye*distanceToEye*.265);
 light+=torch*vec3(.89,.949,1.)*cone*(albedo*facing*4.36+pow(facing,gloss)*coat*.23);
 // The operator's reading light fills in shadows on the printed face.
 if(material.y>.5)light=mix(light,albedo*vec3(.94,.93,.89),reading);
 if(material.x>1.)light+=base*material.x*phase;
 color=vec4(light,1.);
}`

// Static positions allow the two most influential task/ceiling lights to
// be chosen once. Their power, headlamp and the room dimmer remain live.
export function keyLights({room,p}:Discovery,lamps:Light[]){
 return lamps.filter(l=>l.room===room&&l.n[1]<-.5&&(l.circuit==='house'||l.circuit==='work')).map(l=>{
  const d=Math.hypot(p[0]-l.p[0],p[1]-l.p[1],p[2]-l.p[2])
  const power=Math.max(0,Math.min(1,(l.range-d)/(.3*l.range)))*l.watts/(d*d+.2)
  return {l,circuit:circuits.indexOf(l.circuit),power}
 }).sort((a,b)=>b.power-a.power).slice(0,2)
}
type Model=Piece&{sphere:Sphere;lights:ReturnType<typeof keyLights>;layer:number}

export class Records{
 private gl:GL
 private shader:Program
 private gpu:WebGLVertexArrayObject
 private vertices:WebGLBuffer
 private indices:WebGLBuffer
 private labels:ReturnType<typeof recordLabels>
 private models:Model[]
 draws=0
 triangles=0
 constructor(gl:GL,compact:boolean,lamps:Light[]){
  this.gl=gl
  this.shader=new Program(gl,vertex,fragment)
  const {vertices,indices,pieces}=recordMesh()
  this.models=pieces.map((part,layer)=>{
   const item=props[part.id]
   const sphere=new Sphere(new Vector3(...item.p),Math.hypot(item.width,item.height)*.5+.066)
   return {...part,sphere,lights:keyLights(item,lamps),layer}
  })
  this.gpu=required(gl.createVertexArray(),'record mesh')
  gl.bindVertexArray(this.gpu)
  this.vertices=required(gl.createBuffer(),'record vertices')
  this.indices=required(gl.createBuffer(),'record indices')
  gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  let offset=0
  for(const [k,size] of [3,3,2,3,2].entries()){
   gl.enableVertexAttribArray(k)
   gl.vertexAttribPointer(k,size,gl.FLOAT,false,recordStride*4,offset*4)
   offset+=size
  }
  gl.bindVertexArray(null)
  this.labels=recordLabels(gl,compact)
 }
 draw(shot:Shot,rig:Rig,clip:Matrix4,frustum:Frustum,mirror:boolean){
  this.draws=this.triangles=0
  const {gl,shader:p}=this,{story:s,frame}=shot
  let close:boolean|undefined
  for(const {id,first,count,sphere,lights,layer} of this.models){
   const {room}=props[id]
   if(!rig.rooms.has(room)||!frustum.intersectsSphere(sphere))continue
   // Leave the prop in view until the operator steps away from the close-up.
   const reading=shot.inspectedFile===id
   if(!reading&&!isNote(id)&&s.inventory.includes(id))continue
   if(!this.draws){
    gl.enable(gl.BLEND)
    gl.bindVertexArray(this.gpu)
    p.bind()
    p.matrix('clip',clip)
    p.xyz('eye',frame.x,mirror?-frame.y:frame.y,frame.z)
    p.xyz('forward',...basis(frame.yaw,frame.pitch))
    p.f('torch',mirror?0:shot.torch===undefined?(shot.walking.room==='compute'?.55:.42)*rig.blackout:+shot.torch)
    p.f('phase',shot.lowMotion?1:.83+.17*Math.sin(shot.time*3.6))
   }
   if(reading!==close){
    if(reading)gl.activeTexture(gl.TEXTURE0+7)
    p.sampler('labels',7,reading?this.labels.close(id):this.labels.tex,gl.TEXTURE_2D_ARRAY)
    p.f('reading',reading?1:0)
    close=reading
   }
   p.f('layer',reading?0:layer)
   p.f('dim',rig.dim.get(room)??1)
   for(let i=0;i<2;i++){
    const light=lights[i]
    if(!light){p.xyz('radiant['+i+']',0,0,0);continue}
    const {l,circuit,power}=light
    const intensity=power/(power+6)*.92*rig.circuits[circuit]
    p.xyz('source['+i+']',...l.p)
    p.xyz('radiant['+i+']',l.color[0]*intensity,l.color[1]*intensity,l.color[2]*intensity)
   }
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*2)
   this.draws++;this.triangles+=count/3
  }
 }
 dispose(){
  const gl=this.gl
  gl.deleteBuffer(this.vertices);gl.deleteBuffer(this.indices)
  gl.deleteVertexArray(this.gpu);this.labels.dispose()
  this.shader.dispose()
 }
}

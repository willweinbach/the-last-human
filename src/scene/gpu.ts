import {depthMode} from './depth.ts'
import type {Pages} from './index-runs.ts'
import {across,lampSide} from '../../shared/fixture-depth.ts'
import {packets} from './lamp-packets.ts'
import {Matrix4,Vector3,Frustum,Plane,Box3} from 'three'
import {circuits,type LevelIndex,STRIDE} from '../../shared/level.ts'
import type {Vec} from '../../shared/site.ts'
import {fixtureCells} from './fixture-cells.ts'
import {required,filtering,handle,type Bundle,type GL} from './assets.ts'
export class Program {
 gl:GL;id:WebGLProgram
 loc=new Map<string,WebGLUniformLocation|null>()
 private shaders:WebGLShader[]=[]
 private disposed=false
 constructor(gl:GL,vert:string,frag:string,defer=false){
  this.gl=gl
  const id=required(gl.createProgram(),'shader program');this.id=id
  const attach=(src:string,type:number)=>{
   const shader=required(gl.createShader(type),'shader')
   this.shaders.push(shader)
   gl.shaderSource(shader,src);gl.compileShader(shader)
   gl.attachShader(id,shader)
  }
  try{
   attach(vert,gl.VERTEX_SHADER);attach(frag,gl.FRAGMENT_SHADER)
   gl.linkProgram(id)
  }catch(error){
   this.dispose()
   throw error
  }
  if(!defer)this.verify()
 }
 private releaseShaders(){
  for(const shader of this.shaders)this.gl.deleteShader(shader)
  this.shaders.length=0
 }
 verify(){
  if(this.disposed)throw Error('Shader program disposed')
  if(!this.shaders.length)return this
  const {gl,id}=this
  if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
   const failed=this.shaders.find(shader=>!gl.getShaderParameter(shader,gl.COMPILE_STATUS))
   const message=failed?'Shader compiler  '+gl.getShaderInfoLog(failed):'Shader link  '+gl.getProgramInfoLog(id)
   this.dispose()
   throw Error(message)
  }
  this.releaseShaders()
  return this
 }
 bind(){this.gl.useProgram(this.id);return this}
 u(name:string){
  if(!this.loc.has(name))this.loc.set(name,this.gl.getUniformLocation(this.id,name))
  return this.loc.get(name)!
 }
 f(n:string,x:number){this.gl.uniform1f(this.u(n),x)}
 i(n:string,x:number){this.gl.uniform1i(this.u(n),x)}
 xy(n:string,x:number,y:number){this.gl.uniform2f(this.u(n),x,y)}
 xyz(n:string,x:number,y:number,z:number){this.gl.uniform3f(this.u(n),x,y,z)}
 v4(n:string,a:number,b:number,c:number,d:number){this.gl.uniform4f(this.u(n),a,b,c,d)}
 matrix(n:string,m:Matrix4){this.gl.uniformMatrix4fv(this.u(n),false,m.elements)}
 sampler(n:string,k:number,t:WebGLTexture,type?:number){
  const g=this.gl;g.activeTexture(g.TEXTURE0+k);g.bindTexture(type??g.TEXTURE_2D,t);this.i(n,k)
 }
 dispose(){
  if(this.disposed)return
  this.disposed=true
  this.releaseShaders()
  this.gl.deleteProgram(this.id)
 }
}
export class Target{
 gl:GL;fb:WebGLFramebuffer;tex:WebGLTexture;depth?:WebGLTexture
 w:number;h:number;mips:boolean
 samples=0; multi?:WebGLFramebuffer;stores:WebGLRenderbuffer[]=[]
 constructor(gl:GL,w:number,h:number,hdr:boolean,depth=false,mip=false,requested=0){
  this.gl=gl;this.w=w;this.h=h;this.mips=mip
  const depthFormat=depth&&depthMode(gl)?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24
  this.fb=required(gl.createFramebuffer(),'frame');this.tex=handle(gl)
  this.bind()
  gl.bindTexture(gl.TEXTURE_2D,this.tex)
  gl.texStorage2D(gl.TEXTURE_2D,mip?1+Math.floor(Math.log2(Math.max(w,h))):1,hdr?gl.RGBA16F:gl.RGBA8,w,h)
  filtering(gl,gl.TEXTURE_2D,mip)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tex,0)
  if(depth){
   this.depth=handle(gl)
   gl.bindTexture(gl.TEXTURE_2D,this.depth)
   gl.texStorage2D(gl.TEXTURE_2D,1,depthFormat,w,h)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.depth,0)
  }
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete camera target.')
  if(requested>1&&depth){
   const format=hdr?gl.RGBA16F:gl.RGBA8
   const imageCounts=gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES) as Int32Array
   const depthCounts=gl.getInternalformatParameter(gl.RENDERBUFFER,depthFormat,gl.SAMPLES) as Int32Array
   this.samples=Math.max(0,...Array.from(imageCounts).filter(n=>n<=requested&&depthCounts.includes(n)))
   if(this.samples>1){
    this.multi=required(gl.createFramebuffer(),'antialias')
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.multi)
    const render=(format:number,point:number)=>{
     const buffer=required(gl.createRenderbuffer(),'multisample film')
     this.stores.push(buffer)
     gl.bindRenderbuffer(gl.RENDERBUFFER,buffer)
     gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,format,w,h)
     gl.framebufferRenderbuffer(gl.FRAMEBUFFER,point,gl.RENDERBUFFER,buffer)
    }
    render(format,gl.COLOR_ATTACHMENT0);render(depthFormat,gl.DEPTH_ATTACHMENT)
    gl.bindRenderbuffer(gl.RENDERBUFFER,null)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
     this.disposeMS()
    }
   }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 }
 resolve(){
  if(!this.multi)return
  const {gl,w,h}=this
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.multi)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.fb)
  gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT])
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 }
 disposeMS(){
  for(const b of this.stores)this.gl.deleteRenderbuffer(b)
  if(this.multi)this.gl.deleteFramebuffer(this.multi)
  this.multi=undefined;this.stores.length=0;this.samples=0
 }
 bind(){
  const gl=this.gl
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.multi??this.fb);gl.viewport(0,0,this.w,this.h)
 }
 dispose(){
  const gl=this.gl
  this.disposeMS()
  gl.deleteFramebuffer(this.fb);gl.deleteTexture(this.tex);if(this.depth)gl.deleteTexture(this.depth)
 }
}
export function fixtureData(d:LevelIndex,packed:boolean,depth?:Uint16Array<ArrayBuffer>){
 // Two packed vec4 pairs per luminaire. Each std140 block exactly fits
 // the WebGL 2 minimum uniform block size (16 KiB for 512 fixtures).
 if(d.lamps.length>512)throw Error('Lighting bank exceeds 512 emitters')
 const light=new Float32Array(512*8),axes=new Float32Array(512*8)
 // The #9ac5f6 window cards illuminate the diffuse bake. As in the
 // Cycles set (Cinema/src/walk.py), they are invisible to glossy rays.
 // Keep those cards out of the budget before limiting the list.
 const diffuseOnly=new Uint8Array(d.lamps.length)
 for(const [i,l]of d.lamps.entries()){
  if(l.circuit==='always'&&Math.abs(l.color[0]-.329729)<.0002&&Math.abs(l.color[2]-.9239933)<.0002)diffuseOnly[i]=1
  const V=new Vector3(...l.n).cross(new Vector3(...l.u)).toArray()
  light.set([...l.p,l.range,...l.color.map(c=>c*l.watts),circuits.indexOf(l.circuit)],i*8)
  axes.set([...l.u,l.size[0]*.5,...V,l.size[1]*.5],i*8)
 }
 const {keys}=fixtureCells(d.lamps,diffuseOnly)
 // Culling always uses the physical axes, prior to the shader-only encoding.
 const grid=packets(keys,light,axes,diffuseOnly,depth)
 if(packed)for(let i=0;i<d.lamps.length;i++){
  const j=i*8,c=light[j+7]
  // The sign marks the brighter bounce group. Zero has standard fill.
  if(c===2||c===6||c===7||c===8||c===9||c===12||c===14)light[j+7]=-c
  // Only an exact axis-aligned downward rectangle can skip projection.
  const [ux,uy,uz,w,vx,vy,vz,h]=axes.subarray(j,j+8)
  if(uy!==0||vy!==0)continue
  const x=Math.abs(ux)===1&&uz===0&&vx===0&&vz===ux
  const z=Math.abs(uz)===1&&ux===0&&vz===0&&vx===-uz
  // The magnitude in W remains the original aperture half-width.
  if(w>0&&(x||z))axes.set([x?w:h,x?h:w,4*w*h,-w],j)
 }
 return {light,axes,grid}
}
export function cluster(gl:GL,d:LevelIndex,programs:WebGLProgram|WebGLProgram[],packed=false,depth?:Uint16Array<ArrayBuffer>) {
 const list=Array.isArray(programs)?programs:[programs]
 const {light,axes,grid}=fixtureData(d,packed,depth)
 const bank=(name:string,k:number,values:Float32Array)=>{
  const b=required(gl.createBuffer(),name)
  gl.bindBuffer(gl.UNIFORM_BUFFER,b)
  gl.bufferData(gl.UNIFORM_BUFFER,values,gl.STATIC_DRAW)
  for(const program of list){
   const index=gl.getUniformBlockIndex(program,name)
   if(index!==gl.INVALID_INDEX)gl.uniformBlockBinding(program,index,k)
  }
  gl.bindBufferBase(gl.UNIFORM_BUFFER,k,b)
  return b
 }
 const buffers=[bank('LampOutput',0,light),bank('LampAxes',1,axes)]
 gl.bindBuffer(gl.UNIFORM_BUFFER,null)
 const t=gl.TEXTURE_2D,groups=handle(gl)
 gl.bindTexture(t,groups)
 gl.texImage2D(t,0,gl.RGBA32UI,grid.width,grid.height,0,gl.RGBA_INTEGER,gl.UNSIGNED_INT,grid.data)
 gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 // Legacy lighting assets have no shadow data and compare fully lit.
 const shadow=handle(gl)
 gl.bindTexture(t,shadow)
 const w=depth?across*lampSide:1,h=depth?depth.length/w:1
 gl.texImage2D(t,0,gl.DEPTH_COMPONENT16,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_SHORT,depth??new Uint16Array([65535]))
 gl.texParameteri(t,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
 gl.texParameteri(t,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
 gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
 gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 return {groups,buffers,shadow,shadowSize:[w,h] as const}
}
// The material id, tint, roughness and circuit must agree at all three
// corners. Smooth emission is intentionally absent from this comparison.
export function equalFaceData(vertices:Uint8Array,indices:Uint32Array){
 if(STRIDE!==32||!indices.length||!vertices.length||vertices.byteOffset%4||vertices.byteLength%32||indices.length%3)return false
 const v=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/4)
 const low=new Uint8Array(new Uint32Array([1]).buffer)[0]===1
 const id=low?0xff000000:0xff,bus=low?0xff0000:0xff00
 for(let j=0;j<indices.length;j+=3){
  const a=indices[j]*8,b=indices[j+1]*8,c=indices[j+2]*8
  if(a>=v.length||b>=v.length||c>=v.length)return false
  // Different tile corners share a seal class. A material class boundary
  // inside one triangle would invalidate the flat seal optimization.
  const A=vertices[4*a+31],B=vertices[4*b+31],C=vertices[4*c+31]
  if((A<4)!==(B<4)||(A<4)!==(C<4)||(A<=10)!==(B<=10)||(A<=10)!==(C<=10))return false
  if(((v[a+6]^v[b+6])|(v[a+6]^v[c+6]))||
    (((v[a+3]^v[b+3])|(v[a+3]^v[c+3]))&id)||
    (((v[a+7]^v[b+7])|(v[a+7]^v[c+7]))&bus))return false
 }
 return true
}
// Check whole triangles between image decodes. Entry can also arrive
// without any more decode callbacks, so a final call checks the remainder.
export function faceCheck(vertices:Uint8Array,indices:Uint32Array){
 let offset=0,valid=indices.length>0
 return (triangles=Infinity)=>{
  if(valid&&offset<indices.length){
   const end=Math.min(indices.length,offset+triangles*3)
   valid=equalFaceData(vertices,indices.subarray(offset,end))
   offset=end
  }
  return valid&&offset===indices.length
 }
}
export function geometry(gl:GL,b:Bundle,pages?:Pages){
 const mesh=required(gl.createVertexArray(),'mesh')
 const buffers:WebGLBuffer[]=[]
 gl.bindVertexArray(mesh)
 function data(array:Uint32Array|Uint8Array|Uint16Array,t:number){
  const h=required(gl.createBuffer(),'mesh buffer')
  gl.bindBuffer(t,h);gl.bufferData(t,array,gl.STATIC_DRAW);buffers.push(h)
  return h
 }
 const vertices=data(b.vertices,gl.ARRAY_BUFFER),corners=data(b.corners,gl.ARRAY_BUFFER)
 const index=data(pages?.indices??b.indices,gl.ELEMENT_ARRAY_BUFFER)
 const attr=(i:number,n:number,type:number,normalized:boolean,offset:number,stride=STRIDE)=>{
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,normalized,stride,offset)
 }
 // Rebase both vertex streams by the identical number of vertices.
 // All views use one copy of the original attributes, corners and EBO.
 const views=(pages?.bases??[0]).map((base,i)=>{
  const vao=i?required(gl.createVertexArray(),'mesh page'):mesh
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
  const o=base*STRIDE
  attr(0,3,gl.FLOAT,false,o);attr(1,3,gl.BYTE,true,o+12);attr(2,1,gl.UNSIGNED_BYTE,false,o+15)
  gl.enableVertexAttribArray(3);gl.vertexAttribIPointer(3,2,gl.UNSIGNED_SHORT,STRIDE,o+16)
  attr(4,2,gl.UNSIGNED_SHORT,true,o+20)
  attr(5,4,gl.UNSIGNED_BYTE,true,o+24);attr(6,4,gl.UNSIGNED_BYTE,true,o+28)
  gl.bindBuffer(gl.ARRAY_BUFFER,corners);attr(7,4,gl.UNSIGNED_BYTE,true,base*4,4)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index)
  return vao
 })
 gl.bindVertexArray(null)
 return {mesh,buffers,views}
}

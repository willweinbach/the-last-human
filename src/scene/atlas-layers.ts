import type {GL} from './assets.ts'

/** A small WebGL 2 context can support every surface except the two
 * unusually tall scene atlases. Keep their native texels and texture units.
 * Only the oversized images take this path. */
export type AtlasLayout={width:number;height:number;rows:number;mip:boolean}
export type AtlasLayers={light?:AtlasLayout;field?:AtlasLayout}
export function atlasLayout(width:number,height:number,limit:number,mip:boolean):AtlasLayout|undefined{
 if(!(height>limit||width>limit))return
 // Irradiance uses a single bilinear tap. Field RGB is sampled through
 // LOD 5.32. Align both starts to a 64-row grid and give the sixth mip
 // at least one guard texel on each side. Alpha can minify further.
 const rows=mip?Math.ceil((height*.5+192)/64)*64:Math.ceil(height*.5)+1
 if(width>limit||rows>limit||(mip&&(height%64!==0||width%64!==0)))
  throw Error('Cannot fit '+width+' × '+height+' lighting atlas on a '+limit+'-pixel texture device.')
 return {width,height,rows,mip}
}

/** The two strips are bit-aligned through mip six. Beyond that point
 * 4160 / 128 is fractional. Rebuild the original 50 × 65 level once
 * and generate its global tail without a readback. Only after generating
 * the strip mips, file this 4,305-texel tail in unused overlap rows at
 * the foot of slice zero. Regular reads switch layers well above it. */
function tail(shape:AtlasLayout){
 const w=shape.width>>6,h=shape.height>>6,rows=shape.rows>>6
 const count=1+Math.floor(Math.log2(Math.max(w,h))),y=shape.rows-h
 if(y<=shape.height*.5+2||w*count>shape.width)throw Error('No spare lighting atlas rows.')
 return {w,h,rows,count,y}
}
function globalMips(gl:GL,tex:WebGLTexture,shape:AtlasLayout){
 const {w,h,rows,count,y}=tail(shape)
 const read=gl.READ_FRAMEBUFFER,t=gl.TEXTURE_2D,a=gl.COLOR_ATTACHMENT0
 const previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),bound=gl.getParameter(gl.TEXTURE_BINDING_2D)
 const scratch=gl.createFramebuffer(),whole=gl.createTexture()
 const check=()=>{
  if(gl.checkFramebufferStatus(read)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete contact mip.')
 }
 try{
  if(!scratch||!whole)throw Error('Cannot join lighting atlas.')
  gl.bindFramebuffer(read,scratch)
  gl.bindTexture(t,whole)
  gl.texStorage2D(t,count,gl.RGBA8,w,h)
  gl.framebufferTextureLayer(read,a,tex,6,0);check()
  gl.copyTexSubImage2D(t,0,0,0,0,0,w,rows)
  gl.framebufferTextureLayer(read,a,tex,6,1);check()
  gl.copyTexSubImage2D(t,0,0,rows,0,2*rows-h,w,h-rows)
  gl.generateMipmap(t)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex)
  for(let i=0;i<count;i++){
   gl.framebufferTexture2D(read,a,t,whole,i);check()
   gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,0,i*w,y,0,0,0,Math.max(1,w>>i),Math.max(1,h>>i))
  }
 }finally{
  gl.bindFramebuffer(read,previous)
  gl.bindTexture(t,bound)
  gl.deleteFramebuffer(scratch)
  gl.deleteTexture(whole)
 }
}

/** Crop the decoded bitmap directly, without an alpha-premultiplying
 * canvas or a second lossy encoding. Other decoders can bind different
 * textures while the crop is pending. Rebind on every upload. */
export async function uploadAtlas(gl:GL,tex:WebGLTexture,bitmap:ImageBitmap,shape:AtlasLayout,signal:AbortSignal){
 const {width,height,rows,mip}=shape,t=gl.TEXTURE_2D_ARRAY
 try{
  gl.bindTexture(t,tex)
  gl.texStorage3D(t,mip?1+Math.floor(Math.log2(Math.max(width,rows))):1,gl.RGBA8,width,rows,2)
  gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  for(let layer=0;layer<2;layer++){
   const piece=await createImageBitmap(bitmap,0,layer*(height-rows),width,rows,{
    colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:'none'
   })
   try{
    if(signal.aborted)throw signal.reason
    if(piece.width!==width||piece.height!==rows)throw Error('Incomplete lighting atlas crop.')
    gl.bindTexture(t,tex)
    gl.texSubImage3D(t,0,0,0,layer,width,rows,1,gl.RGBA,gl.UNSIGNED_BYTE,piece)
   }finally{piece.close()}
  }
  if(mip){gl.generateMipmap(t);globalMips(gl,tex,shape)}
  return tex
 }catch(error){gl.deleteTexture(tex);throw error}
}

function specialize(source:string,uniform:string,shape:AtlasLayout){
 const {height:h,rows:r,width:w,mip}=shape
 const select='sample'+uniform
 // Use the unbroken coordinates for the derivative. Only contact
 // shadows and rain can minify below the sixth reflection level.
 const {w:tw,h:th,count,y}=mip?tail(shape):{w:0,h:0,count:0,y:0}
 const shader=mip?`
vec4 ${select}Lod(vec2 uv,float lod){
 float slab=step(.5,uv.y);
 vec3 p=vec3(uv.x,(uv.y*${h}.-slab*${h-r}.)/${r}.,slab);
 return textureLod(${uniform},p,lod);
}
vec4 ${select}Tail(vec2 uv,float level){
 vec2 size=vec2(max(ivec2(1),ivec2(${tw},${th})>>int(level)));
 vec2 p=clamp(uv*size,vec2(.5),size-.5)+vec2(level*${tw}.,${y}.);
 return textureLod(${uniform},vec3(p/vec2(${w}.,${r}.),0.),0.);
}
vec4 ${select}Grad(vec2 uv,vec2 dx,vec2 dy){
 vec2 ax=dx*vec2(${w}.,${h}.),ay=dy*vec2(${w}.,${h}.);
 float footprint=max(dot(ax,ax),dot(ay,ay));
 if(footprint>4096.){
  float level=clamp(.5*log2(footprint)-6.,0.,${count-1}.);
  return mix(${select}Tail(uv,floor(level)),${select}Tail(uv,ceil(level)),fract(level));
 }
 vec2 s=vec2(1.,${h}./${r}.);
 float slab=step(.5,uv.y);
 vec3 p=vec3(uv.x,(uv.y*${h}.-slab*${h-r}.)/${r}.,slab);
 return textureGrad(${uniform},p,dx*s,dy*s);
}`:`
vec4 ${select}(vec2 uv){
 float slab=step(.5,uv.y);
 vec3 p=vec3(uv.x,(uv.y*${h}.-slab*${h-r}.)/${r}.,slab);
 return textureLod(${uniform},p,0.);
}`
 const decl='uniform sampler2D '+uniform+';'
 const rewritten=source
  .replaceAll('textureSize('+uniform+',0)','ivec2('+w+','+h+')')
  .replaceAll('textureLod('+uniform+',',select+'Lod(')
  .replaceAll('textureGrad('+uniform+',',select+'Grad(')
  .replaceAll('texture('+uniform+',',select+'(')
 if(!rewritten.includes(decl)||rewritten.replace(decl,'').includes('('+uniform+','))
  throw Error('Unrecognized lighting atlas shader.')
 return rewritten.replace(decl,'uniform sampler2DArray '+uniform+';\n'+shader)
}
export function atlasShader(source:string,maps:AtlasLayers){
 if(maps.light)source=specialize(source,'uIrradiance',maps.light)
 if(maps.field)source=specialize(source,'uField',maps.field)
 return source
}

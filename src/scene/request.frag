#version 300 es
precision highp float;
precision highp int;
centroid in vec2 tex;
flat in vec4 mat;
flat in int layer;
uniform vec2 uScale;
uniform float uSize;
uniform bool uWet;
out vec4 cell;
void main(){
 // Undo the 60,000-step period and include one repeat for positive addresses.
 vec2 pageUV=uWet?tex*1.09225+.955:tex;
 vec2 dx=dFdx(pageUV)*uScale.x;
 vec2 dy=dFdy(pageUV)*uScale.y;
 cell=vec4(0.);
 if(uWet){
  if(layer!=115)discard;
 }else if(layer==0||(layer>=112&&layer<128))return;
 // The base chain is complete. Prioritize only texels it cannot resolve.
 float a=length(dx),b=length(dy);
 float footprint=max(min(a,b),max(a,b)*.214)*uSize;
 float weight=1.-smoothstep(.39,1.24,footprint);
 if(weight<.002)return;
 vec2 uv=layer>=128&&layer<1024?clamp(tex,0.,.999999):fract(pageUV);
 if(mat.y<0.)uv=uv.yx;
 ivec2 p=ivec2(uv*vec2(6.,4.));
 if(uWet){
  // One physical wet layer. The other three channels belong to the
  // opaque surface behind it, even when the corresponding page is absent.
  int band=int(weight*10.+.5);
  if(band>0)cell.a=float(1+p.x+p.y*6+(band-1)*24)/255.;
  return;
 }
 int id=1+layer*24+p.x+p.y*6;
 cell=vec4(float(id&255)/255.,float(id>>8)/255.,weight,1.);
}

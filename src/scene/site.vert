#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float index;
layout(location=3) in uvec2 rawUV;
layout(location=4) in vec2 lightUV;
layout(location=5) in vec4 albedo;
layout(location=6) in vec4 surface;
layout(location=7) in vec4 energy;
uniform mat4 uClip;
uniform mat4 uWorld;
#ifdef PACKED_SCENE
uniform bool uStationary;
uniform highp sampler2D uStock;
flat out vec4 faceTag;
centroid out vec4 pointMetal;
centroid out vec4 normalLight;
centroid out vec4 chartFilm;
centroid out vec4 chartEdges;
centroid out vec4 corner;
flat out vec4 tint;
#else
uniform highp sampler2D uStock;
centroid out vec3 wp;
centroid out vec3 N;
centroid out vec2 tex;
centroid out vec2 deposit;
centroid out vec2 irradianceCoord;
centroid out vec4 corner;
centroid out vec2 tileSide;
flat out vec4 tint;
// The final few centimetres of a prism fade under the shell. Preserve
// emission at each vertex, independent of index rotation during compression.
centroid out vec4 info;
flat out vec4 mat;
flat out int signal;
flat out int layer;
#endif
void main(){
#ifdef PACKED_SCENE
 vec3 wp,N;
 vec2 tex,tileSide,deposit;
 int layer;
 vec4 mat;
 vec4 pos=vec4(position,1.);
 if(!uStationary)pos=uWorld*pos;
#else
 vec4 pos=uWorld*vec4(position,1.);
#endif
 int code=int(surface.a*255.+.5);
 tileSide=vec2(0);
 if(code<8){
  float gap=code>=4?.002:.00135;
  tileSide=vec2(code&1,(code>>1)&1);
  pos.xz+=gap*(tileSide*2.-1.);
 }
 wp=pos.xyz;
#ifdef PACKED_SCENE
 N=uStationary?normal:mat3(uWorld)*normal;
#else
 N=mat3(uWorld)*normal;
#endif
 int bus=int(surface.b*255.+.5);
 layer=int(index+.5)|((bus&224)<<3);
 mat=texelFetch(uStock,ivec2(layer,0),0);
 if(layer<112||layer>=1024){
  tex=unpackHalf2x16(rawUV.x | (rawUV.y<<16));
 }else{
  tex=vec2(rawUV)/65535.;
 }
 // Stable metric coordinates independent of the primary UVs. Keep the
 // film on moving switches, pistons and doors through their whole stroke.
 deposit=vec2(position.x+.639*position.y,(position.z-.769*position.y)*1.7777778)*mat.w+vec2(.412,.17);
#ifdef PACKED_SCENE
 // The two original gap intervals are disjoint for every gasket.
 // Capture their class along with the low five lighting bus bits.
 int seal=code<4?0:code<=10?1:2;
 // Keep finishSlot in faceTag.w exactly as uploaded. The face address
 // has its own integer-valued lane and cannot overwrite the finish.
 faceTag=vec4(float(layer|((bus&31)<<11)|(seal<<16)),mat.yz,mat.x);
 pointMetal=vec4(wp,surface.r);
 normalLight=vec4(N,surface.g);
 chartFilm=vec4(tex,deposit);
 chartEdges=vec4(lightUV,tileSide);
 tint=albedo;
#else
 // The physical span has already been applied to deposit.
 mat.w=fract(mat.x)*64.;
 mat.x=floor(mat.x);
 irradianceCoord=lightUV;
 tint=albedo;
 info=surface;
 signal=bus&31;
#endif
 corner=energy;
 gl_Position=uClip*pos;
}

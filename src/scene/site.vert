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
uniform vec2 uMaterials[112];
out vec3 wp;
out vec3 N;
out vec2 tex;
out vec2 irradianceCoord;
out vec4 corner;
flat out vec4 tint;
flat out vec4 info;
flat out vec2 mat;
flat out int signal;
flat out int layer;
void main(){
 vec4 pos=uWorld*vec4(position,1.);
 wp=pos.xyz;
 N=mat3(uWorld)*normal;
 layer=int(index+.5);
 if(layer<112){
  tex=unpackHalf2x16(rawUV.x | (rawUV.y<<16));
  mat=uMaterials[layer];
 }else{tex=vec2(rawUV)/65535.;mat=vec2(0);}
 irradianceCoord=lightUV;
 tint=albedo;
 info=surface;
 signal=int(surface.b*255.+.5);
 corner=energy;
 gl_Position=uClip*pos;
}

#version 300 es
precision highp float;
uniform sampler2D portrait;
uniform highp sampler2D depthMap;
uniform vec2 screenSize;
uniform vec3 lens;
uniform float time;
in vec2 v;
out vec4 color;

float noise(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

// Tiny digital dropouts arrive in loose clusters. Long and short cells
// refresh independently so there is no repeating stripe across the frame.
float staticField(vec2 p) {
  float clock = mod(time,256.);
  vec2 tile = floor(p / vec2(26.,5.));
  float tick = floor(clock*9.+noise(tile));
  float density = noise(tile+vec2(tick*11.,tick*3.));
  float bit = noise(floor(p)+vec2(tick*7.,-tick*13.));
  float speck = smoothstep(.875,1.,bit)*(.034+.29*pow(density,5.));
  float dash = noise(floor(p/vec2(3.,1.))+floor(clock*6.)*17.);
  return speck + smoothstep(.971,1.,dash)*step(.84,density)*.22;
}

void main() {
  vec2 size = vec2(textureSize(portrait,0));
  vec2 pixel = v*screenSize;
  vec2 uv = (pixel-vec2((screenSize.x-size.x)*.5,0.))/size;
  // Reconstruct camera distance. Keep the focal plane crisp and use filtered
  // portrait levels to soften the far cables and the back of the induction ring.
  float z = textureLod(depthMap,uv,0.).r;
  float distance = lens.x*lens.y/mix(lens.y,lens.x,z);
  float defocus = max(0.,abs(distance-lens.z)-.4)/distance;
  float level = z<1. ? clamp(log2(1.+size.x*.008*defocus),0.,2.25) : 0.;
  vec4 subject = textureLod(portrait,uv,level);
  // Static has its own clock. Mesh slips never displace the background.
  float pitch = clamp(round(size.x/610.),1.,3.);
  float bits = staticField(pixel/pitch);
  float falloff = 1.-smoothstep(.17,.72,length(v-.5));
  float edge = abs(subject.a-textureLod(portrait,uv,3.).a);
  float strength = (.52+.6*falloff)*(1.-.76*subject.a)+edge*2.6;
  vec3 pixels = vec3(.77,.88,1.)*bits*strength;
  color = vec4(subject.rgb + pixels,1.);
}

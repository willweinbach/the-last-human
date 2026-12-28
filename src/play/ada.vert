#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 part;
layout(location=2) in vec3 normal;
layout(location=3) in float exposure;
layout(location=4) in vec3 cable;
layout(location=5) in vec2 finish;
layout(location=6) in vec4 lighting;

uniform mat4 clip;
uniform float time;
uniform vec2 slip;
out vec3 point;
out vec3 surface;
out float visibility;
out vec4 lightAccess;
flat out int section;
out vec3 rest;
out vec3 projection;
out vec3 wire;
out float seam;
flat out float variation;
flat out int material;
flat out int assembly;

mat2 rotate(float angle) {
  float c = cos(angle), s = sin(angle);
  return mat2(c, s, -s, c);
}

void main() {
  rest = position / 4096.;
  projection = abs(normal);
  visibility = exposure;
  lightAccess = lighting;
  material = int(part.x);
  assembly = int(part.y);
  wire = cable;
  seam = finish.x;
  variation = finish.y;

  // Move the head and its hardware as a unit. The loose ends stay suspended.
  vec3 p = rest;
  vec3 n = normal;
  // During a slip two rigid portions move before posing and projection.
  // Clip their boundaries in ada.frag to avoid stretching shared triangles.
  section = gl_InstanceID;
  if (section!=0) {
    float displacement = slip.y*(section==1 ? 1. : -.62);
    p += vec3(.157,-.086,.013)*displacement;
    if (assembly==5 || assembly==3) p.x += displacement*(variation-.5)*.083;
  }
  float tension = smoothstep(-3.8, -1.38, p.z);
  mat2 lean = rotate((-.085 + .025 * sin(time * .56)) * tension);
  mat2 roll = rotate((-.061 + .023 * sin(time * .73)) * tension);
  p.yz = lean * p.yz;
  n.yz = lean * n.yz;
  p.xz = roll * p.xz;
  n.xz = roll * n.xz;
  point = p;
  surface = n;
  gl_Position = clip * vec4(p, 1.);
}

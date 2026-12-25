#version 300 es
precision highp float;
out vec2 v;
void main(){
 v=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(v*2.-1.,0.,1.);
}

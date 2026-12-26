#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uFrame;
uniform vec2 stepUV;
uniform int start;
out vec4 frag;
vec3 cut(vec3 color){
 if(start==0)return color;
 float m=max(color.r,max(color.g,color.b));
 return color*(max(.0,m-.83)/((m+.001)*(1.+.168*max(m-1.23,0.))));
}
void main(){
 vec3 c=cut(texture(uFrame,v).rgb)*.227027;
 c+=cut(texture(uFrame,v+stepUV*1.38462).rgb)*.316216;
 c+=cut(texture(uFrame,v-stepUV*1.38462).rgb)*.316216;
 c+=cut(texture(uFrame,v+stepUV*3.23077).rgb)*.070270;
 c+=cut(texture(uFrame,v-stepUV*3.23077).rgb)*.070270;
 frag=vec4(c,1.);
}

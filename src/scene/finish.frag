#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uFrame;
uniform sampler2D uGlow;
uniform sampler2D uWide;
uniform sampler2D uDepth;
uniform vec2 uSize;
uniform vec4 uGrade;
uniform float uSeconds;
uniform float uFlag;
uniform float uSmooth;
out vec4 frag;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float R(vec2 a){
 vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
vec3 film(vec3 c){
 // AgX-inspired highlight compression and restrained contrast in log exposure.
 const mat3 inMat=mat3(.842479,.042328,.042375,.078433,.878469,.078434,.079224,.079166,.879142);
 const mat3 outMat=mat3(1.196879,-.052896,-.052971,-.098021,1.151904,-.098043,-.099029,-.098961,1.151074);
 c=inMat*c;
 vec3 x=clamp((log2(max(c,vec3(.000012)))+12.47393)/16.5,0.,1.);
 vec3 a=x*x,b=a*a;
 x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
 x=clamp((x-.48)*1.14+.48,0.,1.);
 float y=luma(x);
 return clamp(outMat*mix(vec3(y),x,1.095),0.,1.);
}
float zAt(vec2 uv){float d=texture(uDepth,uv).x;return .041/(1.+d*(.041/94.-1.));}
float contact(vec2 uv,vec2 px){
 float z=zAt(uv);
 if(z>17.)return 1.;
 float total=0.;
 vec2 dir=vec2(.9537,.3007);
 float extent=clamp(.019*uSize.y/z,2.,18.);
 for(int i=0;i<4;i++){
  vec2 o=dir*px*extent*(.62+.15*float(i));
  float a=z-zAt(uv+o),b=z-zAt(uv-o);
  float c=max(a,b);
  total+=smoothstep(.003,.063,c)*smoothstep(.002,.04,a+b)*(1.-smoothstep(.105,.38,c));
  dir=mat2(.707107,.707107,-.707107,.707107)*dir;
 }
 return 1.-.051*total;
}
vec3 resolved(vec2 uv,vec2 px){
 vec3 c=texture(uFrame,uv).rgb;
 if(uFlag<.4||uSmooth>.5)return c;
 // Only filter pixels that straddle high-contrast diagonals.
 vec3 t=texture(uFrame,uv+vec2(0.,px.y)).rgb;
 vec3 b=texture(uFrame,uv-vec2(0.,px.y)).rgb;
 vec3 r=texture(uFrame,uv+vec2(px.x,0.)).rgb;
 vec3 l=texture(uFrame,uv-vec2(px.x,0.)).rgb;
 vec2 edge=vec2(luma(t-b),luma(l-r));
 float spread=max(abs(edge.x),abs(edge.y));
 if(spread<max(.032,luma(c)*.41))return c;
 vec2 o=edge*(.54/spread)*px;
 float w=smoothstep(.05,.65,min(abs(edge.x),abs(edge.y))/spread)*.64;
 return mix(c,(texture(uFrame,uv+o).rgb+texture(uFrame,uv-o).rgb)*.5,w);
}
void main(){
 vec2 frame=v-.5,px=1./uSize;
 vec3 c=resolved(v,px);
 if(uFlag>1.49)c*=contact(v,px);
 vec3 glow=texture(uGlow,v).rgb*.105+texture(uWide,v).rgb*.138;
 c+=glow*uGrade.z;
 c*=uGrade.x*(1.-.52*dot(frame,frame));
 c+=vec3(.11,.006,.009)*uGrade.w*smoothstep(.04,.56,dot(frame,frame));
 c=film(c);
 float grain=(R(gl_FragCoord.xy+floor(uSeconds*24.)*.723)+R(gl_FragCoord.yx*.81+71.)-1.);
 c+=grain*.008;
 frag=vec4(c*uGrade.y,1.);
}

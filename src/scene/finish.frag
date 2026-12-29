#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uFrame;
uniform sampler2D uGlow;
uniform sampler2D uWide;
uniform highp sampler2D uDepth;
uniform highp sampler3D uAgX;
uniform vec2 uDepthAB;
uniform vec2 uSize;
uniform vec4 uGrade;
uniform float uSeconds;
uniform float uFlag;
uniform float uSmooth;
uniform float uEmergency;
out vec4 frag;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float R(vec2 a){
 vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
vec3 film(vec3 c){
 vec3 t=log2(1.+max(c,vec3(0.))*2048.)/16.;
 return texture(uAgX,(t*32.+.5)/33.).rgb;
}
// Reconstruct a metric, view-space neighbourhood. For webs, grilles and
// the edge of the desk, estimate the tangent from the nearer depth match
// on *each* axis so the silhouette cannot borrow the wall behind it.
uniform float uPixelScale;
float zAt(vec2 uv){float d=texture(uDepth,uv).x;return .041/(uDepthAB.x+d*uDepthAB.y);}
vec3 relativeAt(vec2 uv,vec2 px,vec2 o,vec3 ray,float z){
 float h=zAt(uv+px*o);
 return ray*(h-z)+vec3(o*(uPixelScale*h),0.);
}
float basin(vec3 offset,vec3 normal,float bias,float invR2){
 float d2=dot(offset,offset);
 float cosine=dot(normal,offset)*inversesqrt(max(1.e-11,d2));
 float falloff=max(0.,1.-d2*invR2);
 return max(0.,cosine-bias)*falloff*falloff;
}
float contact(vec2 uv,vec2 px){
 float z=zAt(uv);
 float pixel=z*uPixelScale;
 if(pixel>.024)return 1.;
 vec3 ray=vec3((uv-.5)*uSize*uPixelScale,-1.);
 vec3 a=relativeAt(uv,px,vec2(1.,0.),ray,z),b=relativeAt(uv,px,vec2(-1.,0.),ray,z);
 vec3 c=relativeAt(uv,px,vec2(0.,1.),ray,z),d=relativeAt(uv,px,vec2(0.,-1.),ray,z);
 vec3 dx=abs(a.z)<abs(b.z)?a:-b, dy=abs(c.z)<abs(d.z)?c:-d;
 vec3 normal=normalize(cross(dx,dy));
 // Three rings of opposed samples. Rotate about the sight line to avoid
 // quantising the angle of a pencil or a narrow power lead on the table.
 // Wider contact between assembled parts remains visible when the small
 // recesses stop filling individual pixels. Keep the close-up kernel.
 float reach=mix(1.,1.53,smoothstep(.0028,.011,pixel));
 float extent=clamp(.039*reach/pixel,2.,43.);
 float roll=R(gl_FragCoord.xy);
 float angle=roll*1.0472;
 vec2 dir=vec2(cos(angle),sin(angle));
 float total=0.;
 for(int i=0;i<12;i++){
  float f=(float(i)+.43+.36*fract(roll*7.39))*(1./12.);
  vec2 o=round(dir*(1.16+extent*f*f));
  float radius=(.034+.052*f)*reach;
  float invR2=1./(radius*radius);
  total+=basin(relativeAt(uv,px,o,ray,z),normal,.068,invR2);
  total+=basin(relativeAt(uv,px,-o,ray,z),normal,.068,invR2);
  dir=mat2(.3623749,.9320324,-.9320324,.3623749)*dir;
 }
 return exp2(-.134*total*(1.-smoothstep(.008,.024,pixel)));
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
 c+=vec3(.04,.003,.003)*uGrade.w*smoothstep(.04,.56,dot(frame,frame));
 float alarmBounce=.10*clamp(luma(c),0.,.7);
 c=mix(c,c*vec3(1.13,.48,.45)+vec3(alarmBounce,0.,0.),uEmergency);
 c=film(c);
 float grain=(R(gl_FragCoord.xy+floor(uSeconds*24.)*.723)+R(gl_FragCoord.yx*.81+71.)-1.);
 c+=grain*.008;
 frag=vec4(c*uGrade.y,1.);
}

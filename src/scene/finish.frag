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
uniform float uEmergency;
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
 // The black and white points must stay put. A pivoted contrast line was
 // cutting off everything darker than -7.5 EV, including stamped black steel.
 x=clamp(x,0.,1.);
 x+=.49*x*(1.-x)*(x-.48)*smoothstep(.016,.26,x);
 float y=luma(x);
 // Give low values the deeper toe of the film. This is a single
 // luminance gain, leaving channel ratios and the black point intact.
 float headroom=1.-y;
 return clamp(outMat*mix(vec3(y),x,1.095)*(1.-.274*headroom*headroom),0.,1.);
}
// Reconstruct a metric, view-space neighbourhood. For webs, grilles and
// the edge of the desk, estimate the tangent from the nearer depth match
// on *each* axis so the silhouette cannot borrow the wall behind it.
uniform float uPixelScale;
float zAt(vec2 uv){float d=texture(uDepth,uv).x;return .041/(1.+d*(.041/94.-1.));}
vec3 relativeAt(vec2 uv,vec2 px,vec2 o,vec3 ray,float z){
 float h=zAt(uv+px*o);
 return ray*(h-z)+vec3(o*(uPixelScale*h),0.);
}
float basin(vec3 offset,vec3 normal,float bias,float r){
 float d2=dot(offset,offset);
 float cosine=dot(normal,offset)*inversesqrt(max(1.e-11,d2));
 float falloff=max(0.,1.-d2/(r*r));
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
  total+=basin(relativeAt(uv,px,o,ray,z),normal,.068,radius);
  total+=basin(relativeAt(uv,px,-o,ray,z),normal,.068,radius);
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
 c+=vec3(.11,.006,.009)*uGrade.w*smoothstep(.04,.56,dot(frame,frame));
 float alarmBounce=.043+.52*clamp(luma(c),0.,.7);
 c=mix(c,c*vec3(1.13,.48,.45)+vec3(alarmBounce,.004,.006),uEmergency);
 c=film(c);
 float grain=(R(gl_FragCoord.xy+floor(uSeconds*24.)*.723)+R(gl_FragCoord.yx*.81+71.)-1.);
 c+=grain*.008;
 frag=vec4(c*uGrade.y,1.);
}

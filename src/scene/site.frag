#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp usampler2D;
#ifdef PASS_OPAQUE
#define PASS_VAL 0
#define KIND_VAL 0
#elif defined(PASS_MIRROR)
#define PASS_VAL 1
#define KIND_VAL uKind
#elif defined(PASS_PRIMARY)
#define PASS_VAL 0
#define KIND_VAL uKind
#else
#define PASS_VAL uPass
#define KIND_VAL uKind
#endif
#ifdef PACKED_SCENE
flat in vec4 faceTag;
centroid in vec4 pointMetal;
centroid in vec4 normalLight;
centroid in vec4 chartFilm;
centroid in vec4 chartEdges;
centroid in vec4 corner;
flat in vec4 tint;
#define wp (pointMetal.xyz)
#define N (normalLight.xyz)
#define tex (chartFilm.xy)
#define deposit (chartFilm.zw)
#define bakedCoord (chartEdges.xy)
#define tileSide (chartEdges.zw)
#define layer (int(faceTag.x)&2047)
#else
centroid in vec3 wp;
centroid in vec3 N;
centroid in vec2 tex;
centroid in vec2 deposit;
centroid in vec2 bakedCoord;
centroid in vec4 corner;
centroid in vec2 tileSide;
flat in vec4 tint;
// The final few centimetres of a prism fade under the shell. Preserve
// emission at each vertex, independent of index rotation during compression.
centroid in vec4 info;
flat in vec4 mat;
flat in int signal;
flat in int layer;
#endif
uniform sampler2DArray uBase;
uniform sampler2DArray uPhotographs;
uniform sampler2DArray uDetail;
uniform sampler2D uText;
uniform sampler2D uIrradiance;
uniform sampler2D uSky;
uniform sampler2D uPanels;
uniform vec4 uPanelLayout;
uniform vec4 uPanelRows;
uniform sampler2D uMachines;
uniform sampler2D uCast;
uniform vec4 uCastFrame;
uniform sampler2D uMirror;
uniform sampler2D uField;
uniform vec4 uGrid;
uniform vec4 uShape;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uSites[24];
uniform float uSpecular;
layout(std140) uniform LampOutput { vec4 powerBank[1024]; };
layout(std140) uniform LampAxes { vec4 axesBank[1024]; };
uniform usampler2D uGroups;
uniform highp sampler2DShadow uFixtures;
uniform vec2 uFixturesInvSize;
uniform vec4 uWear;
uniform float uFloorWear;
uniform usampler2D uAddress;
uniform sampler2DArray uNative;
uniform sampler2DArray uRelief;
uniform float uResident;
uniform vec4 uExtra;
uniform vec4 uTouch;
uniform vec3 uEye;
uniform vec3 uForward;
uniform vec2 uScreen;
uniform float uTime;
uniform float uGainLight;
uniform float uPower[24];
uniform int uPass;
uniform int uKind;
uniform float uDim;
uniform float uSpine;
// Seven physical banks are spaced 3.75 m apart. The rack at the
// operator's shoulder stays bright while the far door takes a voice.
float house(float z){
 if(uSpine<.5)return uDim;
 float row=clamp((11.25-z)/3.75,0.,6.);
 const float levels[7]=float[7](.90,.85,.70,.50,.32,.28,.28);
 int i=min(5,int(row));
 float t=row-float(i);
 return uDim*mix(levels[i],levels[i+1],t*t*(3.-2.*t));
}
uniform float uBlackout;
uniform float uRestored;
uniform vec2 uFailure;
uniform vec4 uBattery;
uniform vec4 uStrip;
uniform vec4 uGuide;
uniform vec3 uGuideColor;
uniform float uTorch;
uniform float uExposure;
uniform float uRoller;
uniform vec4 uPaperFace;
uniform vec4 uPaperEdge;
uniform int uLimit;
uniform int uFloor;
uniform vec3 uVertical;
out vec4 frag;
#ifdef PASS_OPAQUE
uniform bool uDepthOnly;
#endif
const float PI=3.141592654;
float sq(float x){return x*x;}
float sat(float v){return clamp(v,0.,1.);}
float hash(vec3 p){
 vec3 h=fract(p*vec3(.1031,.11369,.13787));
 h+=dot(h,h.yzx+19.19);
 return fract((h.x+h.y)*h.z);
}
vec3 linear(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 decoded(vec3 c){
 c=clamp(c,0.,.988);c*=c;
 return c/max(vec3(.006),1.-c);
}
vec3 surfaceNormal(vec2 slope,vec3 Ng,vec2 uv){
 vec3 dx=dFdx(wp),dy=dFdy(wp);
 vec2 du=dFdx(uv),dv=dFdy(uv);
 vec3 a=cross(dy,Ng),b=cross(Ng,dx);
 vec3 T=a*du.x+b*dv.x;
 vec3 B=a*du.y+b*dv.y;
 float inv=inversesqrt(max(.0000000000001,max(dot(T,T),dot(B,B))));
 return normalize(Ng+(slope.x*T+slope.y*B)*inv);
}
vec3 fresnel(vec3 f0,float v){float x=1.-sat(v);return f0+(1.-f0)*(x*x*x*x*x);}
// The gate header strips in fenestration/track.ts sit 21–24 mm
// below the two clearances. Their battery circuit feeds red LEDs.
const int WORK=13;
bool exitStrip(float y){
 return min(abs(y-2.616),abs(y-2.416))<.006;
}
bool gateLamp(int c){return c==WORK||(c>=7&&c<=9);}
vec3 gateColor(vec3 original){
 vec3 normal=mix(original,vec3(.95,.985,1.),uRestored);
 return mix(normal,vec3(1.,.018,.009),smoothstep(.035,.68,uPower[22]));
}
// A shadow ray belongs to the physical lamp, not the eye-dependent
// specular point. Project into the matching hemispherical depth tile.
// Leave half a texel at each edge to keep PCF within this fixture.
float visibility(int id,vec3 D,float dist,float h,float range,vec4 U,float cosine){
 vec2 p;
#ifdef PACKED_SCENE
 if(U.w<0.)p=-D.xz;
 else
#endif
 {
  vec3 V=axesBank[2*id+1].xyz;
  p=-vec2(dot(D,U.xyz),dot(D,V));
  if(cross(U.xyz,V).y<-.99999)p=-D.xz;
 }
 vec2 q=vec2(p.x+p.y,p.y-p.x)/max(.00001,abs(p.x)+abs(p.y)+h);
 vec2 address=vec2(id%24,id/24)*160.+clamp((q+1.)*80.,vec2(.5),vec2(159.5));
 // A slope bias covers the footprint of one depth sample on the
 // receiver. Near contact keeps the smaller physical tolerance.
 float bias=.002+dist*min(.044,.009/max(cosine,.16));
 return textureLod(uFixtures,vec3(address*uFixturesInvSize,(dist-bias)/range),0.);
}
vec3 shadeLamp(int id,vec3 pos,vec3 view,vec3 normal,vec3 reflectDir,float a2,float visFacing,vec3 specular,vec3 base,float facing){
 vec4 P=powerBank[2*id];
 vec3 D=P.xyz-pos;
 float l2=dot(D,D);
 float nd=dot(normal,D);
 if(l2>P.w*P.w||nd<-.08)return vec3(0);
 vec4 a=powerBank[2*id+1];
 vec4 U=axesBank[2*id];
#ifdef PACKED_SCENE
 // The negative width marks a precisely axis-aligned, downward light.
 // In this case the two original tangent clamps act directly on x and z.
 float h;
 vec4 V;
 vec3 n;
 if(U.w<0.){
  h=D.y;
  if(h<=0.)return vec3(0);
 }else{
  V=axesBank[2*id+1];
  n=cross(U.xyz,V.xyz);
  h=dot(-D,n);
  if(h<=0.)return vec3(0);
 }
 int c=int(abs(a.w)+.5);
 float pwr=uPower[c];
 bool isExit=gateLamp(c)&&exitStrip(P.y);
 if(pwr<=0.&&!(uBlackout>0.&&isExit))return vec3(0);
 float dist=sqrt(l2);
 float clear=visibility(id,D,dist,h,P.w,U,nd/max(.0001,dist));
 if(clear<=0.)return vec3(0);
 float area,w2;
 vec3 delta;
 if(U.w<0.){
  float t=h/max(.044,reflectDir.y);
  vec2 Q=reflectDir.xz*t-D.xz;
  delta=D;
  delta.xz+=clamp(Q,-U.xy,U.xy);
  area=U.z;
  w2=sq(U.x)+sq(U.y);
 }else{
  float t=h/max(.044,-dot(reflectDir,n));
  vec3 Q=reflectDir*t-D;
  vec2 xy=clamp(vec2(dot(Q,U.xyz),dot(Q,V.xyz)),vec2(-U.w,-V.w),vec2(U.w,V.w));
  delta=D+xy.x*U.xyz+xy.y*V.xyz;
  area=4.*U.w*V.w;
  w2=sq(U.w)+sq(V.w);
 }
 float falloff=1.-smoothstep(.70*P.w,P.w,dist);
 vec3 radiant=a.rgb*(pwr*(c==1?house(P.z):1.)*falloff);
#else
 vec4 V=axesBank[2*id+1];
 vec3 n=cross(U.xyz,V.xyz);
 float h=dot(-D,n);
 if(h<=0.)return vec3(0);
 int c=int(a.w+.5);
 float pwr=uPower[c];
 bool isExit=gateLamp(c)&&exitStrip(P.y);
 if(pwr<=0.&&!(uBlackout>0.&&isExit))return vec3(0);
 float dist=sqrt(l2);
 float clear=visibility(id,D,dist,h,P.w,U,nd/max(.0001,dist));
 if(clear<=0.)return vec3(0);
 float falloff=1.-smoothstep(.70*P.w,P.w,dist);
 vec3 radiant=a.rgb*(pwr*(c==1?house(P.z):1.)*falloff);
 // Closest point on the rectangular luminaire to the reflected view direction.
 float t=h/max(.044,-dot(reflectDir,n));
 vec3 Q=reflectDir*t-D;
 vec2 xy=clamp(vec2(dot(Q,U.xyz),dot(Q,V.xyz)),vec2(-U.w,-V.w),vec2(U.w,V.w));
 vec3 delta=D+xy.x*U.xyz+xy.y*V.xyz;
#endif
 vec3 L=normalize(delta);
 float NoL=max(.0001,dot(normal,L));
 vec3 H=normalize(view+L);
 float NoH=sat(dot(normal,H)),VoH=sat(dot(view,H));
 float f=NoH*NoH*(a2-1.)+1.;
 float spec=a2/(PI*f*f);
#ifdef PACKED_SCENE
 float projected=max(.0001,area*h/(dist*l2+.0001));
#else
 float projected=max(.0001,4.*U.w*V.w*h/(dist*l2+.0001));
#endif
 spec=spec/(1.+projected*spec*.47);
 float vis=.5/(NoL*visFacing+facing*sqrt(NoL*NoL*(1.-a2)+a2)+.0001);
 vec3 F=fresnel(specular,VoH);
 // Integrate the finite lamp footprint in the near field.
#ifdef PACKED_SCENE
 float radiance=clamp(h/dist,0.,1.)*NoL/max(.075,l2+.48*w2);
 float fill=a.w<0.?.069:.012;
#else
 float radiance=clamp(h/dist,0.,1.)*NoL/max(.075,l2+.48*(sq(U.w)+sq(V.w)));
 float fill=(c==2||c==6||c==7||c==8||c==9||c==12||c==14)?.069:.012;
#endif
 if(isExit){
  float level=max(max(radiant.r,radiant.g),radiant.b);
  if(level>.001)radiant=gateColor(radiant/level)*level;
  if(uBlackout>0.){
   radiant+=vec3(9.,.32,.14)*uBlackout*falloff;
   fill+=.13*uBlackout;
  }
 }
 return radiant*(min(vec3(1.5),spec*vis*F*.144)+base*fill)*radiance*clear;
}
vec3 ambientAt(int k,vec3 p,float level){
 vec3 axis=p-uSites[k];
 vec2 sampleAt=axis.xz/(abs(axis.x)+abs(axis.y)+abs(axis.z)+.000001);
 if(axis.y<0.)sampleAt=(1.-abs(sampleAt.yx))*mix(vec2(-1.),vec2(1.),step(0.,sampleAt));
 int index=k+int(uShape.z+.5);
 vec2 uv=(vec2(index%10,index/10)*320.+vec2(160.)+128.*sampleAt)/vec2(textureSize(uField,0));
 vec3 a=textureLod(uField,uv,level).rgb;
 a*=a;return a*a*8.;
}
vec3 offScreen(vec3 p,vec3 R,float rough){
 // Parallax-corrected room extents. The search centres were placed around
 // the same physical equipment that constrains the player's path.
 vec3 sides=mix(uLow,uHigh,step(vec3(.0),R));
 vec3 db=(sides-clamp(p,uLow+.01,uHigh-.01))/(R+mix(vec3(-.00001),vec3(.00001),step(vec3(0.),R)));
 float r=clamp(min(min(db.x,db.y),db.z),.32,10.);
 vec3 hit=p+R*r;
 vec2 a=clamp((p.xz-uGrid.xy)*uGrid.zw-.5,vec2(0.),uShape.xy-1.);
 vec2 f=fract(a);
 ivec2 s=ivec2(a),n=ivec2(uShape.xy);
 int k=s.x+s.y*n.x;
 int d=s.x<n.x-1?1:0,e=s.y<n.y-1?n.x:0;
 float lod=clamp(5.85+log2(max(.023,rough*rough*1.52)),.12,5.32);
 if(uLimit==1||PASS_VAL==1)return ambientAt(k+(f.x>.5?d:0)+(f.y>.5?e:0),hit,lod);
 vec3 A=ambientAt(k,hit,lod);
 if(d>0&&f.x>0.)A=mix(A,ambientAt(k+d,hit,lod),f.x);
 if(e>0&&f.y>0.){
  vec3 B=ambientAt(k+e,hit,lod);
  if(d>0&&f.x>0.)B=mix(B,ambientAt(k+d+e,hit,lod),f.x);
  A=mix(A,B,f.y);
 }
 // Use a continuous window around each work lamp. Interpolate with
 // the room field on the desk edge, never switch at a grid boundary.
 for(int i=n.x*n.y;i<int(uShape.w+.5);i++){
  vec3 delta=(p-uSites[i])*vec3(.9,1.35,1.15);
  float weight=1.-smoothstep(.26,1.39,dot(delta,delta));
  if(weight>.001)A=mix(A,ambientAt(i,hit,lod),.86*weight);
 }
 return A;
}
// Address a native camera negative with the original, continuous derivatives.
// Aprons contain true neighbouring samples. Neither tile seams nor sub-images
// may inject a spurious derivative into the normal or roughness fields.
void closeView(vec2 coordinates,bool panel,inout vec3 pigment,inout vec3 relief){
 if(PASS_VAL!=0)return;
 vec2 dx=dFdx(coordinates),dy=dFdy(coordinates);
 float a=length(dx),b=length(dy);
 float footprint=max(min(a,b),max(a,b)*.214)*uResident;
 if(footprint>=1.2)return;
 vec2 base=panel?clamp(coordinates,0.,.999999):fract(coordinates);
#ifdef PACKED_SCENE
 if(faceTag.y<0.){base=base.yx;dx=dx.yx;dy=dy.yx;}
#else
 if(mat.y<0.){base=base.yx;dx=dx.yx;dy=dy.yx;}
#endif
 vec2 spans=vec2(6.,4.);
 vec2 mapped=base*spans;
 ivec2 tile=ivec2(mapped);
 uvec2 cell=texelFetch(uAddress,ivec2(tile.x+tile.y*6,layer),0).rg;
 if(cell.r==0u||cell.g==0u)return;
 const vec2 pad=vec2(16.);
 const vec2 core=vec2(640.,540.);
 const vec2 inner=core+2.*pad;
 // The last mip is 4:1. Hand oblique, minified footprints back to the
 // continuously anisotropic full image before they can cross the gutter.
 vec2 u=dx*spans*core,v=dy*spans*core;
 float longAxis=max(length(u),length(v));
 float m=(1.-smoothstep(.48,1.2,footprint))*(1.-smoothstep(7.,15.,longAxis));
 m*=smoothstep(0.,1.,float(cell.g)/255.);
 vec3 addr=vec3((fract(mapped)*core+pad)/inner,float(cell.r-1u));
 vec3 color=textureGrad(uNative,addr,u/inner,v/inner).rgb;
 vec3 detail=textureGrad(uRelief,addr,u/inner,v/inner).rgb;
 pigment=mix(pigment,color,m);
 relief=mix(relief,detail,m);
}
// A sliding drop gathers water along a narrow path and leaves small
// beads. Integrate its profile over the pixel as the camera pulls away.
vec3 bead(vec2 offset,vec2 radius,vec2 pixel){
 vec2 width=sqrt(radius*radius+pixel*pixel*.108);
 vec2 p=offset/min(width,vec2(radius.x<.001?.0034:.006));
 float a=(1.-smoothstep(.13,1.18,dot(p,p)))*radius.x*radius.y/(width.x*width.y);
 return vec3(p*a,a);
}
vec4 runoff(vec2 pixel,float exposure){
 // Each column starts and ends inside the glazing stops. The top
 // transom, sheltered leaves and reduced-motion mode retain the scan.
 bool side=abs(wp.x)>21.;
 float split=side?(wp.x<0.?2.42:3.84):(wp.z<0.?3.14:3.23);
 if(wp.y>=split||exposure<=.31||uCastFrame.w<.5)return vec4(0.);
 float pitch=side?13.2/42.:1.9/6.;
 vec2 lane=vec2((side?wp.z:wp.x+11.4)/pitch,(split-wp.y)/.70);
 vec2 id=floor(lane);
 float face=side?(wp.x<0.?1.:2.):(wp.z<0.?3.:4.);
 float seed=hash(vec3(id,face));
 float period=18.+seed*18.;
 float cycle=uTime/period+seed*29.;
 float age=fract(cycle)*period;
 if(age>=7.42)return vec4(0.);
 float turn=hash(vec3(id+seed,floor(cycle)));
 vec2 path=fract(lane)*vec2(pitch,.70);
 float x=path.x-mix(.052,pitch-.052,turn);
 if(abs(x)>.015)return vec4(0.);
 float size=fract(turn*17.47);
 float span=2.23+2.14*fract(turn*81.33);
 float start=.063+.191*fract(turn*42.13);
 float t=sat(age/span);
 float front=start+(.158+.208*fract(turn*7.84))*mix(t,smoothstep(0.,1.,t),.64);
 float y=path.y-start;
 x-=.00039*sin(65.*y+6.*seed)+(side?-.0008:.0026)*y;
 float r=.00205+.00045*size;
 vec3 head=bead(vec2(x,path.y-front),vec2(r,r*(1.+.64*t*(1.-t)*4.)),pixel);
 head*=1.-smoothstep(span,span+1.14,age);
 float behind=smoothstep(0.,.005,y)*(1.-smoothstep(front-.005,front,path.y));
 float spacing=.008+.002*fract(turn*91.);
 float trace=(fract(y/spacing+.061*sin(78.*y)+.5)-.5)*spacing;
 vec3 residual=bead(vec2(x,trace),vec2(.00051),pixel);
 float width=max(.0027,.62*pixel.x);
 float wash=(1.-smoothstep(.0006,min(.009,width),abs(x)))*(.0027/width);
 vec3 water=head+residual*(behind*.53*(1.-head.z));
 float weight=smoothstep(.31,.94,exposure)*smoothstep(0.,.14,age)*(1.-smoothstep(4.58,7.42,age));
 return weight*vec4(water.xy*vec2(.84,.47),water.z,behind*wash);
}
// The assembly's ceiling strips use the same lamp bank as direct lighting.
// Each component names the first member of a validated rectangular array.
// Negative IDs leave the ordinary cluster shader active.
uniform vec4 uStripBanks;
float angularStrip(float d,float w,float r){
 vec2 q=d+vec2(w,-w);
 vec2 c=q*inversesqrt(q*q+r*r);
 return .5*(c.x-c.y);
}
vec3 reflectedStrips(int first,vec3 R,float rough,float dist,vec3 normal){
 if(R.y<.014)return vec3(0.);
 bool office=normal.x>.999,plant=normal.x<-.999,lobby=normal.z<-.999;
 int rows=lobby?2:(office||plant?4:3);
 // Work along each strip's long and short axes. The short axis is
 // depth on all elevations except Plant, where the strips turn 90°.
 vec3 ray=office?R.zyx:R,p=office?wp.zyx:wp;
 float spread=max(.0,1.-.1316525*sqrt(max(.0,1.-R.y*R.y))/R.y)/.812;
 float sigma=2.13*rough*rough;
 float pixel=.36/max(uScreen.y,1.);
 float invZ=1./max(.002,abs(ray.z));
 vec2 slope=sqrt(max(vec2(.001),1.-ray.yx*ray.yx))*invZ;
 vec3 result=vec3(0.);
 for(int j=0;j<4;j++){
  if(j>=rows)break;
  int row=first+(office?3*j:plant?4*j:j);
  vec3 origin=powerBank[row*2].xyz;
  if(office)origin=origin.zyx;
  float t=plant?(origin.y-p.y)/ray.y:abs(origin.z-p.z)*invZ;
  if(t<=.0)continue;
  vec2 hit=p.xy+t*ray.xy;
  int k=row;
  if(office)k+=int(clamp(floor((hit.x-.14)/4.28),0.,2.));
  else if(plant)k+=int(clamp(floor((hit.x-3.18)/4.42),0.,3.));
  else if(!lobby)k+=3*int(clamp(floor(hit.x/3.85+3.),0.,5.));
  k*=2;
  vec3 P=powerBank[k].xyz;
  // Stationary area lights can store an alignment flag in the sign.
  float hw=abs(axesBank[k].w),hl=axesBank[k+1].w;
  float blur=sqrt(sq(sigma*t)+sq(pixel*(t+dist)));
  vec2 d=hit-(office?P.zy:P.xy);
  vec2 width=slope*blur;
  float projected=hw*R.y*invZ;
  vec2 offset=vec2(office||lobby?0.:.055,-.0324);
  if(plant){
   // For end-on strips use the horizontal emitter plane. Project the
   // angular footprint onto the short and long dimensions separately.
   d=p.xz+t*ray.xz-P.xz;
   width=blur*sqrt(vec2(1.)+ray.xz*ray.xz/sq(ray.y));
   projected=hw;
   offset=vec2(.055,0.)+.0182*ray.xz/ray.y;
  }
  if(abs(d.y)>projected+.0324+10.*width.y||abs(d.x)>hl+8.*width.x)continue;
  vec4 a=powerBank[k+1];
  float area=spread*angularStrip(d.y,projected,width.y)/(4.*PI*hw*hl);
  float strip=area*angularStrip(d.x,hl,width.x);
  // The sheet sits above the area source. A control pod occupies the
  // final 110 mm on the two longer controlled models.
  float opal=angularStrip(d.y+offset.y,projected,width.y)*angularStrip(d.x+offset.x,hl-(office||lobby?0.:.055),width.x);
  vec3 lampTint=a.rgb/max(max(a.r,a.g),max(a.b,.001));
  float lens=lobby?.64:plant?1.05:.93;
  int feed=int(abs(a.w)+.5);
  result+=uPower[feed]*(feed==1?house(P.z):1.)*(a.rgb*strip+lampTint*(lens*opal));
 }
 return result;
}
void main(){
#ifdef PASS_OPAQUE
 if(uDepthOnly){frag=vec4(0.);return;}
#endif
#ifdef PACKED_SCENE
 // Decode finishSlot from the original flat word. The vertex stage
 // already applied physical span to the object-space deposition UVs.
 vec4 mat=vec4(floor(faceTag.w),faceTag.yz,fract(faceTag.w)*64.);
#endif
 const int LETTERS=112;
 const int DISPLAY=113;
 const int AMBIENT=114;
 const int WINDOW=115;
 const int SKY=116;
 vec3 sight=uEye-wp;
 float dist=max(.003,length(sight));
 // Preserve more print and surface detail at a distance without adding
 // texture samples. Keep close-ups and the half-resolution mirror stable.
 float detailBias=PASS_VAL==0?-.4*smoothstep(1.6,7.5,dist):0.;
 vec3 view=sight/dist;
 vec3 n0=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 n=n0;
 float pigment=0.;
 vec3 base=tint.rgb;
#ifdef PACKED_SCENE
 float metal=pointMetal.w;
 float rough=tint.a;
 float light=normalLight.w*16.;
#else
 float metal=info.r;
 float rough=tint.a;
 float light=info.g*16.;
#endif
 float alpha=1.;
 float trim=0.;
 float metalLoss=.71;
 bool floorTile=false;
 // Carry the shadow with the moving contact between poses. Fade
 // displacement to zero near the fixed collars at both ends.
 vec2 irradianceCoord=bakedCoord;
 float travel=0.;
 if(tileSide.x>1.5){
  travel=corner.y*smoothstep(0.,.34,min(corner.x,1.-corner.x));
  irradianceCoord.y+=tileSide.y*travel;
 }
 vec4 ir=texture(uIrradiance,irradianceCoord);
 vec2 pix=irradianceCoord*vec2(textureSize(uIrradiance,0));
 vec2 deriv=fwidth(pix);
 float weighted=step(.01,pix.x)*(1.-smoothstep(1.75,4.2,max(deriv.x,deriv.y)));
 // E[|N|²] - |E[N]|² vanishes on one plane. Across a bevel it is
 // the sum of squared normal differences times the two corner weights.
 // Never mix unrelated atlas addresses. Tile UVs are nonnegative, and
 // moving contact strips still override transport below.
 float bend=-tileSide.y-dot(N,N);
 weighted*=step(0.,tileSide.x)*(1.-step(.00001,bend));
 vec4 transport=mix(corner,ir,weighted);
 if(tileSide.x>1.5){
  transport=ir;
  if(tileSide.y>.0001)transport=mix(ir,texture(uIrradiance,irradianceCoord+vec2(.125,-travel)),tileSide.y);
 }
 // A fixed shadow under the 12.8 mm feed roller. Evaluate in world space
 // so the penumbra stays at the mouth as the sheet glides onto the tray.
 if(uRoller!=0.&&n0.y>=0.){
  float outfeed=smoothstep(-.001,.012,wp.z-uRoller);
  transport=mix(transport,mix(uPaperEdge,uPaperFace,n0.y),outfeed);
 }
 vec3 flux=decoded(transport.rgb);
 float sunlight=clamp((transport.a-.1)/.9,0.,1.);
 // Multi-bounce return: the corner path has no chart footprint to
 // gather indirect light. Use the visibility channel and a monotone
 // roll-off. Do not key this on screen distance or mip selection.
 float brightness=dot(flux,vec3(.2126,.7152,.0722));
 float space=smoothstep(.002,.16,sunlight+brightness);
 float scatter=mix(0.131,0.041,step(0.,tileSide.x));
 flux+=vec3(.98,1.,1.04)*scatter*exp2(-9.*brightness)*mix(.58,1.,space);
 vec2 panelUV=tex;
 if(layer<LETTERS||layer>=1024){
  vec3 key=vec3(tex,mat.x);
  vec3 scan=texture(uBase,key,detailBias).rgb;
  vec3 detail=texture(uDetail,key,.4*detailBias).rgb;
  closeView(tex,false,scan,detail);
  // Source chroma belongs to the measured sheet. Neutral scans, fitted
  // artwork, emissive displays and printed labels have no such correction.
  float span=max(scan.r,max(scan.g,scan.b))-min(scan.r,min(scan.g,scan.b));
  pigment=smoothstep(.30,.45,span);
  scan*=abs(mat.y);
  // The deposition image affects specular spread independently of relief.
  vec3 film=texture(uDetail,vec3(deposit,floor(mat.z))).rgb;
  float wear=clamp((film.b-128./255.)*mat.w,-1.,1.)*fract(mat.z);
  rough=clamp(rough+(detail.z-.502)*.81+wear,.059,.975);
  vec2 slope=(detail.xy*2.-1.)*.67;
  n=surfaceNormal(slope,n0,tex);
  if(metal>.22&&rough<.74&&dist<4.6){
   vec2 p=vec2(wp.x+wp.z*.83,wp.y+wp.z*.62)*4.03;
   float polish=texture(uBase,vec3(p,uTouch.x)).r-.734;
   rough=clamp(rough+polish*.43*(1.-smoothstep(2.,4.6,dist)),.069,.94);
  }
  base*=scan;
  if(wp.y<.018&&n0.y>.965){
#ifdef PACKED_SCENE
   int seal=int(faceTag.x)>>16;
   if(seal<2){
#else
   if(info.w<.04){
#endif
    // Integrate the gasket across the actual sample footprint. Sub-pixel
    // joints still have the correct weight at the end of a 26 m aisle.
    vec2 uvWidth=max(fwidth(tileSide),vec2(.00000001));
    vec2 scale=uvWidth/max(fwidth(wp.xz),vec2(.0000001));
#ifdef PACKED_SCENE
    vec2 band=(seal==1?.002:.00135)*scale;
#else
    vec2 band=(info.w>.0138?.002:.00135)*scale;
#endif
    vec2 m=.5*uvWidth, gap=min(tileSide,1.-tileSide);
    vec2 cover=clamp((min(gap+m,band)-max(gap-m,-band))/uvWidth,0.,1.);
    trim=max(cover.x,cover.y);
    floorTile=true;
   }
   vec2 flooruv=wp.xz*.417+vec2(.23,.37);
   float grime=texture(uBase,vec3(flooruv,uWear.x)).r-.735;
   float tracks=texture(uBase,vec3(wp.xz*.79,uTouch.z)).r-.734;
   // Scrub marks run mostly parallel to the aisle. Let trolley wheels cut
   // across the buffed surface at doorways, without turning it into a pattern.
   float turn=1.-smoothstep(.42,1.34,abs(abs(wp.z)-6.6));
   float aisle=1.-smoothstep(1.28,2.28,abs(wp.x));
   vec2 uvA=(wp.xz+vec2(.14*sin(wp.z*.714),0.))*vec2(.47,.34)+vec2(.49,.37);
   vec2 uvB=wp.zx*vec2(.59,.38)+vec2(.61,.08);
   float wearA=texture(uBase,vec3(uvA,uFloorWear)).r-.734;
   float wearB=texture(uBase,vec3(uvB,uFloorWear)).r-.734;
   float wheel=mix(wearB*.37,wearA,aisle)+turn*wearB*.64;
   rough=clamp(mix(tint.a,rough,.49)+grime*.32+tracks*.46-.39*wheel,.1,.97);
   base*=1.+grime*.31+tracks*.126+min(0.,wheel)*.314;
  }
 }else if(layer>=128){
  // A fitted metal face already carries the pattern of the original
  // surface. Suppress the extra diffuse return on bare metal and keep
  // the response of painted parts, legends and paper.
  metalLoss+=.29*smoothstep(.4,.7,metal);
  vec3 printColor=texture(uPhotographs,vec3(tex,mat.x),detailBias).rgb;
  vec3 nativeRelief=vec3(128./255.);
  closeView(tex,true,printColor,nativeRelief);
  vec3 surface=texture(uDetail,vec3(deposit,floor(mat.z))).rgb;
  base*=printColor;
  float wear=clamp((surface.b-128./255.)*mat.w,-1.,1.)*fract(mat.z);
  // Match the film's linear-light finish on fitted photographs.
  // Native relief still supplies the fine normal, independent of polish.
  float reflectance=dot(linear(printColor),vec3(.2126,.7152,.0722));
  rough=clamp(rough+wear+.072-.177*sat((reflectance-.04)/.56),.078,.978);
  n=surfaceNormal((surface.rg*2.-1.)*.169,n0,deposit);
  n=surfaceNormal((nativeRelief.rg-vec2(128./255.))*.73,n,tex);
 }else if(KIND_VAL!=0&&layer==LETTERS){
  vec4 plate=texture(uText,tex,detailBias);
  if(plate.a<.04){frag=vec4(0.);return;} // decals have no depth writes
  alpha=plate.a;
  float dots=texture(uBase,vec3(wp.xy*2.+wp.zz,uExtra.x)).r;
  base*=min(plate.rgb/plate.a,vec3(1.))*(.934+.09*dots);
  rough=.57;
 }else if(KIND_VAL!=0&&layer==SKY){
  // Only transmitted scenery sees the two-surface refractive cone.
  // The angular field stays fixed under a change of lens or resolution.
  vec2 uv=vec2(tex.x,clamp(tex.y,.012,.988));
  float mu=abs(uGrid.y)<.1?abs(view.x):abs(view.z);
  // Around three source texels at normal incidence. Preserve the tree
  // line between traces of rain, including through the side windows.
  float cone=.0012*inversesqrt(max(.39,mu));
  // Panorama uses .974 across pi/2 horizontally and 1.1 per radian
  // vertically. Preserve any larger native pixel footprint.
  vec2 dims=vec2(textureSize(uSky,0));
  vec2 dx=dFdx(uv)*dims,dy=dFdy(uv)*dims;
  float width2=max(max(dot(dx,dx),dot(dy,dy)),sq(.62*dims.x*cone));
  vec4 valley=textureLod(uSky,uv,.5*log2(width2));
  vec3 transmitted=linear(valley.rgb)*linear(tint.rgb)*light*vec3(.13,.22,.41);
  // Difference between two exposures of the same buildings. Alpha
  // stays one on the storm sky, roof returns and every foreground tree.
  float charge=clamp((1.-valley.a)*1.0714,0.,1.);
  float circuit=1.;
  if(uFailure.x>=0.){
   // Separate utility circuits along the skyline. Keep a little cold sky
   // behind the buildings when all their windows have gone out.
   float block=floor(uv.x*36.);
   float at=uFailure.y>.5?0.:.015+.24*fract(block*.217);
   circuit=1.-smoothstep(at,at+(uFailure.y>.5?.58:.127),uFailure.x);
   transmitted=mix(transmitted,vec3(.002,.004,.008),charge*(1.-circuit));
  }
  transmitted+=vec3(.94,.75,.51)*linear(valley.rgb)*charge*circuit*2.95;
  frag=vec4(transmitted*vec3(.66,.90,.86),1.);
  return;
 }else if(KIND_VAL!=0&&layer==WINDOW){
  // A sheltered vertical pane. Long water trails only reach the open
  // parts between mullions. Keep the texture's true horizontal scale.
  vec2 q=vec2(wp.x+wp.z,-wp.y);
  // Exact metric cuts shared by the film, feedback and native samples.
  // Same positive 60,000-step period as the page request.
  vec2 wetUV=tex*1.09225+.955;
  float cover=texture(uBase,vec3(q*.285,uWear.w)).r;
  vec3 film=texture(uBase,vec3(wetUV,uWear.z)).rgb;
  vec3 slope=texture(uDetail,vec3(wetUV,uWear.z)).rgb;
  closeView(wetUV,false,film,slope);
  // The 3.8 m Intake portico spans x = 1 +/- 6.98 m. Back-project
  // the exterior rain vector to its soffit, allowing spray at the edges.
  float exposure=1.;
  if(wp.z>22.){
   float fall=max(0.,3.858-wp.y);
   float edge=abs(wp.x-1.-.258*fall)-6.98;
   float soft=.108+.128*fall;
   float spray=.037+.081*smoothstep(.42,3.45,fall)+.12*(1.-smoothstep(.19,.45,wp.y));
   exposure=mix(spray,1.,smoothstep(-soft,soft,edge));
  }
  vec4 flow=runoff(fwidth(q),exposure);
  float rest=exposure*smoothstep(.08,.54,film.r)*smoothstep(.47,.92,cover)*(1.-.72*flow.w);
  float drop=max(rest,flow.z*(.73+.14*film.r));
  n=surfaceNormal((slope.rg*2.-1.)*(.062*exposure+.51*rest)+flow.xy,n0,wetUV);
  rough=mix(.107+.091*drop,.061,flow.z);
  base=vec3(.41,.5,.595)+drop*.16;
  alpha=.083+.295*drop;
 }else if(layer==117){
  vec2 scaled=panelUV*vec2(1.,3.);
  float id=clamp(floor(scaled.y),0.,2.);
  vec2 local=vec2(scaled.x,scaled.y-id);
  vec2 grid=vec2(1.,3.),cell=vec2(0.,id);
  if(uCastFrame.x>1.5){
   grid=vec2(1.);
   cell=vec2(0.);
  }else if(uCastFrame.x>.5){
   float voice=id==uCastFrame.y?1.:0.;
   float phase=sin((uTime*(.32+.017*id)+2.8*id))*uCastFrame.w;
   float frame=floor(8.+phase*mix(2.9,6.6,voice)+.5)+id*16.;
   cell=vec2(mod(frame,6.),floor(frame/6.));
   grid=vec2(6.,8.);
  }
  vec2 dx=dFdx(scaled),dy=dFdy(scaled);
  if(uCastFrame.x<1.5){
   // Keep the trilinear footprint inside one portrait at grazing angles.
   // Gradients come from continuous coordinates before the guard band.
   vec2 size=vec2(textureSize(uCast,0))/grid;
   float width=max(1.,max(length(dx*size),length(dy*size)));
   float guard=min(width,size.y*.06);
   vec2 inset=1.8*guard/size;
   local=clamp(local,inset,1.-inset);
   dx*=guard/width;dy*=guard/width;
  }
  float gain=id==uCastFrame.y?.98+.21*uCastFrame.z:.914;
  vec3 portrait=textureGrad(uCast,(cell+local)/grid,dx/grid,dy/grid).rgb;
  float pebbles=texture(uBase,vec3(local*vec2(1.77,1.),uWear.y)).r-.734;
  base=(portrait*gain+vec3(.011,.022,.026))*(1.+pebbles*.144);
  rough=.236;metal=.094;
 }else{
  // The current console gets a second live draw at 3–6x linear detail.
  // Its smaller real-time representation remains valid everywhere else.
  vec2 grid=panelUV*4.;
  vec2 origin=floor(grid);
  float index=dot(origin,vec2(1.,4.));
  vec2 uv=panelUV*uPanelLayout.xy;
  if(index==uPanelLayout.z)uv=vec2(0.,uPanelLayout.y)+fract(grid)*vec2(uPanelLayout.w,uPanelRows.y);
  else if(index==uPanelRows.x)uv=vec2(0.,uPanelRows.z)+fract(grid)*vec2(uPanelLayout.w,uPanelRows.w);
  vec3 displayColor=layer==DISPLAY?texture(uPanels,uv,detailBias).rgb:texture(uMachines,panelUV,detailBias).rgb;
  float mask=texture(uBase,vec3(panelUV*3.13,uWear.y)).r;
  base=displayColor*(.944+.081*mask);
  rough=.186+.245*(mask-.74);
  metal=.13;
 }
 if(PASS_VAL==0&&(KIND_VAL==1||layer==DISPLAY||layer==AMBIENT||layer==117||metal>.64)&&dist<3.46){
  vec2 p=vec2(wp.x+wp.z*.95,wp.y+wp.z*.077)*5.3;
  float print_=max(.0,texture(uBase,vec3(p,uTouch.y)).r-.756);
  float skin=print_*(1.-smoothstep(1.55,3.46,dist));
  rough+=skin*.81;
  base=mix(base,vec3(.63,.62,.605),.25*skin);
 }
 if(KIND_VAL==1&&layer!=WINDOW){
  float mark=texture(uBase,vec3((wp.xy+wp.zz)*.79,uWear.w)).r-.736;
  rough=clamp(rough+mark*.67,.06,.5);
  alpha=.115+mark*.37+.24*pow(1.-abs(dot(view,n)),3.);
 }
 // Two separate interfaces cross the ray. Both are dielectric, including
 // the sheltered surface. Reserve diffuse scattering for water and dirt.
 int firstStrip=-1;
 if(KIND_VAL==1&&PASS_VAL==0){
  // Limit the treatment to the two broad faces of the sealed 25.4 mm
  // unit. Interior covers, monitors and the entrance vestibule stay clear.
  if(n0.z>.999&&abs(wp.z+24.0127)<.013)firstStrip=int(uStripBanks.x);
  if(n0.x>.999&&abs(wp.x+21.0127)<.013)firstStrip=int(uStripBanks.y);
  if(n0.x<-.999&&abs(wp.x-21.0127)<.013)firstStrip=int(uStripBanks.z);
  if(n0.z<-.999&&abs(wp.z-22.2127)<.013)firstStrip=int(uStripBanks.w);
 }
 if(firstStrip>=0){
  bool wet=layer==WINDOW;
  float water=wet?sat((alpha-.083)/.295):0.;
  float handling=wet?0.:max(0.,rough-.10);
  float width=wet?rough:.046+min(.017,.04*handling);
  vec3 Np=normalize(mix(n0,n,wet?1.:.031));
  float noV=sat(dot(Np,view));
  vec3 refl=reflect(-view,Np);
  float Fp=fresnel(vec3(.04167),noV).r;
  float opacity=min(.99,Fp+.048+.24*water);
  vec3 reflected=vec3(0.);
  if(uSpecular>0.){
   // Use the existing room field for soft reflected structure. Limit
   // duplicate lamp energy because the strip image is resolved below.
   vec3 field=offScreen(wp,refl,width);
   reflected=min(field,vec3(.085))*(.67+.33*water)*uDim;
   if(!wet&&uLimit>0)reflected+=1.67*reflectedStrips(firstStrip,refl,width,dist,n0);
  }
  if(uTorch>.002){
   float cone=smoothstep(.841,.972,dot(-view,uForward));
   reflected+=uTorch*vec3(.89,.949,1.)*cone*pow(noV,23./width)/(1.+dist*dist*.265);
  }
  vec3 scatter=vec3(.019,.031,.047)*(water+.24*handling)*uDim;
  // SRC_ALPHA blend must not apply a second attenuation to the return.
  if(uFailure.x>=0.)scatter*=1.-.95*smoothstep(.0,.76,uFailure.x);
  frag=vec4((Fp*uSpecular*reflected+scatter)/opacity,opacity);
  return;
 }
 vec3 dye=linear(clamp(base,0.,1.18));
 float facing=clamp(dot(n,view),.015,1.);
 vec3 F0=mix(vec3(.038),dye,metal);
 vec3 F=fresnel(F0,facing);
 vec3 R=reflect(-view,n);
 vec3 diffuse=dye*(1.-metalLoss*metal);
 // A single smooth-interface Fresnel term removes too much body light
 // down a long aisle. Approximate the rough GGX grazing response for
 // the tile only. The filtered reflection retains its own Fresnel term.
 vec3 loss=F;
 if(floorTile){
  float cosine=sqrt(mix(facing*facing,1.,rough*rough*rough));
  loss=fresnel(F0,cosine);
 }
 bool clearCover=KIND_VAL==1&&layer!=WINDOW;
 if(clearCover)diffuse=vec3(0.);
 float illumination=house(wp.z);
 vec3 color=diffuse*flux*uGainLight*illumination*(1.-loss);
 // Preserve the print's dye separation in midtones, with the remainder
 // supplied by the AgX display transform. Calibrated on the desk and
 // handset shadows before adding reflections and emitted light.
 if(pigment>0.&&KIND_VAL==0&&metal<.25&&light<.001){
  float lo=min(color.r,min(color.g,color.b)),hi=max(color.r,max(color.g,color.b));
  float purity=(hi-lo)/(hi+lo+.0001);
  float energy=dot(color,vec3(.2126,.7152,.0722));
  float mid=smoothstep(.04,.11,energy)*(1.-smoothstep(.30,.60,energy));
  float gain=.15*pigment*mid*smoothstep(.70,.85,purity)*(1.-smoothstep(.08,.25,metal));
  // Expand about neutral in a square-root encoding. Bound the gain so
  // even the weakest channel keeps at least a fifth of its amplitude.
  vec3 body=sqrt(max(color,vec3(0.)));
  float y=dot(body,vec3(.2126,.7152,.0722)),floorValue=min(body.r,min(body.g,body.b));
  body+=(body-y)*min(gain,.80*floorValue/max(.0001,y-floorValue));
  color=body*body;
 }
 if(!clearCover)color+=F0*(flux*(.132+0.71*metal)+vec3(.014,.018,.024))*illumination;
 if(PASS_VAL==0&&light<1.1&&rough<.94&&uSpecular>.0&&(wp.y>.018||n0.y<.9||uFloor==0)){
  vec3 sampleScene=offScreen(wp,R,rough);
  float occ=clamp(dot(flux,vec3(.64,.77,.61)),0.,1.);
  float energy=mix(.13,1.,sqrt(occ))*(1.-.54*rough)*mix(.33,1.,sqrt(sunlight));
  if(KIND_VAL==1)energy=clamp((layer==WINDOW?.39:.67)/(alpha+.08),.76,2.86);
  vec3 spec=mix(F0,F,1.-rough*.84);
  color+=spec*min(sampleScene,vec3(1.25+3.*(1.-rough)))*energy*(clearCover?.25:1.)*uSpecular*illumination*(1.-smoothstep(.745,.94,rough));
 }
 if(light>.001){
#ifdef PACKED_SCENE
  int signal=(int(faceTag.x)>>11)&31;
#endif
  float modulate=uPower[signal];
  if(signal==1)modulate*=illumination;
  if(uBlackout>0.&&uLow.x>0.&&uLow.z<0.&&(signal==3||signal==4||signal==5)){
   modulate=max(modulate,.33*uBlackout);
  }
  // Only the selector's fourteen diode bars. The level follows speech
  // energy, with the first pair lit while the channel is receiving.
  if(signal>=7&&signal<=9&&wp.x>1.13&&wp.x<1.204&&wp.z<-18.80&&wp.z>-19.02&&wp.y<.9){
   float meter=clamp(.14+(modulate-1.14)/1.49,0.,1.);
   float cell=(wp.x-1.13875)/.06286;
   modulate*=mix(.035,1.,smoothstep(cell-.02,cell+.02,meter)*step(.62,modulate));
  }
  // The talk lamp belongs to the operator's desk. Use floor distance so
  // the reflected camera reads the same state as the direct view.
  if(signal==12)modulate*=1.-smoothstep(2.65,3.05,length(sight.xz));
  if(signal==4||signal==5||signal==17){
   float seed=hash(floor(wp*18.91)+vec3(signal));
   modulate*=.1+.9*smoothstep(.265,.48,fract(seed*9.105+uTime*(1.4+seed*1.87)));
  }
  // The primary camera sees the authored prism radiance. Compensate
  // only the filtered fixture image in the half-resolution floor pass.
  if(PASS_VAL==1){
   float overhead=step(2.25,wp.y)*smoothstep(.16,.66,-n0.y)*smoothstep(1.7,3.8,light);
   if(wp.y>5.7&&overhead>.5){
    // Five pole luminaires, one downward prism each. The corresponding
    // area lights sit outside the interior lighting grid. For their
    // planar reflection use the fixture power over pi times its aperture.
    // Leave the primary view, interior fixtures and diffuse bake alone.
    float watts=tint.r>tint.b?559.:357.;
    modulate*=watts/(3.14159265*.537*.326*8.13);
   }else modulate*=1.+overhead*5.6;
  }
  bool strip=gateLamp(signal)&&exitStrip(wp.y);
  if(strip||(gateLamp(signal)&&min(abs(wp.y-2.458),abs(wp.y-2.258))<.071&&abs(n0.y)<.01)){
   dye=gateColor(dye);
   modulate=max(modulate,max(uPower[22],uRestored));
  }
  if(signal>=18&&signal<=20){
   // The vote cells are dark glass with a colored emitter behind it.
   // Ambient light passes twice through the filter, so a dead cell
   // cannot look lit even with the red alarm reflected in its face.
   vec3 pigment=tint.rgb/max(.01,max(tint.r,max(tint.g,tint.b)));
   vec3 filterRGB=pigment*pigment*pigment;
   color=color*.024+filterRGB*filterRGB*(.279*light*modulate);
  }else color+=dye*light*modulate;
  if(strip)color+=vec3(1.,.028,.012)*light*uBlackout;
 }
 float apronContact=1.,apronSheen=1.;
 if(PASS_VAL==0&&wp.y<.022&&n0.y>.91){
  if(wp.z>22.2){
   // The road and its 1 mm paint share a separate receiver 180 mm
   // below the lobby. Do not stamp it on wheel stops or drain covers.
   if(abs(wp.y+.18)<.002&&abs(wp.x)<23.5&&wp.z<43.5){
    vec2 cell=vec2(1504.,3520.)+vec2(64.,30.)*(wp.xz-vec2(0.,22.2));
    vec2 uv=cell/vec2(textureSize(uField,0));
    apronContact=textureGrad(uField,uv,dFdx(uv),dFdy(uv)).a;
    color*=apronContact;
    if(uFloor>0){
     // A second, coarser footprint records wind-driven rain hitting
     // the pavement. Sheltered aggregate loses its smooth water film.
     vec2 rain=vec2(3048.,3840.)+vec2(7.,13.)*(wp.zx-vec2(22.2,0.));
     rain/=vec2(textureSize(uField,0));
     float wet=textureGrad(uField,rain,dFdx(rain),dFdy(rain)).a;
     float shelter=clamp((1.-wet)*1.25,0.,1.);
     rough=mix(rough,max(.56,rough),shelter);
     // Smith masking for the equal incident and outgoing elevation
     // of a planar reflection. Preserve the open road calibration.
     float a=rough*rough;
     float g=2.*facing/(facing+sqrt(a*a+(1.-a*a)*facing*facing));
     apronSheen=mix(1.,g*g,shelter);
    }
   }
  }else{
   vec2 receiver=(wp.xz+vec2(21.5,24.5))*74./vec2(textureSize(uField,0));
   float contact=textureGrad(uField,receiver,dFdx(receiver),dFdy(receiver)).a;
   color*=contact;
  }
 }
 if(PASS_VAL==0&&wp.y<.022&&n0.y>.91&&uFloor>0){
  vec2 hit=gl_FragCoord.xy/uScreen;
  vec2 shift=(n.xz-n0.xz)*(.005+.014*rough);
  vec2 film=clamp(hit+shift,.001,.999);
  // Polished resilient flooring broadens the reflected strip fixtures along
  // the line of sight. Integrate their footprint in the reflected camera.
  // Project the vertical into this pixel, using the actual lens, yaw,
  // pitch and camera roll. A specular lobe shortens when viewed head-on.
  vec2 axis=uVertical.xy-(2.*hit-1.)*uVertical.z;
  vec2 stretch=axis*inversesqrt(max(.048,dot(axis,axis)))*(1.-.54*facing*facing);
  float spread=clamp(rough*rough*.89,.006,.157);
  vec2 d=stretch*spread;
  float lod=clamp(log2(max(1.,(.12+.33*facing)*rough*rough*uScreen.y*.50)),.31,6.15);
  vec3 mirror=textureLod(uMirror,film,lod).rgb*.28;
  mirror+=.218*(textureLod(uMirror,clamp(film+d*.44,.001,.999),lod+.22).rgb+textureLod(uMirror,clamp(film-d*.44,.001,.999),lod+.22).rgb);
  mirror+=.142*(textureLod(uMirror,clamp(film+d,.001,.999),lod+.49).rgb+textureLod(uMirror,clamp(film-d,.001,.999),lod+.49).rgb);
  color+=F*mirror*(1.-rough*.98)*apronContact*apronSheen;
 }else if(PASS_VAL!=1){
  ivec3 cell=ivec3(clamp(floor((wp+vec3(23,1,26))*2.),vec3(0),vec3(95,15,99)));
  float specWeight=(1.-smoothstep(.644,.895,rough))*(layer==WINDOW?.44:KIND_VAL==1?.25:.056+.944*sunlight);
  if(uLimit>0&&specWeight>.001&&light<1.1){
   uvec4 packedIDs=texelFetch(uGroups,ivec2(cell.x,cell.y+16*cell.z),0);
   int left=int((uLimit==1?packedIDs.y:uLimit==2?packedIDs.z:packedIDs.x)>>27u);
   if(left>0){
    float a2=max(.00009,sq(sq(rough)));
    float visFacing=sqrt(facing*facing*(1.-a2)+a2);
    for(int j=0;j<3;j++){
     if(left<=0)break;
     uvec4 entry=packedIDs&uvec4(511u);
     for(int k=0;k<4;k++){
      if(k>=left)break;
      color+=specWeight*shadeLamp(int(entry[k]),wp,view,n,R,a2,visFacing,F0,diffuse,facing);
     }
     left-=4;packedIDs>>=uvec4(9u);
    }
   }
  }
 }
 if(uTorch>.002&&PASS_VAL==0){
  float e=dot(-view,uForward);
  float fall=(smoothstep(.841,.972,e)*.51+smoothstep(.973,.995,e)*.64)/(1.+dist*dist*.265);
  color+=uTorch*vec3(.89,.949,1.)*fall*(diffuse*facing*4.36+pow(facing,max(3.,23./rough))*F*1.2);
 }
 if(uGuide.w>.05&&PASS_VAL==0){
  vec3 d=uGuide.xyz-wp;float ls=dot(d,d);
  color+=uGuideColor*(diffuse+.085)*max(0.,dot(normalize(d),n))*.46*uGuide.w/(.082+ls);
 }
 // Keep the air clear in the sealed halls. A little scattered light
 // remains high among the fixtures, out of the normal line of sight.
 float haze=1.-exp(-dist*(.00042+max(0.,wp.y-2.1)*.00026));
 color=mix(color,vec3(.048,.063,.089)*uDim,haze);
 if(KIND_VAL==1&&!clearCover)color+=vec3(.021,.037,.062)*(.4+.6*(1.-facing))*uDim;
 if(uFailure.x>=0.){
  // Trip successive banks in world space, including the reflected pass.
  // A steady, single fade replaces the traveling loss for reduced motion.
  // Feather each adjacent bank over 1.5 m. A hard floor() here draws
  // six moving circles across the floor and its reflected fixtures.
  float span=length(wp.xz-uEye.xz)/2.5+.3;
  float bank=min(6.,floor(span)+smoothstep(0.,.6,fract(span)));
  float at=.34+bank*.041;
  float down=uFailure.y>.5?smoothstep(.44,.84,uFailure.x):smoothstep(at,at+.17,uFailure.x);
  vec3 night=min(color,vec3(.022))*vec3(.038,.052,.071);
  if(uBattery.w>0.){
   vec3 d=uBattery.xyz-wp;
   float along=clamp(dot(d,uStrip.xyz),-uStrip.w,uStrip.w);
   d-=along*uStrip.xyz;
   float r2=dot(d,d);
   float facingLamp=max(dot(n,d*inversesqrt(max(.00001,r2))),0.);
   vec3 red=vec3(1.,.058,.013);
   // The prismatic lens emits. Nearby faces receive light from this
   // fixture only, attenuated along the length of the strip.
   float lens=(1.-smoothstep(uBattery.w*.84,uBattery.w+.032,sqrt(r2)))*step(.01,light);
   night+=red*(1.28*lens+.23*diffuse*facingLamp/(.38+r2));
  }
  color=mix(color,night,down);
 }
 frag=vec4(max(vec3(.0),color*(1.-.74*trim)),alpha);
}

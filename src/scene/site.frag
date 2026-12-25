#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp usampler2D;
centroid in vec3 wp;
centroid in vec3 N;
in vec2 tex;
centroid in vec2 irradianceCoord;
centroid in vec4 corner;
centroid in vec2 tileSide;
flat in vec4 tint;
flat in vec4 info;
flat in vec2 mat;
flat in int signal;
flat in int layer;
uniform sampler2DArray uBase;
uniform sampler2DArray uPhotographs;
uniform sampler2DArray uDetail;
uniform sampler2D uText;
uniform sampler2D uIrradiance;
uniform sampler2D uSky;
uniform sampler2D uPanels;
uniform sampler2D uMachines;
uniform sampler2D uMirror;
uniform sampler2D uField;
uniform vec4 uGrid;
uniform vec4 uShape;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uSites[24];
uniform float uSpecular;
uniform sampler2D uLamps;
uniform usampler2D uGroups;
uniform vec4 uWear;
uniform vec4 uExtra;
uniform vec4 uTouch;
uniform vec3 uEye;
uniform vec3 uForward;
uniform vec2 uScreen;
uniform float uTime;
uniform float uGainLight;
uniform float uPower[18];
uniform int uPass;
uniform int uKind;
uniform float uDim;
uniform vec4 uGuide;
uniform vec3 uGuideColor;
uniform float uTorch;
uniform float uExposure;
uniform float uAct;
uniform int uLimit;
uniform int uFloor;
out vec4 frag;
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
vec3 shadeLamp(int id,vec3 pos,vec3 view,vec3 normal,vec3 reflectDir,float rough,vec3 specular,vec3 base,float facing){
 vec4 P=texelFetch(uLamps,ivec2(0,id),0);
 vec3 D=P.xyz-pos;
 float l2=dot(D,D);
 if(l2>P.w*P.w||dot(normal,D)<-.08)return vec3(0);
 vec4 a=texelFetch(uLamps,ivec2(1,id),0);
 vec4 U=texelFetch(uLamps,ivec2(2,id),0);
 vec4 V=texelFetch(uLamps,ivec2(3,id),0);
 vec3 n=cross(U.xyz,V.xyz);
 float h=dot(-D,n);
 if(h<=0.)return vec3(0);
 float dist=sqrt(l2);
 int c=int(a.w+.5);
 vec3 radiant=a.rgb*(uPower[c]*(1.-smoothstep(.70*P.w,P.w,dist)));
 // Closest point on the rectangular luminaire to the reflected view direction.
 float t=h/max(.044,-dot(reflectDir,n));
 vec3 Q=reflectDir*t-D;
 vec2 xy=clamp(vec2(dot(Q,U.xyz),dot(Q,V.xyz)),vec2(-U.w,-V.w),vec2(U.w,V.w));
 vec3 delta=D+xy.x*U.xyz+xy.y*V.xyz;
 vec3 L=normalize(delta);
 float NoL=max(.0001,dot(normal,L));
 vec3 H=normalize(view+L);
 float NoH=sat(dot(normal,H)),VoH=sat(dot(view,H));
 float a2=max(.00009,sq(sq(rough)));
 float f=NoH*NoH*(a2-1.)+1.;
 float spec=a2/(PI*f*f);
 float projected=max(.0001,4.*U.w*V.w*h/(dist*l2+.0001));
 spec=spec/(1.+projected*spec*.47);
 float vis=.5/(NoL*sqrt(facing*facing*(1.-a2)+a2)+facing*sqrt(NoL*NoL*(1.-a2)+a2)+.0001);
 vec3 F=fresnel(specular,VoH);
 // Integrate the finite lamp footprint in the near field.
 float radiance=clamp(h/dist,0.,1.)*NoL/max(.075,l2+.48*(sq(U.w)+sq(V.w)));
 float fill=(c==2||c==6||c==7||c==8||c==12||c==14)?.069:.012;
 return radiant*(min(vec3(1.5),spec*vis*F*.144)+base*fill)*radiance;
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
 if(uLimit==1||uPass==1)return ambientAt(k+(f.x>.5?d:0)+(f.y>.5?e:0),hit,lod);
 vec3 A=ambientAt(k,hit,lod);
 if(d>0)A=mix(A,ambientAt(k+d,hit,lod),f.x);
 if(e>0){
  vec3 B=ambientAt(k+e,hit,lod);
  if(d>0)B=mix(B,ambientAt(k+d+e,hit,lod),f.x);
  A=mix(A,B,f.y);
 }
 return A;
}
void main(){
 const int LETTERS=112;
 const int DISPLAY=113;
 const int AMBIENT=114;
 const int WINDOW=115;
 const int SKY=116;
 if(uPass==1&&wp.y<.024)discard;
 vec3 sight=uEye-wp;
 float dist=max(.003,length(sight));
 vec3 view=sight/dist;
 vec3 n0=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 n=n0;
 vec3 base=tint.rgb;
 float metal=info.r;
 float rough=tint.a;
 float light=info.g*16.;
 float alpha=1.;
 float trim=0.;
 vec4 ir=texture(uIrradiance,irradianceCoord);
 vec2 pix=irradianceCoord*vec2(textureSize(uIrradiance,0));
 vec2 deriv=fwidth(pix);
 float weighted=step(.01,pix.x)*(1.-smoothstep(1.75,4.2,max(deriv.x,deriv.y)));
 vec3 flux=decoded(mix(corner.rgb,ir.rgb,weighted));
 vec2 panelUV=tex;
 if(layer<LETTERS){
  vec3 key=vec3(tex,mat.x);
  vec3 scan=texture(uBase,key).rgb*mat.y;
  vec3 detail=texture(uDetail,key).rgb;
  rough=clamp(rough+(detail.z-.502)*.93,.065,.975);
  vec2 slope=(detail.xy*2.-1.)*.67;
  n=surfaceNormal(slope,n0,tex);
  if(metal>.22&&rough<.74&&dist<4.6){
   vec2 p=vec2(wp.x+wp.z*.83,wp.y+wp.z*.62)*4.03;
   float polish=texture(uBase,vec3(p,uTouch.x)).r-.734;
   rough=clamp(rough+polish*.43*(1.-smoothstep(2.,4.6,dist)),.069,.94);
  }
  base*=scan;
  if(wp.y<.018&&n0.y>.965){
   if(info.w<.04){
    // Integrate the gasket across the actual sample footprint. Sub-pixel
    // joints still have the correct weight at the end of a 26 m aisle.
    vec2 uvWidth=max(fwidth(tileSide),vec2(.00000001));
    vec2 scale=uvWidth/max(fwidth(wp.xz),vec2(.0000001));
    vec2 band=(info.w>.0138?.002:.00135)*scale;
    vec2 m=.5*uvWidth, gap=min(tileSide,1.-tileSide);
    vec2 cover=clamp((min(gap+m,band)-max(gap-m,-band))/uvWidth,0.,1.);
    trim=max(cover.x,cover.y);
   }
   vec2 flooruv=wp.xz*.417+vec2(.23,.37);
   float grime=texture(uBase,vec3(flooruv,uWear.x)).r-.735;
   float tracks=texture(uBase,vec3(wp.xz*.79,uTouch.z)).r-.734;
   rough=clamp(rough+grime*.33+tracks*.49,.1,.97);
   base*=1.+grime*.19;
  }
 }else if(layer>=128){
  vec3 printColor=texture(uPhotographs,vec3(tex,mat.x)).rgb;
  vec2 p=vec2(wp.x+wp.z*.98,wp.y-wp.z*.17)*3.36;
  vec3 surface=texture(uDetail,vec3(p,uExtra.x)).rgb;
  base*=printColor;
  rough=clamp(rough+(surface.b-.5)*.94+(dot(printColor,vec3(.299,.587,.114))-.55)*.043,.078,.978);
  n=surfaceNormal((surface.rg*2.-1.)*.245,n0,p);
 }else if(layer==LETTERS){
  vec4 plate=texture(uText,tex);
  if(plate.a<.04)discard;
  alpha=plate.a;
  float dots=texture(uBase,vec3(wp.xy*2.+wp.zz,uExtra.x)).r;
  base*=plate.rgb*(.934+.09*dots);
  rough=.57;
 }else if(layer==SKY){
  vec3 air=texture(uSky,vec2(tex.x,clamp(tex.y,.012,.988))).rgb;
  frag=vec4(linear(air)*vec3(.078,.18,.34)+vec3(.007,.018,.031),1.);
  return;
 }else if(layer==WINDOW){
  vec2 p=vec2(wp.x+wp.z,-wp.y)*1.7;
  float v=texture(uBase,vec3(p,uWear.z)).r;
  vec3 slope=texture(uDetail,vec3(p,uWear.z)).rgb;
  n=surfaceNormal((slope.rg*2.-1.)*.92,n0,p);
  rough=.12+v*.11;
  base=vec3(.62,.74,.88)+v;
  alpha=.11+v*.74;
 }else{
  vec3 displayColor=layer==DISPLAY?texture(uPanels,panelUV).rgb:texture(uMachines,panelUV).rgb;
  float mask=texture(uBase,vec3(panelUV*3.13,uWear.y)).r;
  base=displayColor*(.944+.081*mask);
  rough=.186+.245*(mask-.74);
  metal=.13;
 }
 if(uPass==0&&(uKind==1||layer==DISPLAY||layer==AMBIENT||metal>.64)&&dist<3.46){
  vec2 p=vec2(wp.x+wp.z*.95,wp.y+wp.z*.077)*5.3;
  float print_=max(.0,texture(uBase,vec3(p,uTouch.y)).r-.756);
  float skin=print_*(1.-smoothstep(1.55,3.46,dist));
  rough+=skin*.81;
  base=mix(base,vec3(.63,.62,.605),.25*skin);
 }
 if(uKind==1&&layer!=WINDOW){
  float mark=texture(uBase,vec3((wp.xy+wp.zz)*.79,uWear.w)).r-.736;
  rough=clamp(rough+mark*.67,.06,.5);
  alpha=.115+mark*.37+.24*pow(1.-abs(dot(view,n)),3.);
 }
 vec3 dye=linear(clamp(base,0.,1.18));
 float facing=clamp(dot(n,view),.015,1.);
 vec3 F0=mix(vec3(.038),dye,metal);
 vec3 F=fresnel(F0,facing);
 vec3 R=reflect(-view,n);
 vec3 diffuse=dye*(1.-.71*metal);
 vec3 color=diffuse*flux*uGainLight*uDim*(1.-F);
 color+=F0*(flux*.132+vec3(.014,.018,.024))*uDim;
 if(uPass==0&&light<1.1&&rough<.86&&uSpecular>.0&&(wp.y>.018||n0.y<.9||uFloor==0)){
  vec3 sampleScene=offScreen(wp,R,rough);
  float occ=clamp(dot(flux,vec3(.64,.77,.61)),0.,1.);
  float energy=mix(.24,1.,sqrt(occ))*(1.-.54*rough);
  if(uKind==1)energy=clamp(.76/(alpha+.08),1.1,3.);
  vec3 spec=mix(F0,F,1.-rough*.84);
  color+=spec*min(sampleScene,vec3(1.25+3.*(1.-rough)))*energy*uSpecular*uDim;
 }
 if(light>.001){
  float modulate=uPower[signal];
  if(signal==4||signal==5||signal==17){
   float seed=hash(floor(wp*18.91)+vec3(signal));
   modulate*=.1+.9*smoothstep(.265,.48,fract(seed*9.105+uTime*(1.4+seed*1.87)));
  }
  color+=dye*light*modulate;
 }
 if(uPass==0&&wp.y<.022&&n0.y>.91&&uFloor>0){
  vec2 hit=gl_FragCoord.xy/uScreen;
  vec2 shift=(n.xz-n0.xz)*(.018+.036*rough);
  vec3 mirror=textureLod(uMirror,clamp(hit+shift,.001,.999),max(.05,(rough-.116)*13.65+.73)).rgb;
  color+=F*mirror*(1.-rough*.82);
 }else if(uPass!=1){
  ivec3 cell=ivec3(clamp(floor((wp+vec3(23,1,26))*.5),vec3(0),vec3(23,3,24)));
  int row=cell.x+24*(cell.y+4*cell.z);
  int last=0;
  if(rough<.76&&light<1.1)for(int j=0;j<3;j++){
   if(j>=uLimit||last==1)break;
   uvec4 entry=texelFetch(uGroups,ivec2(j,row),0);
   for(int k=0;k<4;k++){
    if(entry[k]>=65535u){last=1;break;}
    color+=shadeLamp(int(entry[k]),wp,view,n,R,rough,F0,diffuse,facing);
   }
  }
 }
 if(uTorch>.002&&uPass==0){
  float e=dot(-view,uForward);
  float fall=(smoothstep(.841,.972,e)*.51+smoothstep(.973,.995,e)*.64)/(1.+dist*dist*.265);
  color+=uTorch*vec3(.89,.949,1.)*fall*(diffuse*facing*4.36+pow(facing,max(3.,23./rough))*F*1.2);
 }
 if(uGuide.w>.05&&uPass==0){
  vec3 d=uGuide.xyz-wp;float ls=dot(d,d);
  color+=uGuideColor*(diffuse+.085)*max(0.,dot(normalize(d),n))*.46/(.082+ls);
 }
 float haze=1.-exp(-dist*(.0024+max(0.,wp.y-2.1)*.0016));
 color=mix(color,vec3(.048,.063,.089)*uDim,haze);
 if(uKind==1)color+=vec3(.021,.037,.062)*(.4+.6*(1.-facing))*uDim;
 frag=vec4(max(vec3(.0),color*(1.-.74*trim)),alpha);
}

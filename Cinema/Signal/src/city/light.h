#pragma once
#include "clinic.h"
#include "plate.h"
struct Exposure{
 const City&scene;
 Camera eye;
 float exposure=1;
 bool tower=false,clinic=false;
 Exposure(const City&s,Camera c):scene(s),eye(c){tower=s.time.shot=="tower";clinic=s.time.shot=="hospital";}
 V sky(V dir)const{
  float t=scene.time.t;
  float height=sqrtf(max(0.f,dir.y));
  float cloud=fbm(5.4f*dir.x+.16f*dir.z+t*.018f,dir.y*13.2f-dir.z*.43f);
  V a=mix(V{.078f,.128f,.179f},V{.011f,.019f,.034f},smooth(0,.5f,height));
  return a*(.37f+cloud*.99f);
 }
 V air(V rgb,V p,float dist,V d)const{
  float t=scene.time.t;
  float fog=sat(1-exp2f(-dist*(.0037f-.0015f*smooth(0,180,p.y))));
  float below=smooth(77,0,p.y);
  V haze=mix(V{.028f,.061f,.089f},V{.081f,.132f,.178f},smooth(59,178,p.y));
  float shaft=noise(.0059f*p.x+.015f*t,.005f*p.z-.013f*t+.005f*p.y);
  if(dist>32){
   float bank=smooth(71,296,dist)*smooth(161,39,p.y);
   haze*=.68f+shaft*.55f;
   haze+=V{.034f,.052f,.069f}*bank*smooth(.25f,.83f,noise(.013f*p.x,.028f*p.y+.005f*p.z+t*.023f));
   fog=mix(fog,1.f,bank*smooth(.32f,.93f,shaft)*.32f);
   float urban=.4f+noise(p.x*.009f,p.z*.024f);
   haze+=V{.079f,.041f,.012f}*below*urban;
  }
  float fade=exp2f(-.00203f*dist);
  return rgb*(1-fog)*(.79f+.21f*fade)+haze*fog;
 }
 V bounce(V p,V n,V d,float rough,U seed,int depth)const{
  V r=reflect(d,n);
  if(depth>=1||dot(r,n)<0)return sky(r)*.43f;
  if(rough>0){
   V jitter=V{randAt(seed),randAt(seed+1),randAt(seed+2)}-V(.5f);
   r=norm(r+jitter*rough);
  }
  return color(Ray(p+n*.0008f,r),seed,depth+1);
 }
 V facade(const Piece&obj,V p,V n,V d,float dist,U seed,int depth)const{
  if(abs(n.y)>.3f){
   if(n.y<0)return obj.mat.base*.045f;
   float wet=noise(p.x*.21f,p.z*.18f);
   return obj.mat.base*(.11f+.055f*wet)+led*(.026f*(.5f+wet)*sq(1-abs(d.y)));
  }
  U key=obj.mat.code+(abs(n.x)>.5f?76761:0);
  const int style=hashOf(key)%5;
  bool glass=style==1||style==2;
  float u=abs(n.x)>.5f?p.z:p.x;
  float w=glass?mix(1.4f,2.35f,randAt(key+136)):mix(2.4f,3.68f,randAt(key+9));
  float h=3.55f+randAt(key+418)*.74f;
  float x=u/w,y=p.y/h;
  int i=floorf(x),j=floorf(y);
  U room=key+grid(i,j),apartment=key+grid((int)floorf(x/(glass?4:2)),j);
  float a=fract(x),b=fract(y);
  float skyLight=.43f+.36f*abs(n.x)+.16f*max(-n.z,0.f);
  V tint=obj.mat.base;
  V ambient=V{.051f,.089f,.141f}*skyLight*(.71f+.56f*smooth(0,90,p.y));
  V wall=tint*ambient;
  if(style==3&&j%9==0)return wall*1.37f;
  bool edge=abs(u-(abs(n.x)>.5f?obj.p.z:obj.p.x))>(abs(n.x)>.5f?obj.h.z:obj.h.x)-.41f;
  float gapX=glass?.034f:(style==3?.26f:.105f);
  float gapY=glass?.112f:.228f;
  if(b<gapY||b>1-gapY*.48f||a<gapX||a>1-gapX||edge){
   float r=1;
   if(b<gapY)r*=.35f+.5f*b/gapY;
   if(b>.89f)r*=1.41f;
   if(dist<155)r*=.81f+.18f*noise(u*4.8f,p.y*1.1f);
   return wall*r;
  }
  float occupancy=.18f+.44f*randAt(key+26);
  bool lit=(randAt(apartment)*.74f+randAt(room+438)*.15f+randAt(key+j*895)*.11f)<occupancy;
  if(glass&&randAt(key+j*69389)<.145f)lit=false;
  V pane=V{.0045f,.009f,.014f};
  // Parallax across ceiling tiles and the back wall as the lens travels.
  float face=-dot(n,d);
  float k=abs(n.x)>.5f?d.z:d.x;
  float xBack=a+k*.92f/(face+.05f),yb=b+d.y*.72f/(face+.05f);
  if(lit){
   float kelvin=.38f*randAt(apartment+99)+.36f*randAt(key+37)+.26f*randAt(key+j*2883);
   V c=mix(V{1.f,.416f,.139f},V{1,.79f,.56f},smooth(.19f,.51f,kelvin));
   if(kelvin>.51f)c=mix(c,V{.48f,.8f,1.f},smooth(.51f,.66f,kelvin));
   float bright=.114f+2.19f*sq(sq(randAt(room+379)*.41f+randAt(apartment+581)*.59f));
   float shade=.34f+.66f*smooth(.27f,.38f,b);
   if(randAt(room+13377)<.4f&&b>mix(.13f,.81f,randAt(room+118)))shade*=.185f;
   if(fract((xBack+i)*.46f)<.17f)shade*=.4f;
   if(yb<.24f)shade*=.49f;
   if(abs(a-.48f)<.022f&&style==0)shade*=.11f;
   if(b>.78f&&b<.84f&&glass&&a>.17f&&a<.82f)shade*=1.68f;
   if(fract((xBack+i)*.21f)<.5f&&b<.43f&&randAt(room+24)<.6f)shade*=.22f;
   pane+=c*bright*shade;
  }
  if(glass&&dist<64&&depth==0){
    pane+=bounce(p,n,d,.004f,seed,depth)*(.16f+.42f*fifth(1-face));
  }else{
    pane+=V{.026f,.051f,.088f}*sq(1-face)*(.3f+.66f*randAt(key+74));
  }
  return pane;
 }
 V road(V p,V d,float distance,U seed,int depth)const{
  V c=V{.012f,.019f,.025f};
  float x=abs(fract(p.x/80+.5f)-.5f)*80,z=abs(fract(p.z/80+.5f)-.5f)*80;
  float a=min(x,z),b=max(x,z);
  bool mark=(a<.116f||abs(a-7.06f)<.11f||(abs(a-3.41f)<.1f&&fract(b*.2f)>.36f))&&b>8;
  bool walk=b>9.7f&&b<12.8f&&a<7.2f&&fract(a*.95f)<.51f;
  float puddle=fbm(p.x*.54f,p.z*.19f);
  c*=.51f+.59f*puddle;
  if(mark||walk)c+=warm*.089f;
  if(a<10.f){
   float zlight=abs(fract(b*.05f+.5f)-.5f)*20;
   c+=gold*(.26f*exp2f(-.087f*sq(5.4f-a)-.04f*sq(zlight)));
   if(abs(p.x)<8.8f){
    for(const Traffic &car:scene.cars){
     float front=(p.z-car.p.z)*car.sign;
     if(abs(front)>15)continue;
     float dx=abs(p.x-car.p.x);
     c+=(front>0?led*.91f:red*.45f)*exp2f(-.021f*sq(abs(front)-4.f)-1.9f*sq(dx));
    }
   }
   if(depth==0&&distance<177.f)c+=bounce(p,Y,d,.17f,seed,depth)*(.066f+.265f*puddle);
  }
  return c;
 }
 V patient(const Piece&ob,V p,V n)const{
  V a=(p-ob.p)/ob.h;
  float u=a.x*.5f+.5f,v=a.y*.5f+.5f;
  V ink=V{.001f,.005f,.006f};
  if(ob.mat.kind==ROOM){
   float ceiling=exp2f(-5.9f*sq(a.x)*.43f-2.31f*sq(a.y-.72f));
   float wash=.16f+.64f*ceiling+.14f*noise(p.x*.86f,p.y*1.54f);
   if(u>.66f)wash*=.77f;
   if(randAt(ob.mat.code+171)>.52f&&v>.13f&&v<.73f&&u>.06f&&u<.5f){
    wash*=.42f;
    if(v>.54f&&v<.65f&&u>.16f&&u<.43f)wash*=1.28f;
   }
   if(fract(u*8.f)<.019f||fract(v*4.f)<.019f)wash*=.46f;
   wash*=.55f+.45f*smooth(0,.15f,mn(V{u,1-u,1-v}));
   return ob.mat.base*wash;
  }
  if(ob.mat.kind==SLATS){
   float f=.28f+.65f*smooth(-1,1,a.y);
   f*=.69f+.31f*fract(p.y*8.85f);
   if(abs(a.x)<.019f)f*=.3f;
   if(abs(abs(a.x)-.79f)<.009f)f*=.53f;
   return ob.mat.base*f;
  }
  if(ob.mat.kind==WASH){
   float f=.71f+.31f*n.y+.12f*noise(p.x*4.8f,p.y*3.5f);
   f*=.79f+.21f*smooth(-1,1,a.y);
   f*=.8f+.2f*smooth(.96f,.57f,abs(a.x));
   return ob.mat.base*f+V{.004f,.006f,.008f};
  }
  float gridLine=fract(v*11.f)<.06f||fract(u*16.f)<.05f;
  V c=ink+V{.002f,.007f,.007f}*gridLine;
  float rate=scene.time.t*1.15f+randAt(ob.mat.code+962);
  if(v>.9f)c+=V{.008f,.046f,.075f};
  if(u>.75f){
   V tint=v>.65f?emerald:v>.36f?led:gold;
   float yy=fract(v*3.22f),xx=fract((u-.75f)*11.f);
   if(v<.91f&&v>.1f&&u<.93f&&u>.772f&&yy>.18f&&yy<.78f){
    bool stroke=xx<.19f||xx>.82f||yy<.28f||yy>.69f||abs(yy-.47f)<.046f;
    if(stroke)c+=tint*.74f;
   }
  }else if(u>.054f){
   float line=fract(2.11f*u-rate);
   float ecg=.741f+.03f*exp2f(-sq((line-.31f)*24))-.04f*exp2f(-sq((line-.41f)*44))+.115f*exp2f(-sq((line-.46f)*56))-.061f*exp2f(-sq((line-.51f)*47))+.032f*exp2f(-sq((line-.66f)*18));
   float flow=.438f+.044f*sinf((2.08f*u-rate)*2*pi);
   float resp=.196f+.07f*cosf((1.28f*u-rate*.45f)*2*pi);
   c+=emerald*smooth(.034f,.009f,abs(v-ecg))*1.56f;
   c+=led*smooth(.025f,.008f,abs(v-flow))*.86f;
   c+=V{.25f,.69f,.95f}*smooth(.024f,.006f,abs(v-resp));
  }
  return c;
 }
 V color(const Ray&r,U seed,int depth=0,float* distance=nullptr)const{
  Contact h=scene.trace(r,1400);if(distance)*distance=h.t;
  if(h.obj<0)return sky(r.d);
  V p=r.o+r.d*h.t,n=h.n,d=r.d;
  const Piece&ob=scene.shape[h.obj];
  const Mat&m=ob.mat;
  V c;
  if(m.kind==HOUSE)c=facade(ob,p,n,d,h.t,seed,depth);
  else if(m.kind==EMIT)c=m.base;
  else if(m.kind==LANE)c=road(p,d,h.t,seed,depth);
  else if(m.kind==ROOM||m.kind==WASH||m.kind==SLATS||m.kind==READOUT)c=patient(ob,p,n);
  else if(m.kind==NEON){
    float f=.61f+.54f*noise(p.x*1.74f,p.y*.41f);
    c=m.base*f*(.81f+.23f*abs(dot(d,n)));
  }
  else if(m.kind==GLASS||m.kind==RAINGLASS){
   V behind=color(Ray(p-n*.063f,d),seed,depth+1);
   if(depth>1)return behind*.4f;
   float wet=noise(p.x*37.f,p.y*12.f);
   float reflection=.145f+.43f*fifth(1-abs(dot(n,d)));
   if(m.kind==RAINGLASS){
    float runs=noise(44*p.x,1.72f*p.y+scene.time.t*.43f);
    float speck=noise(p.x*117,p.y*128.f);
    float bead=smooth(.78f,.87f,speck);
    float shift=.0042f+.151f*bead+.071f*smooth(.66f,.86f,runs);
    n=norm(n+V{wet-.5f,speck-.5f,.015f}*shift);
    reflection+=bead*.34f;
    behind*=.73f+.21f*wet+.13f*runs;
   }
   if(wet>.82f)reflection+=.1f;
   V mirrored=bounce(p,n,d,.002f,seed,depth);
   V color=behind*V{.75f,.84f,.91f}+.003f+mirrored*reflection;
   if(clinic){
    float t=scene.time.t;
    float sweep=exp2f(-sq((p.x-(31.f-t*13.6f))*.32f));
    color+=mix(red,blue,sq(sinf(t*8.1f)))*sweep*.055f;
   }
   return color;
  }
  else{
   float sx=abs(n.x)>.55f?p.z:p.x,sy=abs(n.y)>.55f?p.z:p.y;
   V base=m.base;
   if(m.kind==IDPLATE)base=idplate((p-ob.p)/ob.h,m.code);
   if(m.kind==CAUTION)base=warning((p-ob.p)/ob.h);
   bool close=tower&&h.t<19.f;
   bool textured=close||(clinic&&h.t<55.f);
   float wear=1.f,metalness=.17f;
   if(textured){
    float ox=sx*43.f,oy=sy*43.f;
    float grit=noise(ox*2.7f,oy*1.71f),stain=fbm(ox*.078f,oy*.024f);
    wear=.55f+.72f*stain+.21f*grit;
    if(m.kind==VENT){float rib=fract(sy*11.25f);wear*=rib<.61f?.22f:1.08f;}
    if(m.kind==COAT){wear*=.78f+.24f*noise(sx*125.f,sy*1.38f);}
    if(m.kind==RUBBER)wear*=.58f+.18f*grit;
    if(m.kind==WALL){
      if(fract(sy*.45f)<.013f||fract(sx*.71f)<.015f)wear*=.22f;
    }
    if(close){
      float drops=noise(sx*325.f,sy*241.f);
      V ripple=V{grit-.5f,drops-.5f,noise(sy*176.f,sx*189.f)-.5f};
      n=norm(n+ripple*(.016f+.24f*smooth(.68f,.93f,drops)));
      if(drops>.78f)wear*=1.26f;
    }
    if(m.kind==ALLOY){
     metalness=.77f;
     float grain=.83f+.32f*noise(sx*17.f,sy*708.f);
     float oxidation=smooth(.43f,.71f,stain)*smooth(.21f,.88f,grit);
     base=mix(base,base*V{1.13f,.46f,.21f},oxidation*.65f)*grain;
    }
   }
   base*=wear;
   float up=.5f+.5f*n.y;
   V illumination=V{.028f,.061f,.104f}*(.52f+1.5f*up)+V{.021f,.016f,.008f}*(1-up);
   illumination+=V{.062f,.115f,.19f}*max(0.f,dot(n,V{-.48f,.72f,.485f}));
   c=base*illumination;
   float facing=sat(-dot(n,d));
   V ray=reflect(d,n);
   float fresnel=.045f+.58f*fifth(1-facing);
   if(m.kind==COAT)fresnel*=.67f;
   if(m.kind==WET)fresnel+=.21f;
   if(m.kind==RUBBER)fresnel*=.38f;
   if(textured){
    float distance2=dot(p-scene.roof,p-scene.roof);
    if((m.kind==ALLOY||m.kind==COAT||m.kind==WET||fresnel>.14f)&&depth==0)
     c+=bounce(p,n,d,m.kind==WET?.052f:.026f,seed,depth)*(fresnel+metalness*.14f);
    for(int i=0;i<(int)scene.lights.size();i++){
     auto &light=scene.lights[i];
     V delta=light.p-p;
     float dsq=dot(delta,delta);
     if(dsq>=light.range*light.range)continue;
     float lenD=sqrtf(dsq);V L=delta/lenD;
     float ndotl=dot(n,L);if(ndotl<0)continue;
     if(close&&depth==0&&scene.trace(Ray(p+h.n*.0008f,L),lenD-light.size,true).obj>=0)continue;
     float atten=1.f/(dsq+light.size*light.size);
     float specWidth=light.size*light.size*atten+.0048f*(1-metalness);
     float spec=1.f/sq(1+max(0.f,1-dot(ray,L))/specWidth);
     V inten=light.rgb*(atten*ndotl*sq(1-dsq/(light.range*light.range)));
     c+=inten*(base*.79f+fresnel*spec*4.5f);
    }
    if(close&&depth==0){
     V rv=V{randAt(seed+35)-.5f,randAt(seed+36)-.5f,randAt(seed+37)-.5f};
     V dAO=norm(norm(rv)+n);
     if(scene.trace(Ray(p+h.n*.0007f,dAO),.158f,true).obj>=0)c*=.71f;
    }
   }
  }
  return air(c,p,h.t,d);
 }
};

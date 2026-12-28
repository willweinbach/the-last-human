#pragma once
#include "lens.h"
struct City:Tracer{
 Time time;
 V roof={0,123,-298};
 City(Time clock):time(clock){}
 Camera movement(int w,int h)const{
  float t=time.q,q=mix(t,smooth(0,1,t),.34f);
  if(time.shot=="tower"){
   float rise=smooth(.12f,1,q);
   V pos=roof+V{.84f+3.68f*q,2.36f+4.02f*rise,-3.44f-.76f*sinf(pi*q)-.24f*q};
   float rack=smooth(.12f,.94f,q);
   V target=roof+V{.28f+.41f*q+4.12f*rack,2.96f+1.78f*rise,.12f+2.47f*rack};
   Camera cam(pos,target,w,h,49-22*rise);
   cam.focus=mix(2.95f,5.12f,smooth(.16f,.54f,q))+1.82f*smooth(.6f,.9f,q);
   cam.fStop=.014f-.0055f*smooth(.27f,.79f,q);
   return cam;
  }
  if(time.shot=="skyline"){
   V pos={-37.f+34.f*q,112.f-30.f*q,-154.f+69.f*q};
   V target={17.f+6.f*q,48.f-9.f*q,36.f+20.f*q};
   Camera cam(pos,target,w,h,29+5*q);cam.focus=dot(cam.d,target-pos);cam.fStop=.022f;return cam;
  }
  float carry=smooth(.28f,1,q);
  V pos={-21.f+27.4f*q,18.81f+3.98f*q,8.2f+18.65f*q};
  V target={16.f+2.2f*q,16.94f+5.70f*carry,37.f};
  Camera cam(pos,target,w,h,44+5.f*q);
  cam.focus=dot(cam.d,target-pos);cam.fStop=.015f;
  return cam;
 }
 void cityBlock(float cx,float cz,float sx,float sz,float roofH,U seed){
  Dice r(seed);
  V tint=mix(V{.104f,.114f,.124f},V{.026f,.037f,.054f},r.f());
  if(r.chance(.27f))tint*=V{1.25f,1.f,.83f};
  int stairs=r.i(3);
  float x=cx,z=cz,base=0;
  bool nearBlock=cz<220&&abs(cx)<230;
  Dice facade(seed+2304);
  for(int step=0;step<=stairs;step++){
   float h=step==stairs?roofH:step==0?r.f(.25f,.68f)*roofH:mix(base,roofH,r.f(.35f,.68f));
   box({x,(base+h)/2,z},{sx,h-base,sz},Mat(tint,HOUSE,0,seed));
   if(h>15)box({x,h,z},{sx+.26f,.63f,sz+.26f},Mat(tint*1.38f,SOLID,0));
   if(nearBlock){
    // Vertical mullions, poured concrete cores and floor slabs break up the
    // window bands. Give apartment terraces different transverse spacing.
    bool glass=randAt(seed)>.62f;
    int bays=max(2,int(sx/(glass?4.2f:7.67f)));
    for(int j=0;j<=bays;j++){
     float u=x-sx*.5f+j*sx/bays;
     float thick=(j==0||j==bays)?.59f:(glass?.18f:.49f);
     box({u,(base+h)/2,z-sz*.5f},{thick,h-base,.34f},Mat(tint*1.63f,WALL,0));
     if(roofH>110&&j==bays&&step==0&&facade.chance(.68f))lamp({u,(base+h)/2,z-sz*.5f-.21f},{.08f,h-base-1,.07f},warm*.61f);
    }
    for(float k=base+2.84f;k<h;k+=6.95f)if(!glass){
     float breadth=.69f;
     box({x,k,z},{sx+breadth,.225f,sz+breadth},Mat(tint*.77f,WET,0));
    }
    if(step==0){
     V vertical=tint*1.2f;
     box({x+sx*.39f,(base+h)/2,z-sz*.5f},{sx*.11f,h-base,1.71f},Mat(vertical,VENT,0));
    }
   }
   if(step<stairs){
    float px=r.f(.04f,.19f)*sx,pz=r.f(.03f,.18f)*sz;
    sx-=px;sz-=pz;x+=r.f(-.5f,.5f)*px;z+=r.f(-.5f,.5f)*pz;
   }
   base=h;
  }
  if(cz<450){
   for(int i=0;i<(cz>180?2:5);i++){
    float px=x+sx*r.f(-.31f,.31f),pz=z+sz*r.f(-.31f,.31f);
    float a=r.f(1.5f,4.8f),b=r.f(1.4f,3.85f),c=r.f(1.5f,4);
    box({px,roofH+b/2,pz},{a,b,c},Mat(antique*.32f,VENT,0,seed));
   }
  }
  if(nearBlock){
   // Cornice, roof curbs, water tank, conduits and a lit stair core.
   float y=roofH+.61f;
   for(float k:{-1.f,1.f}){
    box({x,y,z+k*(sz*.5f-.12f)},{sx,.68f,.18f},slate);
    box({x+k*(sx*.5f-.12f),y,z},{.18f,.68f,sz},slate);
   }
   for(int j=0;j<4;j++){
    float u=x+facade.f(-.36f,.36f)*sx,t=z+facade.f(-.36f,.36f)*sz;
    V a={u,y+.11f,t},b={u,y+.11f,z},c={x,y+.11f,z};
    if(abs(t-z)>.1f)tube(a,b,.166f,metal*.65f);
    if(abs(u-x)>.1f)tube(b,c,.166f,metal*.65f);
   }
   V stair={x-sx*.28f,y+1.38f,z-sz*.26f};
   box(stair,{3.7f,3.5f,4.9f},slate);
   box(stair+Y*1.85f,{3.89f,.19f,5.08f},Mat(antique*.4f,WET));
   if(facade.chance(.78f))lamp(stair+Y*.61f-Z*2.48f,{1.28f,.17f,.31f},warm*2.f);
   if(facade.chance(.36f)){
    V a={x+sx*.19f,y,z+sz*.28f};
    for(float h:{-1.f,1.f})for(float k:{-1.f,1.f})box(a+X*h+Z*k+Y*1.4f,{.19f,2.87f,.19f},slate);
    tube(a+Y*2.71f,a+Y*6.25f,2.4f,metal*.59f);
    for(int j=0;j<5;j++)tube(a+Y*(j*.83f+2.78f),a+Y*(j*.83f+2.88f),2.44f,night);
   }
  }
  if(roofH>92.f){
   if(r.chance(.62f)){
    float l=r.f(6,24);
    box({x,roofH+l/2,z},{.55f,l,.55f},Mat(tint,SOLID,0));
    if(r.chance(.35f))box({x,roofH+l*.54f,z},{2.55f,l*.15f,2.55f},slate);
    float blink=.14f+2.85f*powf(.5f+.5f*cosf(time.t*3.7f+randAt(seed+399)*6.f),6.f);
    lamp({x,roofH+l,z},{.76f,.94f,.76f},red*blink);
   }
   if(r.chance(.52f)){
    V c=r.chance(.44f)?led:tungsten;
    if(r.chance(.13f))c=red;
    lamp({x,roofH-1.6f,z},{sx+.015f,.34f,sz+.015f},c*r.f(.25f,1.7f));
   }
  }
 }
 void downtown(){
  box({0,-.5f,320},{3500,1,2300},Mat(slate,LANE,0));
  for(int iz=-2;iz<=11;iz++)for(int ix=-11;ix<=10;ix++){
   float x=ix*80+40,z=iz*80+40;
   if(time.shot!="tower"&&(x>360||x<-240))continue;
   if(iz<0&&time.shot=="hospital")continue;
   if(iz==0&&ix==0)continue;
   if(iz<0&&ix>=-1&&ix<=0)continue;
   U seed=hashOf(grid(ix,iz)+357);
   Dice r(seed);
   float district=smooth(110,560,hypotf(x-30,z));
   int dx=r.chance(.56f)?2:1,dz=r.chance(.52f)?2:1;
   float extent=62.f;
   for(int j=0;j<dz;j++)for(int i=0;i<dx;i++){
    float xc=x+extent*((i+.5f)/dx-.5f),zc=z+extent*((j+.5f)/dz-.5f);
    float w=extent/dx-r.f(1.f,7.f),d=extent/dz-r.f(1.f,8.f);
    float taller=mix(60,98,district);
    float high=r.f(12,taller);
    if(r.chance(.16f))high+=r.f(50,118);
    if(iz<0&&abs(ix)<2)high=min(39.f,high);
    if(iz==0&&ix==-1)high=min(j==0?9.25f:69.f,high);
    if(iz==1&&ix==0)high=min(91.f,high);
    cityBlock(xc,zc,w,d,high,r.seed+621);
   }
   if(z<250&&abs(x)<190)box({x,.115f,z},{68.f,.23f,68.f},Mat(metal*.25f,PAVEMENT));
  }
  // Foreground banks flanking the southern approach.
  cityBlock(-59,-108,39,63,168,34980);
  cityBlock(54,-107,52,62,162,1034);
  cityBlock(-63,-32,37,42,126,5037);
  cityBlock(47,-34,46,53,45,8921);
  cityBlock(-21,-53,21,22,12,9325);
  cityBlock(-24,-25,23,28,51,51860);
  cityBlock(-23,-113,15,21,50,48776);
  // Skyline accents and beacon crowns above the haze.
  for(int i=0;i<13;i++){
   float x=(i-6)*79.f,z=360+randAt(i+719)*310.f;
   float h=160.f+randAt(i+511)*98.f;
   cityBlock(x,z,32.f+randAt(i+144)*13.f,28.f,h,hashOf(i+7254));
   lamp({x,h+.94f,z},{22.f,.64f,24.f},i%4?tungsten*.81f:led*.91f);
  }
  // A grid of roads with practical lamps. Traffic motion is in world space.
  for(int lane=-2;lane<=2;lane++)for(int i=-5;i<21;i++){
   float x=lane*80.f,z=i*20.f;
   if((i%4)==0)continue;
   for(int k:{-1,1}){
    float h=6.4f;
    V p={x+7.9f*k,h,z};
    box(p-Y*h*.5f,{.13f,h,.13f},metal);
    box(p-X*1.15f*k,{2.4f,.16f,.15f},metal);
    V c=(i+lane)%5?gold:led;
    lamp(p-X*2.4f*k,{.82f,.32f,.42f},c*7.f);
   }
  }
  for(int lane=-2;lane<=2;lane++){
   for(int k:{-1,1})for(int i=0;i<21;i++){
    U ck=hashOf(grid(lane*8+k,i));Dice r(ck);
    float z=-151.f+i*24.f+r.f(0,16)+k*(time.t-2)*(12.65f+1.1f*lane);
    float x=lane*80+k*(r.chance(.44f)?1.9f:4.95f);
    V base={x,.76f,z};
    if(lane==0&&z>0&&z<230)cars.push_back({base,float(k)});
    box(base,{1.86f,.98f,4.3f},r.chance(.82f)?slate:antique);
    box(base+Y*.65f,{1.64f,.52f,2.15f},night);
    for(int side:{-1,1}){
     lamp(base+X*.63f*side+Z*2.17f*k,{.48f,.3f,.13f},led*6);
     lamp(base+X*.63f*side-Z*2.17f*k,{.51f,.29f,.13f},red*4);
    }
   }
  }
  // Additional side traffic toward the main northbound artery.
  for(int road=-1;road<5;road++)for(float k:{-1.f,1.f}){
   for(int i=-7;i<8;i++){
    Dice r(grid(i,road+407));
    float x=(i+.47f)*26.f+k*(time.t-2.f)*10.4f+r.f(-5,5);
    if(abs(x)<10.f||abs(x+k*(2.f-time.t)*10.4f)<35.f)continue;
    V base={x,.8f,road*80.f-k*(r.chance(.6f)?1.9f:4.9f)};
    box(base,{4.3f,.94f,1.96f},slate);box(base+Y*.65f,{2.15f,.52f,1.68f},night);
    for(float side:{-1.f,1.f}){
     lamp(base+Z*.65f*side+X*2.17f*k,{.12f,.22f,.48f},led*4);
     lamp(base+Z*.65f*side-X*2.17f*k,{.12f,.22f,.48f},red*3.6f);
    }
   }
  }
 }
 void clinic();
 void mast(V p,float scale,int id);
 void radioDeck();
 void create(){
  downtown();
  clinic();
  if(time.shot=="tower")radioDeck();
  prepare();
 }
};

// Print a native 16-bit DCI shot to stdout. One cut at a time, without a
// lossy mezzanine. Typography runs behind the actor. Nothing printed here
// changes the focal plane or moves a filmed object in screen coordinates.
#include "plate.hpp"
#include <iostream>
#include <iomanip>
#include <sstream>
using namespace negative;
namespace {
using Plate=vector<Pixel>;
using Lut=array<float,65536>;
static Lut inverse,forward;
static void prepare(){
 for(int i=0;i<65536;i++){
  float v=i/65535.f;
  inverse[i]=v<=.04045f?v/12.92f:powf((v+.055f)/1.055f,2.4f);
  forward[i]=65535.f*(v<=.0031308f?v*12.92f:1.055f*powf(v,1/2.4f)-.055f);
 }
}
static inline float curve(float x){float v=clamp(x,0.f,1.f);return v*v*(3-2*v);}
static inline float mix(float a,float b,float u){return a+(b-a)*u;}
static inline uint16_t narrow(float n){return uint16_t(clamp(n+.5f,0.f,65535.f));}
struct RGB {float r,g,b;};
static inline RGB rgb(Pixel p){return {float(p.r),float(p.g),float(p.b)};}
static inline void gain(RGB& c,float g){c.r*=g;c.g*=g;c.b*=g;}
static inline void over(RGB& c,Pixel p,float opacity=1.f){
 if(!p.a||opacity<=0)return;
 if(p.a==65535&&opacity>=1.f){c=rgb(p);return;}
 float k=p.a*(opacity/65535.f);
 c={mix(c.r,p.r,k),mix(c.g,p.g,k),mix(c.b,p.b,k)};
}
static inline void subject(RGB& c,Pixel p){
 if(!p.a)return;
 if(p.a==65535){c=rgb(p);return;}
 // At a hair or a thin conductor, partial coverage mixes scene light,
 // not display codes. Keep the RGB of the straight alpha render intact.
 float k=p.a/65535.f;
 auto expose=[&](float base,uint16_t fg){
  return forward[narrow(65535.f*mix(inverse[narrow(base)],inverse[fg],k))];
 };
 c={expose(c.r,p.r),expose(c.g,p.g),expose(c.b,p.b)};
}
static inline float grain(uint32_t u){
 u^=u>>16;u*=0x7feb352d;u^=u>>15;u*=0x846ca68b;u^=u>>16;
 return float(int(u&255)+int((u>>8)&255)+int((u>>16)&255)-382)*.0078f;
}
struct Shot{
 string name,kind;int count;
 bool cue,plate,close,human;
 fs::path dir;
 Png png;
 Plate stage,type,detail,image;
 vector<uint16_t> out;
 Shot(string n,string k,int length,fs::path folder,fs::path press):
 name(n),kind(k),count(length),cue(k=="cue"),plate(k=="portrait"||k=="title"),close(n=="stay"),human(n=="human"),dir(folder),out(W*H*3){
  if(cue)png.read(press/("wash-"+n+".png"),stage,false);
  if(plate)png.read(press/"stage.png",stage,false);
  if(cue||(plate&&!close)){
   png.read(press/("type-"+n+".png"),type,false);
   png.read(press/("detail-"+n+".png"),detail,false);
  }
 }
 void frame(int f,int source){
  ostringstream label;label<<setfill('0')<<setw(4)<<source<<".png";
  png.read(dir/label.str(),image,true);
  const float u=(f-1.f)/max(count-1,1);
  const float in=curve((f-1.f)/(human?13:7));
  const float t=curve((f-(human?7.f:2.f))/(human?13:8));
  const float exit=cue?curve((count-f+1)/6.f):1.f;
  const float card=curve((f-(human?12.f:6.f))/7.f)*exit;
  const float fade=(name=="unanswered"?curve(f/11.f):human?curve((count-f)/17.f):1.f);
  const float background=close?.26f*(1-.94f*curve((u-.27f)/.68f)):mix(.70f,1.f,in);
  const float veil=exit*curve((f+3)/8.f);
  // Register the metal letters in their final position before the first
  // half-second. The film and technical marks stay fixed throughout.
  const int shift=int(round((1-t)*(1-t)*48));
  const uint32_t seed=(f*347u+149u)*1296079u;
  for(int y=0;y<GATE;y++){
   int i=y*W;
   uint16_t* px=out.data()+(BAR+y)*W*3;
   for(int x=0;x<W;x++,i++){
    RGB c;
    if(plate){
     c=rgb(stage[i]);gain(c,background);
     if(!close&&y>=shift)over(c,type[i-W*shift],t);
     subject(c,image[i]);
     if(!close)over(c,detail[i],card);
    }else{
     c=rgb(image[i]);
     if(cue){
      over(c,stage[i],veil);
      if(x+shift<W)over(c,type[i+shift],t*exit);
      over(c,detail[i],card);
     }
    }
    // Less than one code of stochastic dither in the mid-tones. No
    // sharpening, radius filters, spatial denoiser or simulation of defocus.
    const float z=grain(seed+i)*(62.f+.0011f*c.g);
    *px++=narrow((c.r+z)*fade);*px++=narrow((c.g+z)*fade);*px++=narrow((c.b+z)*fade);
   }
  }
  if(fwrite(out.data(),sizeof(uint16_t),out.size(),stdout)!=out.size())throw runtime_error("Film output was interrupted");
 }
};
}
int main(int argc,char** argv)try{
 demand(argc==9,"print NAME TYPE LENGTH FRAME_DIR PRESS_DIR FIRST LAST OFFSET");
 prepare();
 const int n=stoi(argv[3]),a=stoi(argv[6]),b=stoi(argv[7]),skip=stoi(argv[8]);
 demand(1<=a&&a<=b&&b<=n,"Outside shot");
 Shot s(argv[1],argv[2],n,argv[4],argv[5]);
 for(int f=a;f<=b;++f)s.frame(f,f+skip);
 return 0;
}catch(exception const& e){cerr<<e.what()<<endl;return 1;}

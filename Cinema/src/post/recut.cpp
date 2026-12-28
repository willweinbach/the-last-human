// Combine moving Blender footage, paired lighting exposures, and animated
// titles in the scope gate before applying diffusion and the release grade.
#include "plate.hpp"
#include <thread>
#include <iostream>
using namespace negative;
namespace {
struct Colour {float r,g,b;};
struct RGB8 {uint8_t r,g,b;};
constexpr int SW = W/16, SH = (GATE+15)/16;
using Map = array<Colour,SW*SH>;
static inline float sat(float v){return clamp(v,0.f,1.f);}
static inline float ease(float v){v=sat(v); return v*v*(3-2*v);}
static inline float sq(float f){return f*f;}
static inline Colour mix(Colour a,Colour b,float t){
 return {lerp(a.r,b.r,t),lerp(a.g,b.g,t),lerp(a.b,b.b,t)};
}
static inline uint8_t code(float v){return uint8_t(clamp(v*255.f+.5f,0.f,255.f));}
static inline float grain(uint32_t x){
 x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;
 return float(int(x&255)+int((x>>8)&255)+int((x>>16)&255)-382)/32768.f;
}
template<typename F> void parallel(int n,F fn){
 constexpr int jobs=8;
 array<thread,jobs> pool;
 for(int j=0;j<jobs;++j)pool[j]=thread([&,j]{
  for(int y=n*j/jobs;y<n*(j+1)/jobs;++y)fn(y);
 });
 for(auto& t:pool)t.join();
}
// Diffusion is restricted to the light sources. Sample a 16 px grid, then
// soften the bright pass with a separable kernel in projected picture space.
void diffuse(Map& a){
 Map b;
 for(int step:{1,SW}){
  for(int i=0;i<SW*SH;i++){
   const int l=step==1?i/SW*SW:i%SW;
   const int h=l+(step==1?SW-1:(SH-1)*SW);
   Colour c{};
   for(int k=-3;k<=3;k++){
    const float w=array<float,4>{20,15,6,1}[abs(k)]/64.f;
    Colour p=a[clamp(i+k*step,l,h)];
    c.r+=w*p.r;c.g+=w*p.g;c.b+=w*p.b;
   }
   b[i]=c;
  }
  a.swap(b);
 }
}
float lamps(const string& cue,float t){
 if(cue=="rise")return .08f+.92f*ease(t*1.4f);
 if(cue=="fall")return 1.f-.96f*ease((t-.14f)*1.21f);
 if(cue=="beacon")return .02f+.98f*sq(ease(1-abs(t-.56f)*2.6f));
 if(cue=="after")return .03f+.97f*ease((t-.25f)*1.42f);
 return 0;
}
// Linearly interpolate the edges of the camera window in sensor space.
// Signed movement carries across a cut. Gentle ramps avoid mechanical stops.
struct Window {
 float step, left, top;
 Window(const float* path, float t){
  t=.72f*t+.28f*ease(t);
  const float a=1/path[0], b=1/path[3];
  step=lerp(a,b,t);
  left=(W-1)*lerp(path[1]*(1-a),path[4]*(1-b),t);
  top=(GATE-1)*lerp(path[2]*(1-a),path[5]*(1-b),t);
 }
 RGB8 sample(const RGB8* source,int x,int y)const{
  float sx=left+step*x,sy=top+step*y;
  int ix=min(int(sx),W-2),iy=min(int(sy),GATE-2);
  const RGB8* s=source+iy*W+ix;
  float u=sx-ix,v=sy-iy;
  auto pixel=[&](uint8_t RGB8::*k){
    return uint8_t(.5f+lerp(lerp(float(s[0].*k),float(s[1].*k),u),lerp(float(s[W].*k),float(s[W+1].*k),u),v));
  };
  return {pixel(&RGB8::r),pixel(&RGB8::g),pixel(&RGB8::b)};
 }
};
struct Print {
 vector<Pixel> a,b;
 vector<RGB8> sensor=vector<RGB8>(size_t(W)*GATE);
 array<float,6> path;
 bool title=false;
 vector<RGB8> frame=vector<RGB8>(size_t(W)*H);
 RGB8* gate=frame.data()+BAR*W;
 Map glow;
 string cue;
 bool warm,cold,stage,pickup;
 float exposure;
 Print(const string& look,string timing,float gain,const char* first,const char* last,char** move):
   cue(timing),warm(look=="amber"),cold(look=="steel"),stage(look=="stage"),pickup(*first),exposure(gain){
   for(int i=0;i<6;i++)path[i]=stof(move[i]);
   title=string(last).ends_with("-type.png");
   Png decoder;
   if(pickup)decoder.read(first,a,true);
   if(*last)decoder.read(last,b,true);
 }
 void expose(int f,int duration,int start){
  const float t=float(f)/max(1,duration-1);
  const float light=lamps(cue,t);
  const float fade=cue=="open"?ease(float(f+1)/10):cue=="end"?ease(float(duration-1-f)/17):1.f;
  const Window window(path.data(),t);
  if(!pickup)demand(fread(sensor.data(),sizeof(RGB8),W*GATE,stdin)==W*GATE,"Short source shot");
  if(pickup)parallel(GATE,[&](int y){
    for(int i=y*W;i<(y+1)*W;++i){
      auto p=a[i];
      if(b.empty()||title){
        sensor[i]={uint8_t(p.r>>8),uint8_t(p.g>>8),uint8_t(p.b>>8)};
      }else{
        const auto q=b[i];
        auto expose=[&](float u,float v){return code(sqrtf(lerp(u*u,v*v,light))/65535.f);};
        sensor[i]={expose(p.r,q.r),expose(p.g,q.g),expose(p.b,q.b)};
      }
    }
  });
  parallel(SH,[&](int row){
   for(int col=0;col<SW;col++){
    Colour halo{};
    for(int y=16*row;y<min(GATE,16*(row+1));y++){
     int i=y*W+16*col;
     for(int x=0;x<16;++x,++i){
      RGB8 p=window.step==1.f?sensor[i]:window.sample(sensor.data(),16*col+x,y);
      if(title){
       const auto ink=b[i];
       // Keep lettering registered as the shot moves behind it.
       float reveal=ease((f+3-(y*3.f/GATE))/8.f);
       const float alpha=ink.a/65535.f*reveal;
       auto over=[&](float c,float ink){return uint8_t(lerp(c,ink/257.f,alpha)+.5f);};
       p={over(p.r,ink.r),over(p.g,ink.g),over(p.b,ink.b)};
      }
      gate[i]=p;
      float k=sat((max({p.r,p.g,p.b})-139.f)/105.f)/65280.f;
      halo.r+=k*p.r;halo.g+=k*p.g;halo.b+=k*p.b;
     }
    }
    glow[row*SW+col]=halo;
   }
  });
  diffuse(glow);
  const float chroma=warm?.82f:cold?.91f:stage?.92f:.96f;
  const float density=warm?.26f:cold?.21f:stage?.104f:.055f;
  const float falloff=stage?.069f:pickup?.15f:.205f;
  parallel(GATE,[&](int y){
   const float v=(y+.5f)/GATE-.5f, gy=max(0.f,(y-7.5f)/16);
   int lo=int(gy)*SW,hi=min(SH-1,int(gy)+1)*SW;
   for(int x=0,i=y*W;x<W;++x,++i){
    RGB8 p=gate[i];
    float r=p.r/255.f,g=p.g/255.f,b=p.b/255.f;
    const float l=.213f*r+.715f*g+.072f*b;
    const float u=(x+.5f)/W-.5f;
    const float radius=2.65f*u*u+1.4f*v*v;
    const float gain=exposure*(1-falloff*radius)*(1-density*(1-l)+.095f*l*(1-l));
    const float teal=(cold?.047f:warm?.039f:.015f)*min(l*6.f,1.f)*sq(1-l);
    float gx=max(0.f,(x-7.5f)/16);
    int c=int(gx),d=min(c+1,SW-1);
    Colour bloom=mix(mix(glow[lo+c],glow[lo+d],gx-c),mix(glow[hi+c],glow[hi+d],gx-c),gy-int(gy));
    const float noise=grain(i+uint32_t(start+f)*17471u)*(.36f+2.6f*l*(1-l));
    r=lerp(l,r,chroma)*gain-.42f*teal+.126f*bloom.r*(1-r);
    g=lerp(l,g,chroma)*gain+.44f*teal+.084f*bloom.g*(1-g);
    b=lerp(l,b,chroma)*gain+teal+.088f*bloom.b*(1-b);
    gate[i]={code((r+noise)*fade),code((g+noise)*fade),code((b+noise)*fade)};
   }
  });
  demand(fwrite(frame.data(),sizeof(RGB8),W*H,stdout)==W*H,"Short write");
 }
};
}
int main(int argc,char** argv)try{
 demand(argc==14,"recut START FRAMES LOOK LIGHT GAIN NEGATIVE_A NEGATIVE_B SCALE X Y SCALE X Y");
 const int start=stoi(argv[1]),count=stoi(argv[2]);
 Print shot(argv[3],argv[4],stof(argv[5]),argv[6],argv[7],argv+8);
 for(int f=0;f<count;f++)shot.expose(f,count,start);
 return 0;
}catch(exception const& e){cerr<<e.what()<<endl; return 1;}

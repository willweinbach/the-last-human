#include "mast.h"
#include "light.h"
using Frame=vector<V>;

template<class F>void rows(int h,F run){
 thread a([&]{for(int i=0;i<h;i+=2)run(i);});
 for(int i=1;i<h;i+=2)run(i);
 a.join();
}
#include "weather.h"
void savePng(const char*path,const Frame&linear,int w,int h){
 FILE*out=fopen(path,"wb");if(!out)abort();
 png_structp png=png_create_write_struct(PNG_LIBPNG_VER_STRING,nullptr,nullptr,nullptr);
 png_infop info=png_create_info_struct(png);
 png_init_io(png,out);
 png_set_compression_level(png,1);
 png_set_IHDR(png,info,w,h,16,PNG_COLOR_TYPE_RGB,PNG_INTERLACE_NONE,PNG_COMPRESSION_TYPE_BASE,PNG_FILTER_TYPE_BASE);
 png_write_info(png,info);
 png_set_swap(png);
 vector<uint16_t> raw(w*h*3);
 rows(h,[&](int y){for(int x=0;x<w;x++){
   V c=linear[x+w*y];
   for(int k=0;k<3;k++){
     float v=c[k];
     raw[3*(x+w*y)+k]=uint16_t(.5f+65535.f*sat(v));
   }
 }});
 for(int y=0;y<h;y++)png_write_row(png,(png_bytep)&raw[3*y*w]);
 png_write_end(png,nullptr);png_destroy_write_struct(&png,&info);fclose(out);
}
void blurLine(Frame&a,int w,int h,int r,bool v){
 int length=v?h:w,step=v?w:1;
 rows(v?w:h,[&](int iy){
  V*line=a.data()+(v?iy:iy*w);
  vector<V>copy(length);
  for(int i=0;i<length;i++)copy[i]=line[step*i];
  V sum=copy[0]*(r+1);
  for(int i=0;i<r;i++)sum+=copy[min(length-1,i+1)];
  float f=1.f/(2*r+1);
  for(int i=0;i<length;i++){
   line[step*i]=sum*f;
   sum+=copy[min(length-1,i+r+1)]-copy[max(0,i-r)];
  }
 });
}
void glow(Frame&img,int w,int h){
 Frame gl=img;
 for(auto&c:gl)c=high(c-.296f,V(0.f));
 for(auto p:vector<pair<int,float>>{{3,.24f},{11,.14f},{37,.079f},{94,.053f}}){
  int r=max(1,p.first*w/2048);
  for(int j=0;j<2;j++){blurLine(gl,w,h,r,false);blurLine(gl,w,h,r,true);}
  for(int i=0;i<w*h;i++)img[i]+=gl[i]*p.second;
 }
}
void finish(Frame&img,int w,int h,float gain){
 rows(h,[&](int y){
  for(int x=0;x<w;x++){
   float u=(x-w*.5f)/w,v=(y-h*.5f)/w;
   float vignette=sq(1-(u*u+v*v)*.72f);
   V c=high(V(0.f),img[x+w*y]*gain*vignette-.001f);
   float white=mx(c);
   V a=c*(2.51f*c+.03f)/(c*(2.43f*c+.59f)+.14f);
   V b=c*(2.51f*white+.03f)/(white*(2.43f*white+.59f)+.14f);
   c=mix(a,b,.47f);
   for(int k=0;k<3;k++)c[k]=c[k]>.0031308f?1.055f*powf(c[k],1.f/2.4f)-.055f:12.92f*c[k];
   img[x+w*y]=c;
  }
 });
}
Frame expose(const Exposure&ex,int aa){
 int w=ex.eye.w,h=ex.eye.h;
 Frame img(w*h);vector<float>depth(w*h);
 rows(h,[&](int y){
  for(int x=0;x<w;x++){
   V c=V(0.f);
   for(int j=0;j<aa;j++)for(int i=0;i<aa;i++){
    U seed=hashOf(grid(x,y)+U(i+j*aa)*4821309);
    float ax=(i+.5f)/aa,ay=(j+.5f)/aa;
    Ray r=ex.eye.ray(x+ax,y+ay);float along;
    c+=ex.color(r,seed,0,&along);
    if(i==0&&j==0)depth[x+w*y]=along*dot(r.d,ex.eye.d);
   }
   img[x+w*y]=c/(aa*aa);
  }
 });
 defocus(img,depth,ex.eye);
 rain(img,depth,ex);
 return img;
}
int main(int argc,char**argv){
 if(argc<5){fprintf(stderr,"usage: shoot shot first last output_dir [width] [sqrt-samples]\n");return 2;}
 string shot=argv[1];int from=atoi(argv[2]),to=atoi(argv[3]);int w=argc>5?atoi(argv[5]):2048,h=w*1080/2048,aa=argc>6?atoi(argv[6]):2;
 for(int n=from;n<=to;n++){
  auto then=chrono::steady_clock::now();
  City set(Time(shot,n));set.create();
  Exposure e(set,set.movement(w,h));
  Frame img=expose(e,aa);
  glow(img,w,h);
  finish(img,w,h,shot=="tower"?1.f:1.2f);
  char path[2048],temp[2080];snprintf(path,sizeof(path),"%s/%04d.png",argv[4],n);
  snprintf(temp,sizeof(temp),"%s.new",path);
  savePng(temp,img,w,h);
  if(rename(temp,path))abort();
  fprintf(stderr,"%s %d %dx%d %d rays/pixel %zu primitives %.3fs\n",argv[1],n,w,h,aa*aa,set.shape.size(),chrono::duration<float>(chrono::steady_clock::now()-then).count());
 }
}

#include <metal_stdlib>
using namespace metal;
float rand2(float2 p) {float3 h=fract(p.xyx*float3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float sat(float x){return saturate(x);}
kernel void world(constant float *u [[buffer(0)]], device half4 *img [[buffer(1)]],device uchar4 *input [[buffer(2)]],uint k [[thread_position_in_grid]]){
 int w=int(u[0]),h=int(u[1]);int2 xy=int2(k%w,k/w);float2 p=float2(xy)/float2(w,h);float t=u[2];
 float3 c=float3(input[k].xyz)/255.;
 bool ai=(t>=21 && t<53)||(t>=79&&t<84);
 if(t>=10&&t<21) {
 c*=float3(.67,.82,.88);
 float bar=fract((p.y+.02*p.x)*.85-t*.26);c+=float3(.04,.22,.28)*pow(bar,27.)*c.b;
 }
 if(ai){
  float3 tone=t<32?float3(1,.32,.05):t<42.5?float3(.12,.63,1):float3(.6,.26,1);
  float2 dp=(p-float2(.758,.5))*float2(1.77,1);
  float power=1.+u[6]*1.8;
  c=max(float3(0),c-.035);c*=mix(float3(1),tone,.30)*power;
  c+=tone*exp(-dot(dp,dp)*6.)*.112*power;
 }else if(t<10 || (t>=60 && t<72) || t>=84){
  float x=sin(t*4.3);c*=float3(.79+x*.09,.79,.86);
  c+=float3(.07,.11,.16)*exp(-17.*dot(p-.5,p-.5));
 } else if(t>=72 && t<79){c*=float3(.86,.88,.95);}
 img[k]=half4(half3(c),1);
}
kernel void blur(constant float *u [[buffer(0)]],device half4 *img [[buffer(1)]],device half4 *bloom [[buffer(3)]],uint k [[thread_position_in_grid]]){
 int w=int(u[0]),h=int(u[1]);int2 xy=int2(k%(w/4),k/(w/4))*4;float3 c=0;float tot=0;
 for(int a=-5;a<=5;a++)for(int b=-5;b<=5;b++){
  int2 id=clamp(xy+int2(a,b)*3,0,int2(w-1,h-1));
  float3 col=float3(img[id.y*w+id.x].xyz);float f=exp(-.08*(a*a+b*b)); c+=col*col*f;tot+=f;
 }
 bloom[k]=half4(half3(c/tot),1);
}
kernel void finish(constant float *u [[buffer(0)]],device half4 *img [[buffer(1)]],device half4 *bloom [[buffer(3)]],device uchar4 *titles [[buffer(4)]],device uchar4 *out [[buffer(5)]],uint k [[thread_position_in_grid]]){
 int w=int(u[0]),h=int(u[1]);int2 xy=int2(k%w,k/w);float2 p=float2(xy)/float2(w,h);float t=u[2],dt=u[3],left=u[4];int ix=int(u[5]);
 float3 c=float3(img[k].xyz);
 float3 b=0;float weight=0;
 for(int j=0;j<16;j++){
  float a=float(j)*2.39996;float rad=(j+.5)*1.19;
  int2 sampleXY=clamp(int2(float2(xy)*.25+float2(cos(a),sin(a))*rad),0,int2(w/4-1,h/4-1));
  float f=1./(rad+2.);b+=float3(bloom[sampleXY.y*w/4+sampleXY.x].xyz)*f;weight+=f;
 }
 b/=weight;
 c+=.52*b+.15*sqrt(b);
 float vignette=1.-.98*dot(p-.5,p-.5);
 c*=vignette;
 float mask=1;
 if(ix==0||ix==1||ix==11||ix==12){
  mask=(1.-.88*smoothstep(.42,.79,p.y))*(.4+.6*smoothstep(.06,.24,p.y));
 }else if(ix==15){c=mix(c,sqrt(b),.81)*.29;mask=.34+.44*smoothstep(.28,.62,abs(p.x-.5));}
 else if(ix==2||ix==3||ix==13){mask=.105+.895*smoothstep(.32,.722,p.x);if(ix!=13)mask*=1.-.8*smoothstep(.61,.78,p.y);}
 else if(ix==10)mask=.16+.79*smoothstep(.24,.94,p.x);
 else mask=.20+.80*smoothstep(.519,.655,p.x);
 c*=mask; c+=float3(.015,.027,.043);
 if(ix>=4&&ix<=9||ix==14){
  float3 tone=ix<6?float3(1,.63,.26):ix<8?float3(.36,.78,1):float3(.8,.57,1);
  float d=abs(float(xy.y)-792.);
  if(xy.x>=128 && xy.x<488){
   float j=floor((xy.x-128)/8.);
   float height=2.+130.*u[6]*(.35+.65*rand2(float2(j,floor(t*13))))*(1.+sin(j*.27+t*6.)*.54);
   if((xy.x-128)%8<4 && d<height)c=mix(c,tone,.81);
  }
 }
 float a=smoothstep(.02,.37,dt)*smoothstep(.01,.26,left);
 if(ix==15)a=smoothstep(.08,1.22,dt)*smoothstep(.05,.96,left);
 float4 plate=float4(titles[k])/255.;
 c=mix(c,plate.xyz,plate.w*a);
 c+=(rand2(float2(xy)+floor(24*t)*13.413)-.5)*.014;
 c*=smoothstep(0.,.75,t)*smoothstep(0.,.95,90.-t);
 if(t>78.35&&t<79.42)c*=smoothstep(0.,.42,abs(t-79.));
 if(t>83.55&&t<84.6)c*=smoothstep(0.,.4,abs(t-84.));
 out[k]=uchar4(uchar3(saturate(c)*255.+.5),255);
}

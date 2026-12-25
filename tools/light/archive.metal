#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal;
using namespace metal::raytracing;
constant float PI=3.14159265f;
struct Input {uint width,height,charts,nverts; uint offset,span,rays,indirect; float gain,white,ao,unused;};
struct Vertex {
 packed_float3 p; char4 normal;
 ushort2 uv; ushort2 lu;
 uchar4 color; uchar4 mix;
};
struct Island { float4 rect; float4 p; float4 U; float4 V; float4 N; };
struct Lamp {float4 p;float4 rgb;float4 u;float4 v;};
struct Hit {uint prim;float2 st;float t;bool ok;};
uint toss(uint x) {
 x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16;return x;
}
float random01(uint x){return float(toss(x))*(1.f/4294967296.f);}
float2 seq(uint i,uint n,uint seed){
 return fract(float2((i+.5f)/float(n),float(reverse_bits(i))/4294967296.f)+float2(random01(seed),random01(seed+1)));
}
float3 hemisphere(float2 u,float3 N){
 float3 X=normalize(cross(N,fabs(N.z)<.95f?float3(0,0,1):float3(0,1,0)));
 float a=u.x*6.2831853f;
 return (cos(a)*X+sin(a)*cross(N,X))*sqrt(u.y)+N*sqrt(max(0.f,1.f-u.y));
}
bool blocked(primitive_acceleration_structure env,float3 p,float3 dir,float dist){
 intersector<triangle_data> query;
 query.assume_geometry_type(geometry_type::triangle);
 query.force_opacity(forced_opacity::opaque);
 query.accept_any_intersection(true);
 ray r(p,dir,.0005f,max(.001f,dist-.0015f));
 auto hit=query.intersect(r,env);
 return hit.type!=intersection_type::none;
}
Hit trace(primitive_acceleration_structure env,float3 p,float3 dir,float dist) {
 intersector<triangle_data> query;
 query.assume_geometry_type(geometry_type::triangle);
 query.force_opacity(forced_opacity::opaque);
 ray r(p,dir,.0007f,dist);
 auto h=query.intersect(r,env);
 return {h.primitive_id,h.triangle_barycentric_coord,h.distance,h.type!=intersection_type::none};
}
uint cluster(float3 p){
 uint3 c=uint3(clamp(floor((p+float3(23,1,26))*.5f),float3(0),float3(23,3,24)));
 return 24*(c.x+24*(c.y+4*c.z));
}
float3 direct(primitive_acceleration_structure env,float3 p,float3 n,device const Lamp *lamps,device const ushort *keys,uint seed,uint spp) {
 float3 result=0;
 uint cell=cluster(p);
 for(uint k=0;k<24;k++){
  ushort id=keys[cell+k];if(id==65535)break;
  Lamp l=lamps[id];
  float3 d=l.p.xyz-p;
  float d2=dot(d,d);
  if(d2>l.p.w*l.p.w)continue;
  float3 ln=normalize(cross(l.u.xyz,l.v.xyz));
  if(dot(ln,d)>=0||dot(n,d)+.5f*(abs(dot(n,l.u.xyz))+abs(dot(n,l.v.xyz)))<=0)continue;
  const float area=l.u.w*l.v.w;
  float score=length(l.rgb.xyz)/(.5f+d2);
  uint num=max(1u,min(spp,uint(1.0f+spp*(score*.095f+sqrt(area/max(.01f,d2))*.56f))));
  float vis=0;
  for(uint j=0;j<num;j++){
   float2 s=seq(j,num,seed+id*2171)-.5f;
   float3 v=d+l.u.xyz*s.x+l.v.xyz*s.y;
   float r2=max(dot(v,v),.000001f),r=sqrt(r2);float3 L=v/r;
   float term=max(0.f,dot(n,L))*max(0.f,-dot(ln,L));
   if(term>0&&!blocked(env,p,L,r))vis+=term/max(r2,.001f+area*.038f);
  }
  result+=l.rgb.xyz*(vis/float(num))*(1.f-smoothstep(l.p.w*.76f,l.p.w,sqrt(d2)));
 }
 return result/(PI*PI);
}
kernel void raster(device const Island *charts [[buffer(0)]],device uint *map [[buffer(1)]],
 constant Input &a [[buffer(2)]],uint tid [[thread_position_in_threadgroup]],uint q [[threadgroup_position_in_grid]]){
 if(q>=a.charts)return;
 uint4 r=uint4(charts[q].rect);
 for(uint j=tid;j<r.z*r.w;j+=128)map[(j/r.z+r.y)*a.width+j%r.z+r.x]=q+1;
}
struct Surface {float3 p;float3 n;};
Surface texel(uint i,device const Island *charts,device const uint *map,constant Input &a) {
 Island q=charts[map[i]-1];
 float2 xy=clamp((float2(i%a.width,i/a.width)-q.rect.xy-1.f)/(q.rect.zw-3.f),0.f,1.f);
 if(q.p.w>.5f)xy=xy.yx;
 float2 uv=(xy-.5f)*float2(1,-1);
 float2 margin=.5f-.0025f/max(float2(.02f),float2(length(q.U.xyz),length(q.V.xyz)));
 uv=clamp(uv,-margin,margin);
 return {q.p.xyz+q.U.xyz*uv.x+q.V.xyz*uv.y+q.N.xyz*.0025f,q.N.xyz};
}
#define BASIC device const Island *charts [[buffer(0)]],device const uint *map [[buffer(1)]],constant Input &a [[buffer(2)]], \
 device const Vertex *vertices [[buffer(3)]],device const uint *indices [[buffer(4)]],device const Lamp *lamps [[buffer(5)]],\
 device const ushort *groups [[buffer(6)]],device const float4 *average [[buffer(7)]],device half4 *image [[buffer(8)]],\
 device half4 *out [[buffer(9)]],device uchar4 *bytes [[buffer(10)]],primitive_acceleration_structure env [[buffer(11)]],uint k [[thread_position_in_grid]]
kernel void primary(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){image[i]=half4(0);return;}
 Surface s=texel(i,charts,map,a);
 float3 c=direct(env,s.p,s.n,lamps,groups,toss(i),a.rays)*a.gain;
 image[i]=half4(half3(min(c,24.f)),1.h);
}
float3 gather(Hit h,device const Vertex *vertices,device const uint *indices,device const float4 *avg,device const half4 *tex,constant Input &a,float3 dir){
 if(!h.ok)return float3(.009,.012,.016);
 Vertex v=vertices[indices[3*h.prim]];
 float3 n=float3(v.normal.xyz)/127;
 float3 pigment=pow(float3(v.color.rgb)/255,2.2f)*avg[as_type<uchar>(v.normal.w)].rgb;
 float3 emissive=pigment*float(v.mix.g)*(16.f/255.f);
 if(dot(n,dir)>.6f)return float3(0);
 if(v.mix.g>0)return min(.14f*emissive,.87f);
 if(v.lu.x==0)return pigment*.046f;
 Vertex b=vertices[indices[3*h.prim+1]],c=vertices[indices[3*h.prim+2]];
 float2 uv=(float2(v.lu)*(1.f-h.st.x-h.st.y)+float2(b.lu)*h.st.x+float2(c.lu)*h.st.y)/65535.f;
 uint2 pos=uint2(uv*float2(a.width,a.height));
 float3 incident=float3(tex[pos.x+a.width*pos.y].rgb);
 return min(float3(1.72f),pigment*incident*mix(.94f,.46f,float(v.mix.r)/255));
}
float4 scattered(primitive_acceleration_structure e,float3 p,float3 n,uint seed,uint rays,device const Vertex *vertices,device const uint *indices,device const float4 *avg,device const half4 *tex,constant Input &a){
 float3 flux=0;float occ=0;
 for(uint j=0;j<rays;j++){
  float3 L=hemisphere(seq(j,rays,seed),n);
  Hit hit=trace(e,p,L,17.f);
  occ+=hit.ok?smoothstep(0.f,.76f,hit.t):1.f;
  flux+=gather(hit,vertices,indices,avg,tex,a,L);
 }
 return float4(flux,occ)/max(float(rays),1.f);
}
kernel void bounce(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){out[i]=half4(0);return;}
 Surface s=texel(i,charts,map,a);
 float4 b=scattered(env,s.p,s.n,toss(i+37),a.indirect,vertices,indices,average,image,a);
 out[i]=half4(b);
}
float4 sheen(float3 c,float ao,constant Input &a) {
 c+=float3(.0091,.0112,.0145)*(.16f+.84f*ao);
 c*=mix(1.f,ao,a.ao);
 c*=a.white;
 return float4(sqrt(c/(1.f+c)),ao);
}
kernel void compose(BASIC) {
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){bytes[i]=uchar4(0);return;}
 float3 D=float3(image[i].rgb);
 float4 B=0.f;float W=0.f;
 int bound=2;
 for(int y=-bound;y<=bound;y++)for(int x=-bound;x<=bound;x++){
  int j=int(i)+x+y*int(a.width);
  if(j<0||j>=int(a.width*a.height)||map[j]!=map[i])continue;
  float w=exp(-.38f*float(x*x+y*y));
  B+=float4(out[j])*w; W+=w;
 }
 B/=W;
 float3 sum=D+B.rgb*1.36f;
 bytes[i]=uchar4(round(clamp(sheen(sum,B.a,a),0.f,1.f)*255.f));
}
kernel void perVertex(BASIC) {
 if(k>=a.span)return;
 uint i=a.offset+k;
 Vertex v=vertices[i];
 if(v.lu.x>0){
  uint2 pos=uint2(float2(v.lu)/65535.f*float2(a.width,a.height));
  bytes[i]=uchar4(round(clamp(sheen(float3(image[pos.y*a.width+pos.x].rgb),1.f,a),0.f,1.f)*255.f));
  return;
 }
 if(v.mix.g>0){bytes[i]=uchar4(97,99,102,255);return;}
 float3 n=normalize(float3(v.normal.xyz)),p=float3(v.p)+n*.0035f;
 uint seed=toss(i*37+50);
 float3 D=direct(env,p,n,lamps,groups,seed,max(2u,a.rays>>1))*a.gain;
 float4 B=scattered(env,p,n,seed+17,max(8u,a.indirect),vertices,indices,average,image,a);
 bytes[i]=uchar4(round(clamp(sheen(D+B.rgb*1.36f,B.a,a),0.f,1.f)*255.f));
}

#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal;
using namespace metal::raytracing;
constant float PI=3.14159265f;
struct Input {uint width,height,charts,nverts; uint offset,span,rays,indirect; float gain,white,ao,unused; uint order;};
struct Vertex {
 packed_float3 p; char4 normal;
 ushort2 uv; ushort2 lu;
 uchar4 color; uchar4 mix;
};
uint layerOf(Vertex v){return uint(as_type<uchar>(v.normal.w))|((uint(v.mix.b)&224u)<<3);}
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
 ray r(p,dir,.000068f,max(.00015f,dist-.00043f));
 auto hit=query.intersect(r,env);
 return hit.type!=intersection_type::none;
}
Hit trace(primitive_acceleration_structure env,float3 p,float3 dir,float dist) {
 intersector<triangle_data> query;
 query.assume_geometry_type(geometry_type::triangle);
 query.force_opacity(forced_opacity::opaque);
 ray r(p,dir,.000098f,dist);
 auto h=query.intersect(r,env);
 return {h.primitive_id,h.triangle_barycentric_coord,h.distance,h.type!=intersection_type::none};
}
uint cluster(float3 p){
 uint3 c=uint3(clamp(floor((p+float3(23,1,26))*.5f),float3(0),float3(23,3,24)));
 return 24*(c.x+24*(c.y+4*c.z));
}
float3 direct(primitive_acceleration_structure env,float3 p,float3 n,device const Lamp *lamps,device const ushort *keys,uint seed,uint spp,thread float &visibility) {
 float ceiling=0.f;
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
  float vis=0.f, potential=0.f;
  for(uint j=0;j<num;j++){
   float2 s=seq(j,num,seed+id*2171)-.5f;
   float3 v=d+l.u.xyz*s.x+l.v.xyz*s.y;
   float r2=max(dot(v,v),.000001f),r=sqrt(r2);float3 L=v/r;
   float term=max(0.f,dot(n,L))*max(0.f,-dot(ln,L));
   if(term<=0)continue;
   float contribution=term/max(r2,.001f+area*.038f);
   potential+=contribution;
   if(!blocked(env,p,L,r))vis+=contribution;
  }
  float3 extent=l.rgb.xyz*((1.f-smoothstep(l.p.w*.76f,l.p.w,sqrt(d2)))/float(num));
  result+=extent*vis;
  ceiling+=dot(extent,float3(.22f,.68f,.1f))*potential;
 }
 visibility=(dot(result,float3(.22f,.68f,.1f))+.001f)/(ceiling+.001f);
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
 float2 margin=.5f-.00035f/max(float2(.02f),float2(length(q.U.xyz),length(q.V.xyz)));
 uv=clamp(uv,-margin,margin);
 return {q.p.xyz+q.U.xyz*uv.x+q.V.xyz*uv.y+q.N.xyz*.00015f,q.N.xyz};
}
#define BASIC device const Island *charts [[buffer(0)]],device const uint *map [[buffer(1)]],constant Input &a [[buffer(2)]], \
 device const Vertex *vertices [[buffer(3)]],device const uint *indices [[buffer(4)]],device const Lamp *lamps [[buffer(5)]],\
 device const ushort *groups [[buffer(6)]],device const float4 *average [[buffer(7)]],device half4 *image [[buffer(8)]],\
 device half4 *out [[buffer(9)]],device uchar4 *bytes [[buffer(10)]],primitive_acceleration_structure env [[buffer(11)]],device half4 *corners [[buffer(12)]],device half4 *collected [[buffer(13)]],uint k [[thread_position_in_grid]]
// Each fixture sees a hemisphere of static casters. The one-to-one
// projection has no cube seams. Browser lookups use the same optical
// axis even when a downward light has been packed for the fast path.
kernel void fixtureDepth(constant Input &a [[buffer(2)]],device const Lamp *lamps [[buffer(5)]],
 device ushort *depth [[buffer(10)]],primitive_acceleration_structure env [[buffer(11)]],uint k [[thread_position_in_grid]]){
 if(k>=a.span)return;
 uint i=a.offset+k;
 constexpr uint side=160;
 Lamp l=lamps[i/(side*side)];
 float2 uv=(float2(i%side,(i/side)%side)+.5f)*(2.f/float(side))-1.f;
 float2 xy=.5f*float2(uv.x-uv.y,uv.x+uv.y);
 float3 u=normalize(l.u.xyz),v=normalize(l.v.xyz),n=cross(u,v);
 if(n.y<-.99999f){u=float3(1,0,0);v=float3(0,0,1);}
 float3 dir=normalize(u*xy.x+v*xy.y+n*(1.f-abs(xy.x)-abs(xy.y)));
 // Avoid the lamp's own emitter plane, which sits within its diffuser.
 float bias=.0025f;
 Hit h=trace(env,l.p.xyz+dir*bias,dir,l.p.w);
 float t=h.ok?min(1.f,(h.t+bias)/l.p.w):1.f;
 depth[i]=ushort(round(t*4095.f))*16;
}
kernel void primary(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){image[i]=half4(0);return;}
 Surface s=texel(i,charts,map,a);
 float visibility;
 float3 c=direct(env,s.p,s.n,lamps,groups,toss(i),a.rays,visibility)*a.gain;
 image[i]=half4(half3(min(c,24.f)),half(visibility));
}
// A clip, shoe or screw is usually smaller than an atlas texel. Evaluate
// real direct irradiance on its vertices before gathering it at other surfaces.
kernel void incident(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 Vertex v=vertices[i];
 if(v.lu.x||v.mix.g){corners[i]=half4(0);return;}
 float3 n=normalize(float3(v.normal.xyz)),p=float3(v.p)+n*.00029f;
 float visibility;
 float3 d=direct(env,p,n,lamps,groups,toss(i*37+50),max(2u,a.rays>>1),visibility)*a.gain;
 corners[i]=half4(half3(min(d,24.f)),half(visibility));
}
// A rolled edge can join two different light charts, or one chart to
// unwrapped hardware. The stage check proves this test against the actual
// chart owners. Only on one plane may we interpolate atlas addresses.
bool chartFace(Vertex a,Vertex b,Vertex c){
 return a.lu.x&&b.lu.x&&c.lu.x&&all(a.normal.xyz==b.normal.xyz)&&all(a.normal.xyz==c.normal.xyz);
}
// incident() leaves the charted entries in corners empty. Fetch each such
// endpoint from its own plane at the current bounce order.
float3 edgeLight(Vertex v,uint i,device const half4 *corners,device const half4 *tex,constant Input &a){
 if(!v.lu.x)return float3(corners[i].rgb)+float3(.012f,.016f,.019f);
 uint2 pos=uint2(float2(v.lu)/65535.f*float2(a.width,a.height));
 return float3(tex[pos.x+a.width*pos.y].rgb);
}
float3 gather(Hit h,device const half4 *corners,device const Vertex *vertices,device const uint *indices,device const float4 *avg,device const half4 *tex,constant Input &a,float3 dir){
 if(!h.ok)return float3(.009,.012,.016);
 uint3 tri=uint3(indices[3*h.prim],indices[3*h.prim+1],indices[3*h.prim+2]);
 Vertex v=vertices[tri.x];
 float3 n=float3(v.normal.xyz)/127;
 float3 pigment=pow(float3(v.color.rgb)/255,2.2f)*avg[layerOf(v)].rgb;
 float3 emissive=pigment*float(v.mix.g)*(16.f/255.f);
 if(dot(n,dir)>.6f)return float3(0);
 if(v.mix.g>0)return min(.14f*emissive,.87f);
 Vertex b=vertices[tri.y],c=vertices[tri.z];
 if(!(v.lu.x||b.lu.x||c.lu.x)){
  float3 d=float3(corners[tri.x].rgb)*(1.f-h.st.x-h.st.y);
  d+=float3(corners[tri.y].rgb)*h.st.x+float3(corners[tri.z].rgb)*h.st.y;
  return min(float3(2.5f),pigment*(d+float3(.012f,.016f,.019f))*mix(.94f,.46f,float(v.mix.r)/255.f));
 }
 if(!chartFace(v,b,c)){
  float3 d=edgeLight(v,tri.x,corners,tex,a)*(1.f-h.st.x-h.st.y);
  d+=edgeLight(b,tri.y,corners,tex,a)*h.st.x+edgeLight(c,tri.z,corners,tex,a)*h.st.y;
  return min(float3(1.72f),pigment*d*mix(.94f,.46f,float(v.mix.r)/255.f));
 }
 float2 uv=(float2(v.lu)*(1.f-h.st.x-h.st.y)+float2(b.lu)*h.st.x+float2(c.lu)*h.st.y)/65535.f;
 uint2 pos=uint2(uv*float2(a.width,a.height));
 float3 incident=float3(tex[pos.x+a.width*pos.y].rgb);
 return min(float3(1.72f),pigment*incident*mix(.94f,.46f,float(v.mix.r)/255));
}
float4 scattered(primitive_acceleration_structure e,device const half4 *corners,float3 p,float3 n,uint seed,uint rays,device const Vertex *vertices,device const uint *indices,device const float4 *avg,device const half4 *tex,constant Input &a){
 float3 flux=0;float occ=0;
 for(uint j=0;j<rays;j++){
  float3 L=hemisphere(seq(j,rays,seed),n);
  Hit hit=trace(e,p,L,17.f);
  occ+=hit.ok?smoothstep(0.f,.76f,hit.t):1.f;
  flux+=gather(hit,corners,vertices,indices,avg,tex,a,L);
 }
 return float4(flux,occ)/max(float(rays),1.f);
}
kernel void bounce(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){out[i]=half4(0);return;}
 Surface s=texel(i,charts,map,a);
 float4 b=scattered(env,corners,s.p,s.n,toss(i+37+a.order*4099u),a.indirect,
   vertices,indices,average,a.order?collected:image,a);
 out[i]=half4(b);
}
float4 sheen(float3 c,float ao,float visibility,constant Input &a) {
 c+=float3(.011,.013,.017)*(.18f+.82f*ao);
 c*=mix(1.f,ao,a.ao);
 c*=a.white;
 // Irradiance is HDR encoded in RGB. Store the fraction of unblocked
 // direct light separately so chrome reflections do not light a cavity.
 return float4(sqrt(c/(1.f+c)),.1f+.9f*mix(visibility,ao,.26f));
}
// Jacobi step. Only the diffuse return is filtered, using neighbours on
// the same UV island. Re-read the original direct term at each order. This
// prevents either accumulating energy twice or smearing the contact shadow.
float4 diffuseAt(uint i,device const uint *map,device const half4 *out,constant Input &a) {
 float4 B=0.f;float W=0.f;
 int bound=2;
 for(int y=-bound;y<=bound;y++)for(int x=-bound;x<=bound;x++){
  int j=int(i)+x+y*int(a.width);
  if(j<0||j>=int(a.width*a.height)||map[j]!=map[i])continue;
  float w=exp(-.38f*float(x*x+y*y));
  B+=float4(out[j])*w; W+=w;
 }
 B/=W;
 B.a=mix(B.a,float(out[i].a),.6f);
 return B;
}
kernel void accumulate(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){collected[i]=half4(0);return;}
 float4 B=diffuseAt(i,map,out,a);
 collected[i]=half4(half3(min(float3(image[i].rgb)+B.rgb,24.f)),image[i].a);
}
kernel void compose(BASIC){
 if(k>=a.span)return;
 uint i=a.offset+k;
 if(!map[i]){bytes[i]=uchar4(0);return;}
 float4 B=diffuseAt(i,map,out,a);
 float3 sum=float3(image[i].rgb)+B.rgb*1.18f;
 bytes[i]=uchar4(round(clamp(sheen(sum,B.a,float(image[i].a),a),0.f,1.f)*255.f));
}
kernel void perVertex(BASIC) {
 if(k>=a.span)return;
 uint i=a.offset+k;
 Vertex v=vertices[i];
 if(v.lu.x>0){
  uint2 pos=uint2(float2(v.lu)/65535.f*float2(a.width,a.height));
  uint slot=pos.y*a.width+pos.x;
  float4 sample=float4(image[slot]),bounceAt=float4(out[slot]);
  bytes[i]=uchar4(round(clamp(sheen(sample.rgb+bounceAt.rgb*1.18f,bounceAt.a,sample.a,a),0.f,1.f)*255.f));
  return;
 }
 if(v.mix.g>0){bytes[i]=uchar4(97,99,102,255);return;}
 float3 n=normalize(float3(v.normal.xyz)),p=float3(v.p)+n*.00029f;
 uint seed=toss(i*37+50);
 float visibility=float(corners[i].a);
 float3 D=float3(corners[i].rgb);
 float4 B=scattered(env,corners,p,n,seed+17,max(8u,a.indirect),vertices,indices,average,a.order?collected:image,a);
 bytes[i]=uchar4(round(clamp(sheen(D+B.rgb*1.18f,B.a,visibility,a),0.f,1.f)*255.f));
}

// Capture the light seen in all directions at each probe. The mirrored border on
// an octahedron keeps rough mip footprints continuous across the poles.
float3 unfold(float2 a) {
 if(abs(a.x)>1)a=float2(sign(a.x)*(2.f-abs(a.x)),-a.y);
 if(abs(a.y)>1)a=float2(-a.x,sign(a.y)*(2.f-abs(a.y)));
 float3 direction=float3(a.x,1.f-abs(a.x)-abs(a.y),a.y);
 if(direction.y<0)direction.xz=(1.f-abs(direction.zx))*select(float2(1),float2(-1),direction.xz<0);
 return normalize(direction);
}
float2 readCoord(Vertex p,uint layer){
 return (layer<112u||layer>=1024u)?float2(as_type<half2>(p.uv)):float2(p.uv)*(1.f/65535.f);
}
float3 energy(uchar4 p){
 float3 q=float3(p.rgb)/255.f;q*=q;
 return q/max(float3(.009),1.f-q);
}
float3 photoRadiance(primitive_acceleration_structure env,float3 origin,float3 rayDir,device const Vertex *vertices,
 device const uint *triangles,device const uchar4 *maps,device const uchar4 *tex,device const uchar4 *corners,constant Input &a){
 float3 result=0.f;
 float weight=1.f;
 for(uint i=0;i<5;i++){
  Hit h=trace(env,origin,rayDir,70.f);
  if(!h.ok)return result+weight*float3(.016,.031,.054);
  uint3 index=uint3(triangles[3*h.prim],triangles[3*h.prim+1],triangles[3*h.prim+2]);
  Vertex v=vertices[index.x],b=vertices[index.y],c=vertices[index.z];
  uint layer=layerOf(v);
  float3 lambda=float3(1.f-h.st.x-h.st.y,h.st);
  float2 uv=readCoord(v,layer)*lambda.x+readCoord(b,layer)*lambda.y+readCoord(c,layer)*lambda.z;
  uint4 attr=((device const uint4*)maps)[layer];
  float4 scan=1.f;
  if(attr.y){
   uint2 px=uint2(fract(uv)*float(attr.y));
   scan=float4(maps[attr.x+px.x+px.y*attr.y])/255.f;
   if(attr.z)scan.rgb*=1.363636f;
  }
  if(layer==116)return result+weight*(pow(scan.rgb,2.2f)*float3(.078,.18,.34)+float3(.007,.018,.031));
  if(scan.a>.025f){
   float3 albedo=pow(scan.rgb*(float3(v.color.rgb)/255.f),2.2f);
   float power=float(v.mix.g)*(16.f/255.f);
   float metal=float(v.mix.r)/255.f;
   float3 flux;
   // perVertex() has resolved every endpoint, including charted ones.
   if(chartFace(v,b,c)){
    float2 lu=(float2(v.lu)*lambda.x+float2(b.lu)*lambda.y+float2(c.lu)*lambda.z)*(1.f/65535.f);
    uint2 p=min(uint2(lu*float2(a.width,a.height)),uint2(a.width-1,a.height-1));
    flux=energy(tex[p.x+p.y*a.width]);
   }else{
    flux=energy(corners[index.x])*lambda.x+energy(corners[index.y])*lambda.y+energy(corners[index.z])*lambda.z;
   }
   float3 reflected=albedo*(flux*(2.78f-1.64f*metal)+power)+float3(.045f,.05f,.059f)*(.085f+flux*.3f);
   result+=reflected*(weight*scan.a);
   weight*=1.f-scan.a;
  }
  if(weight<.005f)break;
  origin+=rayDir*(h.t+.000031f);
 }
 return min(result,12.f);
}
kernel void exposure(device const float4 *locations [[buffer(0)]], device const uchar4 *samples [[buffer(1)]],
 constant Input &a [[buffer(2)]],device const Vertex *vertices [[buffer(3)]],device const uint *indices [[buffer(4)]],
 device const uchar4 *illuminance [[buffer(5)]],device const uchar4 *corners [[buffer(6)]],device uchar4 *result [[buffer(10)]],
 primitive_acceleration_structure env [[buffer(11)]],uint k [[thread_position_in_grid]]){
 if(k>=a.span)return;
 uint i=a.offset+k;
 uint4 source=uint4(locations[0]),layout=uint4(locations[1]);
 const uint2 xy=uint2(i%source.x,i/source.x);
 const uint probe=xy.x/layout.z+xy.y/layout.z*layout.y;
 if(probe>=layout.x){result[i]=uchar4(0,0,0,255);return;}
 float3 p=locations[probe+2].xyz;
 float2 plane=float2(xy%layout.z)-float(source.w);
 float3 radiance=0;
 const uint rays=max(1u,uint(a.unused));
 for(uint j=0;j<rays;j++){
  float2 uv=plane+seq(j,rays,toss(i+103));
  float3 R=unfold(uv*(2.f/float(source.z))-1.f);
  radiance+=photoRadiance(env,p,R,vertices,indices,samples,illuminance,corners,a);
 }
 // Fourth root transfer holds a large dynamic range in ordinary WebP.
 result[i]=uchar4(uchar3(round(255.f*sqrt(sqrt(clamp(radiance/(8.f*float(rays)),0.f,1.f))))),255);
}
// Cosine-weighted projection onto the raised deck, including casters and
// slender adjusters that can fit between two regular lightmap samples. The
// alpha plane uses 74 samples per metre across all rooms. A 6 mm receiver
// bias clears the thin vinyl tape and joins between tiles.
kernel void heel(device const float4 *header [[buffer(0)]],constant Input &a [[buffer(2)]],
 device uchar4 *result [[buffer(10)]],primitive_acceleration_structure env [[buffer(11)]],
 uint k [[thread_position_in_grid]]) {
 if(k>=a.span)return;
 uint i=k+a.offset, width=uint(header[0].x);
 float2 xz=(float2(i%width,i/width)+.5f)/74.f-float2(21.5f,24.5f);
 if(any(xz<float2(-21.f,-24.f))||any(xz>float2(21.f,22.2f)))return;
 if(abs(xz.x)>11.4f&&abs(xz.y)>13.2f)return;
 uint n=clamp(a.indirect,32u,160u);
 float occlusion=0.f;
 uint seed=toss(i+907);
 for(uint j=0;j<n;j++){
  float3 dir=hemisphere(seq(j,n,seed),float3(0,1,0));
  float3 p=float3(xz.x,.006f,xz.y);
  // Stratify the footprint of a 13.5 mm alpha pixel as well as the
  // hemisphere. This keeps a narrow foot stable as the viewer moves.
  p.xz+=(seq(j,n,toss(seed+331))*2.f-1.f)*(.5f/74.f);
  Hit h=trace(env,p,dir,.317f);
  if(h.ok)occlusion+=1.f-smoothstep(.012f,.306f,h.t);
 }
 result[i].w=uchar(round(255.f*(1.f-.735f*occlusion/float(n))));
}

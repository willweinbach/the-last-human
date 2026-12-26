// Appended to archive.metal for a sparse second pass. All other surfaces
// retain the first pass, including the shadows on the cartridge itself.
float3 incoming(Hit h,float3 dir,device const Vertex *vertices,device const uint *indices,
                device const float4 *avg,device const uchar4 *atlas,device const uchar4 *corners,
                constant Input &a){
 if(!h.ok)return float3(.009f,.012f,.016f);
 uint3 tri=uint3(indices[3*h.prim],indices[3*h.prim+1],indices[3*h.prim+2]);
 Vertex v=vertices[tri.x];
 if(dot(float3(v.normal.xyz)/127.f,dir)>.6f)return 0.f;
 float3 pigment=pow(float3(v.color.rgb)/255.f,2.2f)*avg[layerOf(v)].rgb;
 if(v.mix.g)return min(pigment*float(v.mix.g)*(.14f*16.f/255.f),.87f);
 float3 b=float3(1.f-h.st.x-h.st.y,h.st),E;
 // Use the resolved perVertex() values across chart boundaries.
 if(chartFace(v,vertices[tri.y],vertices[tri.z])){
  float2 uv=(float2(v.lu)*b.x+float2(vertices[tri.y].lu)*b.y+float2(vertices[tri.z].lu)*b.z)/65535.f;
  uint2 dims=uint2(a.width,a.height),xy=min(uint2(uv*float2(dims)),dims-1u);
  E=energy(atlas[xy.x+xy.y*a.width]);
 }else{
  E=energy(corners[tri.x])*b.x+energy(corners[tri.y])*b.y+energy(corners[tri.z])*b.z;
 }
 // Contact charts use the scene white point. Undo the already
 // applied exposure before integrating light from their surroundings.
 if(a.order)E/=max(.001f,a.white);
 return min(float3(1.72f),pigment*E*mix(.94f,.46f,float(v.mix.r)/255.f));
}

struct Receiver {packed_float3 p;uint id;packed_float3 n;float residual;};
kernel void receiver(device const Receiver *targets [[buffer(0)]],constant Input &a [[buffer(1)]],
 device const Vertex *vertices [[buffer(2)]],device const uint *indices [[buffer(3)]],
 device const Lamp *lamps [[buffer(4)]],device const ushort *groups [[buffer(5)]],
 device const float4 *avg [[buffer(6)]],device const uchar4 *atlas [[buffer(7)]],
 device const uchar4 *corners [[buffer(8)]],device uchar4 *result [[buffer(9)]],
 primitive_acceleration_structure world [[buffer(10)]],uint j [[thread_position_in_grid]]){
 if(j>=a.span)return;
 Receiver v=targets[j];
 bool chart=j>=a.offset;
 uint seed=chart?toss(v.id):toss(v.id*37+50);
 float3 N=normalize(float3(v.n)),p=float3(v.p)+N*(chart?.00015f:.00029f);
 float visibility=0.f;
 float3 D=direct(world,p,N,lamps,groups,seed,a.rays,visibility)*a.gain;
 float3 bounce=0.f;float ao=0.f;
 for(uint k=0;k<a.indirect;k++){
  float3 L=hemisphere(seq(k,a.indirect,seed+17),N);
  Hit h=trace(world,p,L,17.f);
  ao+=h.ok?smoothstep(0.f,.76f,h.t):1.f;
  bounce+=incoming(h,L,vertices,indices,avg,atlas,corners,a);
 }
 float4 sample=sheen(D*v.residual+bounce*(1.18f/float(a.indirect)),ao/float(a.indirect),visibility,a);
 result[j]=uchar4(round(clamp(sample,0.f,1.f)*255.f));
}

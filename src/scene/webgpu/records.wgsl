// Loose evidence shares the room's depth and colour grade. Upright labels
// use a separate native-resolution texture when brought to the lens.
struct Record {
  clip:mat4x4f,
  eye:vec4f,
  forward:vec4f,
  state:vec4f,
  source:array<vec4f,2>,
  radiant:array<vec4f,2>,
}
@group(0) @binding(0) var<uniform> file:Record;
@group(0) @binding(1) var labels:texture_2d_array<f32>;
@group(0) @binding(2) var smoothInk:sampler;
struct Paper {
  @builtin(position) pos:vec4f,
  @location(0) wp:vec3f,
  @location(1) normal:vec3f,
  @location(2) uv:vec2f,
  @location(3) pigment:vec3f,
  @location(4) @interpolate(flat) finish:vec2f,
}
@vertex fn label(@location(0) p:vec3f, @location(1) n:vec3f, @location(2) coord:vec2f,
                 @location(3) base:vec3f, @location(4) properties:vec2f) -> Paper {
  return Paper(file.clip*vec4f(p,1.),p,n,coord,base,properties);
}
@fragment fn ink(item:Paper) -> @location(0) vec4f {
  let reading=file.forward.w;
  let pigment=textureSampleBias(labels,smoothInk,item.uv,i32(file.state.x),-.5*reading).rgb;
  if(item.finish.y< -.5){
    let edge=smoothstep(vec2f(.35),vec2f(.50),abs(item.uv-.5));
    return vec4f(.005,.008,.012,.62*(1.-max(edge.x,edge.y)));
  }
  let coat=min(1.,item.finish.x);
  let printed=item.finish.y>.5;
  let albedo=select(item.pigment,pow(pigment,vec3f(2.2)),printed);
  let sight=file.eye.xyz-item.wp;
  let distanceToEye=length(sight);
  let v=sight/distanceToEye;
  let n=normalize(item.normal);
  let facing=max(0.,dot(n,v));
  var light=albedo*vec3f(.145,.173,.193)*file.state.y;
  let gloss=6.+coat*55.;
  for(var i=0;i<2;i++){
    let l=normalize(file.source[i].xyz-item.wp);
    let h=normalize(l+v);
    let spec=pow(max(dot(n,h),0.),gloss)*(.013+.55*coat);
    light+=file.radiant[i].xyz*(albedo*max(0.,dot(n,l))+spec);
  }
  let cone=smoothstep(.83,.986,dot(-v,file.forward.xyz))/(1.+distanceToEye*distanceToEye*.265);
  light+=file.eye.w*vec3f(.89,.949,1.)*cone*(albedo*facing*4.36+pow(facing,gloss)*coat*.23);
  if(printed){light=mix(light,albedo*vec3f(.94,.93,.89),reading);}
  if(item.finish.x>1.){light+=item.pigment*item.finish.x*file.state.z;}
  return vec4f(light,1.);
}

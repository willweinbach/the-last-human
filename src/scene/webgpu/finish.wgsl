struct ScreenPoint {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn screen(@builtin(vertex_index) n:u32) -> ScreenPoint {
  let uv=vec2f(f32((n<<1u)&2u),f32(n&2u));
  return ScreenPoint(vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.),uv);
}
@group(0) @binding(0) var frame: texture_2d<f32>;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var<uniform> blur: vec4f;

fn cut(uv:vec2f) -> vec3f {
  let c=textureSampleLevel(frame,bilinear,uv,0.).rgb;
  if(blur.z==0.){return c;}
  let m=max(c.r,max(c.g,c.b));
  return c*(max(0.,m-.83)/((m+.001)*(1.+.168*max(m-1.23,0.))));
}
@fragment fn glow(point:ScreenPoint) -> @location(0) vec4f {
  let v=point.uv;
  var c=cut(v)*.227027;
  c+=(cut(v+blur.xy*1.38462)+cut(v-blur.xy*1.38462))*.316216;
  c+=(cut(v+blur.xy*3.23077)+cut(v-blur.xy*3.23077))*.070270;
  return vec4f(c,1.);
}

struct Lens {
  size: vec2f,
  seconds: f32,
  emergency: f32,
  grade: vec4f,
  pixelScale: f32,
  quality: f32,
  pad: vec2f,
}
@group(0) @binding(3) var narrow: texture_2d<f32>;
@group(0) @binding(4) var wide: texture_2d<f32>;
@group(0) @binding(5) var depth: texture_depth_2d;
@group(0) @binding(6) var agx: texture_3d<f32>;
@group(0) @binding(7) var<uniform> lens: Lens;
fn luma(c:vec3f) -> f32 {return dot(c,vec3f(.2126,.7152,.0722));}
fn noise(a:vec2f) -> f32 {
  var p=fract(a.xyx*vec3f(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
fn film(c:vec3f) -> vec3f {
  let t=log2(1.+max(c,vec3f(0.))*2048.)/16.;
  return textureSampleLevel(agx,bilinear,(t*32.+.5)/33.,0.).rgb;
}

// The projection places near objects at 1. Use the nearer depth match on
// each axis so a silhouette cannot borrow the distant wall's normal.
fn zAt(v:vec2f) -> f32 {
  let p=clamp(vec2i(v*lens.size),vec2i(0),vec2i(lens.size)-1);
  let d=textureLoad(depth,p,0);
  return .041/(.041/94.+d*(1.-.041/94.));
}
fn relativeAt(v:vec2f,o:vec2f,ray:vec3f,z:f32) -> vec3f {
  let h=zAt(v+o/lens.size);
  return ray*(h-z)+vec3f(o*(lens.pixelScale*h),0.);
}
fn basin(offset:vec3f,n:vec3f,invR2:f32) -> f32 {
  let d2=dot(offset,offset);
  let cosine=dot(n,offset)*inverseSqrt(max(1.e-11,d2));
  let fade=max(0.,1.-d2*invR2);
  return max(0.,cosine-.068)*fade*fade;
}
fn contact(v:vec2f,pos:vec2f) -> f32 {
  let z=zAt(v);
  let pixel=z*lens.pixelScale;
  if(pixel>.024){return 1.;}
  let ray=vec3f((v-.5)*lens.size*lens.pixelScale,-1.);
  let a=relativeAt(v,vec2f(1.,0.),ray,z);
  let b=relativeAt(v,vec2f(-1.,0.),ray,z);
  let c=relativeAt(v,vec2f(0.,1.),ray,z);
  let d=relativeAt(v,vec2f(0.,-1.),ray,z);
  let dx=select(-b,a,abs(a.z)<abs(b.z));
  let dy=select(-d,c,abs(c.z)<abs(d.z));
  let n=normalize(cross(dx,dy));
  let reach=mix(1.,1.53,smoothstep(.0028,.011,pixel));
  let extent=clamp(.039*reach/pixel,2.,43.);
  let roll=noise(pos);
  var dir=vec2f(cos(roll*1.0472),sin(roll*1.0472));
  var total=0.;
  for(var i=0;i<12;i++){
    let f=(f32(i)+.43+.36*fract(roll*7.39))/12.;
    let o=round(dir*(1.16+extent*f*f));
    let radius=(.034+.052*f)*reach;
    let invR2=1./(radius*radius);
    total+=basin(relativeAt(v,o,ray,z),n,invR2);
    total+=basin(relativeAt(v,-o,ray,z),n,invR2);
    dir=mat2x2f(.3623749,.9320324,-.9320324,.3623749)*dir;
  }
  return exp2(-.134*total*(1.-smoothstep(.008,.024,pixel)));
}
fn rgb(uv:vec2f) -> vec3f {return textureSampleLevel(frame,bilinear,uv,0.).rgb;}
fn resolved(uv:vec2f) -> vec3f {
  let c=rgb(uv);
  if(lens.quality<.5){return c;}
  let px=1./lens.size;
  let tb=rgb(uv+vec2f(0.,px.y))-rgb(uv-vec2f(0.,px.y));
  let lr=rgb(uv-vec2f(px.x,0.))-rgb(uv+vec2f(px.x,0.));
  let edge=vec2f(luma(tb),luma(lr));
  let spread=max(abs(edge.x),abs(edge.y));
  if(spread<max(.032,luma(c)*.41)){return c;}
  let o=edge*(.54/spread)*px;
  let w=smoothstep(.05,.65,min(abs(edge.x),abs(edge.y))/spread)*.64;
  return mix(c,(rgb(uv+o)+rgb(uv-o))*.5,w);
}
@fragment fn grade(point:ScreenPoint) -> @location(0) vec4f {
  let v=point.uv;
  let r2=dot(v-.5,v-.5);
  var c=resolved(v);
  if(lens.quality>1.5){c*=contact(v,point.pos.xy);}
  let haze=textureSampleLevel(narrow,bilinear,v,0.).rgb*.105+textureSampleLevel(wide,bilinear,v,0.).rgb*.138;
  c=(c+haze*lens.grade.z)*lens.grade.x*(1.-.52*r2);
  c+=vec3f(.04,.003,.003)*lens.grade.w*smoothstep(.04,.56,r2);
  let red=.10*clamp(luma(c),0.,.7);
  c=mix(c,c*vec3f(1.13,.48,.45)+vec3f(red,0.,0.),lens.emergency);
  let grain=noise(point.pos.xy+floor(lens.seconds*24.)*.723)+noise(point.pos.yx*.81+71.)-1.;
  return vec4f((film(c)+grain*.008)*lens.grade.y,1.);
}

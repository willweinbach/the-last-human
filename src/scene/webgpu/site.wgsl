// The main, reflected and page-feedback passes use the same vertex stream.
// Keep the tile edge offsets identical between colour and feedback passes.
diagnostic(off, derivative_uniformity);

struct Frame {
  clip: mat4x4f,
  eyeTime: vec4f,
  forwardTorch: vec4f,
  screen: vec4f,
  guide: vec4f,
  beacon: vec4f,
  failure: vec4f,
  battery: vec4f,
  strip: vec4f,
  vertical: vec4f,
  power: array<vec4f,6>,
  stroke: vec4f,
  panelLayout: vec4f,
  panelRows: vec4f,
  wear: vec4f,
  extra: vec4f,
  touch: vec4f,
  stripBanks: vec4f,
  paperFace: vec4f,
  paperEdge: vec4f,
  atlas: vec4f,
  detail: vec4f,
}

struct Batch {
  world: mat4x4f,
  grid: vec4f,
  shape: vec4f,
  low: vec4f,
  high: vec4f,
  portrait: vec4f,
  state: vec4f,
  sites: array<vec4f,24>,
}

@group(0) @binding(0) var<uniform> scene: Frame;
@group(0) @binding(1) var<uniform> batch: Batch;
@group(0) @binding(2) var<storage,read> stock: array<vec4f>;
@group(0) @binding(3) var<uniform> powerBank: array<vec4f,1024>;
@group(0) @binding(4) var<uniform> axesBank: array<vec4f,1024>;
@group(1) @binding(0) var uBase: texture_2d_array<f32>;
@group(1) @binding(1) var uDetail: texture_2d_array<f32>;
@group(1) @binding(2) var uText: texture_2d<f32>;
@group(1) @binding(3) var uIrradiance: texture_2d<f32>;
@group(1) @binding(4) var uSky: texture_2d<f32>;
@group(1) @binding(5) var uPanels: texture_2d<f32>;
@group(1) @binding(6) var uMachines: texture_2d<f32>;
@group(1) @binding(7) var uFixtures: texture_2d<u32>;
@group(1) @binding(8) var uGroups: texture_2d<u32>;
@group(1) @binding(9) var uMirror: texture_2d<f32>;
@group(1) @binding(10) var uField: texture_2d<f32>;
@group(1) @binding(11) var uPhotographs: texture_2d_array<f32>;
@group(1) @binding(12) var uCast: texture_2d<f32>;
@group(1) @binding(13) var uAddress: texture_2d<u32>;
@group(1) @binding(14) var uNative: texture_2d_array<f32>;
@group(1) @binding(15) var uRelief: texture_2d_array<f32>;
@group(1) @binding(16) var repeatFilter: sampler;
@group(1) @binding(17) var clamped: sampler;
@group(1) @binding(18) var trilinear: sampler;

struct Vertex {
  @location(0) position: vec3f,
  @location(1) normalIndex: u32,
  @location(2) uv: u32,
  @location(3) lightUV: vec2f,
  @location(4) albedo: vec4f,
  @location(5) surface: vec4f,
  @location(6) energy: vec4f,
}

struct Face {
  @builtin(position) @invariant position: vec4f,
  @location(0) @interpolate(flat) tag: vec4f,
  @location(1) @interpolate(perspective,centroid) pointMetal: vec4f,
  @location(2) @interpolate(perspective,centroid) normalLight: vec4f,
  @location(3) @interpolate(perspective,centroid) chartFilm: vec4f,
  @location(4) @interpolate(perspective,centroid) chartEdges: vec4f,
  @location(5) @interpolate(perspective,centroid) energy: vec4f,
  @location(6) @interpolate(flat) tint: vec4f,
}

fn placed(v: Vertex) -> vec4f {
  var p = batch.world*vec4f(v.position,1);
  let code = u32(v.surface.a*255.+.5);
  if (code<8u) {
    let gap = select(.00135,.002,code>=4u);
    p.x += gap*(2.*f32(code&1u)-1.);
    p.z += gap*(2.*f32((code>>1u)&1u)-1.);
  }
  return p;
}
fn projected(p: vec4f) -> vec4f {return scene.clip*p;}

@vertex fn vertex(v: Vertex) -> Face {
  var out: Face;
  let p = placed(v);
  out.position = projected(p);
  let normal = (batch.world*vec4f(unpack4x8snorm(v.normalIndex).xyz,0)).xyz;
  let bus = u32(v.surface.b*255.+.5);
  let id = (v.normalIndex>>24u)|((bus&224u)<<3u);
  let material = stock[id];
  var uv = unpack2x16unorm(v.uv);
  if (id<112u || id>=1024u) {uv=unpack2x16float(v.uv);}
  let deposit = vec2f(v.position.x+.639*v.position.y,
    (v.position.z-.769*v.position.y)*1.7777778)*material.w+vec2f(.412,.17);
  let code = u32(v.surface.a*255.+.5);
  var edge = vec2f(f32(code&1u),f32((code>>1u)&1u));
  if (code>=8u) {edge=vec2f(select(-1.,0.,v.lightUV.x>0.),-dot(normal,normal));}
  var baked = v.lightUV;
  out.energy = v.energy;
  // Alpha codes 1–24 address five positions of a moving contact guide.
  let link = i32(v.energy.a*255.+.5)-1;
  if (link>=0 && link<24) {
    let b = vec3u(v.energy.rgb*255.+.5);
    let bits = b.x|(b.y<<8u)|(b.z<<16u)|((u32(link)&7u)<<24u);
    let t = 4.*clamp(scene.stroke[link/8],0.,1.);
    let upper = f32((bits>>21u)&1u);
    let pixel = vec2f(.5*f32(bits&4095u),16.*f32((bits>>12u)&511u)+4.5+55.*upper);
    baked = pixel*scene.atlas.xy+vec2f(.125*floor(t),0.);
    out.energy = vec4f(upper,.5*f32(bits>>22u)*scene.atlas.y,0.,1.);
    edge = vec2f(2.,fract(t));
  }
  let seal = select(select(2u,1u,code<=10u),0u,code<4u);
  out.tag = vec4f(f32(id|((bus&31u)<<11u)|(seal<<16u)),material.yz,material.x);
  out.pointMetal = vec4f(p.xyz,v.surface.r);
  out.normalLight = vec4f(normal,v.surface.g);
  out.chartFilm = vec4f(uv,deposit);
  out.chartEdges = vec4f(baked,edge);
  out.tint = v.albedo;
  return out;
}

fn power(i:i32) -> f32 {return scene.power[i/4][i%4];}
fn fieldSize() -> vec2f {return vec2f(textureDimensions(uField))*(1.+scene.detail.x);}
fn mirrorSample(uv:vec2f, level:f32) -> vec3f {
  return textureSampleLevel(uMirror,trilinear,vec2f(uv.x,1.-uv.y),level).rgb;
}
fn fabric(uv:vec2f,index:f32) -> vec3f {
  return textureSample(uBase,repeatFilter,uv,i32(index)).rgb;
}
fn detailAt(uv:vec2f,index:f32) -> vec3f {
  return textureSample(uDetail,repeatFilter,uv,i32(index)).rgb;
}

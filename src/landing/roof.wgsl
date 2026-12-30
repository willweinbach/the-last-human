// One uniform slice per layer. Coordinates follow the original 1672 x 941
// painting, projected from a moving eye in the rooftop's world space.
struct Layer {
  camera: vec3f, time: f32,
  lens: vec3f, fade: f32,
  box: vec4f,
  bolt: vec3f, flash: f32,
  torch: vec3f, aspect: f32,
  eye: vec3f, z: f32,
  tint: vec3f, alpha: f32,
  soft: vec2f, gain: f32, turn: f32,
  flip: f32, vote: f32, shock: f32, machine: f32,
  kind: f32, pixel: f32, focal: f32,
  hole: vec3f,
}
@group(0) @binding(0) var<uniform> u: Layer;
@group(0) @binding(1) var image: texture_2d<f32>;
@group(0) @binding(2) var linear: sampler;

fn hash(uv: vec2f) -> f32 {
  var p = fract(uv * vec2f(123.34,456.21));
  p += dot(p,p+45.32);
  return fract(p.x*p.y);
}

fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2f(1,0)), f.x),
             mix(hash(i+vec2f(0,1)), hash(i+1.), f.x), f.y);
}

struct Surface {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) world: vec3f,
  @location(2) screen: vec2f
}

fn corner(i: u32) -> vec2f {
  return vec2f(vec2u(i & 1u, i >> 1u));
}

@vertex fn quad(@builtin(vertex_index) index: u32) -> Surface {
  let c = corner(index);
  let p = mix(u.box.xy,u.box.zw,c);
  // At z zero the quad lies flat, with the box giving x and distance.
  let world = select(vec3f(p,u.z),vec3f(p.x,-.295,p.y),u.z==0.);
  let d = world.z-u.camera.z;
  let position = vec4f((world.xy-u.camera.xy)*u.lens.xy+vec2f(0,u.lens.z)*d,0,d);
  return Surface(position,vec2f(c.x,1.-c.y),world,position.xy/max(d,.001));
}

fn channel(y: f32, seed: f32) -> f32 {
  var x = 0.;
  var a = .055;
  var f = 5.;
  for (var i=0; i<5; i++) {
    x += (noise(vec2f(y*f,seed+f32(i)*7.))-.5)*a;
    a *= .56;
    f *= 2.3;
  }
  return x;
}

@fragment fn sky(s: Surface) -> @location(0) vec4f {
  let uv = s.uv;
  let high = 1.-smoothstep(.3,.72,uv.y);
  let drift = vec2f(noise(uv*vec2f(4,6)+u.time*.07),noise(uv*vec2f(4,6)+31.-u.time*.06))-.5;
  var c = textureSample(image,linear,uv+drift*.022*high).rgb;
  let glow = noise(uv*vec2f(3.2,6)+vec2f(-u.time*.09,u.time*.03))*.65 + noise(uv*vec2f(8,13)+u.time*.07)*.35;
  c *= 1.+(glow-.5)*.9*high;
  let lamp = smoothstep(.52,.85,c.r)*(1.-high);
  c *= 1.+lamp*.22*sin(u.time*1.4+uv.x*60.);
  if (u.flash>.003) {
    let x = .5+u.bolt.x;
    let dx = (uv.x-x)*3.6;
    let near = exp(-dx*dx)*(1.-smoothstep(.1,.95,uv.y));
    c += c*u.flash*2.8*(.25+near)+vec3f(.34,.07,.08)*u.flash*near*.7;
    let down = 1.-smoothstep(.73,.76,uv.y);
    let path = uv.x-x-channel(uv.y,u.bolt.y)-(uv.y-.4)*.05;
    let d = abs(path)*1.777;
    let forkAt = .16+hash(vec2f(u.bolt.y,3))*.2;
    let side = select(-1.,1.,hash(vec2f(u.bolt.y,8))>.5);
    let b = abs(path-side*(uv.y-forkAt)*.42-channel(uv.y,u.bolt.y+40.)*.8)*1.777;
    let fork = smoothstep(forkAt,forkAt+.01,uv.y)*(1.-smoothstep(forkAt+.05,forkAt+.34,uv.y));
    let lit = .0011/(d+.0006)*down+.0004/(b+.0006)*fork;
    c += vec3f(1.,.72,.66)*lit*u.flash*1.15;
  }
  return vec4f(c*u.fade,1);
}

@fragment fn ground(s: Surface) -> @location(0) vec4f {
  let w = s.world;
  // Undo the painting's perspective to pin the reflections to the floor.
  let px = vec2f(836.+w.x/w.z*u.focal,790.+.295/w.z*u.focal);
  let wave = vec2f(noise(vec2f(w.x*7.,w.z*5.-u.time*.7)),noise(w.xz*9.+u.time*.8))-.5;
  var p = px/vec2f(1672,941)+wave*vec2f(.0022,.0012)*smoothstep(790.,830.,px.y);
  p.x = 1.-abs(1.-fract(p.x*.5)*2.);
  p.y = select(p.y,1.992-p.y,p.y>.996);
  var c = textureSample(image,linear,p).rgb;
  let cell = floor(w.xz*3.2);
  let f = fract(w.xz*3.2)-.5;
  let n = hash(cell);
  let cycle = u.time*(.7+n*.6)+n*9.;
  let t = fract(cycle);
  let off = (vec2f(hash(cell+floor(cycle)),n)-.5)*.5;
  let ripple = (1.-smoothstep(0.,.035,abs(length(f-off)-t*.32)))*(1.-t)*(1.-t);
  c += (c*.9+vec3f(.05,.012,.016))*ripple*.8;
  c += c*u.flash*1.7;
  let below = (u.camera.y+.295)/max(.05,w.z-u.camera.z)*u.focal;
  let edge = smoothstep(92.,150.,below);
  c *= mix(1.,.72,smoothstep(0.,1.2,u.camera.y));
  return vec4f(c*u.fade,1)*edge;
}

@fragment fn cutout(s: Surface) -> @location(0) vec4f {
  var p = s.uv;
  if (u.flip>.5) { p.x = 1.-p.x; }
  let m = (p-.5)*2.;
  let dome = max(0.,1.-dot(m,m)*.72);
  p.x += u.turn*dome*.022*select(1.,-1.,u.flip>.5);
  let beat = max(u.shock,step(.986,hash(vec2f(floor(u.time*11.),u.eye.x+u.gain)))*.35*u.machine);
  var split = 0.;
  if (beat>.01) {
    let row = floor(p.y*38.);
    let tick = floor(u.time*13.);
    let on = step(1.-beat*.55,hash(vec2f(row,tick)));
    p.x += (hash(vec2f(row+3.,tick))-.5)*.2*on*beat;
    split = .012*beat;
  }
  var c = textureSample(image,linear,p);
  if (split>0.) {
    let shift = textureSample(image,linear,p+vec2f(split,0));
    c = vec4f(shift.r,c.gb,max(c.a,shift.a*.8));
  }
  let lum = dot(c.rgb,vec3f(.3,.59,.11));
  let red = max(0.,c.r-max(c.g,c.b));
  let cool = vec3f(c.g,c.g,c.b)+red*vec3f(.72,.86,1.)*.95+lum*vec3f(.1,.15,.2);
  var rgb = mix(c.rgb,cool,u.vote);
  let d = (s.screen-u.torch.xy)*vec2f(u.aspect,1);
  rgb *= u.gain*(1.+u.torch.z*1.25*exp(-dot(d,d)*4.5));
  rgb += rgb*u.flash*1.6;
  rgb += mix(vec3f(1,.1,.12),vec3f(.8,.92,1),u.vote)*u.shock*u.shock*c.a*.35*
         step(.6,hash(vec2f(floor(p.y*90.),floor(u.time*13.))));
  if (u.eye.z>0.) {
    let e = (p-u.eye.xy)*vec2f(.7,1);
    rgb += vec3f(1,.07,.09)*u.eye.z*(.0007/(dot(e,e)+.0009)+.0004/(abs(e.y)+.004)*exp(-e.x*e.x*420.))*c.a*.8;
  }
  let edge = smoothstep(0.,max(u.soft.x,.0001),s.uv.y)*smoothstep(0.,max(u.soft.y,.0001),1.-s.uv.y);
  return vec4f(rgb*u.tint*u.fade,c.a)*u.alpha*edge;
}

@fragment fn haze(s: Surface) -> @location(0) vec4f {
  let p = (s.uv-vec2f(.5,.62))*vec2f(1.5,1.9);
  let cloud = noise(s.uv*vec2f(5,7)+vec2f(u.time*.06,-u.time*.03))*.6+noise(s.uv*vec2f(12,15)-u.time*.05)*.4;
  let glow = exp(-dot(p,p)*3.4)*(.35+cloud*.9);
  return vec4f(vec3f(.2,.012,.028)*glow*u.fade,1);
}

@fragment fn portal(s: Surface) -> @location(0) vec4f {
  let px = s.uv*vec2f(1672,941);
  let d = px-u.hole.xy;
  let r = length(d);
  let c = textureSample(image,linear,s.uv).rgb;
  let solid = max(smoothstep(u.hole.z-3.,u.hole.z+3.,r),smoothstep(766.,771.,px.y));
  let m = smoothstep(vec2f(0),vec2f(.16,.13),s.uv)*smoothstep(vec2f(0),vec2f(.16,.13),1.-s.uv);
  let sweep = pow(.5+.5*cos(atan2(d.y,d.x)-u.time*1.7),7.);
  let lamps = max(0.,c.r-max(c.g,c.b));
  let lit = c+c*lamps*(sweep*2.4+.3*sin(u.time*2.))+vec3f(.5,.02,.05)*exp(-abs(r-u.hole.z)*.05)*(.12+.3*sweep);
  return vec4f(lit*u.fade*m.x*m.y,1)*solid;
}

struct Particle {
  @builtin(position) pos: vec4f,
  @location(0) at: vec2f,
  @location(1) power: f32,
}

fn random(n: f32) -> f32 { return fract(sin(n*127.1)*43758.5453); }

@vertex fn particles(@builtin(instance_index) id: u32, @builtin(vertex_index) index: u32) -> Particle {
  let i = f32(id)+1.;
  let c = corner(index);
  let s = vec3f(random(i),random(i+.37),random(i+.71));
  var p: vec3f;
  var tail = vec2f(0);
  if (u.kind<.5) {
    // A box of rain surrounds the eye and wraps as the camera travels.
    p.z = u.camera.z+.5+fract(s.z-u.camera.z/13.)*13.;
    let wide = (p.z-u.camera.z)*1.1+1.;
    p.x = u.camera.x+(s.x*2.-1.)*wide+.6;
    p.y = u.camera.y-1.2+fract(s.y-u.time*(8.+s.x*3.)/9.)*9.;
    tail = vec2f(.13+.03*sin(u.time),.62);
    p.x += (p.y-u.camera.y)*.21;
  } else {
    p = vec3f((s.x*2.-1.)*7.,fract(s.y+u.time*(.08+s.z*.16)/7.)*7.-3.5,u.camera.z+1.+fract(s.z-u.camera.z/16.)*16.);
    p.x += sin(u.time*.4+i)*.3;
  }
  let d = p.z-u.camera.z;
  var a = ((p.xy-u.camera.xy)*u.lens.xy)/d+vec2f(0,u.lens.z);
  var b = ((p.xy+tail*.42-u.camera.xy)*u.lens.xy)/d+vec2f(0,u.lens.z);
  let q = (a-u.torch.xy)*vec2f(u.aspect,1);
  let push = u.torch.z*exp(-dot(q,q)*11.)*.13;
  let away = normalize(q+.0001)*push/vec2f(u.aspect,1);
  a += away;
  b += away*.7;
  if (u.kind<.5) {
    let n = normalize(vec2f(-(b.y-a.y),(b.x-a.x)*u.aspect)+.00001)/vec2f(u.aspect,1);
    let pos = mix(a,b,c.y)+n*(c.x-.5)*u.pixel*mix(4.2,1.8,clamp(d/7.,0.,1.));
    return Particle(vec4f(pos,0,1),c,.3*exp(-d*.12)*(1.+u.flash*2.)*u.fade);
  }
  let size = u.pixel*(2.+9.*s.x*s.x/d*3.);
  let pos = a+(c-.5)*size*vec2f(1./u.aspect,1)*2.;
  return Particle(vec4f(pos,0,1),c,(.35+.65*sin(u.time*(.6+s.y)+i)*.5+.25)*exp(-d*.1)*u.fade);
}

@fragment fn speck(p: Particle) -> @location(0) vec4f {
  let m = p.at*2.-1.;
  let rain = (1.-m.x*m.x)*smoothstep(0.,.3,p.at.y)*(1.-p.at.y*p.at.y);
  let a = select(pow(max(0.,1.-dot(m,m)),2.),rain,u.kind<.5);
  return vec4f(mix(vec3f(1.,.82,.8),vec3f(1.,.16,.14),step(.5,u.kind))*a*max(0.,p.power),0);
}

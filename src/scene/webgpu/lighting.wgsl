// Lamp masks store normalized 16-bit distances. Interpolate comparison
// results, not distances, so near receivers keep their contact shadow.
fn shadow(address:vec2f, z:f32) -> f32 {
  let p=vec2i(floor(address-.5));
  let t=fract(address-.5);
  let reference=z*65535.;
  let test=vec4f(f32(textureLoad(uFixtures,p,0).x),f32(textureLoad(uFixtures,p+vec2i(1,0),0).x),
    f32(textureLoad(uFixtures,p+vec2i(0,1),0).x),f32(textureLoad(uFixtures,p+vec2i(1),0).x));
  let v=step(vec4f(reference),test);
  return mix(mix(v.x,v.y,t.x),mix(v.z,v.w,t.x),t.y);
}

fn house(z: f32) -> f32 {
  if(batch.high.w<.5){return batch.low.w;}
  var row: f32 = clamp((11.25-z)/3.75,0.,6.);
  let levels=array<f32,7>(.90,.85,.70,.50,.32,.28,.28);
  var i: i32 = min(5,i32(row));
  var t: f32 = row-f32(i);
  return batch.low.w*mix(levels[i],levels[i+1],t*t*(3.-2.*t));
}
const PI: f32 = 3.141592654;

fn sq(x: f32) -> f32 {
  return x*x;
}

fn sat(v: f32) -> f32 {
  return clamp(v,0.,1.);
}

fn hash(p: vec3f) -> f32 {
  var h: vec3f = fract(p*vec3f(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  return fract((h.x+h.y)*h.z);
}

fn toLinear(c: vec3f) -> vec3f {
  return c*(c*(c*.305306011+.682171111)+.012522878);
}

fn decoded(c: vec3f) -> vec3f {
  let limited=clamp(c,vec3f(0.),vec3f(.988));let squared=limited*limited;
  return squared/max(vec3f(.006),1.-squared);
}

fn surfaceNormal(wp: vec3f,slope: vec2f,Ng: vec3f,uv: vec2f) -> vec3f {
  var dx: vec3f = dpdx(wp);
  var dy: vec3f = -dpdy(wp);
  var du: vec2f = dpdx(uv);
  var dv: vec2f = -dpdy(uv);
  var a: vec3f = cross(dy,Ng);
  var b: vec3f = cross(Ng,dx);
  var T: vec3f = a*du.x+b*dv.x;
  var B: vec3f = a*du.y+b*dv.y;
  var inv: f32 = inverseSqrt(max(.0000000000001,max(dot(T,T),dot(B,B))));
  return normalize(Ng+(slope.x*T+slope.y*B)*inv);
}

fn fresnel(f0: vec3f,v: f32) -> vec3f {
  var x: f32 = 1.-sat(v);
  return f0+(1.-f0)*(x*x*x*x*x);
}
// The gate header strips in fenestration/track.ts sit 21–24 mm
// below the two clearances. Their battery circuit feeds red LEDs.
const WORK: i32 = 13;

fn exitStrip(y: f32) -> bool {
  return min(abs(y-2.616),abs(y-2.416))<.006;
}

fn gateLamp(c: i32) -> bool {
  return c==WORK||(c>=7&&c<=9);
}

fn gateColor(original: vec3f) -> vec3f {
  var normal: vec3f = mix(original,vec3f(.95,.985,1.),scene.failure.z);
  return mix(normal,vec3f(1.,.018,.009),smoothstep(.035,.68,power(22)));
}
// A shadow ray belongs to the physical lamp, not the eye-dependent
// specular point. Project into the matching hemispherical depth tile.
// Leave half a texel at each edge to keep PCF within this fixture.

fn visibility(id: i32,D: vec3f,dist: f32,h: f32,reach: f32,U: vec4f,cosine: f32) -> f32 {
  var p: vec2f;
  if(U.w<0.){p=-D.xz;}
  else
  {
    var V: vec3f = axesBank[2*id+1].xyz;
    p=-vec2f(dot(D,U.xyz),dot(D,V));
    if(cross(U.xyz,V).y< -.99999){p=-D.xz;}
  }
  var q: vec2f = vec2f(p.x+p.y,p.y-p.x)/max(.00001,abs(p.x)+abs(p.y)+h);
  var address: vec2f = vec2f(vec2i(id%24,id/24))*160.+clamp((q+1.)*80.,vec2f(.5),vec2f(159.5));
  // A slope bias covers the footprint of one depth sample on the
  // receiver. Near contact keeps the smaller physical tolerance.
  var bias: f32 = .002+dist*min(.044,.009/max(cosine,.16));
  return shadow(address,(dist-bias)/reach);
}

fn shadeLamp(id: i32,pos: vec3f,view: vec3f,normal: vec3f,reflectDir: vec3f,a2: f32,visFacing: f32,specular: vec3f,base: vec3f,facing: f32) -> vec3f {
  var P: vec4f = powerBank[2*id];
  var D: vec3f = P.xyz-pos;
  var l2: f32 = dot(D,D);
  var nd: f32 = dot(normal,D);
  if(l2>P.w*P.w||nd< -.08){return vec3f(0);}
  var a: vec4f = powerBank[2*id+1];
  var U: vec4f = axesBank[2*id];
  // The negative width marks a precisely axis-aligned, downward light.
  // In this case the two original tangent clamps act directly on x and z.
  var h: f32;
  var V: vec4f;
  var n: vec3f;
  if(U.w<0.){
    h=D.y;
    if(h<=0.){return vec3f(0);}
  }else{
    V=axesBank[2*id+1];
    n=cross(U.xyz,V.xyz);
    h=dot(-D,n);
    if(h<=0.){return vec3f(0);}
  }
  var c: i32 = i32(abs(a.w)+.5);
  var pwr: f32 = power(c);
  var isExit: bool = gateLamp(c)&&exitStrip(P.y);
  if(pwr<=0.&&!(scene.beacon.w>0.&&isExit)){return vec3f(0);}
  var dist: f32 = sqrt(l2);
  var clear: f32 = visibility(id,D,dist,h,P.w,U,nd/max(.0001,dist));
  if(clear<=0.){return vec3f(0);}
  var area: f32;
  var w2: f32;
  var delta: vec3f;
  if(U.w<0.){
    var t: f32 = h/max(.044,reflectDir.y);
    var Q: vec2f = reflectDir.xz*t-D.xz;
    delta=D;
    let offset=clamp(Q,-U.xy,U.xy); delta+=vec3f(offset.x,0.,offset.y);
    area=U.z;
    w2=sq(U.x)+sq(U.y);
  }else{
    var t: f32 = h/max(.044,-dot(reflectDir,n));
    var Q: vec3f = reflectDir*t-D;
    var xy: vec2f = clamp(vec2f(dot(Q,U.xyz),dot(Q,V.xyz)),vec2f(-U.w,-V.w),vec2f(U.w,V.w));
    delta=D+xy.x*U.xyz+xy.y*V.xyz;
    area=4.*U.w*V.w;
    w2=sq(U.w)+sq(V.w);
  }
  var falloff: f32 = 1.-smoothstep(.70*P.w,P.w,dist);
  var radiant: vec3f = a.rgb*(pwr*(select(1.,house(P.z),c==1))*falloff);
  var L: vec3f = normalize(delta);
  var NoL: f32 = max(.0001,dot(normal,L));
  var H: vec3f = normalize(view+L);
  var NoH: f32 = sat(dot(normal,H));
  var VoH: f32 = sat(dot(view,H));
  var f: f32 = NoH*NoH*(a2-1.)+1.;
  var spec: f32 = a2/(PI*f*f);
  var projected: f32 = max(.0001,area*h/(dist*l2+.0001));
  spec=spec/(1.+projected*spec*.47);
  var vis: f32 = .5/(NoL*visFacing+facing*sqrt(NoL*NoL*(1.-a2)+a2)+.0001);
  var F: vec3f = fresnel(specular,VoH);
  // Integrate the finite lamp footprint in the near field.
  var radiance: f32 = clamp(h/dist,0.,1.)*NoL/max(.075,l2+.48*w2);
  var fill: f32 = select(.012,.069,a.w<0.);
  if(isExit){
    var level: f32 = max(max(radiant.r,radiant.g),radiant.b);
    if(level>.001){radiant=gateColor(radiant/level)*level;}
    if(scene.beacon.w>0.){
      radiant+=vec3f(9.,.32,.14)*scene.beacon.w*falloff;
      fill+=.13*scene.beacon.w;
    }
  }
  return radiant*(min(vec3f(1.5),spec*vis*F*.144)+base*fill)*radiance*clear;
}

fn ambientAt(k: i32,p: vec3f,level: f32) -> vec3f {
  var axis: vec3f = p-batch.sites[k].xyz;
  var sampleAt: vec2f = axis.xz/(abs(axis.x)+abs(axis.y)+abs(axis.z)+.000001);
  if(axis.y<0.){sampleAt=(1.-abs(sampleAt.yx))*mix(vec2f(-1.),vec2f(1.),step(vec2f(0.),sampleAt));}
  var index: i32 = k+i32(batch.shape.z+.5);
  var uv: vec2f = (vec2f(vec2i(index%10,index/10))*320.+vec2f(160.)+128.*sampleAt)/fieldSize();
  var a: vec3f = textureSampleLevel(uField,trilinear,uv,max(0.,level-scene.detail.x)).rgb;
  a*=a;return a*a*8.;
}

fn offScreen(p: vec3f,R: vec3f,rough: f32) -> vec3f {
  // Parallax-corrected room extents. The search centres were placed around
  // the same physical equipment that constrains the player's path.
  var sides: vec3f = mix(batch.low.xyz,batch.high.xyz,step(vec3f(.0),R));
  var db: vec3f = (sides-clamp(p,batch.low.xyz+.01,batch.high.xyz-.01))/(R+mix(vec3f(-.00001),vec3f(.00001),step(vec3f(0.),R)));
  var r: f32 = clamp(min(min(db.x,db.y),db.z),.32,10.);
  var hit: vec3f = p+R*r;
  var a: vec2f = clamp((p.xz-batch.grid.xy)*batch.grid.zw-.5,vec2f(0.),batch.shape.xy-1.);
  var f: vec2f = fract(a);
  var s: vec2i = vec2i(a);
  var n: vec2i = vec2i(batch.shape.xy);
  var k: i32 = s.x+s.y*n.x;
  var d: i32 = select(0,1,s.x<n.x-1);
  var e: i32 = select(0,n.x,s.y<n.y-1);
  var lod: f32 = clamp(5.85+log2(max(.023,rough*rough*1.52)),.12,5.32);
  if(i32(scene.vertical.w)==1||i32(scene.failure.w)==1){return ambientAt(k+select(0,d,f.x>.5)+select(0,e,f.y>.5),hit,lod);}
  var A: vec3f = ambientAt(k,hit,lod);
  if(d>0&&f.x>0.){A=mix(A,ambientAt(k+d,hit,lod),f.x);}
  if(e>0&&f.y>0.){
    var B: vec3f = ambientAt(k+e,hit,lod);
    if(d>0&&f.x>0.){B=mix(B,ambientAt(k+d+e,hit,lod),f.x);}
    A=mix(A,B,f.y);
  }
  // Use a continuous window around each work lamp. Interpolate with
  // the room field on the desk edge, never switch at a grid boundary.
  for(var i=n.x*n.y;i<i32(batch.shape.w+.5);i++){
    var delta: vec3f = (p-batch.sites[i].xyz)*vec3f(.9,1.35,1.15);
    var weight: f32 = 1.-smoothstep(.26,1.39,dot(delta,delta));
    if(weight>.001){A=mix(A,ambientAt(i,hit,lod),.86*weight);}
  }
  return A;
}
// Address a native camera negative with the original, continuous derivatives.
// Aprons contain true neighbouring samples. Neither tile seams nor sub-images
// may inject a spurious derivative into the normal or roughness fields.

fn closeView(coordinates:vec2f,panel:bool,pigment:ptr<function,vec3f>,relief:ptr<function,vec3f>,layer:i32,faceTag:vec4f){
  if(i32(scene.failure.w)!=0){return;}
  var dx: vec2f = dpdx(coordinates);
  var dy: vec2f = dpdy(coordinates);
  var a: f32 = length(dx);
  var b: f32 = length(dy);
  var footprint: f32 = max(min(a,b),max(a,b)*.214)*scene.atlas.z;
  if(footprint>=1.2){return;}
  var base: vec2f = select(fract(coordinates),clamp(coordinates,vec2f(0.),vec2f(.999999)),panel);
  if(faceTag.y<0.){base=base.yx;dx=dx.yx;dy=dy.yx;
  }
  var spans: vec2f = vec2f(6.,4.);
  var mapped: vec2f = base*spans;
  var tile: vec2i = vec2i(mapped);
  var cell: vec2u = textureLoad(uAddress,vec2i(tile.x+tile.y*6,layer),0).rg;
  if(cell.r==0u||cell.g==0u){return;}
  const pad: vec2f = vec2f(16.);
  const core: vec2f = vec2f(640.,540.);
  const inner: vec2f = core+2.*pad;
  // The last mip is 4:1. Hand oblique, minified footprints back to the
  // continuously anisotropic full image before they can cross the gutter.
  var u: vec2f = dx*spans*core;
  var v: vec2f = dy*spans*core;
  var longAxis: f32 = max(length(u),length(v));
  var m: f32 = (1.-smoothstep(.48,1.2,footprint))*(1.-smoothstep(7.,15.,longAxis));
  m*=smoothstep(0.,1.,f32(cell.g)/255.);
  var addr: vec3f = vec3f((fract(mapped)*core+pad)/inner,f32(cell.r-1u));
  var color: vec3f = textureSampleGrad(uNative,clamped,addr.xy,i32(addr.z),u/inner,v/inner).rgb;
  var detail: vec3f = textureSampleGrad(uRelief,clamped,addr.xy,i32(addr.z),u/inner,v/inner).rgb;
  *pigment=mix(*pigment,color,m);
  *relief=mix(*relief,detail,m);
}
// A sliding drop gathers water along a narrow path and leaves small
// beads. Integrate its profile over the pixel as the camera pulls away.

fn bead(offset: vec2f,radius: vec2f,pixel: vec2f) -> vec3f {
  var width: vec2f = sqrt(radius*radius+pixel*pixel*.108);
  var p: vec2f = offset/min(width,vec2f(select(.006,.0034,radius.x<.001)));
  var a: f32 = (1.-smoothstep(.13,1.18,dot(p,p)))*radius.x*radius.y/(width.x*width.y);
  return vec3f(p*a,a);
}

fn runoff(wp: vec3f,pixel: vec2f,exposure: f32) -> vec4f {
  // Each column starts and ends inside the glazing stops. The top
  // transom, sheltered leaves and reduced-motion mode retain the scan.
  var side: bool = abs(wp.x)>21.;
  var split: f32 = select((select(3.23,3.14,wp.z<0.)),(select(3.84,2.42,wp.x<0.)),side);
  if(wp.y>=split||exposure<=.31||batch.portrait.w<.5){return vec4f(0.);}
  var pitch: f32 = select(1.9/6.,13.2/42.,side);
  var lane: vec2f = vec2f((select(wp.x+11.4,wp.z,side))/pitch,(split-wp.y)/.70);
  var id: vec2f = floor(lane);
  var face: f32 = select((select(4.,3.,wp.z<0.)),(select(2.,1.,wp.x<0.)),side);
  var seed: f32 = hash(vec3f(id,face));
  var period: f32 = 18.+seed*18.;
  var cycle: f32 = scene.eyeTime.w/period+seed*29.;
  var age: f32 = fract(cycle)*period;
  if(age>=7.42){return vec4f(0.);}
  var turn: f32 = hash(vec3f(id+seed,floor(cycle)));
  var path: vec2f = fract(lane)*vec2f(pitch,.70);
  var x: f32 = path.x-mix(.052,pitch-.052,turn);
  if(abs(x)>.015){return vec4f(0.);}
  var size: f32 = fract(turn*17.47);
  var span: f32 = 2.23+2.14*fract(turn*81.33);
  var start: f32 = .063+.191*fract(turn*42.13);
  var t: f32 = sat(age/span);
  var front: f32 = start+(.158+.208*fract(turn*7.84))*mix(t,smoothstep(0.,1.,t),.64);
  var y: f32 = path.y-start;
  x-=.00039*sin(65.*y+6.*seed)+(select(.0026,-.0008,side))*y;
  var r: f32 = .00205+.00045*size;
  var head: vec3f = bead(vec2f(x,path.y-front),vec2f(r,r*(1.+.64*t*(1.-t)*4.)),pixel);
  head*=1.-smoothstep(span,span+1.14,age);
  var behind: f32 = smoothstep(0.,.005,y)*(1.-smoothstep(front-.005,front,path.y));
  var spacing: f32 = .008+.002*fract(turn*91.);
  var trace: f32 = (fract(y/spacing+.061*sin(78.*y)+.5)-.5)*spacing;
  var residual: vec3f = bead(vec2f(x,trace),vec2f(.00051),pixel);
  var width: f32 = max(.0027,.62*pixel.x);
  var wash: f32 = (1.-smoothstep(.0006,min(.009,width),abs(x)))*(.0027/width);
  var water: vec3f = head+residual*(behind*.53*(1.-head.z));
  var weight: f32 = smoothstep(.31,.94,exposure)*smoothstep(0.,.14,age)*(1.-smoothstep(4.58,7.42,age));
  return weight*vec4f(water.xy*vec2f(.84,.47),water.z,behind*wash);
}
// The assembly's ceiling strips use the same lamp bank as direct lighting.
// Each component names the first member of a validated rectangular array.
// Negative IDs leave the ordinary cluster shader active.

fn angularStrip(d: f32,w: f32,r: f32) -> f32 {
  var q: vec2f = d+vec2f(w,-w);
  var c: vec2f = q*inverseSqrt(q*q+r*r);
  return .5*(c.x-c.y);
}

fn reflectedStrips(wp: vec3f,first: i32,R: vec3f,rough: f32,dist: f32,normal: vec3f) -> vec3f {
  if(R.y<.014){return vec3f(0.);}
  var office: bool = normal.x>.999;
  var plant: bool = normal.x< -.999;
  var lobby: bool = normal.z< -.999;
  var rows: i32 = select((select(3,4,office||plant)),2,lobby);
  // Work along each strip's long and short axes. The short axis is
  // depth on all elevations except Plant, where the strips turn 90°.
  var ray: vec3f = select(R,R.zyx,office);
  var p: vec3f = select(wp,wp.zyx,office);
  var spread: f32 = max(.0,1.-.1316525*sqrt(max(.0,1.-R.y*R.y))/R.y)/.812;
  var sigma: f32 = 2.13*rough*rough;
  var pixel: f32 = .36/max(scene.screen.xy.y,1.);
  var invZ: f32 = 1./max(.002,abs(ray.z));
  var slope: vec2f = sqrt(max(vec2f(.001),1.-ray.yx*ray.yx))*invZ;
  var result: vec3f = vec3f(0.);
  for(var j=0;j<4;j++){
    if(j>=rows){break;}
    var row: i32 = first+(select(select(j,4*j,plant),3*j,office));
    var origin: vec3f = powerBank[row*2].xyz;
    if(office){origin=origin.zyx;}
    var t: f32 = select(abs(origin.z-p.z)*invZ,(origin.y-p.y)/ray.y,plant);
    if(t<=.0){continue;}
    var hit: vec2f = p.xy+t*ray.xy;
    var k: i32 = row;
    if(office){k+=i32(clamp(floor((hit.x-.14)/4.28),0.,2.));}
    else if(plant){k+=i32(clamp(floor((hit.x-3.18)/4.42),0.,3.));}
    else if(!lobby){k+=3*i32(clamp(floor(hit.x/3.85+3.),0.,5.));}
    k*=2;
    var P: vec3f = powerBank[k].xyz;
    // Stationary area lights can store an alignment flag in the sign.
    var hw: f32 = abs(axesBank[k].w);
    var hl: f32 = axesBank[k+1].w;
    var blur: f32 = sqrt(sq(sigma*t)+sq(pixel*(t+dist)));
    var d: vec2f = hit-(select(P.xy,P.zy,office));
    var width: vec2f = slope*blur;
    var projected: f32 = hw*R.y*invZ;
    var offset: vec2f = vec2f(select(.055,0.,office||lobby),-.0324);
    if(plant){
      // For end-on strips use the horizontal emitter plane. Project the
      // angular footprint onto the short and long dimensions separately.
      d=p.xz+t*ray.xz-P.xz;
      width=blur*sqrt(vec2f(1.)+ray.xz*ray.xz/sq(ray.y));
      projected=hw;
      offset=vec2f(.055,0.)+.0182*ray.xz/ray.y;
    }
    if(abs(d.y)>projected+.0324+10.*width.y||abs(d.x)>hl+8.*width.x){continue;}
    var a: vec4f = powerBank[k+1];
    var area: f32 = spread*angularStrip(d.y,projected,width.y)/(4.*PI*hw*hl);
    var strip: f32 = area*angularStrip(d.x,hl,width.x);
    // The sheet sits above the area source. A control pod occupies the
    // final 110 mm on the two longer controlled models.
    var opal: f32 = angularStrip(d.y+offset.y,projected,width.y)*angularStrip(d.x+offset.x,hl-(select(.055,0.,office||lobby)),width.x);
    var lampTint: vec3f = a.rgb/max(max(a.r,a.g),max(a.b,.001));
    var lens: f32 = select(select(.93,1.05,plant),.64,lobby);
    var feed: i32 = i32(abs(a.w)+.5);
    result+=power(feed)*(select(1.,house(P.z),feed==1))*(a.rgb*strip+lampTint*(lens*opal));
  }
  return result;
}

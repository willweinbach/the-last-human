#version 300 es
precision highp float;
in vec3 point;
in vec3 surface;
in float visibility;
in vec4 lightAccess;
flat in int section;
uniform vec2 slip;
in vec3 rest;
in vec3 projection;
in float seam;
in vec3 wire;
flat in float variation;
flat in int material;
flat in int assembly;
uniform vec3 eye;
uniform float time;
uniform sampler2D scratches;
uniform sampler2D scuffs;
out vec4 color;

float grain(vec2 uv) {
  return fract(52.982 * fract(dot(uv, vec2(.06711056, .00583715)))) - .5;
}

// Triplanar projection keeps the microscratches locked to the moving ceramic.
float sampleWear(sampler2D surfaceMap, vec3 p, vec3 weight) {
  return dot(weight, vec3(texture(surfaceMap,p.yz).r,
                          texture(surfaceMap,p.xz).r,
                          texture(surfaceMap,p.xy).r)) - .734;
}

// Convert a height field into a surface gradient without per-vertex UV seams.
vec3 relief(vec3 n, float height) {
  vec3 dx = dFdx(point), dy = dFdy(point);
  vec3 u = cross(dy,n), v = cross(n,dx);
  float det = dot(dx,u);
  vec3 slope = u*dFdx(height) + v*dFdy(height);
  return normalize(n - sign(det)*slope/max(abs(det),1e-7));
}

// A tapered score with a chipped lip. Antialias the cut in screen space
// to keep narrow grooves legible as they turn away from the lens.
float groove(vec2 p, vec2 start, vec2 end, float width) {
  vec2 stroke = end-start;
  float t = clamp(dot(p-start,stroke)/dot(stroke,stroke),0.,1.);
  float d = length(p-start-stroke*t);
  float radius = width * sqrt(max(0.,1.-abs(t*2.-1.)));
  float perp = dot(p-start,normalize(vec2(-stroke.y,stroke.x)));
  float pixel = max(.0006,fwidth(perp)*.65);
  return (1.-smoothstep(radius-pixel,radius+pixel,d)) * min(1.,radius/pixel);
}

float abrasions(vec2 p) {
  float brow = groove(p,vec2(.075,.25),vec2(.70,.67),.005)
             + groove(p,vec2(.19,.30),vec2(.51,.53),.0028)
             + groove(p,vec2(.28,.36),vec2(.58,.55),.002);
  float cheek = groove(p,vec2(.26,-.34),vec2(.86,-.13),.006)
              + groove(p,vec2(.49,-.27),vec2(.73,-.18),.003)
              + groove(p,vec2(.52,.04),vec2(.64,-.42),.003);
  float temple = groove(p,vec2(-.74,.61),vec2(-.21,.1),.004)
               + groove(p,vec2(-.55,.38),vec2(-.32,.15),.003)
               + groove(p,vec2(-.81,-.15),vec2(-.31,-.37),.0055);
  return min(1.,brow+cheek+temple);
}

// Rectangular studio reflections. Vary the size of the softbox across
// the two axes so its highlight can trace the edge of the ceramic shell.
float softbox(vec3 reflection, vec3 direction, vec2 size) {
  vec3 axis = normalize(direction);
  vec3 right = normalize(cross(axis, vec3(0,0,1)));
  vec2 uv = vec2(dot(reflection, right), dot(reflection, cross(right,axis))) / size;
  float window = 1.-smoothstep(.6,1.16,max(abs(uv.x),abs(uv.y)));
  return max(dot(axis,reflection),0.) * (.34*window + .66*exp2(-dot(uv,uv)));
}

vec3 film(vec3 light) {
  vec3 x = max(light, vec3(0.)) * .69;
  return pow(clamp(x * (2.51*x+.03) / (x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));
}

// The earpiece is concentric with the physical transducer in Cinema/src/bodywork.py.
// Give each side a machined grip, inset socket heads and a raised copper lip.
vec3 earpiece(vec2 p) {
  float r = length(p);
  float theta = atan(p.y,p.x);
  float knurl = cos(52.*theta)*smoothstep(.216,.22,r)*(1.-smoothstep(.24,.244,r));
  float ring = smoothstep(.002,.004,abs(r-.189)) * smoothstep(.002,.004,abs(r-.116));
  float a = mod(theta+.392699,.785398)-.392699;
  vec2 bolt = r*vec2(cos(a),sin(a))-vec2(.184,0.);
  float rim = 1.-smoothstep(.014,.018,length(bolt));
  float socket = 1.-smoothstep(.006,.009,max(abs(bolt.y),dot(abs(bolt),vec2(.866,.5))));
  float score = 1.-ring*(1.-socket);
  return vec3(.005*rim-.007*score+.0015*knurl, rim, score);
}

// Two banks of louvres follow the curve of the occipital plate. A row of
// small sockets sits below the crown joint and continues around the temples.
vec3 shellHardware(vec3 p) {
  float arc = .8*abs(atan(p.x,p.y-.17));
  float row = p.z+.015+.16*arc;
  float blade = clamp(floor(row/.049+.5),-2.,2.);
  vec2 slot = vec2(max(0.,abs(arc-.355)-.133-.012*blade),row-.049*blade);
  float vent = 1.-smoothstep(.006,.015,length(slot));
  float line = p.z+.18*p.y-.15*p.x-.46;
  vec2 bolt = vec2(mod(arc,.49)-.245,line+.056);
  float socket = (1.-smoothstep(.011,.019,length(bolt)))*step(arc,1.55);
  float pin = 1.-smoothstep(.004,.01,length(bolt));
  float led = smoothstep(.12,.15,arc)*(1.-smoothstep(.23,.25,arc));
  return vec3(-.008*vent+socket*(.004-.009*pin),
              (1.-.97*vent)*(1.+socket*(1.3-2.2*pin)),led*vent*.4);
}

void main() {
  float cut = 0.;
  if (slip.y!=0.) {
    float plane = dot(rest,vec3(.105,-.055,1.))-slip.x;
    float first = abs(plane)-.066;
    float second = abs(plane+.24)-.023;
    int piece = first<0. ? 1 : second<0. ? 2 : 0;
    if (piece!=section) discard;
    cut = exp(-abs(min(first,second))*158.);
  }
  vec3 axis = pow(projection,vec3(5.));
  axis /= max(dot(axis,vec3(1.)),.0001);
  float score = sampleWear(scratches,rest*.375+vec3(.16,.29,.37),axis);
  float pitting = sampleWear(scuffs,rest*.59+vec3(.31,.74,.43),axis);
  float dust = sampleWear(scuffs,rest*1.64,axis);
  float cuts = smoothstep(.038,.13,score);
  float chips = smoothstep(.056,.156,-pitting);
  float worn = smoothstep(.67,.99,seam+2.8*pitting+.85*dust);
  float wear = clamp(cuts*.8+chips*.9+worn*.82,0.,1.);
  float depth = .0013*pitting + .0009*dust - .0011*score - .0012*wear;
  float gash = 0.;
  float detail = 1.;
  float signal = 0.;
  if (assembly==0) {
    // Lines where Ada's three shell cuts meet the underlying light guides.
    vec2 face = vec2(.72 * atan(rest.x,.17-rest.y),rest.z);
    gash = abrasions(face+.005*dust)*clamp(.8+3.6*pitting,.15,1.);
    float brow = abs(dot(rest,vec3(-.15,.18,1.))-.46);
    float jaw = abs(dot(rest,vec3(.06,-.39,1.))+.57);
    float side = abs(dot(rest,vec3(.1,1.,-.27))+.11);
    float joint = min(min(brow,jaw),side);
    signal = exp(-joint*52.)*.37 + exp(-joint*230.)*.95;
    vec3 hardware = shellHardware(rest);
    depth += hardware.x;
    detail = hardware.y;
    signal += hardware.z;
  } else if (assembly==4) {
    vec3 seat = earpiece(rest.yz-vec2(.07,-.196));
    depth += seat.x;
    detail += seat.y*1.9 - seat.z*.9;
  } else if (assembly==2) {
    float angle = atan(rest.x,rest.y-.36);
    float channel = smoothstep(.004,.008,abs(rest.z+1.236));
    float hatch = smoothstep(.36,.74,cos(60.*angle))*smoothstep(-1.219,-1.214,rest.z);
    detail = .24+.76*channel*(1.-.94*hatch);
    depth += .008*detail;
  } else if (assembly>=3) {
    // Cable-local coordinates follow every bend. Filter out the braid when
    // its individual strands become smaller than a pixel.
    float twist = wire.z*570. + variation*32.;
    float braid = dot(wire.xy,vec2(cos(twist),sin(twist)));
    detail = .69+.63*variation+.21*braid*(1.-smoothstep(1.,3.,fwidth(twist)));
    depth *= .4;
  }

  vec3 n = relief(normalize(surface),depth);
  vec3 v = normalize(eye - point);
  vec3 r = reflect(-v, n);
  float edge = pow(1.-clamp(dot(n,v),0.,1.),3.);
  float ao = pow(clamp(visibility,0.,1.),1.75);
  vec3 silver = vec3(.68,.83,1.);
  vec3 scarlet = vec3(1.,.007,.015);
  float pulse = .94 + .06*cos(time*2.25);

  // Light access is ray traced on the assembled mesh in the same order as
  // these four emitters. Keep indirect reflections in the occluded areas.
  vec3 key = vec3(-2.4,-3.,2.6) - point;
  vec3 rim = vec3(2.35,1.25,1.45) - point;
  vec3 strip = vec3(-2.3,1.5,1.7) - point;
  vec3 red = vec3(1.45,.8,-1.85) - point;
  vec4 weight = max(vec4(dot(n,normalize(key)),dot(n,normalize(rim)),
                         dot(n,normalize(strip)),dot(n,normalize(red))),0.)*lightAccess;
  bool copper = material==5;
  bool shell = material==0;
  vec3 tint = copper ? vec3(1.,.42,.15) : silver;
  vec3 base = shell ? vec3(.043,.052,.078) : material==1 ? vec3(.004,.005,.009) :
              material==2 ? vec3(.06,.068,.08) : copper ? vec3(.27,.079,.023) : vec3(.014,.015,.022);
  base *= clamp(1.+pitting*1.95+dust*1.2-wear*.73,.08,1.42);
  float gloss = shell ? .37 : material==1 ? .04 : material==2 ? .79 : copper ? .98 : .18;
  float blur = clamp((shell ? .97 : .78)+1.8*pitting-wear*.32,.42,1.42);
  float coat = mix(gloss,.82,wear) + edge*.82;

  // A broad key shapes the face. Tall, much narrower reflections pick out
  // the curvature of the lacquer, copper rings and individual conductors.
  vec3 diffuse = silver*(.032*ao+weight.x*2.8+weight.y*.57+weight.z*.72)
               + scarlet*weight.w*1.7;
  vec3 specular = tint * (
       softbox(r,key,vec2(.41,.47)*blur)*lightAccess.x*1.32
     + softbox(r,rim,vec2(.14,.68)*blur)*lightAccess.y*4.9
     + softbox(r,strip,vec2(.095,.56)*blur)*lightAccess.z*4.4);
  specular += scarlet*softbox(r,red,vec2(.58,.16)*blur)*lightAccess.w*4.1;
  vec3 window = vec3(1.75,-3.2,.48) - point;
  specular += tint*ao*(softbox(r,window,vec2(.085,.51)*blur)*.5
               + softbox(r,window,vec2(.4,.61))*.073);
  specular += scarlet*ao*softbox(r,vec3(-1.25,-1.1,-2.2)-point,vec2(.48,.05)*blur)*1.29;
  float shade = mix(.14,1.,smoothstep(-2.32,-1.04,point.z));
  vec3 light = (base*diffuse+coat*specular)*mix(.37,1.,ao)*shade*detail;
  light += edge*ao*mix(scarlet*.102,tint*.15,smoothstep(-.75,.5,n.z));
  light += wear*tint*(.02+.21*weight.x+.12*weight.y)*ao*shade;
  light += silver*(.068+.41*weight.x+.1*weight.y)*gash*ao;
  float collar = assembly<=3 ? exp(-abs(rest.z+1.425)*29.) : 0.;
  light += scarlet*pulse*(.1*collar+signal*1.14)*mix(.24,1.,ao);
  if (material==3) {
    float flow = pow(.5+.5*cos(wire.z*27.-time*1.6+variation*6.28),6.);
    light = vec3(4.7,.058,.054)*pulse*(assembly>=5 ? .22+.78*flow : 1.);
    if (assembly==4) light *= 1.+3.*exp(-length(rest.yz-vec2(.07,-.196))*34.);
    light *= shade;
  }
  // The displaced material briefly drops samples and glows at its exposed
  // edges. These lines follow the shell as the camera travels behind it.
  if (slip.y!=0.) {
    float scan = .5+.5*cos(rest.z*328.);
    float flicker = grain(floor(rest.xz*380.)+floor(time*48.))+.5;
    if (section!=0 && flicker < .29*scan) discard;
    vec3 emission = section==2 ? scarlet : vec3(.08,.68,1.);
    float trace = section==0 ? 0. : (.011+.04*scan+.55*edge);
    light += emission*abs(slip.y)*(trace+.81*cut*flicker);
  }
  float fade = smoothstep(-3.4,-1.8,point.z);
  color = vec4((film(light) + grain(gl_FragCoord.xy)*.016)*fade, 1.);
}

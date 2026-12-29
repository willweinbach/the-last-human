const head = `#version 300 es
precision highp float;
uniform vec3 camera, lens;
uniform float time, fade, flash;
`
const noise = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`

// A z of zero lays the quad on the ground: box holds x and distance.
export const quad = head + `
uniform vec4 box;
uniform float z;
out vec2 uv;
out vec3 world;
out vec2 screen;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 p=mix(box.xy,box.zw,c);
  uv=vec2(c.x,1.-c.y);
  world=z==0.?vec3(p.x,-.295,p.y):vec3(p,z);
  float d=world.z-camera.z;
  gl_Position=vec4((world.xy-camera.xy)*lens.xy+vec2(0,lens.z)*d,0,d);
  screen=gl_Position.xy/max(d,.001);
}`

export const sky = head + noise + `
uniform sampler2D image;
uniform vec3 bolt;
in vec2 uv;
out vec4 color;
float channel(float y,float seed){
  float x=0.,a=.055,f=5.;
  for(int i=0;i<5;i++){x+=(noise(vec2(y*f,seed+float(i)*7.))-.5)*a;a*=.56;f*=2.3;}
  return x;
}
void main(){
  float high=smoothstep(.72,.3,uv.y);
  vec2 drift=vec2(noise(uv*vec2(4,6)+time*.07),noise(uv*vec2(4,6)+31.-time*.06))-.5;
  vec3 c=texture(image,uv+drift*.022*high).rgb;
  float glow=noise(uv*vec2(3.2,6)+vec2(-time*.09,time*.03))*.65+noise(uv*vec2(8,13)+time*.07)*.35;
  c*=1.+(glow-.5)*.9*high;
  // City lights breathe behind the rain.
  float lamp=smoothstep(.52,.85,c.r)*(1.-high);
  c*=1.+lamp*.22*sin(time*1.4+uv.x*60.);
  if(flash>.003){
    float x=.5+bolt.x,foot=.76;
    float near=exp(-pow((uv.x-x)*3.6,2.))*smoothstep(.95,.1,uv.y);
    c+=c*flash*2.8*(.25+near)+vec3(.34,.07,.08)*flash*near*.7;
    float down=smoothstep(foot,foot-.03,uv.y);
    float d=abs(uv.x-x-channel(uv.y,bolt.y)-(uv.y-.4)*.05)*1.777;
    float from=.16+hash(vec2(bolt.y,3))*.2,side=hash(vec2(bolt.y,8))>.5?1.:-1.;
    float b=abs(uv.x-x-channel(uv.y,bolt.y)-(uv.y-.4)*.05-side*(uv.y-from)*.42-channel(uv.y,bolt.y+40.)*.8)*1.777;
    float fork=smoothstep(from,from+.01,uv.y)*smoothstep(from+.34,from+.05,uv.y);
    float lit=.0011/(d+.0006)*down+.0004/(b+.0006)*fork;
    c+=vec3(1.,.72,.66)*lit*flash*1.15;
  }
  color=vec4(c*fade,1);
}`

export const ground = head + noise + `
uniform sampler2D image;
uniform float focal;
in vec3 world;
out vec4 color;
void main(){
  // Undo the painting's perspective to pin its floor to the ground plane.
  vec2 px=vec2(836.+world.x/world.z*focal,790.+.295/world.z*focal);
  vec2 wave=vec2(noise(vec2(world.x*7.,world.z*5.-time*.7)),noise(world.xz*9.+time*.8))-.5;
  vec2 p=px/vec2(1672,941)+wave*vec2(.0022,.0012)*smoothstep(790.,830.,px.y);
  p.x=1.-abs(1.-mod(p.x,2.));
  p.y=p.y>.996?1.992-p.y:p.y;
  vec3 c=texture(image,p).rgb;
  // Rings where the rain lands.
  vec2 cell=floor(world.xz*3.2),f=fract(world.xz*3.2)-.5;
  float n=hash(cell),t=fract(time*(.7+n*.6)+n*9.);
  vec2 off=(vec2(hash(cell+floor(time*(.7+n*.6)+n*9.)),n)-.5)*.5;
  float r=length(f-off);
  float ripple=smoothstep(.035,.0,abs(r-t*.32))*(1.-t)*(1.-t);
  c+=(c*.9+vec3(.05,.012,.016))*ripple*.8;
  c+=c*flash*1.7;
  // Beyond the first few meters the painted floor is already right. Join
  // it at a fixed height on screen, which starts exactly where they agree.
  float below=(camera.y+.295)/max(.05,world.z-camera.z)*focal;
  float edge=smoothstep(92.,150.,below);
  c*=mix(1.,.72,smoothstep(0.,1.2,camera.y));
  color=vec4(c*fade,1)*edge;
}`

export const cutout = head + noise + `
uniform sampler2D image;
uniform vec3 eye, torch;
uniform float alpha, turn, vote, shock, gain, flip, aspect, machine;
uniform vec2 soft;
uniform vec3 tint;
in vec2 uv;
in vec2 screen;
out vec4 color;
void main(){
  vec2 p=uv;
  if(flip>.5)p.x=1.-p.x;
  // Bulge the middle of the picture toward the viewer to suggest a turning head.
  vec2 m=(p-.5)*2.;
  float dome=max(0.,1.-dot(m,m)*.72);
  p.x+=turn*dome*.022*(flip>.5?-1.:1.);
  float beat=max(shock,step(.986,hash(vec2(floor(time*11.),eye.x+gain)))*.35*machine);
  float split=0.;
  if(beat>.01){
    float row=floor(p.y*38.),tick=floor(time*13.);
    float on=step(1.-beat*.55,hash(vec2(row,tick)));
    p.x+=(hash(vec2(row+3.,tick))-.5)*.2*on*beat;
    split=.012*beat;
  }
  vec4 c=texture(image,p);
  if(split>0.){vec4 l=texture(image,p+vec2(split,0));c=vec4(l.r,c.gb,max(c.a,l.a*.8));}
  float lum=dot(c.rgb,vec3(.3,.59,.11));
  // A changed mind trades the red light for a cool white one.
  float red=max(0.,c.r-max(c.g,c.b));
  vec3 cool=vec3(c.g,c.g,c.b)+red*vec3(.72,.86,1.)*.95+lum*vec3(.1,.15,.2);
  c.rgb=mix(c.rgb,cool,vote);
  vec2 d=(screen-torch.xy)*vec2(aspect,1);
  c.rgb*=gain*(1.+torch.z*1.25*exp(-dot(d,d)*4.5));
  c.rgb+=c.rgb*flash*1.6;
  c.rgb+=mix(vec3(1,.1,.12),vec3(.8,.92,1),vote)*shock*shock*c.a*.35*step(.6,hash(vec2(floor(p.y*90.),floor(time*13.))));
  if(eye.z>0.){
    vec2 e=(p-eye.xy)*vec2(.7,1);
    c.rgb+=vec3(1,.07,.09)*eye.z*(.0007/(dot(e,e)+.0009)+.0004/(abs(e.y)+.004)*exp(-e.x*e.x*420.))*c.a*.8;
  }
  // The art is cropped. Let those edges sink into the dark.
  float edge=smoothstep(0.,max(soft.x,.0001),uv.y)*smoothstep(0.,max(soft.y,.0001),1.-uv.y);
  color=vec4(c.rgb*tint*fade,c.a)*alpha*edge;
}`

export const haze = head + noise + `
in vec2 uv;
out vec4 color;
void main(){
  vec2 p=(uv-vec2(.5,.62))*vec2(1.5,1.9);
  float cloud=noise(uv*vec2(5,7)+vec2(time*.06,-time*.03))*.6+noise(uv*vec2(12,15)-time*.05)*.4;
  float glow=exp(-dot(p,p)*3.4)*(.35+cloud*.9);
  color=vec4(vec3(.2,.012,.028)*glow*fade,1);
}`

export const portal = head + `
uniform sampler2D image;
uniform vec3 hole;
in vec2 uv;
out vec4 color;
void main(){
  vec2 px=uv*vec2(1672,941);
  vec2 d=px-hole.xy;
  float r=length(d),a=atan(d.y,d.x);
  vec3 c=texture(image,uv).rgb;
  float solid=max(smoothstep(hole.z-3.,hole.z+3.,r),smoothstep(766.,771.,px.y));
  vec2 m=smoothstep(vec2(0),vec2(.16,.13),uv)*smoothstep(vec2(0),vec2(.16,.13),1.-uv);
  // A pulse runs around the lamps and washes across the floor.
  float sweep=pow(.5+.5*cos(a*1.-time*1.7),7.);
  float lamps=max(0.,c.r-max(c.g,c.b));
  c+=c*lamps*(sweep*2.4+.3*sin(time*2.));
  c+=vec3(.5,.02,.05)*exp(-abs(r-hole.z)*.05)*(.12+.3*sweep);
  color=vec4(c*fade*m.x*m.y,1)*solid;
}`

export const particles = head + `
uniform float kind, aspect, pixel;
uniform vec3 torch;
out vec2 at;
out float power;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  float i=float(gl_InstanceID)+1.;
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  at=c;
  vec3 s=vec3(h(i),h(i+.37),h(i+.71)),p,tail;
  if(kind<.5){
    // A box of rain surrounds the camera and wraps as it travels.
    p.z=camera.z+.5+mod(s.z*13.-camera.z,13.);
    float wide=(p.z-camera.z)*1.1+1.;
    p.x=camera.x+(s.x*2.-1.)*wide+.6;
    p.y=camera.y-1.2+mod(s.y*9.-time*(8.+s.x*3.),9.);
    tail=vec3(.13+.03*sin(time),.62,0);
    p.x-=(p.y-camera.y)*-.21;
  }else{
    p=vec3((s.x*2.-1.)*7.,mod(s.y*7.+time*(.08+s.z*.16),7.)-3.5,camera.z+1.+mod(s.z*16.-camera.z,16.));
    p.x+=sin(time*.4+i)*.3;
    tail=vec3(0);
  }
  float d=p.z-camera.z;
  vec2 a=((p.xy-camera.xy)*lens.xy)/d+vec2(0,lens.z);
  vec2 b=((p.xy+tail.xy*.42-camera.xy)*lens.xy)/d+vec2(0,lens.z);
  vec2 q=(a-torch.xy)*vec2(aspect,1);
  float push=torch.z*exp(-dot(q,q)*11.)*.13;
  vec2 away=normalize(q+.0001)*push/vec2(aspect,1);
  a+=away;b+=away*.7;
  if(kind<.5){
    vec2 n=normalize(vec2(-(b.y-a.y),(b.x-a.x)*aspect)+.00001)/vec2(aspect,1);
    gl_Position=vec4(mix(a,b,c.y)+n*(c.x-.5)*pixel*mix(4.2,1.8,clamp(d/7.,0.,1.)),0,1);
    power=.3*exp(-d*.12)*(1.+flash*2.);
  }else{
    float size=pixel*(2.+9.*s.x*s.x/d*3.);
    gl_Position=vec4(a+(c-.5)*size*vec2(1./aspect,1)*2.,0,1);
    power=(.35+.65*sin(time*(.6+s.y)+i)*.5+.25)*exp(-d*.1);
  }
  power*=fade;
}`

export const speck = `#version 300 es
precision highp float;
uniform float kind;
in vec2 at;
in float power;
out vec4 color;
void main(){
  vec2 m=at*2.-1.;
  float a=kind<.5?(1.-m.x*m.x)*smoothstep(0.,.3,at.y)*(1.-at.y*at.y):pow(max(0.,1.-dot(m,m)),2.);
  color=vec4(mix(vec3(1.,.82,.8),vec3(1.,.16,.14),step(.5,kind))*a*max(0.,power),0);
}`

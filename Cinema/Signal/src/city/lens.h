// Ray-cast boxes, round hardware and emitting surfaces in a common world.
// Metres. Street level is y=0. A positive z points uptown.
#pragma once
#include <cmath>
#include <algorithm>
#include <thread>
#include <vector>
#include <array>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <string>
#include <chrono>
#include <png.h>
using namespace std;
using V=float __attribute__((ext_vector_type(3)));
using U=uint32_t;
const V X={1,0,0},Y={0,1,0},Z={0,0,1};
const float pi=M_PI;
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return a.yzx*b.zxy-a.zxy*b.yzx;}
float len(V a){return sqrtf(dot(a,a));}
V norm(V a){return a/sqrtf(max(1e-14f,dot(a,a)));}
V reflect(V a,V n){return a-2*dot(a,n)*n;}
float sat(float x){return min(1.f,max(0.f,x));}
V low(V x,V y){return __builtin_elementwise_min(x,y);}
V high(V x,V y){return __builtin_elementwise_max(x,y);}
V av(V x){return __builtin_elementwise_abs(x);}
float mx(V a){return max(a.x,max(a.y,a.z));}
float mn(V a){return min(a.x,min(a.y,a.z));}
float sq(float f){return f*f;}
float cube(float f){return f*f*f;}
float fifth(float f){return sq(sq(f))*f;}
float fract(float x){return x-floorf(x);}
float smooth(float a,float b,float x){float f=sat((x-a)/(b-a));return f*f*(3-2*f);}
float mix(float a,float b,float v){return a+(b-a)*v;}
V mix(V a,V b,float v){return a+(b-a)*v;}
U hashOf(U n){n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;return n;}
U grid(int x,int y){return U(x)*34222223u+U(y)*89395153u;}
float randAt(U n){return float(hashOf(n)>>8)*0x1p-24f;}
struct Dice{
 U seed;
 Dice(U n=0):seed(n){}
 float f(float a=0,float b=1){return mix(a,b,randAt(++seed));}
 int i(int n){return int(f()*n);}
 bool chance(float p){return f()<p;}
};
float noise(float x,float y){
 int i=floorf(x),j=floorf(y);float a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
 return mix(mix(randAt(grid(i,j)),randAt(grid(i+1,j)),a),mix(randAt(grid(i,j+1)),randAt(grid(i+1,j+1)),a),b);
}
float fbm(float x,float y){return .53f*noise(x,y)+.26f*noise(2.32f*y,-2.32f*x)+.14f*noise(4.63f*x,4.63f*y)+.07f*noise(9.4f*y,9.4f*x);}
constexpr V slate={.054f,.072f,.091f},ceramic={.43f,.48f,.50f},antique={.27f,.28f,.29f},metal={.23f,.255f,.27f},night={.021f,.024f,.028f},black={.005f,.006f,.007f};
constexpr V gold={1,.46f,.16f},tungsten={1,.62f,.31f},warm={1,.76f,.49f},led={.58f,.88f,1},blue={.27f,.56f,.94f},red={1,.016f,.004f},emerald={.08f,1,.43f};
enum Kind{SOLID,EMIT,HOUSE,PAVEMENT,WET,VENT,ALLOY,LENS,COAT,GLASS,WALL,LENSWET,LANE,DECK,SHADE,RUBBER,ROOM,WASH,SLATS,READOUT,RAINGLASS,NEON,IDPLATE,CAUTION};
enum Form{BLOCK,TUBE,SLAB,BALL};
struct Mat{
 V base;
 Kind kind;
 float bevel;
 U code;
 Mat(V albedo=metal,Kind k=SOLID,float b=-1,U seed=0):base(albedo),kind(k),bevel(b),code(seed){}
};
struct Ray{
 V o,d,inv;
 Ray(V p,V u):o(p),d(u),inv(1.f/(u+V(1.e-18f))){}
};
struct Box{
 V lo=V(1e9f),hi=V(-1e9f);
 void add(V p,V q){lo=low(lo,p);hi=high(hi,q);}
 V mid()const{return (hi+lo)*.5f;}
 float hit(const Ray&r,float far) const{
  V a=(lo-r.o)*r.inv,b=(hi-r.o)*r.inv;float near=mx(low(a,b)),back=mn(high(a,b));
  return back>=max(near,1.e-4f)&&near<far?near:1.e10f;
 }
};
struct Contact {float t=1.e9f;int obj=-1;V n=Y;};
struct Piece{
 V p,h;
 V side=X,up=Y,front=Z;
 Mat mat;
 Form form=BLOCK;
 Box bounds()const{
  V a=h;
  if(form==SLAB)a=av(side)*h.x+av(up)*h.y+av(front)*h.z;
  if(form==TUBE)a=av(up)*h.y+h.x;
  return Box{p-a,p+a};
 }
 V inverse(V v)const{return {dot(side,v),dot(up,v),dot(front,v)};}
 V direct(V v)const{return side*v.x+up*v.y+front*v.z;}
 float intersect(const Ray&r,float far)const{
  V o=r.o-p,d=r.d;
  constexpr float epsilon=1.e-4f;
  if(form==BLOCK||form==SLAB){
   V inv=r.inv;
   if(form==SLAB){o=inverse(o);inv=1.f/(inverse(d)+V(1.e-18f));}
   V a=(-h-o)*inv,b=(h-o)*inv;
   float enter=mx(low(a,b)),exit=mn(high(a,b));
   return enter<exit+1.e-6f&&enter>epsilon?enter:far;
  }
  if(form==BALL){
   float b=dot(o,d),det=b*b+h.x*h.x-dot(o,o);
   if(det<=0)return far;
   float t=-b-sqrtf(det);return t>=epsilon?t:far;
  }
  float u=dot(d,up),v=dot(o,up),a=1-u*u,b=dot(o,d)-u*v,c=dot(o,o)-v*v-h.x*h.x;
  float det=b*b-a*c;
  if(det<0)return far;
  float q=sqrtf(det),e=(-b-q)/(a+1.e-12f),l=(-b+q)/(a+1.e-12f);
  float ka=(-h.y-v)/(u+1.e-14f),kb=(h.y-v)/(u+1.e-14f);
  float x=max(e,min(ka,kb));
  return x>epsilon&&x<min(l,max(ka,kb))?x:far;
 }
 V normal(V point)const{
  V a=point-p;
  if(form==TUBE){float g=dot(a,up);if(h.y-abs(g)<max(.000025f,abs(g)*.00002f))return g>0?up:-up;return norm(a-g*up);}
  if(form==BALL)return norm(a);
  if(form==SLAB)a=inverse(a);
  V edge=av(a)-h;
  float radius=mat.bevel<0?min(.012f,.24f*mn(h)):mat.bevel;
  V n;
  if(radius>0&&mn(h)>.0001f){
    V delta=high((edge-mx(edge))+radius,V(0.f));
    n=norm((a<0)?-delta:delta);
  }else{
   int axis=edge.x>edge.y?0:1;if(edge.z>edge[axis])axis=2;
   n=V(0.f);n[axis]=a[axis]>0?1.f:-1.f;
  }
  return form==SLAB?direct(n):n;
 }
};
struct Node{Box b;int first,end,axis,left,right;};
struct Light {V p,rgb;float size,range;};
struct Traffic {V p;float sign;};
struct Tracer{
 vector<Piece> shape;
 vector<Node> tree;
 vector<Light> lights;
 vector<Traffic> cars;
 void box(V center,V size,Mat m){shape.push_back({center,size*.5f,X,Y,Z,m,BLOCK});}
 void spin(V center,V size,V right,V up,Mat m){shape.push_back({center,size*.5f,right,up,cross(right,up),m,SLAB});}
 void tube(V a,V b,float r,Mat m){V v=b-a;shape.push_back({(a+b)*.5f,{r,len(v)*.5f,r},X,norm(v),Z,m,TUBE});}
 void ball(V p,float r,Mat m){shape.push_back({p,V(r),X,Y,Z,m,BALL});}
 void light(V p,V color,float r,float dist){lights.push_back({p,color,r,dist});}
 void lamp(V p,V size,V color){box(p,size,Mat(color,EMIT));}
 int build(int from,int end){
  Box b,centers;
  for(int i=from;i<end;i++){Box a=shape[i].bounds();b.add(a.lo,a.hi);centers.add(shape[i].p,shape[i].p);}
  int j=tree.size();tree.push_back({b,from,end,0,-1,-1});
  if(end-from<=4)return j;
  V d=centers.hi-centers.lo;
  int axis=d.x>d.y?0:1;if(d.z>d[axis])axis=2;
  float c=centers.mid()[axis];
  int m=partition(shape.begin()+from,shape.begin()+end,[=](const Piece&p){return p.p[axis]<c;})-shape.begin();
  if(m==end||m==from)m=(end+from)/2;
  int left=build(from,m),right=build(m,end);
  tree[j].axis=axis;tree[j].left=left;tree[j].right=right;return j;
 }
 void prepare(){tree.reserve(shape.size());build(0,shape.size());}
 Contact trace(const Ray&r,float far=1.e9f,bool any=false)const{
  int todo[96];int n=0;todo[n++]=0;
  Contact c;c.t=far;
  while(n){
   const Node& node=tree[todo[--n]];
   if(node.b.hit(r,c.t)>c.t)continue;
   if(node.left>=0){bool low=r.d[node.axis]>0;todo[n++]=low?node.right:node.left;todo[n++]=low?node.left:node.right;continue;}
   for(int i=node.first;i<node.end;i++){
    float t=shape[i].intersect(r,c.t);
    if(t<c.t){c={t,i,Y};if(any)return c;}
   }
  }
  if(c.obj>=0)c.n=shape[c.obj].normal(r.o+r.d*c.t);
  return c;
 }
};
struct Camera{
 V o,d,rt,up;
 float focal,fw,fh,fStop=0,focus=80;
 int w,h;
 Camera(V pos,V at,int W,int H,float mm):o(pos),d(norm(at-pos)),w(W),h(H){
  rt=norm(cross(Y,d));up=cross(d,rt);focal=mm;fw=36.f/mm;fh=fw*h/w;
 }
 Ray ray(float x,float y,float a=0,float b=0)const{
  V offset=fStop*(rt*a+up*b);
  return Ray(o+offset,norm(d+rt*((x/w-.5f)*fw)+up*((.5f-y/h)*fh)-offset/focus));
 }
 V project(V p)const{
  V delta=p-o;float z=dot(d,delta),r=w/fw/z;
  return {w*.5f+dot(rt,delta)*r,h*.5f-dot(up,delta)*r,z};
 }
};
struct Time{
 string shot;
 int frame;
 float q,t;
 Time(string name,int n):shot(name),frame(n){
  q=(n-1.f)/(shot=="tower"?107.f:shot=="skyline"?91.f:71.f);
  t=(n-1)/24.f;
 }
};

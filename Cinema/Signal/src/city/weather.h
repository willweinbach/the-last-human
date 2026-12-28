#pragma once
// Optical depth of field from a per-pixel circle of confusion. The aperture
// is integrated on a downsample pyramid to keep a distant point source round
// without requiring several hundred rays through each photosite.
void defocus(Frame&img,const vector<float>&depth,const Camera&cam){
 const int w=cam.w,h=cam.h;
 const int levels=5;
 array<Frame,levels> images;
 images[0]=img;
 for(int i=1;i<levels;i++){
  int width=w>>i,height=h>>i,prev=w>>(i-1);
  images[i].resize(width*height);
  rows(height,[&](int y){
   for(int x=0;x<width;x++){
    int n=2*x+2*y*prev;
    images[i][y*width+x]=(images[i-1][n]+images[i-1][n+1]+images[i-1][n+prev]+images[i-1][n+1+prev])*.25f;
   }
  });
 }
 constexpr int taps=32;
 array<V,taps> aperture;
 for(int k=0;k<taps;k++){
  float r=sqrtf((k+.41f)/taps),a=k*2.399963f;
  aperture[k]=V{cosf(a)*r,sinf(a)*r,0};
 }
 rows(h,[&](int y){
  for(int x=0;x<w;x++){
   int i=y*w+x;float focus=cam.focus;
   float depthHere=depth[i];
   float radius=w*cam.fStop/cam.fw*abs(1.f/max(.12f,depthHere)-1.f/focus);
   if(radius<.46f)continue;
   int mip=radius>39.f?4:radius>18.f?3:radius>8.f?2:radius>4.f?1:0;
   int width=w>>mip,height=h>>mip;
   float inv=1.f/(1<<mip);
   V c=V(0.f);float count=0;
   int steps=radius<1.6f?10:taps;
   if(steps<taps)radius*=1.77f;
   for(int j=0;j<steps;j++){
    float u=x+aperture[j].x*radius,v=y+aperture[j].y*radius;
    int k=clamp(int(v+.5f),0,h-1)*w+clamp(int(u+.5f),0,w-1);
    if(depth[k]<depthHere*.82f&&depth[k]<focus*1.35f)continue;
    float s=clamp((u+.5f)*inv-.5f,0.f,width-1.001f),t=clamp((v+.5f)*inv-.5f,0.f,height-1.001f);
    int sx=int(s),ty=int(t);
    const V *a=images[mip].data()+sx+ty*width;
    c+=mix(mix(a[0],a[1],s-sx),mix(a[width],a[width+1],s-sx),t-ty);
    count++;
   }
   if(count>0)img[i]=mix(img[i],c/count,smooth(.43f,1.42f,radius));
  }
 });
}
// Rain travels along a fixed wind vector. Project the position at shutter
// open and close with the corresponding camera poses, then depth-test every
// fragment. Drops near the lens smear while distant ones read as a mist.
void rain(Frame&img,const vector<float>&depth,const Exposure&ex){
 int w=ex.eye.w,h=ex.eye.h;
 const Camera &cam=ex.eye;
 float t=ex.scene.time.t;
 City before(Time(ex.scene.time.shot,ex.scene.time.frame-1));
 Camera early=before.movement(w,h);
 V origin=ex.tower?ex.scene.roof+V{3,4,3}:ex.clinic?V{0,20,26}:V{-20,90,-98};
 V extent=ex.tower?V{20,12,23}:ex.clinic?V{63,37,54}:V{148,127,178};
 int count=ex.tower?11400:ex.clinic?23000:34000;
 float wind=ex.tower?2.41f:ex.clinic?2.02f:2.42f;
 for(int i=0;i<count;i++){
  Dice dice(i*592791u+4793);
  V direction={wind+dice.f(-.29f,.36f),-dice.f(5.96f,8.6f),dice.f(-.12f,.44f)};
  V p=origin+extent*V{fract(dice.f()+t*direction.x/extent.x)-.5f,fract(dice.f()+t*direction.y/extent.y)-.5f,fract(dice.f()+t*direction.z/extent.z)-.5f};
  V to=cam.project(p),from=early.project(p-direction/24.f);
  if(to.z<.86f||from.z<.71f||to.x<-.1f*w||to.y<-.21f*h||to.x>1.1f*w||to.y>1.23f*h)continue;
  from=mix(to,from,.41f);
  V delta=from-to;float length=sqrtf(sq(delta.x)+sq(delta.y));
  if(length<.66f)continue;
  float radius=clamp(.00043f*w/cam.fw/to.z,.21f,.88f);
  float exposure=dice.f(.084f,.39f)*radius;
  if(ex.tower)exposure*=.69f;
  if(ex.clinic)exposure*=1.32f;
  V tint=mix(led,warm,dice.f(.04f,.45f))*exposure;
  if(ex.clinic&&p.y<19&&p.z>20)tint=mix(tint,red*exposure*1.54f,.61f);
  int steps=max(1,(int)ceilf(length));
  for(int j=0;j<=steps;j++){
   float q=j/float(steps);
   float x=to.x+delta.x*q,y=to.y+delta.y*q;
   if(x<1||x>=w-1||y<1||y>=h-1)continue;
   int ix=int(x),iy=int(y),k=ix+iy*w;
   if(depth[k]<to.z)continue;
   V v=tint*(sq(1-sq(2*q-1))*.61f+.15f);
   float dx=x-ix,dy=y-iy;
   img[k]+=v*(1-dx)*(1-dy);
   img[k+1]+=v*dx*(1-dy);
   img[k+w]+=v*(1-dx)*dy;
   img[k+w+1]+=v*dx*dy;
  }
 }
}

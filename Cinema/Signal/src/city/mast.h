#pragma once
#include "city.h"
void City::mast(V p,float size,int id){
 auto b=[&](V c,V d,Mat m){box(p+c*size,d*size,m);};
 auto c=[&](V a,V e,float r,Mat m){tube(p+a*size,p+e*size,r*size,m);};
 auto s=[&](V a,float r,Mat m){ball(p+a*size,r*size,m);};
 auto point=[&](V a,V power,float radius,float range){light(p+a*size,power*size*size,radius*size,range*size);};
 Mat alu(metal,ALLOY,.004f),steel(antique*.36f,ALLOY,.002f),white(ceramic,COAT,.028f),shroud(night,RUBBER,.001f);
 float pulse=.24f+.76f*sq(sq(.5f+.5f*sinf(time.t*5.5f+id*.21f)));
 float cut=id==0?.288f:id==1?.639f:.868f,remain=1.f-smooth(cut-.018f,cut+.013f,time.q);
 float power=pulse*remain;
 V beacon=red*power;
 // Anchors and conduits fixed to a triangular frame.
 b(V{0,.12f,0},V{1.36f,.26f,1.36f},Mat(antique,WALL));
 for(int i=0;i<3;i++){
  float th=i*(2*pi/3.f);V d={sinf(th)*.38f,0,cosf(th)*.38f};
  V next={sinf(th+2*pi/3)*.38f,0,cosf(th+2*pi/3)*.38f};
  c(d,d+Y*4.9f,.051f,alu);
  for(int j=0;j<6;j++){
   c(d+Y*(j*.75f+.235f),next+Y*(j*.75f+.235f),.028f,alu);
   c(d+Y*(j*.75f+.235f),next+Y*(j*.75f+.973f),.019f,steel);
   c(d+Y*(j*.75f+.97f),next+Y*(j*.75f+.235f),.015f,steel);
  }
  b(d+Y*.33f,V{.27f,.085f,.27f},alu);
  for(int j:{-1,1})c(d+Y*.3f+X*(j*.074f),d+Y*.44f+X*(j*.074f),.018f,steel);
 }
 for(int k=-3;k<=3;k++)c(V{k*.057f,0,-.18f},V{k*.057f,4.52f,-.18f},.023f,shroud);
 // Three sector panels. The stand-offs and their locking collars are
 // deliberately visible in silhouette during the rise above the roof.
 for(int i=0;i<3;i++){
  float phi=i*2*pi/3+.035f;
  V u={cosf(phi),0,sinf(phi)},f={-sinf(phi),0,cosf(phi)};
  V ctr=Y*4.05f-f*.52f;
  auto panel=[&](float x,float y,float z,V dims,Mat m){spin(p+(ctr+x*u+y*Y+z*f)*size,dims*size,u,Y,m);};
  panel(0,0,0,V{.47f,2.1f,.21f},white);
  panel(0,0,.08f,V{.49f,2.12f,.103f},Mat(metal,COAT,.013f));
  panel(0,0,.134f,V{.42f,1.86f,.082f},Mat(metal*.45f,VENT,.01f));
  for(int j:{-1,1}){
   panel(0,j*1.026f,.002f,V{.485f,.075f,.216f},Mat(ceramic*.78f,COAT,.014f));
   panel(0,j*.743f,.18f,V{.351f,.16f,.125f},alu);
   c(ctr+Y*j*.75f+f*.14f,Y*(4.05f+j*.75f),.055f,steel);
   for(float k:{-.184f,.184f})s(ctr+u*k+f*.15f+Y*(j*.86f),.019f,alu);
  }
  for(int k=-2;k<=2;k++){
   V a=ctr+u*(k*.073f)-Y*1.04f;
   c(a,a-Y*.115f,.026f,alu);
   c(a-Y*.087f,a-Y*.17f,.027f,shroud);
   c(a-Y*.137f,a-Y*.15f,.0278f,Mat(k==2?gold*.38f:blue*.42f,COAT));
   V last=a-Y*.17f;
   for(int j=1;j<=14;j++){
    float q=j/14.f;
    V at=a-Y*(.17f+.48f*q)+f*(.32f*smooth(0,1,q))+.071f*u*sinf(q*pi);
    c(last,at,.014f,shroud);s(at,.014f,shroud);last=at;
   }
  }
  panel(0,-.91f,-.108f,V{.34f,.055f,.01f},Mat(metal*.42f,COAT,.003f));
  panel(0,-.91f,-.118f,V{.304f,.013f,.01f},Mat(emerald*remain*3.1f+night,EMIT));
  panel(0,.81f,-.107f,V{.39f,.007f,.01f},Mat(metal,COAT,.001f));
  panel(0,.765f,-.107f,V{.26f,.024f,.01f},Mat(slate,COAT,.001f));
 }
 // Service cartridge, heatsink, latches.
 b(V{.534f,2.74f,-.438f},V{.478f,.827f,.24f},Mat(antique,COAT,.013f));
 b(V{.534f,2.74f,-.5625f},V{.479f,.824f,.033f},Mat(black,RUBBER,.008f));
 b(V{.534f,2.74f,-.565f},V{.463f,.809f,.035f},Mat(ceramic*.44f,ALLOY,.008f));
 // Weatherproof LED carrier. The glass sits under a metal hood.
 b(V{.534f,2.94f,-.592f},V{.359f,.187f,.033f},Mat(slate,ALLOY,.015f));
 b(V{.534f,2.94f,-.611f},V{.338f,.167f,.019f},Mat(black,RUBBER,.007f));
 b(V{.534f,2.94f,-.622f},V{.321f,.153f,.008f},Mat(V{.008f,.016f,.019f},COAT,.003f));
 b(V{.534f,3.04f,-.614f},V{.392f,.017f,.079f},Mat(metal,ALLOY,.004f));
 b(V{.532f,3.088f,-.585f},V{.21f,.047f,.003f},Mat(night,IDPLATE,0,1));
 b(V{.534f,2.806f,-.585f},V{.184f,.042f,.003f},Mat(night,IDPLATE,0,2));
 for(int i=0;i<13;i++){
  b(V{.374f+.026f*i,2.564f,-.606f},V{.012f,.337f,.068f},Mat(metal,ALLOY,.002f));
  b(V{.374f+.026f*i,2.564f,-.636f},V{.005f,.321f,.009f},Mat(antique,ALLOY,.002f));
 }
 for(int i=0;i<5;i++){
  float fraction=smooth(cut-.117f+(4-i)*.024f,cut-.106f+(4-i)*.024f,time.q);
  float h=.02f+.019f*i;
  V a={.422f+i*.045f,2.901f+h/2,-.63f};
  b(a,V{.028f,h,.007f},Mat(mix(emerald*1.87f,V(.009f),fraction),EMIT));
  b(V{a.x,2.874f,-.63f},V{.031f,.003f,.007f},Mat(ceramic*.67f,COAT));
  b(V{a.x,2.887f,-.63f},V{.0016f,.009f,.007f},Mat(ceramic*.67f,COAT));
 }
 for(int i=0;i<3;i++){
  V a={.66f,2.897f+.045f*i,-.63f};
  c(a,a-Z*.005f,.016f,Mat(metal,ALLOY));
  c(a-Z*.005f,a-Z*.008f,.01f,Mat(i==2?emerald*remain:i==1?gold*power:red*(1-remain),EMIT));
 }
 for(int j=0;j<2;j++){
   V a={.314f+.431f*j,2.94f,-.544f};
   b(a,V{.034f,.11f,.096f},Mat(metal*.89f,ALLOY,.006f));
   c(a-Y*.032f-Z*.046f,a-Y*.032f-Z*.062f,.012f,Mat(night,ALLOY));
 }
 b(V{.501f,2.463f,-.649f},V{.139f,.069f,.006f},Mat(gold,CAUTION,0));
 for(int k:{-1,1}){
  b(V{.534f+k*.227f,2.737f,-.422f},V{.084f,.721f,.17f},Mat(metal*.45f,VENT,.011f));
  b(V{.534f+k*.149f,2.72f,-.588f},V{.037f,.046f,.016f},Mat(metal*.89f,ALLOY,.004f));
  for(int j:{-1,1}){
   V bolt={.534f+k*.199f,2.74f+j*.353f,-.582f};
   c(bolt,bolt-Z*.007f,.021f,steel);
   c(bolt-Z*.007f,bolt-Z*.009f,.018f,Mat(ceramic*.86f,ALLOY));
   c(bolt,bolt-Z*.015f,.014f,alu);
   b(bolt-Z*.016f,V{.018f,.003f,.002f},shroud);
   b(bolt-Z*.016f,V{.003f,.014f,.002f},shroud);
  }
  for(int j:{-1,1}){
   V a={.534f+k*.147f+j*.032f,2.37f,-.47f};
   c(a,a-Y*.145f,.026f,steel);
   c(a-Y*.115f,a-Y*.176f,.021f,shroud);
   c(a-Y*.144f,a-Y*.153f,.0216f,Mat(gold*.47f,COAT));
   V last=a-Y*.17f;
   for(int n=1;n<=19;n++){
    float q=n/19.f;
    V next=a-Y*(.17f+.58f*q)+X*((.12f-a.x)*smooth(0,1,q))+Z*(.19f*smooth(.1f,.9f,q));
    c(last,next,.016f,shroud);s(next,.016f,shroud);last=next;
   }
  }
 }
 // Stand-off stays, maintenance rails and lightning spike.
 for(int sign:{-1,1}){
  c(V{0,2.7f+sign*.32f,-.08f},V{.547f,2.7f+sign*.32f,-.28f},.046f,alu);
  c(V{.57f,2.687f+sign*.32f,-.25f},V{.57f,2.687f+sign*.32f,-.38f},.047f,alu);
 }
 for(int i=0;i<3;i++){
  float y=2.018f+i*.28f;
  b(V{0,y,-.245f},V{.479f,.038f,.077f},Mat(antique,ALLOY,.005f));
  c(V{-.213f,y,-.293f},V{-.213f,y,-.304f},.014f,alu);
  c(V{.213f,y,-.293f},V{.213f,y,-.304f},.014f,alu);
 }
 for(int i=0;i<3;i++){
  float y=2.49f+i*.164f;
  c(V{-.332f,y,-.196f},V{-.332f,y+.043f,-.196f},.062f,Mat(metal,ALLOY));
  c(V{-.332f,y+.008f,-.196f},V{-.332f,y+.035f,-.196f},.063f,Mat(antique*.63f,ALLOY));
  c(V{-.327f,y+.021f,-.26f},V{-.327f,y+.021f,-.286f},.012f,Mat(slate,ALLOY));
 }
 c(V{0,.33f,0},V{0,5.62f,0},.093f,alu);
 c(V{-.19f,4.72f,.2f},V{-.19f,6.23f,.2f},.023f,alu);
 for(int i=0;i<4;i++)c(V{0,5.26f+i*.071f,0},V{0,5.29f+i*.071f,0},.122f,steel);
 c(V{0,5.51f,0},V{0,5.63f,0},.12f,Mat(red*(.012f+.29f*remain)+beacon*1.6f,EMIT));
 c(V{0,5.59f,0},V{0,5.78f,0},.101f,Mat(beacon*8.35f+V(.006f),EMIT));
 for(int j=0;j<4;j++)c(V{0,5.61f+j*.044f,0},V{0,5.618f+j*.044f,0},.108f,Mat(beacon*2.f+V(.018f),EMIT));
 c(V{0,5.78f,0},V{0,5.82f,0},.124f,alu);
 point(V{0,5.68f,0},beacon*7.8f,.19f,4.7f);
 point(V{.54f,2.935f,-.709f},emerald*.016f*remain,.15f,.9f);
 // Repeated indicator bands are visible even on the distant banks.
 for(int k:{-1,1}){
  V a={k*.46f,2.21f,0};
  V color=red*remain*(1.4f+pulse*2.4f)+V(.002f);
  c(a,a+Y*.177f,.052f,Mat(color,EMIT));
  for(int j=0;j<7;j++)c(a+Y*(.014f+j*.024f),a+Y*(.022f+j*.024f),.058f,Mat(color*.48f,EMIT));
  c(a-Y*.23f,a,.061f,alu);
  c(a-Y*.031f,a+Y*.005f,.075f,steel);
  c(a+Y*.176f,a+Y*.203f,.073f,steel);
  for(int j=0;j<5;j++){
   float angle=j*2*pi/5.f;
   V at=a+V{cosf(angle)*.062f,0,sinf(angle)*.062f};
   c(at,at+Y*.179f,.004f,alu);
  }
  point(a+Y*.1f,red*remain*.42f,.12f,2.f);
 }
}
void City::radioDeck(){
 V r=roof;
 box(r-Y*7,V{28,14,24},Mat(slate,WET));
 for(int j=-5;j<=5;j++){
  box(r+Z*(j*2.f),V{26,.016f,.025f},Mat(antique,ALLOY));
 }
 for(int k:{-1,1}){
  box(r+X*13.9f*k+Y*.43f,V{.27f,.86f,24},Mat(antique,WALL));
  for(int j=-4;j<=4;j++){
   V pos=r+X*10.4f*k+Z*j*1.3f;
   box(pos+Y*.56f,V{2.25f,1.12f,1.19f},Mat(metal*.7f,VENT));
   tube(pos+Y*1.1f,pos+Y*1.16f,.53f,Mat(night,VENT));
  }
 }
 for(int i=0;i<30;i++)box(r+Z*11.92f+X*(i-15)*.93f+Y*.44f,V{.058f,.9f,.058f},metal);
 box(r+Z*11.92f+Y*.92f,V{28,.085f,.08f},metal);
 for(int j=0;j<6;j++)tube(r+X*(.15f*j)+Y*.081f,r+X*(.15f*j)+Z*10.f+Y*.081f,.067f,night);
 mast(r,1,0);mast(r+V{3.51f,0,1.51f},1.16f,1);mast(r+V{6.96f,0,3.56f},1.24f,2);
 for(int k=0;k<4;k++){
   V p=r+V{-2.3f+k*3.f,.27f,10.6f};
   box(p+Y*.005f,V{.526f,.206f,.258f},Mat(metal*.45f,ALLOY));
   lamp(p-Z*.132f,V{.422f,.115f,.018f},tungsten*5.88f);
   box(p-Y*.139f,V{.107f,.282f,.19f},slate);
   light(p-Z*.154f,tungsten*5.f,.34f,8.f);
 }
 light(r+V{5.4f,5.88f,1.4f},tungsten*6.2f,.89f,6.2f);
 light(r+V{-2.05f,4.53f,-1.1f},led*5.5f,.9f,10.f);
 light(r+V{3.65f,4.79f,1.92f},blue*14,.73f,7.f);
 light(r+V{1.24f,3.82f,-2.08f},tungsten*6.2f,.91f,6.f);
 light(r+V{.86f,2.43f,-.91f},led*.072f,.093f,2.66f);
}

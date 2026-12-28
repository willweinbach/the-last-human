#pragma once
#include "city.h"
// Fabricated channel letters, in front of the ambulance entry.
using Segment=array<float,4>;
vector<Segment> letter(char c){
 switch(c){
  case 'E':return {{0,0,0,1},{0,1,.68f,1},{0,.51f,.55f,.51f},{0,0,.68f,0}};
  case 'M':return {{0,0,0,1},{0,1,.38f,.36f},{.38f,.36f,.76f,1},{.76f,1,.76f,0}};
  case 'R':return {{0,0,0,1},{0,1,.49f,1},{.49f,1,.66f,.87f},{.66f,.87f,.66f,.66f},{.66f,.66f,.49f,.51f},{.49f,.51f,0,.51f},{.37f,.51f,.69f,0}};
  case 'G':return {{.66f,.8f,.5f,1},{.5f,1,.17f,1},{.17f,1,0,.8f},{0,.8f,0,.18f},{0,.18f,.16f,0},{.16f,0,.53f,0},{.53f,0,.66f,.15f},{.66f,.15f,.66f,.46f},{.66f,.46f,.36f,.46f}};
  case 'N':return {{0,0,0,1},{0,1,.69f,0},{.69f,0,.69f,1}};
  case 'C':return {{.66f,.8f,.5f,1},{.5f,1,.17f,1},{.17f,1,0,.8f},{0,.8f,0,.18f},{0,.18f,.17f,0},{.17f,0,.5f,0},{.5f,0,.66f,.2f}};
  case 'Y':return {{0,1,.34f,.49f},{.34f,.49f,.68f,1},{.34f,.49f,.34f,0}};
  default:return {};
 }
}
void City::clinic(){
 // Terraced hospital and helipad. The eaves over the ambulance lane carry
 // the lower lit sign. The second wing is set back to catch the city light.
 box({40,31,59},{64,62,30},Mat(ceramic*.37f,HOUSE,0,87241));
 box({49,40,63},{42,80,19},Mat(antique*.6f,HOUSE,0,482));
 box({69,21,36},{12,42,52},Mat(metal,HOUSE,0,1477));
 box({63,32,60},{6.4f,64,30.5f},Mat(ceramic*.67f,WALL,0));
 box({68,33,35},{9,66,12},Mat(slate,HOUSE,0,935));
 box({15.9f,30,64},{10,60,19},Mat(antique*.77f,WALL,0));
 box({40,30.8f,42.2f},{62,61.6f,3.5f},Mat(slate*.58f,WALL,0));
 for(int i=0;i<6;i++){
  box({15.f+i*10,39.5f,39.93f},{.64f,44,1.08f},Mat(ceramic*.38f,WALL));
 }
 for(int i=0;i<5;i++){
  box({10.6f+i*10,63.36f,58},{6,2.72f,13},Mat(antique*.8f,VENT,0));
  for(int k=0;k<3;k++)tube({10.6f+i*10,64.72f,54.f+4*k},{10.6f+i*10,65.f,54.f+4*k},1.75f,slate);
 }
 // Lighted helipad, with paint not overlays.
 tube({45,80,61},{45,80.9f,61},15,Mat(metal*.29f,WET));
 for(int i=0;i<48;i++){
  float a=i*2*pi/48;
  V d={cosf(a),0,sinf(a)};
  V p=V{45,80.91f,61}+d*12.f;
  spin(p,{.4f,.04f,1.75f},d,Y,ceramic);
  if(i%3==0)lamp(p+Y*.2f+d*2.f,{.21f,.28f,.21f},emerald*5);
 }
 for(float x:{42.f,48.f})box({x,80.93f,61},{1.7f,.07f,10.5f},ceramic);
 box({45,80.93f,61},{6,.07f,1.7f},ceramic);
 for(int j=0;j<4;j++){
  V p={32.f+(j%2)*27,74,55.f+(j/2)*13};
  box(p,{.22f,14.6f,.22f},slate);
  lamp(p+Y*7.4f,{.31f,.44f,.31f},red*(.06f+8*sq(sq(.5f+.5f*sinf(time.t*3.6f)))));
 }
 // A clear white H on a blue wayfinding pylon.
 V H={17,40,37.34f};
 box(H,{8.65f,8.65f,.82f},Mat(V{.02f,.18f,.49f},EMIT));
 for(float k:{-1.f,1.f})lamp(H+X*k*1.64f-Z*.5f,{1.4f,5.2f,.2f},led*2.1f);
 lamp(H-Z*.5f,{3.8f,1.19f,.2f},led*2.1f);
 // Aisles and lit, glazed patient rooms with individual privacy shades,
 // bed rails, monitors, fluid bags, articulated arms and ceiling strips.
 bool detailed=time.shot=="hospital";
 for(int floor=0;floor<15;floor++){
  float y=floor*4.08f;
  box({37,y+.14f,41.75f},{62,.3f,7.45f},Mat(ceramic*.5f,WALL));
  box({37,y+.54f,38.15f},{62,.63f,.28f},Mat(antique*.84f,WALL));
  if(floor==4)continue;
  for(int j=0;j<15;j++){
   U id=grid(j,floor+1766);Dice r(id);
   float x=7.45f+4*j,z=38.32f;
   bool patientRoom=floor==5&&j==3;
   bool occupied=patientRoom||r.chance(.56f);
   V color=patientRoom?led:(r.chance(.56f)?led:warm);
   V wall=color*(occupied?(patientRoom?.37f:r.f(.08f,.46f)):.006f);
   float lum=occupied?r.f(.57f,1.14f):.012f;
   box({x+2,y+2.f,z},{.105f,4,.15f},Mat(antique,ALLOY));
   box({x,y+2.3f,z+2.03f},{4.f,3.68f,.1f},Mat(wall,ROOM,0,id));
   if(!detailed||x>43||y<6||y>38){
    if(occupied)lamp({x,y+3.54f,z+1.42f},{2.5f,.097f,.35f},color*lum*2.3f);
    if(occupied)box({x+r.f(-.37f,1.35f),y+1.38f,z+.81f},{r.f(.68f,1.21f),1.15f,.54f},Mat(wall*.32f,WASH,0));
    float drop=r.f(.0f,3.1f);if(r.chance(.36f))drop=r.f(.0f,.3f);
    if(drop>.25f)box({x,y+3.91f-drop*.5f,z+.15f},{3.83f,drop,.042f},Mat(wall*.72f,SLATS,0,id));
    box({x,y+2.3f,z},{3.91f,3.1f,.05f},Mat(led,GLASS,0,id));
    continue;
   }
   box({x+1.93f,y+2.f,z+1.2f},{.135f,4,2.4f},Mat(wall*.55f,WASH));
   lamp({x,y+3.77f,z+.92f},{2.21f,.067f,.41f},color*lum*4);
   lamp({x,y+3.73f,z+1.74f},{2.21f,.044f,.41f},color*lum*2);
   box({x,y+3.15f,z+1.84f},{3.92f,.52f,.09f},Mat(wall*.49f,WASH));
   box({x,y+1.52f,z+1.79f},{3.92f,.22f,.11f},Mat(wall*.42f,WASH));
   lamp({x,y+1.63f,z+1.75f},{3.68f,.034f,.14f},warm*lum*.8f);
   // A wheeled gurney behind the window.
   V bed={x-.25f,y+1.18f,z+.94f};
   box(bed,{2.21f,.26f,1.12f},Mat(wall*.45f,WASH));
   box(bed+Y*.17f,{2.25f,.18f,1.17f},Mat(wall*.74f,WASH));
   box(bed+Y*.32f-X*.77f,{.42f,.18f,.76f},Mat(wall*.87f,WASH));
   for(float k:{-1.f,1.f}){
    box(bed+X*k*.85f-Y*.42f,{.17f,.68f,.84f},slate);
    box(bed+X*k*1.11f+Y*.2f,{.08f,.52f,1.18f},Mat(wall*.32f,WASH));
    V edge=bed+Z*.54f*k+Y*.37f;
    tube(edge-X*.94f,edge+X*.94f,.034f,Mat(wall*.42f,WASH));
    for(int i=-1;i<=1;i++)tube(edge+X*.92f*i,edge+X*.92f*i-Y*.2f,.018f,metal);
   }
   // Tubular guard rails and a slightly raised head section.
   V back=bed-X*.638f+Y*.44f;
   V along=norm(V{1,-.42f,0}),normal={-along.y,along.x,0};
   spin(back,{.91f,.16f,1.13f},along,normal,Mat(wall*.92f,WASH,.065f));
   spin(back+normal*.15f-along*.23f,{.34f,.185f,.83f},along,normal,Mat(warm*(.46f*lum),WASH,.079f));
   for(float k:{-1.f,1.f}){
    V base=bed+X*k*.6f-Z*.558f;
    tube(base,base+Y*.56f,.023f,Mat(slate,ALLOY));
    tube(base+Y*.56f,base+Y*.56f+X*.31f*k,.023f,Mat(slate,ALLOY));
    tube(base+Y*.56f+X*.31f*k,base+X*.31f*k,.023f,Mat(slate,ALLOY));
   }
   box(bed+X*.3f+Y*.32f-Z*.597f,{.42f,.25f,.072f},Mat(slate,ALLOY,.02f));
   lamp(bed+X*.19f+Y*.34f-Z*.644f,{.099f,.053f,.019f},emerald*lum*.48f);
   // Articulated monitors and oxygen rails. Only every few rooms
   // contains an active display. The ECG traces are shaded in local space.
   V p={x+1.27f,y+1.87f,z+.71f};
   if(patientRoom||(floor!=5&&r.chance(.19f))){
    V body=p+Y*.08f;
    tube(p-Y*1.26f,p+Y*.11f,.035f,Mat(antique,ALLOY));tube(p-Y*.79f,p-Y*.91f,.053f,slate);
    box(body,{.788f,.63f,.22f},Mat(wall*.69f+V(.004f),WASH,.036f));
    box(body-Z*.104f,{.707f,.56f,.049f},Mat(night,COAT,.027f));
    box(body-Z*.136f+Y*.032f,{.644f,.443f,.024f},Mat(wall,occupied?READOUT:SOLID,.004f,id));
    for(int k=0;k<3;k++)box(body+X*(k*.057f-.272f)-Z*.14f-Y*.235f,{.037f,.014f,.035f},Mat((k==0?emerald:led)*lum*.54f,EMIT));
    tube(body+X*.274f-Z*.14f-Y*.228f,body+X*.274f-Z*.168f-Y*.228f,.038f,Mat(antique,COAT));
    for(int i=0;i<3;i++){
     V a=body-X*.395f+Y*(i*.064f-.16f);
     tube(a-X*.062f,a,.022f,Mat(metal*.53f,ALLOY));
     V prev=a-X*.064f;
     for(int j=1;j<=20;j++){
      float step=j/20.f;
      V b=a-X*(.064f+step*.34f+.114f*sinf(pi*step))+Z*step*.24f-Y*(step*.77f+.33f*sinf(step*pi));
      tube(prev,b,.008f,Mat((i==0?blue:night)*.47f,RUBBER));prev=b;
     }
    }
   }
   if(patientRoom||r.chance(.28f)){
    p=V{x-.30f,y+2.74f,z+.45f};
   tube(p-Y*2.26f,p,.019f,Mat(metal,ALLOY));tube(p-X*.19f,p+X*.19f,.012f,Mat(metal,ALLOY));
   box(p-X*.12f-Y*.24f,{.16f,.38f,.12f},Mat(wall*.81f,WASH,.036f));
   box(p-X*.12f-Y*.19f-Z*.066f,{.148f,.112f,.015f},Mat(warm*(lum*.63f),WASH,.01f));
   box(p+X*.13f-Y*.19f,{.15f,.296f,.11f},Mat(wall*.51f,WASH,.033f));
   box(p-Y*.73f,{.23f,.17f,.17f},Mat(antique,COAT,.011f));
   lamp(p-Y*.73f-Z*.094f,{.139f,.064f,.02f},led*lum*.43f);
   V prev=p+X*.13f-Y*.33f;
   for(int i=1;i<=23;i++){
    float t=i/23.f;
    V a=p+X*.13f-Y*(.33f+1.12f*t)-X*t*.48f-X*.11f*sinf(t*2*pi)+Z*t*.27f;
    tube(prev,a,.008f,Mat(wall*.76f,WASH));prev=a;
   }
   tube(p-X*.12f-Y*.41f,p-X*.12f-Y*1.35f,.012f,slate);
   }
   float curtain=patientRoom?.33f:r.f(.11f,3.78f);
   if(floor==5&&(j==2||j==4))curtain=(j==4?3.59f:3.89f);
   for(int k=0;k<curtain/.118f;k++){
    float shade=.58f+.27f*cosf(k*1.65f+time.t*.48f);
    box({x-1.93f+k*.118f,y+2.32f,z+.21f+.045f*cosf(k*1.65f+time.t*.48f)},{.125f,2.96f,.048f},Mat(wall*shade,WASH));
   }
   box({x-.19f,y+2.f,z},{.057f,3.92f,.08f},slate);
   box({x,y+3.03f,z},{3.94f,.066f,.08f},slate);
   if(!patientRoom&&r.chance(.58f)){
    float drop=r.f(.15f,2.86f);
    box({x,y+3.97f-drop*.5f,z+.12f},{3.89f,drop,.042f},Mat(wall*.56f,WASH));
    for(float k=0;k<drop;k+=.135f)box({x,y+3.97f-k,z+.09f},{3.89f,.025f,.024f},Mat(wall*.44f,WASH));
   }
   // Rain hangs on the glass in vertical trails. Side posts continue
   // up into the outside gaskets and the reflected city lights.
   box({x,y+2.3f,z-.04f},{3.91f,3.06f,.016f},Mat(led,RAINGLASS,0,id));
   box({x+1.97f,y+2.3f,z-.076f},{.102f,3.06f,.121f},Mat(antique,ALLOY,.007f));
   box({x+.08f,y+2.93f,z-.04f},{3.91f,.067f,.09f},Mat(metal,ALLOY,.004f));
   box({x,y+.87f,z-.012f},{3.9f,.085f,.34f},Mat(antique,ALLOY));
   if(!patientRoom&&r.chance(.34f))box({x,y+2.36f,z-.19f},{3.99f,3.07f,.43f},Mat(metal*.73f,WALL));
  }
 }
 // Front canopy is a louvered, sheet-metal extrusion.
 V canopy={30.f,16.82f,36.47f};
 box(canopy,{50.f,3.45f,4.61f},Mat(slate,VENT,.025f));
 for(float k:{-1.f,1.f})box(canopy+Y*1.75f*k,{50.24f,.16f,4.88f},Mat(antique,ALLOY,.011f));
 for(float a=5;a<55;a+=1.25f){
  box({a,canopy.y,34.125f},{.042f,3.4f,.12f},Mat(metal,ALLOY));
 }
 V mark={10.f,16.88f,33.92f};
 box(mark+Z*.15f,{3.61f,3.61f,.56f},Mat(metal,ALLOY,.05f));
 box(mark-Z*.06f,{3.36f,3.36f,.32f},Mat(red*.52f,NEON,.015f));
 for(float k:{-1.f,1.f})for(float j:{-1.f,1.f}){
  V bolt=mark+X*(1.747f*k)+Y*(1.747f*j)-Z*.14f;
  tube(bolt,bolt-Z*.04f,.044f,Mat(antique,ALLOY));
 }
 lamp(mark-Z*.294f,{.81f,2.53f,.16f},warm*3.2f);
 lamp(mark-Z*.294f,{2.53f,.81f,.16f},warm*3.2f);
 V letterP={13.6f,15.79f,33.75f};
 for(char c:string("EMERGENCY")){
  for(auto s:letter(c)){
   V start=letterP+X*s[0]*2.12f+Y*s[1]*2.12f,end=letterP+X*s[2]*2.12f+Y*s[3]*2.12f;
   V axis=norm(end-start),side={axis.y,-axis.x,0},mid=(end+start)*.5f;
   spin(mid+Z*.19f,{.39f,len(end-start)+.342f,.38f},side,axis,Mat(red*.22f,ALLOY));
   spin(mid-Z*.024f,{.322f,len(end-start)+.272f,.064f},side,axis,Mat(V{1,.041f,.019f}*3.59f,NEON));
  }
  letterP+=X*2.35f;
 }
 for(float x=8.8f;x<37;x+=3.3f){
  light({x,16.8f,33.86f},red*1.12f,.72f,4.2f);
  lamp({x,15.06f,35.7f},{3.14f,.16f,.36f},led*2.5f);
 }
 for(float x:{6.f,39.f,52.f}){
   box({x,7.5f,36.3f},{.53f,15.f,.63f},ceramic*.44f);
   box({x,7.5f,36.3f},{.6f,.61f,.7f},tungsten*.28f);
 }
 box({29,4.6f,31},{56,.47f,15},Mat(slate,WET));
 lamp({29,4.6f,23.49f},{55,.12f,.05f},led*2.4f);
 for(float x=6.1f;x<52;x+=8.2f){
  // Joints and service conduits are bolted to outside columns.
  for(float shift:{.09f,.25f}){
   V a={x+shift,4.93f,37.51f};
   tube(a,a+Y*31.5f,.054f,Mat(metal,ALLOY));
   for(int k=0;k<15;k++)tube(a+Y*(k*2.06f),a+Y*(k*2.06f+.053f),.078f,Mat(antique,ALLOY));
  }
  box({x,20.26f,37.9f},{.42f,31.4f,.29f},Mat(slate,WALL));
  box({x,19.65f,37.61f},{.64f,.61f,.26f},Mat(antique,ALLOY));
  tube({x+.2f,19.39f,37.48f},{x+.2f,18.6f,37.48f},.066f,Mat(night,RUBBER));
 }
 for(float x=7;x<50;x+=5.1f){
  box({x,14.63f,36.21f},{.115f,.72f,3.31f},Mat(metal,ALLOY));
  tube({x,13.8f,37.32f},{x,15.24f,35.36f},.12f,Mat(antique,ALLOY));
  box({x,17.3f,38.17f},{.16f,4.88f,.48f},Mat(metal,ALLOY));
  for(float h:{0.f,3.08f,6.16f})lamp({x,4.3f,24.27f+h},{3.62f,.09f,.19f},led*2.8f);
 }
 // Moving light from an off-camera emergency vehicle catches the windows.
 if(time.shot=="hospital"){
  light({24-time.t*13,6,24},red*126.f*(.08f+sq(sinf(time.t*8))),.4f,38);
  light({26-time.t*13,6,24},blue*136.f*(.08f+sq(cosf(time.t*8))),.4f,38);
 }
}

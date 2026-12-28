#pragma once
#include "lens.h"
unsigned glyph(char c){
 switch(c){
  case 'A':return 0x69f99;
  case 'B':return 0xe9e9e;
  case 'C':return 0x78887;
  case 'E':return 0xf8e8f;
  case 'I':return 0xe444e;
  case 'K':return 0x9aca9;
  case 'L':return 0x8888f;
  case 'N':return 0x9db99;
  case 'R':return 0xe9ea9;
  case 'T':return 0xe4444;
  case 'X':return 0x99699;
  case '0':return 0x69996;
  case '1':return 0x4c44e;
  case '4':return 0x99f11;
  case '7':return 0xf1244;
  case '2':return 0xe168f;
  case '3':return 0xe161e;
  case '-':return 0x00e00;
  default:return 0;
 }
}
V idplate(V a,U which){
 a*=.5f;float x=.5f+a.x,y=.5f-a.y;
 const char*line=which==1?"CELL LINK":"RX-107";
 int count=which==1?9:6;
 float u=(x-.063f)*count/.874f,v=(y-.23f)*5/.54f;
 int j=int(u);
 float f=.008f;
 if(u>0&&j<count&&v>=0&&v<5){
  unsigned int row=(glyph(line[j])>>(16-4*int(v)))&15;
  int c=int(fract(u)*5.4f);
  if(c<4&&((row>>(3-c))&1))f=.55f;
 }
 return V{.91f,.95f,.94f}*f;
}
V warning(V a){
 float u=a.x,v=a.y;
 if(abs(u)>.956f||abs(v)>.913f)return slate;
 bool triangle=u<-.31f&&v>-.71f&&abs(u+.542f)<(.77f-v)*.216f;
 if(triangle){
  if(abs(u+.542f)<.029f&&((v<.15f&&v>-.29f)||abs(v+.462f)<.069f))return gold;
  return night;
 }
 if(u>-.092f&&u<.87f&&v<.58f&&v>-.5f&&fract(v*4.4f)<.51f)return night;
 return V{.71f,.42f,.067f};
}

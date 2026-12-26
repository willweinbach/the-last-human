#pragma once
// Decode 16-bit Cycles PNG frames and the transparent registration overlays.
// Keep the native plate order. Only apply the release transfer and resize after
// the optical matte is complete.
extern "C" {
#include <libavcodec/avcodec.h>
#include <libavutil/intreadwrite.h>
#include <libavutil/pixdesc.h>
}
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cstring>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>
#include <filesystem>

using namespace std;
namespace fs=std::filesystem;
namespace negative {
constexpr int W=4096,H=2160,BAR=158,GATE=H-BAR*2;
struct Pixel {uint16_t r,g,b,a;};
static_assert(sizeof(Pixel)==8);
struct FreeContext {void operator()(AVCodecContext *x)const{avcodec_free_context(&x);}};
struct FreePacket {void operator()(AVPacket *x)const{av_packet_free(&x);}};
struct FreeFrame {void operator()(AVFrame *x)const{av_frame_free(&x);}};
inline void demand(bool pass,string why){if(!pass)throw runtime_error(why);}
struct Png{
 unique_ptr<AVCodecContext,FreeContext> dec;
 unique_ptr<AVPacket,FreePacket> packet;
 unique_ptr<AVFrame,FreeFrame> frame;
 Png(){
  auto codec=avcodec_find_decoder(AV_CODEC_ID_PNG);
  demand(codec,"PNG decoder is missing");
  dec.reset(avcodec_alloc_context3(codec));
  dec->thread_count=1;
  demand(avcodec_open2(dec.get(),codec,nullptr)>=0,"Could not open PNG decoder");
  packet.reset(av_packet_alloc());frame.reset(av_frame_alloc());
 }
 void read(const fs::path& path,vector<Pixel>& buf,bool master){
  auto f=unique_ptr<FILE,decltype(&fclose)>(fopen(path.c_str(),"rb"),&fclose);
  demand(bool(f),"Missing negative "+path.string());
  const auto bytes=fs::file_size(path);
  demand(bytes<256*1024*1024&&bytes>=128,"Invalid negative length");
  demand(av_new_packet(packet.get(),int(bytes))>=0,"Failed packet allocation");
  demand(fread(packet->data,1,bytes,f.get())==bytes,"Incomplete negative");
  // These are independent PNG stills. Without the key flag the PNG decoder
  // may treat a packet as a delta from the previous same-sized layer.
  packet->flags|=AV_PKT_FLAG_KEY;
  int sent=avcodec_send_packet(dec.get(),packet.get());
  av_packet_unref(packet.get());
  demand(sent==0&&avcodec_receive_frame(dec.get(),frame.get())==0,"Decode failed "+path.string());
  demand(frame->width==W&&frame->height==(master?H:GATE),"Unexpected frame dimensions "+path.string());
  int fmt=frame->format;
  bool deep=fmt==AV_PIX_FMT_RGBA64BE||fmt==AV_PIX_FMT_RGB48BE;
  bool alpha=fmt==AV_PIX_FMT_RGBA64BE||fmt==AV_PIX_FMT_RGBA;
  demand(!master||deep,"Master must be 16-bit "+path.string());
  demand(deep||fmt==AV_PIX_FMT_RGB24||fmt==AV_PIX_FMT_RGBA,"Unsupported source format "+string(av_get_pix_fmt_name(AVPixelFormat(fmt))));
  int stride=(deep?2:1)*(alpha?4:3);
  buf.resize(W*GATE);
  for(int y=0;y<GATE;y++){
   const uint8_t* p=frame->data[0]+(y+(master?BAR:0))*frame->linesize[0];
   Pixel* pOut=buf.data()+y*W;
   if(deep){
    for(int i=0;i<W;i++,p+=stride)
     pOut[i]={uint16_t(AV_RB16(p)),uint16_t(AV_RB16(p+2)),uint16_t(AV_RB16(p+4)),uint16_t(alpha?AV_RB16(p+6):65535)};
   }else{
    for(int i=0;i<W;i++,p+=stride)
     pOut[i]={uint16_t(p[0]*257),uint16_t(p[1]*257),uint16_t(p[2]*257),uint16_t(alpha?p[3]*257:65535)};
   }
  }
  av_frame_unref(frame.get());
 }
};
}

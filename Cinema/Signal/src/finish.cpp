// Display-referred finishing pass for the Signal camera originals.
// No resizing, synthesized frames or digital moves. PNG samples are read
// directly so Blender's AgX transform is applied once, in the camera.
#include <png.h>
#include <algorithm>
#include <array>
#include <bit>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

namespace {
constexpr int W=4096, H=2160, SAFE=1844, TOP=(H-SAFE)/2;
constexpr int S=8, B=W/S, D=H/S;
using namespace std;
using Plane=vector<uint16_t>;
using Frame=vector<uint8_t>;

[[noreturn]] void fail(const string &msg){
    fprintf(stderr,"Signal • %s\n",msg.c_str());
    exit(1);
}

void readFrame(const string &path, Plane &rgb){
    FILE *file=fopen(path.c_str(),"rb");
    if(!file)fail("Missing camera original "+path);
    auto p=png_create_read_struct(PNG_LIBPNG_VER_STRING,nullptr,nullptr,nullptr);
    if(!p)fail("PNG decoder");
    auto info=png_create_info_struct(p);
    if(!info || setjmp(png_jmpbuf(p)))fail("Invalid source "+path);
    png_init_io(p,file);
    png_read_info(p,info);
    if(png_get_image_width(p,info)!=W || png_get_image_height(p,info)!=H ||
       png_get_color_type(p,info)!=PNG_COLOR_TYPE_RGB || png_get_bit_depth(p,info)!=16 ||
       png_get_interlace_type(p,info)!=PNG_INTERLACE_NONE)
        fail("Expected native 4096 x 2160 RGB16 "+path);
    if constexpr(endian::native==endian::little) png_set_swap(p);
    array<png_bytep,H> rows;
    for(int j=0;j<H;j++)rows[j]=reinterpret_cast<png_bytep>(&rgb[j*W*3]);
    png_read_image(p,rows.data());
    png_read_end(p,nullptr);
    png_destroy_read_struct(&p,&info,nullptr);
    fclose(file);
}

struct Color{
    float r,g,b;
    Color operator+(Color a)const{return {r+a.r,g+a.g,b+a.b};}
    Color operator*(float v)const{return {r*v,g*v,b*v};}
    Color operator*(Color c)const{return {r*c.r,g*c.g,b*c.b};}
    float y()const{return .2126f*r+.7152f*g+.0722f*b;}
};

inline float clamp01(float x){return clamp(x,0.f,1.f);}
inline float ease(float x){
    x=clamp01(x);
    return x*x*(3.f-2.f*x);
}
inline Color sample(const uint16_t *p){
    constexpr float inv=1.f/65535.f;
    return {p[0]*inv,p[1]*inv,p[2]*inv};
}

struct Glow{
    vector<Color> glow,work;
    Glow():glow(B*D),work(B*D){}
    void make(const Plane &image){
        for(int j=0;j<D;j++){
            for(int i=0;i<B;i++){
                Color c{};
                for(int y=j*S;y<(j+1)*S;y++){
                    const auto *row=&image[(y*W+i*S)*3];
                    for(int x=0;x<S;x++){
                        auto v=sample(row+3*x);
                        float highlight=max(0.f,max(v.r,max(v.g,v.b))-.676f);
                        c=c+v*(highlight*highlight);
                    }
                }
                glow[j*B+i]=c*(1.f/(S*S));
            }
        }
        // Three small separable kernels scatter only the bright sources.
        constexpr array<float,5> weights{.0625f,.25f,.375f,.25f,.0625f};
        for(int pass=0;pass<3;pass++){
            for(int j=0;j<D;j++)for(int i=0;i<B;i++){
                Color c{};
                for(int k=-2;k<=2;k++)
                    c=c+glow[j*B+clamp(i+k,0,B-1)]*weights[k+2];
                work[j*B+i]=c;
            }
            for(int j=0;j<D;j++)for(int i=0;i<B;i++){
                Color c{};
                for(int k=-2;k<=2;k++)
                    c=c+work[clamp(j+k,0,D-1)*B+i]*weights[k+2];
                glow[j*B+i]=c;
            }
        }
    }
    Color get(int x,int y)const{
        float u=clamp((x+.5f)/S-.5f,0.f,B-1.001f), v=(y+.5f)/S-.5f;
        int i=int(u),j=int(v);
        float du=u-i,dv=v-j;
        const Color *a=&glow[j*B+i], *b=a+B;
        return (a[0]*(1-du)+a[1]*du)*(1-dv)+(b[0]*(1-du)+b[1]*du)*dv;
    }
};

struct Grade {
    Color gain;
    float warmth, saturation, blacks, glow, grain;
};
Grade setting(const string &look,float pos){
    if(look=="morning")return {{1.028f,1.011f,.99f},1.,.969f,.009f,.76f,.91f};
    if(look=="bedroom")return {{1.019f,1.01f,1.008f},.76f,.944f,.012f,.39f,.73f};
    if(look=="warm")return {{1.019f,1.001f,.979f},.85f,.966f,.01f,.47f,.77f};
    if(look=="fading")return {{1.019f-.025f*pos,1.f,.979f+.047f*pos},.85f-1.7f*pos,.97f,.01f,.54f,.77f};
    if(look=="cool")return {{.996f,1.008f,1.023f},-.85f,.966f,.011f,.56f,.79f};
    if(look=="city")return {{1.01f,1.009f,1.027f},-.74f,.961f,.008f,.52f,.83f};
    if(look=="title")return {{1,1,1},0,1,0,.14f,.46f};
    fail("Unknown grade "+look);
}
inline uint32_t hash32(uint32_t x){
    x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16;
    return x;
}
inline uint8_t code(float x,float d){
    // Soft shoulder to keep travelling rectangular highlights distinct.
    if(x>.915f){float k=x-.915f; x=.915f+k/(1+6.9f*k);}
    return uint8_t(clamp(x*255.f+.5f+d,0.f,255.f));
}
void process(const Plane &in,Frame &out,Glow &glow,const string &look,int frame,int start,int count){
    Grade g=setting(look,float(frame-start)/max(1,count-1));
    float open=.12f+.88f*ease(frame/7.f);
    if(look=="title" && frame>=2154){
        fill(out.begin(),out.end(),0);
        return;
    }
    glow.make(in);
    for(int j=TOP;j<H-TOP;j++){
        float y=(j+.5f-H*.5f)/(SAFE*.5f);
        for(int i=0;i<W;i++){
            int offset=(j*W+i)*3;
            Color c=sample(&in[offset]);
            float l=c.y();
            const float x=(i+.5f-W*.5f)/(W*.5f);
            const float r=.63f*x*x+.37f*y*y;
            const float shade=1.f-.096f*r*r;
            // Dye separation stays below a code value near the floor.
            const float b=g.blacks*clamp01(l*14.f)*(1.f-l)*(1.f-l);
            Color base={l,l,l};
            c=(c*g.saturation+base*(1.f-g.saturation))*g.gain;
            c=c+Color{b*(.72f+.26f*g.warmth),b,b*(1.36f-.24f*g.warmth)};
            c=c+glow.get(i,j)*(g.glow*(1.f-.86f*l))*Color{1.08f,1.f,.95f};
            c=c*(open*shade);
            uint32_t v=hash32(uint32_t(offset)+frame*0xb5297a4du);
            float d=((float(v&65535u)+float(v>>16))*(1.f/65535.f)-1.f)*
                (.94f+g.grain*3.1f*l*(1.f-l)*4.f)*clamp01(l*82.f);
            out[offset]=code(c.r,d);
            out[offset+1]=code(c.g,d);
            out[offset+2]=code(c.b,d);
        }
    }
}
}

int main(int argc,char **argv){
    if(argc!=8)fail("finish <folder> <grade> <edit start> <first> <count> <skip> <length>");
    const string base=argv[1],look=argv[2];
    const int start=atoi(argv[3]),first=atoi(argv[4]),count=atoi(argv[5]),skip=atoi(argv[6]),length=atoi(argv[7]);
    if(skip<0 || skip+length>count || length<1 || first<1 || start<0 || start+count>2160)
        fail("Invalid range for "+base);
    Plane raw(W*H*3);
    Frame printed(W*H*3);
    Glow glow;
    for(int f=skip;f<skip+length;f++){
        char id[24];
        snprintf(id,sizeof(id),"/%04d.png",first+f);
        readFrame(base+id,raw);
        process(raw,printed,glow,look,start+f,start,count);
        if(fwrite(printed.data(),1,printed.size(),stdout)!=printed.size())fail("Print closed");
    }
}

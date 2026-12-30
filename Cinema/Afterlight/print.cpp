// Digital intermediate. The camera has already applied AgX. Input and
// output are full-range 16-bit BGR. Grade before Rec.709 range conversion.
#include <algorithm>
#include <cstdint>
#include <cmath>

namespace {
using std::clamp;
inline uint32_t scramble(uint32_t word) {
    word ^= word >> 17;
    word *= 0xed5ad4bb;
    word ^= word >> 11;
    word *= 0xac4c1b51;
    word ^= word >> 15;
    return word;
}
inline float white(uint32_t n) {
    auto u=scramble(n);
    return (float(u & 0xffffu)+float(u>>16))*(1.f/65535)-1.f;
}
inline float density(float x) {
    // A soft shoulder preserves separation inside lamps and polished edges.
    float peak=std::max(0.f,x-.876f);
    return x-peak+peak/(1.f+3.53f*peak);
}
inline float smooth(float x) {
    x=clamp(x,0.f,1.f);
    return x*x*(3-2*x);
}
}

extern "C" void develop(int w, int h, int trim, int frame, const uint16_t *camera,
                        const float *scatter, uint16_t *print, const float *stock) {
    const auto [power,contrast,saturation,temperature,shadow,veil,bloom,detail,vignette,grain,fade]
        = *reinterpret_cast<const float (*)[11]>(stock);
    const uint32_t seed=scramble(uint32_t(frame)*0x13a5ba1du);
    const float unit=1.f/65535;
    for(int y=trim;y<h-trim;y++) {
        float v=(2*y+1-h)/float(h-2*trim);
        for(int x=0;x<w;x++) {
            const int i=(y*w+x)*3;
            const uint16_t *pixel=camera+i;
            const float u=(2*x+1-w)/float(w);
            const float rr=.722f*u*u+.278f*v*v;
            const float transmission=1.f-vignette*rr*(.22f+.78f*rr);
            const int left=x ? -3 : 0, right=x+1==w ? 0 : 3;
            float rgb[3];
            for(int c=0;c<3;c++) {
                // Subpixel lateral colour, increasing with distance from axis.
                // Keep green registration, text edges and centre focus intact.
                const float p=unit*pixel[c];
                float d=(c-1)*(.282f*rr);
                const float x1=unit*pixel[c+((d*u>0)?right:left)];
                const float y1=unit*pixel[c+((d*v>0)?w*3:-w*3)];
                float neighbour=.25f*unit*(pixel[c+left]+pixel[c+right]+pixel[c-w*3]+pixel[c+w*3]);
                float acutance=clamp(p-neighbour,-.073f,.073f)*detail*(1.f-.79f*rr);
                rgb[c]=p+acutance+std::abs(d*u)*(x1-p)+std::abs(d*v)*.45f*(y1-p);
            }
            const float l=clamp(.0722f*rgb[0]+.7152f*rgb[1]+.2126f*rgb[2],0.f,1.f);
            const float middle=4*l*(1-l);
            const float toe=smooth(l*17.f)*(1.f-l)*(1.f-l);
            const float slope=power*(1.f+contrast*(l-.4f)*(1-l)*2.f);
            const float warm=temperature*(.26f+.74f*middle);
            const float cast[3]={1.f-warm,1.f+.064f*warm,1.f+warm};
            const float floor[3]={1.f+shadow,1.f+.26f*shadow,.88f-shadow*.51f};
            // Correlated luminance grain fades through the toe. Mattes never
            // receive exposure, texture or a moving black floor.
            const auto id=seed+uint32_t(i);
            float noise=grain*white(id)*(.47f+.73f*middle)*smooth(22.f*l)/255.f;
            for(int c=0;c<3;c++) {
                float q=(l+(rgb[c]-l)*saturation)*cast[c]*slope;
                q=(q+floor[c]*veil*toe)*transmission;
                q+=scatter[i+c]*bloom*(1-.80f*l);
                q=density(q)+noise;
                print[i+c]=uint16_t(clamp(q*fade*65535.f+.5f,0.f,65535.f));
            }
        }
    }
}

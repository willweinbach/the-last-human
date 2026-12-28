// Build on macOS: clang++ -O3 -std=c++17 -dynamiclib inspection.cpp -o inspection.dylib
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <limits>
#include <vector>

namespace {
struct Vec { float x, y, z; };
struct RGB { unsigned char r, g, b; };
static_assert(sizeof(RGB) == 3);
constexpr RGB slate{93, 105, 119};
constexpr float empty = -std::numeric_limits<float>::infinity();

struct Sample {
    float z = empty;
    Vec normal{};
    RGB color{};
};

inline Vec operator-(Vec a, Vec b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; }
inline float dot(Vec a, Vec b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
inline float cross2(Vec a, Vec b) { return a.x*b.y - a.y*b.x; }
inline bool valid(Vec p) {
    return std::isfinite(p.x) && std::isfinite(p.y) && std::isfinite(p.z);
}
inline unsigned char byte(float x) {
    return static_cast<unsigned char>(std::fmin(255.f, std::fmax(0.f, x + .5f)));
}

// Positions are in raster space with Y down. Store normals in camera space, Y up.
inline Vec facing(Vec u, Vec v, float area) {
    Vec n{v.y*u.z - u.y*v.z, v.x*u.z - u.x*v.z, -area};
    const float length2 = dot(n,n);
    if (!(length2 > 0.f) || !std::isfinite(length2)) return {};
    const bool flip = n.z < 0.f || (n.z == 0.f && n.y - .6f*n.x < 0.f);
    const float k = (flip ? -1.f : 1.f) / std::sqrt(length2);
    return {n.x*k, n.y*k, n.z*k};
}

inline RGB light(const float* rgb, Vec n) {
    const float key = std::max(0.f, dot(n, {-.49f, .66f, .57f}));
    const float fill = std::max(0.f, dot(n, {.86f, .12f, .49f}));
    const float diffuse = .54f + .50f*key + .15f*fill + .09f*n.y + .06f*n.z;
    float h = std::max(0.f, dot(n, {-.28f, .37f, .886f}));
    h *= h; h *= h; h *= h;
    const float lift = 4.f + 16.f*h*h + 6.f*(1.f - n.z);
    auto channel = [&](float c) { return byte(255.f*diffuse*c + lift); };
    return {channel(rgb[0]), channel(rgb[1]), channel(rgb[2])};
}

// An edge-on face, or one narrower than a sample, can miss all pixel centers.
// Trace its longest projected edge with a small bias behind ordinary faces.
void hairline(Sample* buf, int w, Vec a, Vec b, Vec c, Vec normal, RGB color) {
    auto extent = [](Vec d) { return std::max(std::abs(d.x), std::abs(d.y)); };
    if (extent(c-a) > extent(b-a)) std::swap(b,c);
    if (extent(c-b) > extent(b-a)) std::swap(a,c);
    const Vec d = b-a;
    const int steps = std::max(1, static_cast<int>(std::ceil(extent(d))));
    const float dt = 1.f / steps;
    // At an exact half-sample tie along the outer border, round inward.
    const int margin = w/20;
    for (int i=0; i<=steps; ++i) {
        const float t = i*dt;
        const int x = std::clamp(int(a.x + t*d.x + .5f), margin, w-1-margin);
        const int y = std::clamp(int(a.y + t*d.y + .5f), margin, w-1-margin);
        Sample& s = buf[y*w+x];
        const float z = a.z + t*d.z - .1f;
        if (z > s.z) s = {z, normal, color};
    }
}

void triangle(Sample* buf, int w, Vec a, Vec b, Vec c, const float* rgb) {
    Vec u = b-a, v = c-a;
    float area = cross2(u,v);
    const Vec normal = facing(u,v,area);
    if (dot(normal,normal) == 0.f) return;
    const RGB color = light(rgb, normal);
    const float left = std::min({a.x,b.x,c.x}), right = std::max({a.x,b.x,c.x});
    const float top = std::min({a.y,b.y,c.y}), bottom = std::max({a.y,b.y,c.y});
    if (std::abs(area) <= .85f*std::max(right-left, bottom-top)) {
        hairline(buf,w,a,b,c,normal,color);
        return;
    }
    if (area < 0.f) { std::swap(u,v); area = -area; }
    const int x0 = std::max(0, int(std::ceil(left)));
    const int x1 = std::min(w-1, int(std::floor(right)));
    const int y0 = std::max(0, int(std::ceil(top)));
    const int y1 = std::min(w-1, int(std::floor(bottom)));
    const float uz = u.z/area, vz = v.z/area;
    const float tolerance = 1.e-6f*area;
    for (int y=y0; y<=y1; ++y) {
        const float dy = y-a.y, rowU = -dy*v.x, rowV = dy*u.x;
        Sample* row = buf + y*w;
        for (int x=x0; x<=x1; ++x) {
            const float dx = x-a.x;
            const float bu = rowU + dx*v.y, bv = rowV - dx*u.y;
            if (bu < -tolerance || bv < -tolerance || bu+bv > area+tolerance) continue;
            const float z = a.z + bu*uz + bv*vz;
            if (z > row[x].z) row[x] = {z, normal, color};
        }
    }
}

// Screen-space creases and short-range contact shadows. Measure distance
// from the local plane so a continuous tilted face does not shadow itself.
float detail(const Sample* buf, int w, int x, int y, const Sample& s) {
    float occlusion = 0.f, contour = 0.f;
    constexpr int directions[4][2] = {{1,0},{-1,0},{0,1},{0,-1}};
    for (const auto& dir : directions) {
        float shadow = 0.f;
        for (int r : {2,6,12}) {
            const int dx = r*dir[0], dy = r*dir[1];
            if (unsigned(x+dx) >= unsigned(w) || unsigned(y+dy) >= unsigned(w)) break;
            const Sample& t = buf[(y+dy)*w+x+dx];
            if (t.z == empty) {
                if (r == 2) contour = std::max(contour,.135f);
                continue;
            }
            const float dz = t.z - s.z;
            const float gap = dot(s.normal,{float(dx),float(-dy),dz});
            if (r == 2) {
                if (std::abs(gap) > 2.2f) contour = std::max(contour,.16f);
                else if (dot(t.normal,s.normal) < .76f) contour = std::max(contour,.075f);
            }
            if (gap > .35f && dz < 40.f) {
                const float intensity = (gap-.35f) / std::sqrt(float(r*r)+dz*dz);
                shadow = std::max(shadow, intensity*(1.f-.022f*r-.02f*std::abs(dz)));
            }
        }
        occlusion += shadow;
    }
    return std::max(.53f, 1.f - contour - .15f*occlusion);
}

int resolve(const Sample* buf, int n, unsigned char* out) {
    const int w = n*2;
    int hits = 0;
    for (int y=0; y<w; y+=2) for (int x=0; x<w; x+=2, out+=3) {
        const Sample* block = buf + y*w+x;
        int best=0, count=0, red=0, green=0, blue=0;
        for (int i : {0,1,w,w+1}) {
            const Sample& s = block[i];
            if (s.z == empty) continue;
            ++count;
            if (s.z > block[best].z) best = i;
            red += s.color.r; green += s.color.g; blue += s.color.b;
        }
        if (!count) { out[0]=slate.r; out[1]=slate.g; out[2]=slate.b; continue; }
        ++hits;
        const float k = detail(buf,w,x+(best&1),y+(best>=w),block[best]);
        out[0] = byte(.25f * (red*k + (4-count)*slate.r));
        out[1] = byte(.25f * (green*k + (4-count)*slate.g));
        out[2] = byte(.25f * (blue*k + (4-count)*slate.b));
    }
    return hits;
}
} // namespace

// All arrays are packed. Rotation is row-major. Larger camera Z wins.
// Returns the number of covered output pixels, or -1 for invalid arguments.
extern "C" int project(int n, int nv, int nt, const float* verts, const int* tris,
                       const float* colors, const float* rot, unsigned char* pixels) noexcept {
    if (!pixels || n < 1 || n > 4096 || nv < 0 || nt < 0) return -1;
    if (nv && nt && (!verts || !tris || !colors || !rot)) return -1;
    auto blank = [&]() {
        for (int i=0; i<n*n; ++i) {
            pixels[3*i]=slate.r; pixels[3*i+1]=slate.g; pixels[3*i+2]=slate.b;
        }
        return 0;
    };
    if (!nv || !nt) return blank();
    try {
        std::vector<Vec> positions(nv);
        Vec lo{-empty,-empty,-empty}, hi{empty,empty,empty};
        Vec origin{};
        for (int i=0; i<nv; ++i) {
            const float* p = verts + 3*size_t(i);
            Vec v{p[0],p[1],p[2]};
            if (!valid(v)) { positions[i] = {empty,empty,empty}; continue; }
            if (hi.x == empty) origin = v;
            v = v-origin;
            auto row = [&](int j) { return dot(v,{rot[j],rot[j+1],rot[j+2]}); };
            const Vec q{row(0),row(3),row(6)};
            positions[i] = q;
            if (!valid(q)) continue;
            lo = {std::min(lo.x,q.x),std::min(lo.y,q.y),std::min(lo.z,q.z)};
            hi = {std::max(hi.x,q.x),std::max(hi.y,q.y),std::max(hi.z,q.z)};
        }
        const float span = std::max(hi.x-lo.x,hi.y-lo.y);
        if (!(span > 0.f) || !std::isfinite(span)) return blank();
        const int w = 2*n;
        const float scale = .90f*w/span, mid = .5f*(w-1);
        const float cx = (hi.x+lo.x)*.5f, cy = (hi.y+lo.y)*.5f;
        for (Vec& p : positions) {
            p = {mid+(p.x-cx)*scale, mid-(p.y-cy)*scale, (p.z-hi.z)*scale};
        }
        std::vector<Sample> samples(size_t(w)*w);
        for (int i=0; i<nt; ++i) {
            const int* t = tris + 3*size_t(i);
            if (unsigned(t[0]) >= unsigned(nv) || unsigned(t[1]) >= unsigned(nv) ||
                unsigned(t[2]) >= unsigned(nv)) continue;
            const Vec a = positions[t[0]], b = positions[t[1]], c = positions[t[2]];
            if (valid(a) && valid(b) && valid(c))
                triangle(samples.data(),w,a,b,c,colors + 3*size_t(i));
        }
        return resolve(samples.data(),n,pixels);
    } catch (...) {
        return -1;
    }
}

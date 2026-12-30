import {DataUtils} from 'three'
import {STRIDE} from '../../shared/level.ts'
import {isSheet, surfaceID} from '../../shared/surface-id.ts'

// Reuse the light-chart slots in the software renderer's own mesh. This
// avoids unpacking half floats three times per triangle on every frame.
// Match placed() in site.wgsl so distant, subpixel tile joints don't expose
// the black void between the tiles as the player moves.
export function softwareVertices(bytes: Uint8Array) {
  const points = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
  const uv = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2)
  for (let i = 0; i < bytes.length; i += STRIDE) {
    const j = i >> 2, code = bytes[i+31]
    if (code < 8) {
      const gap = code < 4 ? .00135 : .002
      points[j] += code & 1 ? gap : -gap
      points[j+2] += code & 2 ? gap : -gap
    }
    const sheet = isSheet(surfaceID(bytes[i+15], bytes[i+30]))
    const u = uv[2*j+8], v = uv[2*j+9]
    points[j+4] = sheet ? DataUtils.fromHalfFloat(u) : u / 65535
    points[j+5] = sheet ? DataUtils.fromHalfFloat(v) : v / 65535
  }
  return points
}

// A small depth buffer for older embedded browsers with no WebGPU adapter.
// Project into homogeneous screen coordinates first. Clip at the near
// plane before dividing, so walking through a doorway never tears a wall.
export type Sample = {x:number,y:number,w:number,u:number,v:number}
export const sample = (): Sample => ({x:0,y:0,w:0,u:0,v:0})
const near = .041
const edge = 1e-9
// 16 doubles per face. Bound scratch storage even when a close-up or
// an open door exposes an unusually large number of surfaces.
const maxSlots = 65536 * 16

// Read native ImageData properties once when a texture is loaded.
export function pixelsOf({data,width,height}: ImageData) {
  let opaque=true
  for (let i=3;i<data.length;i+=4) if (data[i]!==255) {opaque=false;break}
  return {data,width,height,opaque}
}

export function project(out: Sample, matrix: ArrayLike<number>, x:number,y:number,z:number) {
  out.x = matrix[0]*x + matrix[4]*y + matrix[8]*z + matrix[12]
  out.y = matrix[1]*x + matrix[5]*y + matrix[9]*z + matrix[13]
  out.w = matrix[3]*x + matrix[7]*y + matrix[11]*z + matrix[15]
}
function intersection(a: Sample,b: Sample,out: Sample) {
  const t = (near-a.w)/(b.w-a.w)
  out.x = a.x+(b.x-a.x)*t
  out.y = a.y+(b.y-a.y)*t
  out.w = near
  out.u = a.u+(b.u-a.u)*t
  out.v = a.v+(b.v-a.v)*t
}

// Tint is in byte units. Unlit parchment, glass and decals can share
// the same perspective-correct sampling loop as the live instrument bank.
export class Raster {
  private depth: Float32Array
  // Resolve only the nearest opaque sample. At the aisle entrance a
  // pixel can be covered by six different racks, backplates and rails.
  private hits:Uint32Array
  private materials:ReturnType<typeof pixelsOf>[]=[]
  private faces=new Float64Array(4096)
  private used=0
  private pixels: Uint8ClampedArray
  private w: number
  private h: number
  private p = sample()
  private q = sample()
  red = 255
  green = 255
  blue = 255
  opacity = 1
  image?: ReturnType<typeof pixelsOf>
  repeat = false
  constructor(target: Pick<ImageData,'width'|'height'|'data'>) {
    this.w = target.width
    this.h = target.height
    this.hits = new Uint32Array(this.w*this.h)
    this.depth = new Float32Array(this.w*this.h)
    this.pixels = target.data
  }
  clear(pixels=this.pixels) {
    this.pixels=pixels
    this.used=0
    this.hits.fill(0)
    this.depth.fill(0)
    new Uint32Array(this.pixels.buffer).fill(0xff110b08)
  }
  private resolve(i:number,x:number,y:number) {
    const f=this.faces,k=this.hits[i]
    this.hits[i]=0
    const {data,width,height}=this.materials[k>>4]
    const z=f[k]+f[k+1]*x+f[k+2]*y
    let u=(f[k+3]+f[k+4]*x+f[k+5]*y)/z,v=(f[k+6]+f[k+7]*x+f[k+8]*y)/z
    if (f[k+9]) {u-=Math.floor(u);v-=Math.floor(v)}
    else {u=Math.max(0,Math.min(.999999,u));v=Math.max(0,Math.min(.999999,v))}
    const j=4*(Math.floor(u*width)+width*Math.floor(v*height))
    this.pixels[4*i]=f[k+10]*(data[j]/255)
    this.pixels[4*i+1]=f[k+11]*(data[j+1]/255)
    this.pixels[4*i+2]=f[k+12]*(data[j+2]/255)
  }
  finish() {
    if (!this.used) return
    for (let y=0,i=0;y<this.h;y++) for (let x=0;x<this.w;x++,i++)
      if (this.hits[i]) this.resolve(i,x,y)
    this.materials.length=0
    this.used=0
  }
  triangle(a: Sample,b: Sample,c: Sample) {
    if (a.w>=near && b.w>=near && c.w>=near) return this.fill(a,b,c)
    if (a.w<near && b.w<near && c.w<near) return
    // Rotate the corner on the opposite side from the other two into A.
    if ((b.w<near)!==(c.w<near)) {
      const t=a
      if ((a.w<near)===(b.w<near)) {a=c;c=b;b=t}
      else {a=b;b=c;c=t}
    }
    intersection(a,b,this.p)
    intersection(a,c,this.q)
    if (a.w>=near) this.fill(a,this.p,this.q)
    else {
      this.fill(this.p,b,c)
      this.fill(this.p,c,this.q)
    }
  }
  private fill(a: Sample,b: Sample,c: Sample) {
    const w=this.w,h=this.h,za=1/a.w,zb=1/b.w,zc=1/c.w
    const ax=(1+a.x*za)*w*.5,ay=(1-a.y*za)*h*.5
    const bx=(1+b.x*zb)*w*.5,by=(1-b.y*zb)*h*.5
    const cx=(1+c.x*zc)*w*.5,cy=(1-c.y*zc)*h*.5
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if (this.opacity===1 ? area>=-.02 : Math.abs(area)<.02) return
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5-edge))
    const x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5+edge))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5-edge))
    const y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5+edge))
    if (x1<x0 || y1<y0) return
    const dx=(cy-ay)/area,dy=(ax-cx)/area,ex=(ay-by)/area,ey=(bx-ax)/area
    const image=this.image,bytes=image?.data,pixels=this.pixels,depth=this.depth
    const {red,green,blue,opacity,repeat}=this
    const scale=opacity<1?.9997:1
    const width=image?.width??0,height=image?.height??0
    // Cache planes for 1/w, u/w and v/w at pixel centers. Transparent
    // surfaces still blend immediately against the preceding winner.
    let face=0
    if (opacity===1 && image?.opaque) {
      if (this.used+16>=maxSlots) this.finish()
      face=this.used+=16
      if (face>=this.faces.length) {
        const grown=new Float64Array(this.faces.length*2)
        grown.set(this.faces)
        this.faces=grown
      }
      const f=this.faces
      this.materials[face>>4]=image
      const t=dx*(.5-ax)+dy*(.5-ay),s=ex*(.5-ax)+ey*(.5-ay)
      const U=a.u*za,V=a.v*za,dU=b.u*zb-U,eU=c.u*zc-U,dV=b.v*zb-V,eV=c.v*zc-V
      f[face]=za+(zb-za)*t+(zc-za)*s
      f[face+1]=(zb-za)*dx+(zc-za)*ex
      f[face+2]=(zb-za)*dy+(zc-za)*ey
      f[face+3]=U+dU*t+eU*s
      f[face+4]=dU*dx+eU*ex
      f[face+5]=dU*dy+eU*ey
      f[face+6]=V+dV*t+eV*s
      f[face+7]=dV*dx+eV*ex
      f[face+8]=dV*dy+eV*ey
      f[face+9]=+repeat
      f[face+10]=red
      f[face+11]=green
      f[face+12]=blue
    }
    // Intersect the three barycentric half-planes with each row. Most
    // bounds in the aisle belong to long thin triangles (rails and wires).
    // Never walk a rectangle of empty pixels around a diagonal edge.
    const span=x1-x0, sum=dx+ex
    const tx=dx*(x0+.5-ax), sx=ex*(x0+.5-ax)
    for (let y=y0;y<=y1;y++) {
      let t=tx+dy*(y+.5-ay),s=sx+ey*(y+.5-ay)
      let start=0,end=span
      if (dx>0) start=Math.max(start,(-edge-t)/dx)
      else if (dx<0) end=Math.min(end,(-edge-t)/dx)
      else if (t< -edge) continue
      if (ex>0) start=Math.max(start,(-edge-s)/ex)
      else if (ex<0) end=Math.min(end,(-edge-s)/ex)
      else if (s< -edge) continue
      if (sum>0) end=Math.min(end,(1+edge-t-s)/sum)
      else if (sum<0) start=Math.max(start,(1+edge-t-s)/sum)
      else if (t+s>1+edge) continue
      start=Math.ceil(start)
      if (start>end) continue
      t+=dx*start
      s+=ex*start
      if (face) {
        for (let x=start,i=y*w+x0+start;x<=end;x++,i++,t+=dx,s+=ex) {
          const z=(1-t-s)*za+t*zb+s*zc
          if (z>=depth[i]) {depth[i]=z;this.hits[i]=face}
        }
        continue
      }
      for (let x=start,i=y*w+x0+start;x<=end;x++,i++,t+=dx,s+=ex) {
        const A=(1-t-s)*za,B=t*zb,C=s*zc,z=A+B+C
        if (z<depth[i]*scale) continue
        if (this.hits[i]) this.resolve(i,x0+x,y)
        let r=red,g=green,bv=blue,alpha=opacity
        if (bytes) {
          let u=(A*a.u+B*b.u+C*c.u)/z,v=(A*a.v+B*b.v+C*c.v)/z
          if (repeat) {u-=Math.floor(u);v-=Math.floor(v)}
          else {u=Math.max(0,Math.min(.999999,u));v=Math.max(0,Math.min(.999999,v))}
          const j=4*(Math.floor(u*width)+width*Math.floor(v*height))
          alpha*=bytes[j+3]/255
          r*=bytes[j]/255
          g*=bytes[j+1]/255
          bv*=bytes[j+2]/255
        }
        const j=i*4
        if (opacity===1) depth[i]=z
        if (alpha===1) {
          pixels[j]=r
          pixels[j+1]=g
          pixels[j+2]=bv
        } else if (alpha>0) {
          pixels[j]=r*alpha+pixels[j]*(1-alpha)
          pixels[j+1]=g*alpha+pixels[j+1]*(1-alpha)
          pixels[j+2]=bv*alpha+pixels[j+2]*(1-alpha)
        }
      }
    }
  }
}

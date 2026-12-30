// A small depth buffer for older embedded browsers with no WebGPU adapter.
// Project into homogeneous screen coordinates first. Clip at the near
// plane before dividing, so walking through a doorway never tears a wall.
export type Sample = {x:number,y:number,w:number,u:number,v:number}
export const sample = (): Sample => ({x:0,y:0,w:0,u:0,v:0})
const near = .041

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
  private pixels: Uint8ClampedArray
  private w: number
  private h: number
  private p = sample()
  private q = sample()
  red = 255
  green = 255
  blue = 255
  opacity = 1
  image?: ImageData
  repeat = false
  constructor(target: ImageData) {
    this.w = target.width
    this.h = target.height
    this.depth = new Float32Array(this.w*this.h)
    this.pixels = target.data
  }
  clear() {
    this.depth.fill(0)
    new Uint32Array(this.pixels.buffer).fill(0xff110b08)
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
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5))
    const x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5))
    const y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5))
    if (x1<x0 || y1<y0) return
    const dx=(cy-ay)/area,dy=(ax-cx)/area,ex=(ay-by)/area,ey=(bx-ax)/area
    const image=this.image,bytes=image?.data,pixels=this.pixels,depth=this.depth
    const {red,green,blue,opacity,repeat}=this
    for (let y=y0;y<=y1;y++) {
      let t=dx*(x0+.5-ax)+dy*(y+.5-ay),s=ex*(x0+.5-ax)+ey*(y+.5-ay)
      for (let x=x0,i=y*w+x0;x<=x1;x++,i++,t+=dx,s+=ex) {
        if (t<0 || s<0 || t+s>1) continue
        const A=(1-t-s)*za,B=t*zb,C=s*zc,z=A+B+C
        if (z<depth[i]*(opacity<1?.9997:1)) continue
        let r=red,g=green,bv=blue,alpha=opacity
        if (image && bytes) {
          let u=(A*a.u+B*b.u+C*c.u)/z,v=(A*a.v+B*b.v+C*c.v)/z
          if (repeat) {u-=Math.floor(u);v-=Math.floor(v)}
          else {u=Math.max(0,Math.min(.999999,u));v=Math.max(0,Math.min(.999999,v))}
          const j=4*(Math.floor(u*image.width)+image.width*Math.floor(v*image.height))
          alpha*=bytes[j+3]/255
          r*=bytes[j]/255
          g*=bytes[j+1]/255
          bv*=bytes[j+2]/255
        }
        if (opacity===1) depth[i]=z
        const j=i*4
        pixels[j]=r*alpha+pixels[j]*(1-alpha)
        pixels[j+1]=g*alpha+pixels[j+1]*(1-alpha)
        pixels[j+2]=bv*alpha+pixels[j+2]*(1-alpha)
      }
    }
  }
}

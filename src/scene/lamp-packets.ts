import {across,lampSide} from '../../shared/fixture-depth.ts'

// Coarse 20×20 max-depth grid per 160×160 lamp tile (8×8 texel blocks).
// Used only for conservative voxel culling: a lamp is omitted from an
// interior 0.5 m voxel only when the minimum possible shadow-test reference
// depth across the padded voxel strictly exceeds the maximum depth stored
// anywhere in the voxel's conservative projected footprint.
const blockShift=3,gridSide=lampSide>>blockShift,gridArea=gridSide*gridSide

function buildMaxDepth(depth:Uint16Array){
 const tileRow=across*lampSide
 const lampCount=Math.min(512,across*Math.floor(depth.length/(tileRow*lampSide)))
 const grid=new Uint16Array(lampCount*gridArea)
 for(let id=0;id<lampCount;id++){
  const tileX=(id%across)*lampSide,tileY=Math.floor(id/across)*lampSide
  const dst=id*gridArea
  for(let by=0;by<gridSide;by++){
   const y0=tileY+(by<<blockShift)
   for(let bx=0;bx<gridSide;bx++){
    const x0=tileX+(bx<<blockShift)
    let maxD=0
    for(let dy=0;dy<8;dy++){
     const row=(y0+dy)*tileRow+x0
     for(let dx=0;dx<8;dx++){
      const v=depth[row+dx]
      if(v>maxD)maxD=v
     }
    }
    grid[dst+by*gridSide+bx]=maxD
   }
  }
 }
 return {grid,lampCount}
}

function voxelShadowed(
 id:number,X:number,Y:number,Z:number,
 light:Float32Array,axes:Float32Array,planes:Float64Array,
 maxGrid:Uint16Array
){
 const l=8*id,lx=light[l],ly=light[l+1],lz=light[l+2],range=light[l+3]
 if(Math.abs(lx-X)<.36&&Math.abs(ly-Y)<.36&&Math.abs(lz-Z)<.36)return false
 const j=4*id,nx=planes[j],ny=planes[j+1],nz=planes[j+2]
 const Ux=axes[l],Uy=axes[l+1],Uz=axes[l+2]
 const Vx=axes[l+4],Vy=axes[l+5],Vz=axes[l+6]
 const down=ny<-.99999
 let minQx=Infinity,maxQx=-Infinity,minQy=Infinity,maxQy=-Infinity
 const hs=.255
 // The nearest point can lie on a face or an edge, inside the eight
 // corners. Use distance to the entire padded box for the shadow bound.
 const tx=Math.max(0,Math.abs(lx-X)-hs)
 const ty=Math.max(0,Math.abs(ly-Y)-hs)
 const tz=Math.max(0,Math.abs(lz-Z)-hs)
 const minDist2=tx*tx+ty*ty+tz*tz
 // Within one quadrant the projection is a ratio of affine functions
 // with a positive denominator, so its extrema are at the vertices. A
 // crease across a projection axis can have an interior extremum.
 let quadrant=-1
 for(let sz=-1;sz<=1;sz+=2){
  const Dz=lz-(Z+sz*hs)
  for(let sy=-1;sy<=1;sy+=2){
   const Dy=ly-(Y+sy*hs)
   for(let sx=-1;sx<=1;sx+=2){
    const Dx=lx-(X+sx*hs)
    const h=-(Dx*nx+Dy*ny+Dz*nz)
    if(h<=.02)return false
    const ax=down?-Dx:-(Dx*Ux+Dy*Uy+Dz*Uz)
    const ay=down?-Dz:-(Dx*Vx+Dy*Vy+Dz*Vz)
    const sector=(ax<0?1:0)|(ay<0?2:0)
    if(quadrant!==-1&&quadrant!==sector)return false
    quadrant=sector
    const inv=1/(Math.abs(ax)+Math.abs(ay)+h)
    const qx=(ax+ay)*inv,qy=(ay-ax)*inv
    if(qx<minQx)minQx=qx
    if(qx>maxQx)maxQx=qx
    if(qy<minQy)minQy=qy
    if(qy>maxQy)maxQy=qy
   }
  }
 }
 // Shader bias <= .002 + dist * .044; subtract extra safety margin.
 const minRef=(Math.sqrt(minDist2)*.955-.004)/range
 if(minRef<=0)return false
 // Expand projected bounds by 2 texels to cover PCF footprint and rounding.
 const tx0=Math.max(0,Math.floor((minQx+1)*80)-2)
 const tx1=Math.min(lampSide-1,Math.ceil((maxQx+1)*80)+2)
 const ty0=Math.max(0,Math.floor((minQy+1)*80)-2)
 const ty1=Math.min(lampSide-1,Math.ceil((maxQy+1)*80)+2)
 const bx0=tx0>>blockShift,bx1=tx1>>blockShift
 const by0=ty0>>blockShift,by1=ty1>>blockShift
 const base=id*gridArea
 let maxD=0
 for(let by=by0;by<=by1;by++){
  const row=base+by*gridSide
  for(let bx=bx0;bx<=bx1;bx++){
   const v=maxGrid[row+bx]
   if(v>maxD)maxD=v
  }
 }
 return minRef>(maxD+1)/65535
}

/** Subdivide the existing 2 m lookup cells without adding or reordering
 * fixtures. Omit diffuse-only sources, fully shadowed cells and lights
 * outside their range or emitting half-space.
 * Keep edge cells unculled, since the shader clamps exterior geometry.
 * Every surviving lookup packs all three quality budgets into one texel.
 */
export function packets(keys:Uint16Array,light:Float32Array,axes:Float32Array,diffuseOnly?:Uint8Array,depth?:Uint16Array){
 const width=24*4,ny=4*4,nz=25*4
 const data=new Uint32Array(width*ny*nz*4)
 const planes=new Float64Array(512*4)
 const margin=.002
 const shadows=depth&&depth.length>=lampSide*lampSide?buildMaxDepth(depth):undefined
 for(let i=0;i<512;i++){
  const l=8*i
  const nx=axes[l+1]*axes[l+6]-axes[l+2]*axes[l+5]
  const ny=axes[l+2]*axes[l+4]-axes[l]*axes[l+6]
  const nz=axes[l]*axes[l+5]-axes[l+1]*axes[l+4]
  planes.set([nx,ny,nz,.25*(Math.abs(nx)+Math.abs(ny)+Math.abs(nz))+margin],4*i)
 }
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<width;x++){
  const row=12*((x>>2)+24*((y>>2)+4*(z>>2)))
  const p=4*(x+width*(y+ny*z))
  const edge=x===0||x===width-1||y===0||y===ny-1||z===0||z===nz-1
  const X=x*.5-22.75,Y=y*.5-.75,Z=z*.5-25.75
  let full=0,low=0,mid=0
  for(let k=0;k<12;k++){
   const id=keys[row+k]
   if(id===65535)break
   if(diffuseOnly?.[id])continue
   if(!edge){
    const l=8*id
    const dx=light[l]-X,dy=light[l+1]-Y,dz=light[l+2]-Z
    const tx=Math.max(0,Math.abs(dx)-.25)
    const ty=Math.max(0,Math.abs(dy)-.25)
    const tz=Math.max(0,Math.abs(dz)-.25)
    const r=light[l+3]+margin
    if(tx*tx+ty*ty+tz*tz>r*r)continue
    const j=4*id
    if(dx*planes[j]+dy*planes[j+1]+dz*planes[j+2]>planes[j+3])continue
    if(shadows&&id<shadows.lampCount&&voxelShadowed(id,X,Y,Z,light,axes,planes,shadows.grid))continue
   }
   // Three 9-bit indices per channel and three independent 5-bit counts
   // in RGB. Keeping low and mid counts preserves the old cutoff.
   data[p+(full&3)]|=id<<((full>>2)*9)
   if(k<4)low++
   if(k<8)mid++
   full++
  }
  data[p]|=full<<27
  data[p+1]|=low<<27
  data[p+2]|=mid<<27
 }
 return {width,height:ny*nz,data}
}

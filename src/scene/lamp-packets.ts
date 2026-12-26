/** Subdivide the existing 2 m lookup cells without adding or reordering
 * fixtures. Omit diffuse-only sources and lights outside their range or emitting half-space.
 * Keep edge cells unculled, since the shader clamps exterior geometry.
 * Every surviving lookup packs all three quality budgets into one texel.
 */
export function packets(keys:Uint16Array,light:Float32Array,axes:Float32Array,diffuseOnly?:Uint8Array){
 const width=24*4,ny=4*4,nz=25*4
 const data=new Uint32Array(width*ny*nz*4)
 const planes=new Float64Array(512*4)
 const margin=.002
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

/** Packed UV quality measured on the geometric tangent plane. Counts are
 * reported alongside physical area because fasteners dwarf walls in count.
 * Head-on texel density and anisotropy are intrinsic, not camera-dependent. */
export type Metric={
 area:number; uvArea:number; stretch:number; density:number; normal:number
}
export const metric=():Metric=>({area:0,uvArea:0,stretch:0,density:0,normal:0})
export function inspect(m:Metric,xyz:Float32Array,packed:Int8Array,uv:Float32Array,
                        a:number,b:number,c:number,w:number,h:number){
 const i=a*8,j=b*8,k=c*8
 const ax=xyz[j]-xyz[i],ay=xyz[j+1]-xyz[i+1],az=xyz[j+2]-xyz[i+2]
 const bx=xyz[k]-xyz[i],by=xyz[k+1]-xyz[i+1],bz=xyz[k+2]-xyz[i+2]
 const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
 const g=Math.sqrt(nx*nx+ny*ny+nz*nz)
 const p=a*32+12,q=b*32+12,r=c*32+12
 m.normal=g?(nx*(packed[p]+packed[q]+packed[r])+ny*(packed[p+1]+packed[q+1]+packed[r+1])+nz*(packed[p+2]+packed[q+2]+packed[r+2]))/(g*381):0
 const ux=(uv[2*b]-uv[2*a])*w,uy=(uv[2*b+1]-uv[2*a+1])*h
 const vx=(uv[2*c]-uv[2*a])*w,vy=(uv[2*c+1]-uv[2*a+1])*h
 const det=ux*vy-uy*vx
 m.area=.5*g;m.uvArea=.5*det
 if(!g||!det){m.stretch=Infinity;m.density=0;return}
 const g11=ax*ax+ay*ay+az*az,g22=bx*bx+by*by+bz*bz,g12=ax*bx+ay*by+az*bz
 const trace=(g22*(ux*ux+uy*uy)+g11*(vx*vx+vy*vy)-2*g12*(ux*vx+uy*vy))
 const ratio=Math.max(1,trace/(2*g*Math.abs(det)))
 m.stretch=ratio+Math.sqrt((ratio-1)*(ratio+1))
 m.density=Math.sqrt(Math.abs(det)/g)
}
export type Total={n:number;m2:number}
export type Values=Record<'all'|'empty'|'collapsed'|'anisotropic'|'backward'|'opposite'|'sparse'|'mirrored'|'stretched'|'stretchedOrCollapsed',Total>
export function values():Values{
 const fresh=()=>({n:0,m2:0})
 return {all:fresh(),empty:fresh(),collapsed:fresh(),anisotropic:fresh(),backward:fresh(),opposite:fresh(),sparse:fresh(),mirrored:fresh(),stretched:fresh(),stretchedOrCollapsed:fresh()}
}
export function combine(t:Values,s:Values){
 for(const key of Object.keys(s) as (keyof Values)[]){
  t[key].n+=s[key].n;t[key].m2+=s[key].m2
 }
}
export function tally(t:Values,x:Metric){
 const s=x.area
 t.all.n++; t.all.m2+=s
 if(!s){t.empty.n++;return}
 if(x.normal<0){t.opposite.n++;t.opposite.m2+=s}
 if(x.normal<-.5){t.backward.n++;t.backward.m2+=s}
 if(x.uvArea>0){t.mirrored.n++;t.mirrored.m2+=s}
 if(!x.uvArea||x.stretch>32){t.stretchedOrCollapsed.n++;t.stretchedOrCollapsed.m2+=s}
 if(!x.uvArea){t.collapsed.n++;t.collapsed.m2+=s;return}
 if(x.stretch>32){t.stretched.n++;t.stretched.m2+=s}
 if(x.stretch>4){t.anisotropic.n++;t.anisotropic.m2+=s}
 if(x.density<512){t.sparse.n++;t.sparse.m2+=s}
}

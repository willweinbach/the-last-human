/** CPU material conversion in the native UV basis. Keep this aligned with the
 * resident maps in tools/materials.ts. Compute gradients before subdividing
 * the scan so a tile boundary can never appear in its tangent field. */
import {scans,type Sheet} from '../../shared/library.ts'
import {type Plate} from '../../shared/plates.ts'

export type Name=Sheet|Plate
export type Treatment={sheet:boolean;blend:boolean;neutral:boolean;slope:number;variation:number}
const panels=new Set<Sheet>(['servers','accelerators','switches','rackback','drives','distribution','transformer','heatexchanger','vaultDrives','patchframe','powerShelf','cooling','busbar','circuitBoard','airBank','patchRear','rain'])
export function treatment(name:Name):Treatment{
 if(!Object.hasOwn(scans,name)){
  // A fitted photo may already contain a dark line for a recess. Keep its
  // inferred relief very shallow, especially along hard ink and metal edges.
  return {sheet:false,blend:false,neutral:false,slope:.034,variation:.047}
 }
 const id=name as Sheet
 const [,slope,variation,neutral]=scans[id]
 return {sheet:true,blend:!panels.has(id),slope,variation,neutral}
}
const clamp=(x:number,l=0,h=255)=>Math.min(h,Math.max(l,x))

/** Match opposite edges only on seamless substrates. Panels retain the
 * photographed borders, exactly as in their coarse resident representation. */
function matchEdges(rgb:Uint8Array,w:number,h:number){
 for(const [step,pitch,n,lines] of [[3,w*3,w,h],[w*3,3,h,w]]){
  const guard=Math.min(n>>1,Math.max(6,n>>>5))
  for(let line=0;line<lines;line++)for(let c=0;c<3;c++){
   const left=line*pitch+c,right=left+(n-1)*step
   let diff=0
   for(let j=0;j<3;j++)diff+=(rgb[right-step*j]-rgb[left+step*j])/3
   for(let j=0;j<guard;j++){
    const x=j*step,u=j/guard,weight=.5*(1-u)*(1-u)*(1+2*u)
    const delta=rgb[right-x]-rgb[left+x]
    const v=(diff+(delta-diff)*Math.exp(-j*.49))*weight
    rgb[left+x]=clamp(Math.round(rgb[left+x]+v))
    rgb[right-x]=clamp(Math.round(rgb[right-x]-v))
   }
  }
 }
}
function taps(n:number,pitch:number,wrap:boolean){
 const positions=new Int32Array(n+6)
 for(let i=-3;i<n+3;i++)positions[i+3]=(wrap?(i+n)%n:clamp(i,0,n-1))*pitch
 return positions
}

/** Consumes an owned RGB8 buffer. Registered normals keep increasing U in R
 * and increasing V in G even when the texture storage is transposed later. */
export function materialMaps(rgb:Buffer,w:number,h:number,t:Treatment){
 if(w<6||h<6||rgb.length!==3*w*h)throw Error('Bad native RGB8 span')
 if(t.blend)matchEdges(rgb,w,h)
 const luma=new Float32Array(w*h)
 let mean=0,second=0
 for(let k=0;k<luma.length;k++){
  luma[k]=(rgb[k*3]*.2126+rgb[k*3+1]*.7152+rgb[k*3+2]*.0722)/255
  const y=luma[k]
  mean+=y;second+=y*y
 }
 mean/=luma.length
 const std=Math.sqrt(Math.max(0,second/luma.length-mean*mean))
 if(std<.001)throw Error('Flat native image')
 const range=Math.max(.021,std),ratio=t.slope/Math.max(.02,std),span=clamp(440*std,13,23)
 if(t.neutral)for(let j=0;j<luma.length;j++){
  rgb[j*3]=rgb[j*3+1]=rgb[j*3+2]=clamp(Math.round(187+span*clamp((luma[j]-mean)/range,-5,3)))
 }
 const detail=Buffer.allocUnsafe(rgb.length)
 const u=taps(w,1,t.sheet),v=taps(h,w,t.sheet)
 const limit=t.sheet?126:10
 for(let y=0;y<h;y++){
  const r=y*w,y0=v[y],y2=v[y+2],y4=v[y+4],y6=v[y+6]
  for(let x=0;x<w;x++){
   const k=x+r
   const dx=(luma[r+u[x+2]]-luma[r+u[x+4]])*.32+(luma[r+u[x]]-luma[r+u[x+6]])*.098
   const dy=(luma[y2+x]-luma[y4+x])*.32+(luma[y0+x]-luma[y6+x])*.098
   const scale=ratio/Math.sqrt(1+ratio*ratio*(dx*dx+dy*dy))
   detail[k*3]=Math.round(128+clamp(dx*scale*126,-limit,limit))
   detail[k*3+1]=Math.round(128+clamp(dy*scale*126,-limit,limit))
   detail[k*3+2]=clamp(Math.round(128-t.variation*80*clamp((luma[k]-mean)/range,-4,4)))
  }
 }
 return {rgb,detail}
}

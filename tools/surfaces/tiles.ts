import sharp,{type WebpOptions} from 'sharp'

export const layout={version:1,width:640,height:540,gutter:16,columns:6,rows:4} as const
const {width,height,gutter,columns,rows}=layout
export const count=columns*rows
export const nativeW=width*columns,nativeH=height*rows
export const tileW=width+gutter*2,tileH=height+gutter*2
export const codec={quality:95,effort:4,smartSubsample:true} as const
// RGB contains three independent physical measurements in a sheet detail
// page. Preserve all three channels at full resolution rather than chroma-
// subsampling the two high-frequency normal slopes along with roughness.
export const sheetCodec={quality:50,nearLossless:true,effort:1} as const

/** A portrait is transposed on storage, never rotated. Both UV axes stay
 * positive. We can share one resident tile array and all 24 page numbers. */
export function extract(data:Uint8Array,index:number,portrait:boolean,wrap:boolean){
 if(!Number.isInteger(index)||index<0||index>=count)throw Error('Invalid page number')
 if(data.length!==nativeW*nativeH*3)throw Error('Wrong RGB8 length')
 const x0=(index%columns)*width-gutter,y0=Math.floor(index/columns)*height-gutter
 const sample=(v:number,n:number)=>wrap?(v+n)%n:Math.max(0,Math.min(n-1,v))
 const xOffsets=new Int32Array(tileW)
 for(let x=0;x<tileW;x++)xOffsets[x]=sample(x0+x,nativeW)*(portrait?nativeH:1)*3
 const out=Buffer.allocUnsafe(tileW*tileH*3)
 for(let y=0;y<tileH;y++){
  const row=sample(y0+y,nativeH)*(portrait?1:nativeW)*3
  let k=y*tileW*3
  for(let x=0;x<tileW;x++){
   const j=row+xOffsets[x]
   out[k++]=data[j];out[k++]=data[j+1];out[k++]=data[j+2]
  }
 }
 return out
}
export function encode(image:Uint8Array,settings:WebpOptions=codec){
 return sharp(image,{raw:{width:tileW,height:tileH,channels:3}}).webp(settings).toBuffer()
}
/** One HTTP request provides albedo and its exact registered surface response. */
export function pack(color:Buffer,detail:Buffer){
 const out=Buffer.allocUnsafe(4+color.length+detail.length)
 out.writeUInt32LE(color.length,0)
 color.copy(out,4);detail.copy(out,4+color.length)
 return out
}

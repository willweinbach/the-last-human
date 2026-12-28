/** Blur only the difference along a join. Carrying a separate offset down
 * each row for the entire blend width paints parallel streaks on brushed
 * metal and rubber. Three circular box filters also keep the corners joined. */
function average(input:Float64Array,radius:number){
 const n=input.length,output=new Float64Array(n)
 let total=0
 for(let i=-radius;i<=radius;i++)total+=input[(i+n)%n]
 for(let i=0;i<n;i++){
  output[i]=total/(2*radius+1)
  total+=input[(i+radius+1)%n]-input[(i-radius+n)%n]
 }
 return output
}

export function matchEdges(rgb:Uint8Array,width:number,height=width){
 if(width<2||height<2||rgb.length!==width*height*3)throw Error('Bad edge span')
 const byte=(v:number)=>Math.max(0,Math.min(255,Math.round(v)))
 for(const [step,pitch,across,along] of [[3,3*width,width,height],[3*width,3,height,width]]){
  const band=Math.min(across>>1,Math.max(6,across>>>5))
  const samples=Math.min(8,band)
  const radius=Math.min(40,along>>1,Math.max(2,Math.round(along/24)))
  const broad=new Float64Array(band),fine=new Float64Array(band)
  for(let j=0;j<band;j++){
   const u=j/band,taper=.5*(1-u)*(1-u)*(1+2*u)
   fine[j]=taper*Math.exp(-j*.49)
   broad[j]=taper-fine[j]
  }
  for(let channel=0;channel<3;channel++){
   let difference=new Float64Array(along)
   for(let i=0;i<along;i++){
    const left=i*pitch+channel,right=left+step*(across-1)
    let v=0
    for(let j=0;j<samples;j++)v+=rgb[right-step*j]-rgb[left+step*j]
    difference[i]=v/samples
   }
   for(let pass=0;pass<3;pass++)difference=average(difference,radius)
   for(let i=0;i<along;i++){
    const left=i*pitch+channel,right=left+step*(across-1)
    for(let j=0;j<band;j++){
     const l=left+j*step,r=right-j*step
     const change=broad[j]*difference[i]+fine[j]*(rgb[r]-rgb[l])
     rgb[l]=byte(rgb[l]+change)
     rgb[r]=byte(rgb[r]-change)
    }
   }
  }
 }
}

// Only flat connected planes receive a lightmap. Cross-check the cheap
// shader test against the packed atlas, including bevels whose endpoints
// were copied from adjacent faces. Use row intervals to avoid a second
// full-resolution image during staging.
export function checkLightCharts(width:number,height:number,charts:Uint8Array,vertices:Uint8Array,indices:Uint32Array){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<4||height<4||width>8192||height>8192)
  throw Error('Invalid light atlas dimensions')
 if(charts.byteLength%80||vertices.byteLength%32||indices.length%3)throw Error('Invalid light chart buffers')
 const c=new Float32Array(charts.buffer,charts.byteOffset,charts.byteLength/4)
 const v=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/4)
 const rows=Array.from({length:height},():number[]=>[])
 for(let i=0;i<c.length;i+=20){
  const x=c[i],y=c[i+1],w=c[i+2],h=c[i+3]
  if(![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<4||h<4||x+w>width||y+h>height)
   throw Error('Invalid light chart '+i/20)
  for(let j=y;j<y+h;j++)rows[j].push(i)
 }
 for(const row of rows){
  row.sort((a,b)=>c[a]-c[b])
  let end=0
  for(const i of row){
   if(c[i]<end)throw Error('Overlapping light chart '+i/20)
   end=c[i]+c[i+2]
  }
 }
 function owner(uv:number){
  if(!uv)return -1
  const x=(uv&65535)*width/65535,y=(uv>>>16)*height/65535
  const row=rows[Math.floor(y)]??[]
  let l=0,r=row.length
  while(l<r){
   const j=(l+r)>>>1
   if(c[row[j]]<=x)l=j+1
   else r=j
  }
  const i=row[l-1]
  if(!l||x<c[i]+1||y<c[i+1]+1||x>c[i]+c[i+2]-1||y>c[i+1]+c[i+3]-1)
   throw Error('Light UV outside guarded chart')
  return i
 }
 // A cross-chart normal chord of at least one puts the gameplay
 // variance threshold safely inside the atlas gutter (under 0.17 texel
 // of address drift at 8192 resolution). No restriction on unlit edges.
 function separated(i:number,j:number,a:number,b:number){
  if(i<0||j<0||i===j)return true
  const u=v[a+3],w=v[b+3]
  const dx=(u<<24>>24)-(w<<24>>24),dy=(u<<16>>24)-(w<<16>>24),dz=(u<<8>>24)-(w<<8>>24)
  return dx*dx+dy*dy+dz*dz>=127*127
 }
 let planes=0,edges=0
 for(let j=0;j<indices.length;j+=3){
  const a=8*indices[j],b=8*indices[j+1],d=8*indices[j+2]
  if(Math.max(a,b,d)>=v.length)throw Error('Invalid light chart index at triangle '+j/3)
  const u=v[a+5],t=v[b+5],s=v[d+5]
  if(!(u|t|s))continue
  const i=owner(u),k=owner(t),m=owner(s)
  const one=i===k&&i===m
  const flat=(((v[a+3]^v[b+3])|(v[a+3]^v[d+3]))&0xffffff)===0
  if(one){
   if(!flat)throw Error('Light chart has changing normals at triangle '+j/3)
   planes++
  }else{
   if(Math.min(v[a+7]>>>24,v[b+7]>>>24,v[d+7]>>>24)<8)
    throw Error('Floor tile crosses light charts at triangle '+j/3)
   if(!separated(i,k,a,b)||!separated(k,m,b,d)||!separated(m,i,d,a))
    throw Error('Insufficient normal separation between light charts at triangle '+j/3)
   edges++
  }
 }
 return {planes,edges}
}

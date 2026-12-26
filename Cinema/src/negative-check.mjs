/** Decode every master. Check cadence, abrupt luminance discontinuities,
 * lettersafe framing and the edges of the native alpha performances. */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import sharp from 'sharp'
const edit=JSON.parse(readFileSync('edit.json'))
const dir=process.env.NEGATIVES||'work/master',report=process.env.REPORT||'work/check'
const stages=process.argv.slice(2)
const W=352,H=Math.round(2160*W/4096)
sharp.concurrency(1);sharp.cache(false)
mkdirSync(report,{recursive:true})
async function inspect(s){
 const list=[],folder=dir+'/'+(s.actor||s.name),I=s.in||1,N=s.end-s.start
 const clear=['portrait','title'].includes(s.stage)
 let prev=null,two=null
 for(let f=I;f<I+N;f++){
  const file=folder+'/'+String(f).padStart(4,'0')+'.png'
  if(!existsSync(file)&&process.env.PARTIAL)continue
  const img=sharp(file,{failOn:'warning'}),{width,height,hasAlpha,depth}=await img.metadata()
  if(width!==4096||height!==2160||depth!=='ushort'||clear&&!hasAlpha)throw Error('Expected 16-bit native master '+file)
  const pixels=await img.ensureAlpha().resize(W,H,{fit:'fill',kernel:'linear'}).raw().toBuffer()
  const current=new Float32Array(W*H)
  let mass=0,cnt=0,sat=0,step=0,max=0,acc=0,edge=0,ix=W,iy=H,jx=0,jy=0
  for(let i=0;i<W*H;i++){
   const x=i%W,y=Math.floor(i/W),p=i*4,a=pixels[p+3]/255
   if(a>.05){
    ix=Math.min(x,ix);jx=Math.max(x,jx);iy=Math.min(y,iy);jy=Math.max(y,jy)
   }
   const l=(.2126*pixels[p]+.7152*pixels[p+1]+.0722*pixels[p+2])*a
   current[i]=l;mass+=l;cnt+=a
   if(prev){
    const delta=Math.abs(l-prev[i]);max=Math.max(max,delta);step+=delta
    if(two)acc+=Math.abs(l-2*prev[i]+two[i])
   }
   if(x&&y)edge+=Math.abs(current[i-1]-l)+Math.abs(current[i-W]-l)
   if(l>=253)sat++
  }
  if(cnt<.01*W*H||mass/cnt<.3)throw Error('Insufficient exposure in '+file)
  if(prev&&step<.0001*W*H&&!s.hold)throw Error('Unexpected duplicate '+file)
  list.push({f,ix,jx,iy,jy,mean:mass/cnt,sat:sat/cnt,edge:edge/cnt,mae:step/W/H,acc:acc/W/H,peak:max})
  two=prev;prev=current
 }
 if(!list.length)throw Error('No frames for '+s.name)
 const max=k=>Math.max(...list.map(v=>v[k])),min=k=>Math.min(...list.map(v=>v[k]))
 const out={name:s.name,frames:list.length,bounds:[min('ix'),min('iy'),max('jx'),max('jy')],mean:[min('mean'),max('mean')],peakClipped:max('sat'),maxDelta:max('mae'),maxDeltaFrame:list.find(x=>x.mae===max('mae')).f,peakAcceleration:max('acc')}
 console.log(JSON.stringify(out,(k,x)=>typeof x==='number'?Math.round(10000*x)/10000:x))
 writeFileSync(report+'/'+s.name+'.json',JSON.stringify({out,frames:list},null,2))
}
for(const s of edit.shots)if(!stages.length||stages.includes(s.name))await inspect(s)

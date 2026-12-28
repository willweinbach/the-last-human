/**
 * Camera-ready artwork. No raster input. Draw type and the manufacturing
 * patterns at the native plate dimensions. Keep the previous photographs
 * and their separate source certificates intact.
 */
import {createCanvas,GlobalFonts,Path2D} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {printFiling} from '../../src/scene/note-print.ts'
import {seeded} from '../../shared/site.ts'
import {nativeW,nativeH} from './tiles.ts'
import sharp from 'sharp'

const sha=(data:Buffer)=>createHash('sha256').update(data).digest('hex')
const root='output/press'
const previous='design/native/press.json'
const update=process.argv.includes('--proof')
const recorded=existsSync(previous)?JSON.parse(readFileSync(previous,'utf8')):{}
const master:Record<string,unknown>={}
mkdirSync(root,{recursive:true})
for(const family of ['MessinaSans','MessinaSansMono'])for(const weight of ['Regular','SemiBold','Bold']){
 const path='src/play/fonts/'+family+'-'+weight+'.woff2'
 if(!GlobalFonts.registerFromPath(path,family==='MessinaSans'?'Messina Sans':'Messina Sans Mono'))throw Error(path)
}
async function keep(id:string,data:Buffer,width:number,height:number){
 const sourceDigest=sha(data),file=root+'/'+id+'-'+sourceDigest.slice(0,16)+'.png'
 if(!update&&recorded[id]?.sourceDigest!==sourceDigest)
  throw Error('The artwork for '+id+' changed. Inspect a new proof before updating its record.')
 if(!existsSync(file)){
  writeFileSync(file+'.tmp',data,{flag:'wx'})
  renameSync(file+'.tmp',file)
 }
 if(sha(readFileSync(file))!==sourceDigest)throw Error('Damaged artwork '+id)
 master[id]={id,sourceDigest,width,height,file,renderer:'tools/surfaces/press.ts'}
 console.log(id,file,width,height)
}
for(const order of [true,false]){
 const page=createCanvas(nativeH,nativeW)
 const ink=page.getContext('2d')
 ink.fillStyle='#f8f0db';ink.fillRect(0,0,nativeH,nativeW)
 ink.scale(nativeH/512,nativeW/512)
 printFiling(ink as unknown as CanvasRenderingContext2D,order,true)
 // A fine tooth in the paper, still lighter than the folds and the pen.
 const image=ink.getImageData(0,0,nativeH,nativeW),random=seeded(4156)
 for(let p=0;p<image.data.length;p+=4){
  const tooth=(random()+random()-1)*8
  for(let k=0;k<3;k++)image.data[p+k]+=tooth
 }
 ink.putImageData(image,0,0)
 await keep(order?'order041':'consentForm',page.toBuffer('image/png'),nativeH,nativeW)
}

const random=seeded(7068),clamp=(x:number)=>Math.max(0,Math.min(255,Math.round(x)))
async function metal(){
 // Staggered stamping die. Keep a full rib of steel between bores,
 // a lit lower lip, a recessed lip and a dark return beyond the sheet.
 const w=nativeH,h=nativeW,rgb=Buffer.alloc(w*h*3)
 const pitch=24,step=pitch*Math.sqrt(.75)
 for(let y=0;y<h;y++){
  const grain=1.55*Math.sin(.17*y)+2.2*(random()-.5)
  for(let x=0;x<w;x++){
   const j=Math.round(y/step),u=x-12*(j&1)
   const dx=u-pitch*Math.round(u/pitch),dy=y-step*j
   const d=Math.hypot(dx,dy),bore=8.25
   const reflection=15*Math.sin(x*.0013+y*.00076)+9*Math.cos(y*.0024)
   const fall=1-.31*Math.exp(-Math.min(x,w-1-x,y,h-1-y)/21)
   const value=(124+grain+reflection)*fall
   const rim=clamp(111+6.9*dy-3.4*dx)
   const shade=d<bore-1.65?20+(dy<0?8:0):d<bore?39:rim
   const t=Math.min(1,Math.max(0,d-bore-1.18))
   const g=shade*(1-t)+value*t+10*(random()-.5)
   const i=(x+y*w)*3
   rgb[i]=clamp(g*.94);rgb[i+1]=clamp(g);rgb[i+2]=clamp(g*1.03)
  }
 }
 await keep('bayPerforated',await sharp(rgb,{raw:{width:w,height:h,channels:3}}).png().toBuffer(),w,h)
}
async function tape(){
 // Render optical bands of oxide, not individual 50-micron coils below
 // the Nyquist limit of the master. A little eccentricity from the hub.
 const w=nativeW,h=nativeH,rgb=Buffer.alloc(w*h*3)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dy=y-(h-1)/2,dx=x-(w-1)/2,r=Math.hypot(dx,dy)
  const a=Math.atan2(dy,dx)
  const q=r+.48*Math.sin(a*2+.003*r)+.21*Math.cos(a*5-.012*r)
  const stripe=Math.cos(2*Math.PI*q/4.65),ridge=(stripe*.5+.5)**4
  const v=143+13*stripe-42*ridge+4*Math.sin(q*.252)+7*Math.sin(q*.062)+
    7*Math.sin(a*2+.4)+11*(random()-.5)
  const i=(x+y*w)*3
  rgb[i]=clamp(v);rgb[i+1]=clamp(.813*v);rgb[i+2]=clamp(.713*v)
 }
 await keep('oxideWind',await sharp(rgb,{raw:{width:w,height:h,channels:3}}).png().toBuffer(),w,h)
}
await metal()
await tape()
async function reminder(){
 // Original felt-tip lettering. Strokes are authored as pen movements so
 // the note still reads at the scale of a real sheet pinned to the board.
 const note=createCanvas(nativeW,nativeH),pen=note.getContext('2d')
 const rng=seeded(4157)
 const gum=pen.createLinearGradient(0,0,0,nativeH)
 gum.addColorStop(0,'#e4cc63')
 gum.addColorStop(.27,'#f7e881')
 gum.addColorStop(.92,'#f5e692')
 gum.addColorStop(1,'#ffefa2')
 pen.fillStyle=gum
 pen.fillRect(0,0,nativeW,nativeH)
 const strokes:Record<string,[number,string]>={
  I:[22,'M0 2 Q12 0 25 1 M14 2 L9 38 M-1 39 Q9 35 20 36'],
  f:[16,'M17 6 C21 -2 12 -7 9 3 C7 13 7 29 4 47 Q3 55 0 50 M-2 19 L17 17'],
  s:[19,'M16 18 C19 9 5 16 4 20 C2 23 13 25 14 29 C16 36 6 41 0 36'],
  h:[22,'M7 -2 Q1 27 0 38 C9 11 20 6 16 23 Q12 41 20 34'],
  e:[21,'M1 29 C9 28 19 18 13 15 C6 12 -2 29 2 35 Q7 43 20 31'],
  a:[22,'M17 18 C15 8 0 21 0 34 C2 44 14 31 17 15 Q10 47 21 33'],
  k:[23,'M7 -2 L1 38 M18 14 Q14 21 4 26 Q10 27 15 35 Q18 39 22 34'],
  ',':[11,'M3 35 Q2 41 -3 47'],
  t:[16,'M9 3 Q-3 51 14 33 M-2 17 L17 15'],
  y:[21,'M4 15 C-4 48 9 39 18 14 Q12 66 -2 57 Q-9 52 14 41'],
  o:[22,'M16 16 C7 9 -4 33 3 37 C12 42 19 24 15 16 Q18 21 23 19'],
  n:[23,'M4 16 L0 38 C7 19 19 3 16 24 Q12 42 21 34'],
  l:[13,'M1 28 Q18 1 10 -1 C5 -3 -4 50 12 33'],
  i:[10,'M4 15 Q-3 45 9 34 M6 6 L7 4'],
  '.':[8,'M2 36 L2.8 34']
 }
 const s=nativeW/570
 pen.scale(s,s)
 pen.strokeStyle='#142957'
 pen.lineCap='round'
 pen.lineJoin='round'
 for(const [str,left,top] of [['If she asks,',152,93],['stay on the line.',143,166]] as const){
  let x=left
  for(const ch of str){
   if(ch===' '){x+=15;continue}
   const [width,move]=strokes[ch]
   pen.save()
   pen.translate(x,top-3*Math.sin((x-left)*.021)+(rng()-.5)*3)
   pen.transform(1,-.045,-.25-.07*rng(),1,0,0)
   pen.lineWidth=3.7+.84*rng()
   pen.stroke(new Path2D(move))
   pen.restore()
   x+=width+.96*rng()
  }
 }
 pen.lineWidth=2.65
 pen.stroke(new Path2D('M128 218 Q151 212 181 211'))
 pen.resetTransform()
 const image=pen.getImageData(0,0,nativeW,nativeH)
 for(let i=0;i<image.data.length;i+=4){
  const tooth=(rng()+rng()-1)*10
  for(let k=0;k<3;k++)image.data[i+k]+=tooth
 }
 pen.putImageData(image,0,0)
 await keep('longNote',note.toBuffer('image/png'),nativeW,nativeH)
}
await reminder()
if(update){
 writeFileSync(previous+'.tmp',JSON.stringify(master,null,2)+'\n',{flag:'wx'})
 renameSync(previous+'.tmp',previous)
}


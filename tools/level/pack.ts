import {closeSurface} from './contact.ts'
import {planarFaces,projectLight} from './patch-light.ts'
import {createCanvas,type SKRSContext2D} from '@napi-rs/canvas'
import {writeFileSync,mkdirSync} from 'node:fs'
import sharp from 'sharp'
import {STRIDE,type Sign} from '../../shared/level.ts'
import {clamp} from '../../shared/site.ts'
import {len,unit,cross,offset,two} from './frame.ts'
import type {Segment,Chart,Stamp,Model} from './geometry.ts'
import {registerLevelFonts} from './lettering-fonts.ts'
type Rect={x:number;y:number;w:number;h:number}
type Row={x:number,y:number,h:number}
/** Tallest first shelf packing. Reuse leftovers, with the last two pixels as a filter guard. */
function arrange(blocks:Rect[],edge:number){
 const shelves:Row[]=[]
 let y=0
 for(const b of blocks.sort((a,b)=>b.h-a.h||b.w-a.w)){
  if(b.w>edge)throw Error('Atlas entry too wide')
  let i=shelves.length-1
  while(i>=0&&shelves[i].x+b.w>edge)i--
  if(i===-1){
   i=shelves.length;shelves.push({y,x:0,h:b.h});y+=b.h
  }
  const r=shelves[i];b.x=r.x;b.y=r.y;r.x+=b.w
 }
 return y
}
function uv(s:Segment,v:number,offset:number,l:number,t:number,w:number,h:number,flip=false){
 const d=s.data
 for(let j=0;j<4;j++){
  const k=(v+j)*STRIDE+offset,u=j===1||j===2?1:0,b=j<2?1:0
  const U=l+(flip?b:u)*w,V=t+(flip?u:b)*h
  d.setUint16(k,Math.round(U*65535),true);d.setUint16(k+2,Math.round(V*65535),true)
 }
}
type ChartPack=Rect&{source:Segment;item:Chart;turn:boolean;contact:number}
export function lightAtlas(model:Model,edge:number,desired:number,maxHeight:number,dir:string) {
 const packs:ChartPack[]=[]
 let extra=0
 for(const source of model.sections.values()){
  for(const item of source.charts)packs.push({source,item,contact:closeSurface(source,item),x:0,y:0,w:0,h:0,turn:false})
  const spec=source.actor===undefined?null:model.actors[source.actor].spec
  if(spec&&(spec.type==='fan'||spec.type==='droid'||spec.type==='camera'||spec.type==='beacon'))continue
  for(const item of planarFaces(source)){
   packs.push({source,item,contact:closeSurface(source,item),x:0,y:0,w:0,h:0,turn:false})
   extra++
  }
 }
 console.log('Connected cut and moulded light surfaces',extra)
 let pitch=desired,used=0,contact=1
 do {
  for(const b of packs){
   const w=len(b.item.u),h=len(b.item.t),k=Math.max(b.item.density*pitch,b.contact*contact)
   b.turn=h>w
   b.w=Math.min(edge,Math.max(4,Math.ceil(Math.max(w,h)*k)+3))
   b.h=Math.max(4,Math.ceil(Math.min(w,h)*k)+3)
  }
  used=arrange(packs,edge)
  if(used>maxHeight){
   // Release extra worktop detail first. Expanding the workbench should
   // never soften the corridor, racks, walls or floor elsewhere.
   if(contact>0&&packs.some(b=>b.contact*contact>b.item.density*pitch))contact=Math.max(0,contact-.035)
   else pitch-=.5
  }
  if(pitch<2)throw Error('Charts exceed budget')
 }while(used>maxHeight)
 const height=Math.max(64,Math.ceil(used/64)*64)
 const chart=new Float32Array(packs.length*20)
 let net=0
 for(const [i,b] of packs.entries()){
  const {source,item,x,y,w,h,turn}=b
  const N=unit(cross(item.u,item.t))
  if(item.patch)projectLight(source,item,(x+1.5)/edge,(y+1.5)/height,(w-3)/edge,(h-3)/height,turn)
  else uv(source,item.v,20,(x+1.5)/edge,(y+1.5)/height,(w-3)/edge,(h-3)/height,turn)
  chart.set([x,y,w,h,...item.p,turn?1:0,...item.u,0,...item.t,0,...N,0],i*20)
  net+=w*h
 }
 console.log('Contact lighting',packs.filter(b=>b.contact*contact>b.item.density*pitch).length,'receivers,',Math.round(100*contact)+'%')
 console.log('Lightmaps',packs.length,'charts,',pitch,'texels/m,',edge,'x',height,'fill',Math.round(net*100/(height*edge))+'%')
 for(const s of model.sections.values())s.finishBevels()
 writeFileSync(dir+'/charts.bin',chart)
 return {lightWidth:edge,lightHeight:height,pitch}
}
const roles={number:'anton',label:'barlow-condensed',display:'bebas-neue',wide:'chakra-petch',micro:'ibm-plex-mono',symbol:'barlow-condensed',arrow:'chakra-petch',barcode:'ibm-plex-mono',logo:'anton'}
const pad=10
export function lettering(c:SKRSContext2D,s:Sign,w:number,h:number){
 c.save()
 if(s.bg){c.fillStyle=s.bg;c.fillRect(0,0,w,h)}
 c.fillStyle=s.color
 if(s.turn){
  c.translate(w/2,h/2);c.rotate(s.turn)
  if(Math.abs(Math.cos(s.turn))<.00001){const old=w;w=h;h=old}
  c.translate(-w/2,-h/2)
 }
 const path=(points:number[][])=>{
  c.beginPath();c.moveTo(points[0][0]*w,points[0][1]*h)
  for(let i=1;i<points.length;i++)c.lineTo(points[i][0]*w,points[i][1]*h)
  c.closePath();c.fill()
 }
 if(s.face==='logo'){
  for(let j=0;j<3;j++){
   const x=j*.29,d=.44+.14*j
   path([[x,0],[x+.22,0],[x+.22,d+.16],[x,d]])
  }
  c.fillStyle=s.text==='mono'?s.color:'#f20b38'
  c.fillRect(w*.87,0,.095*w,.97*h)
 }else if(s.face==='arrow'){
  if(s.text==='chev')path([[.19,.03],[.48,.03],[.89,.5],[.48,.97],[.19,.97],[.57,.5]])
  else path([[.06,.414],[.616,.414],[.374,.183],[.50,.06],[.948,.5],[.50,.94],[.374,.817],[.616,.586],[.06,.586]])
 }else if(s.face==='barcode'){
  let i=117
  for(const a of s.text)i=Math.imul(19,i)^a.charCodeAt(0)
  for(let x=0;x<99;){
   i=Math.imul(i,1664525)+1013904223|0
   const v=1+(i&3);c.fillRect(x*w/99,0,v*w/99,h);x+=v+1+(i>>13&1)
  }
 }else if(s.face==='symbol'&&s.text==='!'){
  path([[.5,0],[1,1],[0,1]])
  c.fillStyle=s.bg||'#071218';c.fillRect(w*.457,h*.276,w*.086,h*.398);c.fillRect(w*.457,h*.759,w*.086,h*.089)
 }else if(s.face==='symbol'&&s.text==='cross'){
  c.fillRect(.41*w,.02*h,w*.18,h*.96);c.fillRect(.02*w,.41*h,w*.96,h*.18)
 }else{
  c.font='112px "'+roles[s.face]+'"';c.textBaseline='alphabetic'
  const m=c.measureText(s.text),ww=m.actualBoundingBoxRight+m.actualBoundingBoxLeft,hh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
  if(ww>0&&hh>0){
   const z=s.scale??1
   // Reserve a common baseline and descender space. "High" and "Low"
   // should have the same cap height, even though only one has a g.
   const mixed=/[A-Z]/.test(s.text)&&/[a-z]/.test(s.text)
   const cap=mixed?c.measureText('H').actualBoundingBoxAscent:hh
   const height=mixed?cap+c.measureText('gjpqy').actualBoundingBoxDescent:hh
   const fh=s.face==='micro'||s.face==='label'||s.face==='wide'?Math.min(h,w*height/ww*1.27):h
   const fw=s.face==='number'||s.face==='display'?w:Math.min(w,fh*ww/height*1.2)
   c.translate(s.align==='left'?0:s.align==='right'?w-fw:(w-fw)/2,(h-fh)/2)
   c.scale(fw*z/ww,fh*z/height)
   c.fillText(s.text,m.actualBoundingBoxLeft,mixed?cap:m.actualBoundingBoxAscent)
  }
 }
 c.restore()
}
type LabelPack=Rect&{sign:Sign;entries:[Segment,Stamp][];w0:number;h0:number}
export async function labels(model:Model,edge:number,dir:string){
 const table=new Map<string,LabelPack>()
 for(const s of model.sections.values())for(const row of s.stamps){
  const key=JSON.stringify(row.sign)+'@'+(row.w/row.h).toFixed(3)
  let block=table.get(key)
  if(!block){
   block={x:0,y:0,w:0,h:0,sign:row.sign,entries:[],w0:0,h0:0}
   table.set(key,block)
  }
  block.w0=Math.max(block.w0,row.w);block.h0=Math.max(block.h0,row.h)
  block.entries.push([s,row])
 }
 const blocks=Array.from(table.values())
 let quality=1,height=0
 do{
  for(const b of blocks){
   const r=b.w0/b.h0
   // Only equipment markings remain. Give them the space once allocated
   // to room signs. The smallest key legends still need crisp strokes.
   const h0=Math.min(Math.max(b.h0*13800,80),198,1900/r)
   b.w=2*pad+Math.max(2,Math.round(h0*r*quality));b.h=2*pad+Math.max(2,Math.round(h0*quality))
  }
  height=arrange(blocks,edge)
  if(height>edge)quality*=.96
  if(quality<.18)throw Error('Label capacity exceeded')
 }while(height>edge)
 console.log('Lettering',blocks.length,'unique labels,',edge+'² at',Math.round(quality*100)+'%')
 registerLevelFonts()
 const canvas=createCanvas(edge,edge),ctx=canvas.getContext('2d')
 for(const b of blocks){
  const x=b.x+pad,y=b.y+pad,w=b.w-pad*2,h=b.h-pad*2
  for(const [seg,entry] of b.entries)uv(seg,entry.v,16,x/edge,y/edge,w/edge,h/edge)
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x,y);lettering(ctx,b.sign,w,h);ctx.restore()
 }
 const png=canvas.toBuffer('image/png')
 writeFileSync(dir+'/type.png',png)
 await sharp(png).webp({lossless:true,effort:5}).toFile(dir+'/lettering.webp')
}

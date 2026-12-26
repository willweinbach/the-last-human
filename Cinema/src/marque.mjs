import {createCanvas,GlobalFonts,loadImage,Path2D} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {agentTitle} from './lines.mjs'
for (const font of ['anton','ibm-plex-mono','chakra-petch','bebas-neue'])GlobalFonts.registerFromPath('work/'+font+'.ttf',font)
const width=2400,height=1080;
let pixW=width,pixH=height
function newLayer(){
 const layer=createCanvas(pixW,pixH).getContext('2d')
 layer.scale(pixW/width,pixH/height)
 return layer
}
export function format(x,y){pixW=x;pixH=y;seed=4107}
const ink='#07080f', red='#ff153b', paper='#f4f6fc', smoke='#acb2bf';
const opt=process.argv[2]||'human'
let seed=4107
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function tint(ctx,x,y,w,h,stops){
 ctx.save();ctx.translate(x,y);ctx.scale(w,h);const g=ctx.createRadialGradient(0,0,0,0,0,1);
 stops.forEach(([u,c])=>g.addColorStop(u,c));ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
function hair(ctx,x,y,a,b,color,thickness=2){
 ctx.lineWidth=thickness;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+a,y+b);ctx.stroke()
}
function plus(ctx,x,y,size=17,color=red,t=2){hair(ctx,x-size/2,y,size,0,color,t);hair(ctx,x,y-size/2,0,size,color,t)}
function emblem(ctx,x,y,size,color=paper){
 ctx.save();ctx.translate(x,y);ctx.scale(size/100,size/100);ctx.fillStyle=color;
 for(let i=0;i<3;i++){
  let x=i*28;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+21,0);ctx.lineTo(x+21,47+11*i);ctx.lineTo(x,33+11*i);ctx.fill()
 }
 ctx.fillStyle=red;ctx.fillRect(84,0,9,79);ctx.restore()
}
function type(ctx,text,x,y,w,h,col,font='anton',gap=0){
 ctx.save();ctx.font='300px "'+font+'"';ctx.textBaseline='alphabetic';ctx.fillStyle=col
 const a=Array.from(text);const m=a.map(c=>ctx.measureText(c));const rise=ctx.measureText('H').actualBoundingBoxAscent;
 const tw=m.slice(0,-1).reduce((p,v)=>p+v.width,0)+m.at(-1).actualBoundingBoxRight+m[0].actualBoundingBoxLeft+gap*(a.length-1);
 ctx.translate(x,y+h);ctx.scale(w/tw,h/rise);
 let cursor=m[0].actualBoundingBoxLeft;
 for(let i=0;i<a.length;i++){
  ctx.fillText(a[i],cursor,0);cursor+=m[i].width+gap;
 }
 ctx.restore()
}
function base(){
 const ctx=newLayer();
 ctx.fillStyle=ink;ctx.fillRect(0,0,width,height);
 tint(ctx,1140,330,1450,840,[[0,'#778698'],[.41,'#343d4c'],[1,'#09091300']])
 tint(ctx,1250,50,1090,640,[[0,'#9baabd95'],[1,'#09091300']])
 tint(ctx,1190,1110,1410,570,[[0,'#fb083d'],[.35,'#a5042465'],[1,'#04040800']])
 ctx.globalCompositeOperation='screen'
 for(let i=0;i<86;i++){
  const x=250+rand()*1850,y=1080+rand()*230,r=220+rand()*350
  tint(ctx,x,y,r,r*(.35+rand()*.7),[[0,'#e5092517'],[1,'#20001000']])
 }
 ctx.globalCompositeOperation='source-over'
 for(let i=0;i<20;i++){
  const x=rand()<.5?rand()*460:width-rand()*460
  ctx.fillStyle='#070b1420';ctx.fillRect(x,0,rand()*72,1080)
 }
 const dust=ctx.getImageData(0,0,pixW,pixH);const a=dust.data;
 for(let i=0;i<a.length;i+=4){const n=(rand()+rand()+rand()-1.5)*5;
 a[i]+=n;a[i+1]+=n;a[i+2]+=n;}
 ctx.putImageData(dust,0,0);
 return ctx
}
function slate(text,accent){
 const ctx=newLayer()
 let w=2040,h=621,x=(width-w)/2,y=213;
 if(text!=='HUMAN') {w=text==='ATLAS'?1490:1330;x=176;y=234;h=575}
 // A steel title as tall as the subject. Distress is baked into the lettering layer only.
 type(ctx,text,x,y,w,h,paper,'anton',3)
 ctx.globalCompositeOperation='source-atop'
 const g=ctx.createLinearGradient(0,0,0,1080)
 for(const [u,c] of [[0,'#eaf3ff'],[.27,'#e4edf8'],[.54,'#f9f8fa'],[.84,'#89929e'],[1,'#6e676c']])g.addColorStop(u,c)
 ctx.fillStyle=g;ctx.fillRect(0,0,2400,1080)
 tint(ctx,0,590,855,1270,[[0,'#020516a8'],[1,'#02081900']])
 tint(ctx,2410,470,699,1020,[[0,'#00020b99'],[1,'#02081900']])
 tint(ctx,1210,1045,890,430,[[0,'#ff0a3033'],[1,'#ff0a3000']])
 ctx.globalCompositeOperation='destination-out'
 for(let i=0;i<17046;i++){
  const x=rand()*width,y=rand()*height;const r=rand()**5*3
  ctx.fillStyle='rgba(0,0,0,'+(.1+rand()*.35)+')';ctx.fillRect(x,y,r*.74,r)
 }
 ctx.globalCompositeOperation='source-over';return ctx
}
function top(opt){
 const ctx=newLayer()
 for(let i=0;i<1295;i++){
  const x=rand()*width,y=rand()*height;const r=rand()**8*4+.45;
  ctx.globalAlpha=.13+rand()*.61;ctx.fillStyle=y>620&&rand()>.19?red:'#dfedff'
  ctx.save();ctx.translate(x,y);ctx.rotate(-rand());ctx.fillRect(0,0,r*.65,r*(rand()*.95+.58));ctx.restore()
 }
 ctx.globalAlpha=1;
 const human=opt==='human'
 const head=human?'THE LAST':opt==='ada'?'01     //     PROTECT':opt==='atlas'?'02     //     PRESERVE':'03     //     REMEMBER'
 if(human)type(ctx,head,905,91,590,42,paper,'chakra-petch',135)
 else {
  const {n,act,office,goal}=agentTitle[opt]
  type(ctx,n+'   /   '+act,178,176,330,26,red,'chakra-petch',53)
  for(let j=0;j<3;j++)hair(ctx,542+17*j,177,-8,25,red,8)
  type(ctx,goal,178,854,goal.length*25,30,paper,'chakra-petch',62)
  
 }
 emblem(ctx,78,67,57)
 type(ctx,'KESTREL',154,69,139,17,paper,'chakra-petch',36)
 type(ctx,'SITE   /   07',154,99,119,12,smoke,'ibm-plex-mono',16)
 if(human)type(ctx,'INCIDENT    041',2075,83,195,16,paper,'ibm-plex-mono',24)
 ctx.fillStyle=red;if(human)ctx.fillRect(2291,82,26,19)
 for(let j of [88,2312]){
  for(let y of [245,825])plus(ctx,j,y,25,red,2.7)
  for(let y of [326,739])plus(ctx,j,y,9,smoke,1.5)
  for(let i=0;i<19;i++)hair(ctx,j-3,427+12*i,i%3==0?14:6,0,i===9?red:'#adb2be7a',i===9?3:1)
 }
 for(let j=0;j<3;j++)plus(ctx,98+j*30,996,16,red,2.9)
 let left=human?'TEN   MINUTES':opt==='ada'?'OPERATIONS':opt==='atlas'?'ARCHIVE VAULT':'COMPUTE HALL'
 type(ctx,left,203,988,human?176:203,16,paper,'ibm-plex-mono',26)
 let right=human?'ONE   OPERATOR':opt==='ada'?'DISPATCH   MODEL':opt==='atlas'?'AUDIT   MODEL':'CONTINUITY   TRIAL'
 type(ctx,right,1998,988,217,16,paper,'ibm-plex-mono',30)
 ctx.fillStyle=red
 for(let i=0;i<22;i++)ctx.fillRect(2245+i*3.3,983,rand()*3,26)
 return ctx
}
async function out(options) {
 const main=base(),poster=slate(options.toUpperCase()),hud=top(options),actor=await loadImage(options==='human'?'assets/operator.png':'work/'+options+'.png')
 for(const [ctx,name] of [[main,'plate'],[poster,'letters-'+options],[hud,'hud-'+options]])writeFileSync('work/'+name+'.png',ctx.canvas.toBuffer('image/png'))
 main.drawImage(poster.canvas,0,0)
 if(options==='human'){
  const h=918;main.drawImage(actor,1200-h*actor.width/actor.height/2,268,h*actor.width/actor.height,h)
 }else main.drawImage(actor,0,0,width,height)
 main.drawImage(hud.canvas,0,0)
 const out=main.canvas.toBuffer('image/png')
 writeFileSync('looks/'+options+'.png',out)
 await sharp(out).resize(1360).jpeg({quality:95}).toFile('work/'+options+'-test.jpg')
}
export {base,slate,top,type,emblem,hair,plus,tint,red,paper,smoke,ink,newLayer}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await out(opt)

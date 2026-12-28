/** Night dispatch. Run node src/city.mjs [route|cell|grid] from Cinema.
 * --preview prints three stills per shot in work/city for art direction.
 * Masters are 60 frames at 24 fps, full range RGB8, no matte. */
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas'
import sharp from 'sharp'
import { mkdirSync, renameSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../work/city/',import.meta.url))
const font=fileURLToPath(new URL('../../node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2',import.meta.url))
assert(GlobalFonts.registerFromPath(font,'Dispatch'))
mkdirSync(root,{recursive:true})
sharp.cache(false)
sharp.concurrency(2)
const W=4096,H=1844,tw=6400,th=4000,rate=24,frames=2.5*rate
const tau=2*Math.PI, white='#e4eef4',red='#ff283d',black='#040609'
const {sin,cos,abs,hypot}=Math
const clamp=v=>Math.min(1,Math.max(0,v))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
let seed=41371
function rnd(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
const pick=a=>a[Math.floor(a.length*rnd())]
function path(points){
 const p=new Path2D()
 points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
 return p
}
function line(c,p,w,s){
 c.strokeStyle=s;c.lineWidth=w;c.stroke(p)
}
function circle(c,x,y,r,s,w=0){
 c.beginPath();c.arc(x,y,r,0,tau)
 if(w){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
 else{c.fillStyle=s;c.fill()}
}
function makeLamp(rgb){
 const b=createCanvas(384,384),c=b.getContext('2d')
 const g=c.createRadialGradient(192,192,0,192,192,192)
 for(const [v,a] of [[0,.92],[.05,.76],[.14,.43],[.29,.22],[.6,.064],[1,0]])g.addColorStop(v,'rgba('+rgb+','+a+')')
 c.fillStyle=g;c.fillRect(0,0,384,384)
 return b
}
const ruby=makeLamp('255,10,26'),ice=makeLamp('203,233,255')
function glow(c,x,y,r,light=ruby){
 c.drawImage(light,x-r,y-r,r*2,r*2)
}
const map=createCanvas(tw,th),m=map.getContext('2d')
m.translate(tw/2,th/2)
m.fillStyle=black;m.fillRect(-tw/2,-th/2,tw,th)
m.lineJoin='round'
// Separate grids for townships. Their common edges become radial arterials.
const sites=[]
for(let j=-2;j<=2;j++)for(let i=-3;i<=3;i++)
 sites.push([i*1010+rnd()*480-340,j*916+rnd()*550-260,pick([0,.29,-.42,.75,-.12,.14])+.072*rnd()])
function border([x,y]){
 let poly=[[-3300,-2100],[3300,-2100],[3300,2100],[-3300,2100]]
 for(const [u,v] of sites){
  const next=[],dist=([a,b])=>(a-(u+x)/2)*(u-x)+(b-(v+y)/2)*(v-y)
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],da=dist(a),db=dist(b)
   if(da<=0)next.push(a)
   if((da>0)!==(db>0))next.push(a.map((p,j)=>p+(b[j]-p)*da/(da-db)))
  }
  poly=next
 }
 return poly
}
const lots=['#12161a','#171e23','#23282d','#1a2026','#111619','#1c2226','#252e35','#101318']
function township(site){
 const [cx,cy,angle]=site
 const corners=border(site)
 if(!corners.length)return
 const shape=path(corners);shape.closePath()
 m.save();m.clip(shape);m.translate(cx,cy);m.rotate(angle)
 const span=Math.ceil(Math.max(...corners.map(([x,y])=>hypot(x-cx,y-cy))))
 const density=.64+rnd()*.8
 const axis=(size)=>{
  const out=[]
  for(let v=-span;v<span+size*2;v+=size*(.75+.55*rnd()))out.push(v)
  return out
 }
 const roads=axis(96*density),cross=axis(61*density)
 for(const [i,x] of roads.entries())for(const [j,y] of cross.entries()){
  if(!i||!j)continue
  const w=x-roads[i-1]-9,h=y-cross[j-1]-9
  if(rnd()<.08)continue
  const slots=Math.max(1,Math.floor(w/(12+25*rnd())))
  const rows=h>40&&rnd()<.74?2:1
  for(let k=0;k<slots;k++)for(let v=0;v<rows;v++){
   const left=x-w-4+k*w/slots,top=y-h-4+v*h/rows
   const dx=w/slots-1-rnd()*6,dy=h/rows-2-rnd()*4
   m.fillStyle=pick(lots);m.fillRect(left,top,dx,dy)
   if(rnd()<.6){
    m.fillStyle='#4d565e';m.fillRect(left,top,dx,1)
    m.fillStyle='#070b0e';m.fillRect(left+dx*.24,top+dy*.18,dx*.42,dy*.35)
   }
  }
 }
 for(let axis=0;axis<2;axis++){
  if(axis)m.rotate(Math.PI/2)
  for(const [i,x] of (axis?cross:roads).entries()){
   const p=path([[x,-span],[x,span]])
   if(i%6===0){line(m,p,8,'#090e14');line(m,p,4,'#72808a');line(m,p,1.5,black)}
   else line(m,p,.96+rnd(),pick(['#4f606c','#333f4a','#29333e','#68717a']))
   for(let y=-span;y<span;y+=16+rnd()*43){
    m.fillStyle=pick(['#737d85','#e6ebf0','#425369'])
    m.fillRect(x-1,y,2,3+rnd()*5)
   }
  }
 }
 m.restore()
 line(m,shape,9,black);line(m,shape,4.5,'#8899a3');line(m,shape,1.65,black)
}
sites.forEach(township)
const river=y=>170+365*sin(.00173*y+.3)+84*sin(.0032*y-.85)
const bank=(side,y)=>river(y)+side*(202+31*sin(y*.007)+17*cos(y*.013+side))+7*sin(y*.041+side)
function express(p){
 for(const [w,s] of [[21,'#010204'],[15,'#818e9a'],[11,'#20262f'],[6,'#8d9ba6'],[3,'#090d11']])line(m,p,w,s)
 m.setLineDash([12,28]);line(m,p,1.4,white);m.setLineDash([])
}
for(const d of [
 'M-3200 1050 C-2300 230 -2020 1350 -1570 1020 S-900 850 -690 650 Q-570 580 -562 225 T-1340 -775 Q-1780 -1100 -1560 -2000',
 'M-3400 -700 C-2100 -320 -2420 -920 -1610 -580 S-1030 -190 -380 -670 T660 -1120 Q1200 -1130 1630 -520 T3340 240',
 'M1250 -2300 Q1900 -1200 1280 -710 T1190 420 Q1320 784 930 1160 T1260 2200',
 'M3400 -1930 L2100 -480 Q1930 -300 1982 210 T1750 820 Q1020 1080 1570 1360 L3000 2130',
 'M-3260 1760 Q-1730 350 -1650 -140 T-2120 -1080 Q-2370 -1320 -2170 -2100'
])express(new Path2D(d))
const banks=[-1,1].map(side=>Array.from({length:1021},(_,i)=>[bank(side,i*4-2040),i*4-2040]))
const water=path([...banks[0],...banks[1].slice().reverse()])
water.closePath()
m.fillStyle='#030507';m.fill(water)
for(const [i,edge] of banks.entries()){
 const side=i*2-1
 line(m,path(edge),4,'#404850')
 line(m,path(edge.map(([x,y])=>[x-9*side,y])),1.5,'#202c36')
 express(path(edge.filter((_,k)=>k%15===0).map(([x,y])=>[x+48*side,y])))
 for(let j=0;j<96;j++){
  const [x,y]=pick(edge)
  m.fillStyle='#192127';m.fillRect(x+side*6,y,-side*(15+rnd()*50),2+rnd()*13)
 }
}
for(const y of [-1420,-663,633,994,1670]){
 const x=river(y)
 express(path([[x-530,y+117],[x+540,y-120]]))
}
const track=[[-2400,680],[-1690,460],[-1360,460],[-1210,310],[-1210,152],[-885,152],[-686,-47],[-350,-47],[-259,44],[bank(-1,44)-8,44]]
const target=[bank(1,44)+165,44]
track.push([target[0]-64,target[1]])
line(m,path(track),23,black);line(m,path(track),10,'#768998');line(m,path(track),5,'#25313b')
for(let x=-3200;x<3200;x+=400)for(let y=-2000;y<2000;y+=400){
 line(m,path([[x-11,y],[x+11,y]]),2,'#859099')
 line(m,path([[x,y-11],[x,y+11]]),2,'#859099')
}
const lamps=[]
for(let i=0;i<1280;i++){
 const x=6000*rnd()-3000,y=3600*rnd()-1800
 if(abs(x-river(y))>240)lamps.push([x,y,2+5*rnd(),rnd(),rnd()<.122])
}
const board=createCanvas(W,H),c=board.getContext('2d')
c.lineJoin='round';c.lineCap='round'
function trace(points,f){
 const lengths=points.slice(1).map(([x,y],i)=>hypot(x-points[i][0],y-points[i][1]))
 let d=clamp(f)*lengths.reduce((a,b)=>a+b)
 const out=[points[0]]
 for(const [i,l] of lengths.entries()){
  const a=points[i],b=points[i+1]
  if(d<l){out.push(a.map((x,j)=>x+(b[j]-x)*d/l));break}
  d-=l;out.push(b)
 }
 return out
}
function neon(points,width){
 const p=path(points)
 for(const [w,s] of [[6,'#ff0d1810'],[3.6,'#ff0d1820'],[1.9,'#ff0d1840'],[1,red],[.29,'#ff8b83']])line(c,p,w*width,s)
}
function hospital(x,y,r,hot,rotation){
 c.save();c.translate(x,y);c.rotate(-rotation)
 const ink=hot?red:white
 glow(c,0,0,r*4.5,hot?ruby:ice)
 c.fillStyle=black;c.fillRect(-r,-r,r*2,r*2)
 c.lineWidth=r*.067;c.strokeStyle=ink;c.strokeRect(-r,-r,2*r,2*r)
 c.fillStyle=ink;c.fillRect(-r*.62,-r*.2,1.24*r,.4*r);c.fillRect(-r*.2,-r*.62,.4*r,1.24*r)
 c.restore()
}
function route(t,rotation){
 const hit=ease((t-.84)*9)
 const points=trace(track,.20+.8*clamp(t/.85))
 neon(points,15)
 const [x,y]=points.at(-1)
 glow(c,x,y,160+hit*80);glow(c,x,y,95)
 circle(c,x,y,24,red);circle(c,x,y,14,'#fff8dc')
 const pulse=(t*3.5)%1
 circle(c,x,y,26+48*pulse,'rgba(255,34,52,'+(1-pulse)+')',3)
 hospital(...target,59+hit*9,false,rotation)
}
const nodes=[]
for(let row=-3;row<=3;row++)for(let col=-4;col<=4;col++){
 const x=(col+row%2*.5)*652+rnd()*227-115,y=row*535+rnd()*196-98
 if(abs(x-river(y))>230)nodes.push([x,y])
}
function cell(t,rotation){
 const radius=100+3450*t
 for(let i=0;i<3;i++){
  const r=radius-i*344
  if(r<=0)continue
  if(!i){
   const g=c.createRadialGradient(0,0,r*.6,0,0,r)
   g.addColorStop(0,'#00030796');g.addColorStop(.72,'#33030c96');g.addColorStop(1,'#cb041964')
   circle(c,0,0,r,g)
  }
  circle(c,0,0,r,i?'#ff1a3444':'#ff1229b7',i?2:5)
 }
 for(const [x,y] of nodes){
  const d=radius-hypot(x,y),down=d>0
  c.save();c.translate(x,y);c.rotate(-rotation)
  glow(c,0,0,down?120+180*clamp(1-d/420):163,down?ruby:ice)
  circle(c,0,0,63,black);circle(c,0,0,63,down?red:white,4)
  for(const i of [-1,1])for(const r of [26,43]){
   c.beginPath();c.arc(0,0,r,(i<0?Math.PI:0)-.78,(i<0?Math.PI:0)+.78)
   c.lineWidth=6;c.strokeStyle=down?'#a3192b':white;c.stroke()
  }
  circle(c,0,0,10,down?red:white)
  if(down)line(c,path([[-42,42],[42,-42]]),9,red)
  c.restore()
 }
}
const hospitals=[[-1500,-437],[-1090,475],[840,-621],[1550,382],[833,960],[-1750,1070],[2300,-70]]
const wires=[
 [[-2810,-942],[-2000,-942],[-1500,-437],[-810,-437],[-505,-742],[150,-742],[271,-621],[840,-621],[1540,-621],[1910,-991],[2900,-991]],
 [[-2940,250],[-1990,250],[-1765,475],[-1090,475],[-770,795],[-90,795],[75,960],[833,960],[1411,960],[1550,821],[1550,382],[2000,382],[2452,834],[2930,834]],
 [[-1500,-1800],[-1500,-437],[-1280,-217],[-1280,285],[-1090,475],[-1090,1070],[-1750,1070],[-2200,1520]],
 [[840,-1770],[840,-621],[840,-328],[1070,-98],[1070,225],[1227,382],[1550,382],[1800,132],[1800,-70],[2300,-70],[2750,-520]],
 [[-2800,1070],[-1750,1070],[-1750,680],[-2000,430],[-2000,-942],[-2350,-1292]],
 [[-505,-742],[-505,-1300],[-60,-1745]],
 [[833,960],[833,1590],[1700,1590],[2300,990],[2300,-70],[2300,-1840]]
]
// Trip each hospital the moment the first fault reaches its substation.
const trips=hospitals.map(([x,y])=>Math.min(...wires.map((wire,i)=>{
 const at=wire.findIndex(([a,b])=>a===x&&b===y)
 if(at<0)return Infinity
 const length=n=>wire.slice(1,n+1).reduce((v,[x,y],j)=>v+hypot(x-wire[j][0],y-wire[j][1]),0)
 return .03*i+length(at)/length(wire.length-1)/1.54
})))
assert(trips.every(t=>t>0&&t<1))
function grid(t,rotation){
 for(const [i,wire] of wires.entries()){
  line(c,path(wire),20,black);line(c,path(wire),4,'#b7c3ce')
  const run=trace(wire,(t-.03*i)*1.54)
  neon(run,10)
  for(const [x,y] of run){
   circle(c,x,y,19,black);circle(c,x,y,12,red,5)
  }
  glow(c,...run.at(-1),212)
  if(run.length<wire.length){
   glow(c,...run.at(-1),96)
   circle(c,...run.at(-1),10,'#ffe3da')
  }
 }
 for(const [i,h] of hospitals.entries()){
  const d=t-trips[i]
  if(d>0){
   glow(c,...h,340+190*cos(17*d));circle(c,...h,88+d*241,'rgba(255,27,52,'+clamp(1-d*2.5)+')',4)
  }
  hospital(...h,82,d>0,rotation)
 }
}
function title(t,kind){
 const opacity=ease((t-(kind==='cell'?.22:.30))*11)
 if(!opacity)return
 c.save()
 c.globalAlpha=opacity
 c.translate(W/2,H/2)
 const cell=kind==='cell'
 c.scale(cell?1.15:1,1)
 c.font=(cell?'176':'161')+'px Dispatch'
 c.textAlign='center';c.textBaseline='middle';c.letterSpacing='16px'
 const message=cell?'NO SERVICE':'POWER GRID AT RISK'
 const width=c.measureText(message).width+180
 const g=c.createRadialGradient(0,0,10,0,0,width*.78)
 g.addColorStop(0,'#020509fa');g.addColorStop(.56,'#020407eb');g.addColorStop(1,'#02040700')
 c.save();c.scale(1,.41);c.fillStyle=g;c.fillRect(-width,-width,width*2,width*2);c.restore()
 c.fillStyle='#020609ed';c.fillRect(-width/2,-134,width,268)
 c.fillStyle=red
 for(const i of [-1,1])c.fillRect(i*width/2-8,-134,16,268)
 c.fillStyle='#f5f7f9';c.fillText(message,9,1)
 c.restore()
}
const vig=c.createRadialGradient(W/2,H/2,410,W/2,H/2,2380)
vig.addColorStop(0,'#03040700');vig.addColorStop(.55,'#02030718');vig.addColorStop(1,'#010204b0')
function camera(kind,t){
 const depart=1-(1-clamp(t/.72))**1.6
 return kind==='route'?
  [-1370+1550*depart+110*t,360-315*depart,-.18+.085*t,1.46+.67*t]:
  kind==='cell'?[120-220*t,25+40*t,.24-.12*t,1.31-.415*t]:
  [-186+240*t,-43+65*t,-.142+.102*t,1.05-.117*t]
}
function project([cx,cy,rotation,zoom]){
 c.save()
 c.translate(W/2,H/2);c.rotate(rotation);c.scale(zoom,zoom);c.translate(-cx,-cy)
}
function draw(kind,f){
 const t=(f-1)/(frames-1)
 const view=camera(kind,t),[cx,cy,rotation]=view
 // Integrate the city plate over a short shutter to soften fine street detail
 // during the fast dolly. Keep the signal layer crisp for the operator.
 const taps=kind==='route'&&t<.73?5:2
 for(let j=0;j<taps;j++){
  project(camera(kind,t+(j/(taps-1)-.5)*.245/(frames-1)))
  c.globalAlpha=1/(j+1)
  c.drawImage(map,-tw/2,-th/2)
  c.restore()
 }
 project(view)
 for(const [x,y,r,phase,hot] of lamps){
  if(abs(x-cx)>W*.65||abs(y-cy)>H)continue
  if(kind==='cell'&&hypot(x,y)<100+3450*t)continue
  const intensity=.76+.24*sin(11*t+phase*tau)
  glow(c,x,y,(hot?18:9)*r*intensity,hot?ruby:ice)
  circle(c,x,y,r*intensity,hot?red:white)
 }
 if(kind==='route')route(t,rotation)
 if(kind==='cell')cell(t,rotation)
 if(kind==='grid')grid(t,rotation)
 c.restore()
 c.fillStyle=vig;c.fillRect(0,0,W,H)
 if(kind!=='route')title(t,kind)
}
const preview=process.argv.includes('--preview')
for(const kind of ['route','cell','grid']){
 if(process.argv.slice(2).some(x=>!x.startsWith('-'))&&!process.argv.includes(kind))continue
 mkdirSync(root+kind,{recursive:true})
 const jobs=[]
 for(const f of preview?[1,25,55]:Array.from({length:frames},(_,i)=>i+1)){
  draw(kind,f)
  const img=sharp(Buffer.from(board.data()),{raw:{width:W,height:H,channels:4}}).removeAlpha()
  if(preview)await img.resize(1200).png().toFile(root+kind+'-'+f+'.png')
  else{
   const dest=root+kind+'/'+String(f).padStart(4,'0')+'.png'
   jobs.push(img.png({compressionLevel:1}).toFile(dest+'.part').then(()=>renameSync(dest+'.part',dest)))
   if(jobs.length>=3)await jobs.shift()
  }
 }
 await Promise.all(jobs)
 console.log(new Date().toISOString(),kind,preview?'preview':'60 frames')
}

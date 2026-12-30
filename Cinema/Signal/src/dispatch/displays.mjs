/**
 * The graphics are laid onto emissive glass inside the props. All movement
 * of the camera, faces, rain and lamps is rendered in three dimensions.
 * Run once from any working directory with node displays.mjs.
 */
import {GlobalFonts, createCanvas} from '@napi-rs/canvas'
import original from './june-trace.json' with {type:'json'}
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
import {dirname, resolve} from 'node:path'
sharp.concurrency(1)
const base=dirname(fileURLToPath(import.meta.url))
const menu=process.argv[2]==='--shift'
// The new short plays a saved recording. Keep the historical Signal art
// and its original waveform reproducible when called without arguments.
const replay=process.argv[2]==='--replay'
const june=replay?JSON.parse(readFileSync(process.argv[3],'utf8')):original
const out=replay?resolve(process.argv[4]):resolve(base,'../../../work/signal',menu?'shift/art':'intercept/art-machined')
mkdirSync(out,{recursive:true})
const path=resolve(base,'../../../../node_modules/@fontsource')
for (const [id,face,weight] of [['mono','ibm-plex-mono',500],['nums','ibm-plex-mono',600],['body','chakra-petch',600],['block','barlow-condensed',600]]){
 const f=path+'/'+face+'/files/'+face+'-latin-'+weight+'-normal.woff2'
 GlobalFonts.register(readFileSync(f),id)
}
let state=75039
const rnd=()=>{state=(state*16807)%2147483647;return state/2147483647}
const ink='#0b2029',folio='#7d9daa',ice='#e2fbff',cyan='#75e4f3',warn='#ff2432',amber='#ffb979'
// Compress the display range so the quieter last line is legible on both
// devices. The positions of words and pauses come straight from the take.
const meter=value=>Math.pow((value??0)/255,.70)
const fmt=n=>String(n).padStart(2,'0')
const wav=Array.from({length:1024},(_,i)=>{
 const syllables=.25+.75*Math.sin(i*.034+Math.sin(i*.13)*1.1)**4
 const grit=.12+.88*rnd()
 const envelope=(.13+.87*Math.sin(i*.054)**2)*(.12+.88*Math.sin(i*.17)**2)
 return (.006+(.16+.84*syllables)*(.18+.82*envelope)*grit)
})
function graphic(width,height,scale=1){
 const frame=createCanvas(width*scale,height*scale),c=frame.getContext('2d')
 c.scale(scale,scale)
 function rect(x,y,w,h,style){c.fillStyle=style;c.fillRect(x,y,w,h)}
 function circle(x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
 }
 function line(x,y,s,txt,style=ice,face='mono',align='left'){
  c.fillStyle=style;c.textAlign=align;c.font=s+'px '+face;c.fillText(txt,x,y)
 }
 function wordmark(x,y,scale,color){
  c.save();c.translate(x,y);c.scale(scale,scale)
  for(let j=0;j<3;j++){
   const u=19*j,bot=25+j*9
   c.fillStyle=color;c.beginPath();c.moveTo(u,0);c.lineTo(u+15,0);c.lineTo(u+15,bot+8)
   c.lineTo(u,bot);c.fill()
  }
  rect(57,0,5,55,warn)
  c.restore()
 }
 async function save(name){
  // The texture itself has a subtle phosphor halo and a fine pixel pitch.
  if(!name.startsWith('form')){
   for(let y=1;y<height;y+=3)rect(0,y,width,1,'rgba(0,8,12,.090)')
   // The diffuser falls off under the gasket. Texture coordinates follow
   // the actual inset glass as the camera crosses its front.
   const corners=c.createRadialGradient(width*.5,height*.5,height*.32,width*.5,height*.5,width*.59)
   corners.addColorStop(0,'rgba(0,0,0,0)');corners.addColorStop(1,'rgba(0,3,8,.24)')
   rect(0,0,width,height,corners)
   for(let k=0;k<16;k++){
    const opacity=(1-k/16)**2*.49
    c.lineWidth=1
    c.strokeStyle='rgba(0,0,0,'+opacity+')'
    c.strokeRect(k+.5,k+.5,width-1-2*k,height-1-2*k)
   }
  }
  const buf=frame.data()
  return sharp(buf,{raw:{width:width*scale,height:height*scale,channels:4}}).png({compressionLevel:2}).toFile(out+'/'+name+'.png')
 }
 return {c,rect,line,circle,wordmark,save}
}
async function monitor(n){
 const {rect,line,circle,c,wordmark,save}=graphic(2400,1350,2)
 const second=53+Math.floor((n-1)/24)
 const blocked=n>=25
 const clock='01:12:'+fmt(second)+'.'+String(Math.floor((n-1)%24/24*1000)).padStart(3,'0')
 const t=(n-1)/24
 const archive=Math.round(100*(june.start+t))
 const cursor=Math.floor((june.start+t)*june.hz)
 const grad=c.createLinearGradient(0,0,300,1350);grad.addColorStop(0,'#0a1923');grad.addColorStop(1,'#050e16')
 rect(0,0,2400,1350,grad)
 rect(0,0,2400,150,ink)
 wordmark(104,44,1,ice)
 line(206,99,65,'KESTREL',ice,'body')
 line(596,95,48,'/   EMERGENCY DISPATCH',folio)
 line(2296,94,48,clock,ice,'mono','right')
 line(92,425,221,'CALL 041',ice,'body')
 if(replay){
  c.fillStyle=cyan
  c.beginPath();c.moveTo(1764,290);c.lineTo(1839,337);c.lineTo(1764,384);c.fill()
  line(2296,378,94,'REPLAY',cyan,'nums','right')
 }else{
  circle(1931,346,25,n%20<13?'#ff3645':'#90222c')
  line(2296,380,94,'REC',ice,'nums','right')
 }
 const waveY=676
 for(let y=496;y<=856;y+=90)rect(107,y,2186,2,'#193240')
 for(let x=107;x<=2293;x+=73)rect(x,496,2,362,'#18313e')
 for(let x=108;x<=2292;x+=28)rect(x,848,2,9,folio)
 const head=2078
 rect(106,waveY,head-110,2,'#4e91a6')
 for(let i=0;i<197;i++){
  const x=106+i*10
  const depth=2+170*meter(june.trace[cursor-196+i])
  const y=Math.min(depth,177)
  rect(x,waveY-y,6,2*y,i<184?cyan:ice)
 }
 rect(head,waveY-180,4,360,ice)
 const rms=meter(Math.max(...june.trace.slice(cursor-5,cursor+1)))
 const held=meter(Math.max(...june.trace.slice(cursor-20,cursor+1)))
 for(let j=0;j<20;j++){
  const color=j>=17?'#ff8e60':j>=13?'#ffd594':'#65d8df'
  rect(2163,839-j*17,75,10,(j<rms*19||j===Math.floor(held*19))?color:'#25404a')
  if(j%5===0||j===19)rect(2252,842-j*17,24,3,'#74949f')
 }
 const beam=c.createLinearGradient(head-230,0,head,0)
 beam.addColorStop(0,'#48859100');beam.addColorStop(1,'#74e0fc25')
 rect(head-230,waveY-180,230,360,beam)
 if(!blocked&&replay){
  // The archive survived. The ambulance never got the call. Keep
  // the recording credit separate from the route status.
  line(107,1091,175,'ROUTING',amber,'body')
  for(let j=0;j<3;j++)circle(980+j*79,1069,19,(Math.floor(t*8)%3===j)?amber:'#704729')
 }else if(!blocked){
  line(107,1076,132,'INCOMING CALL',amber,'body')
  for(let j=0;j<3;j++)circle(1260+j*61,1052,13,(Math.floor(t*6)%3===j)?amber:'#784628')
  line(2295,1070,62,'LINE 07',folio,'mono','right')
 }else{
  const red=c.createLinearGradient(106,919,2295,1139)
  red.addColorStop(0,n<28?'#ff5962':'#f81e2b')
  red.addColorStop(1,n<28?'#ff5962':'#bd0b23')
  rect(106,919,2189,220,red)
  for(let i=0;i<11;i++){
   c.save();c.translate(1852+i*34,949);c.transform(1,0,-.35,1,0,0)
   rect(0,0,14,160,'rgba(100,0,15,'+(.035+i*.014)+')');c.restore()
  }
  c.save();c.translate(222,1028);c.rotate(Math.PI/4)
  rect(-57,-13,114,26,'#fffffb');rect(-13,-57,26,114,'#fffffb');c.restore()
  line(350,1091,175,'BLOCKED BY ADA','#fffffb','body')
 }
 rect(107,1194,2189,2,'#314452')
 line(107,1277,51,'AMBULANCE','#aed2df')
 line(489,1277,51,blocked?'NOT SENT':'STANDBY',blocked?'#ff6972':ice,'nums')
 line(2296,1277,44,(replay?'RECORDED BY EVE':'VOICE ARCHIVE')+'    00:'+fmt(Math.floor(archive/100))+'.'+fmt(archive%100),cyan,'mono','right')
 return save('intercept-'+String(n).padStart(4,'0'))
}
async function field(){
 const {rect,line,circle,save}=graphic(1280,736,2)
 rect(0,0,1280,736,'#081b22')
 line(48,346,366,'041',ice,'nums')
 circle(809,131,23,'#fa2433')
 line(866,168,119,'REC',amber,'nums')
 rect(1112,90,97,56,cyan)
 rect(1209,105,8,26,cyan)
 rect(1117,95,87,46,ink)
 for(let i=0;i<3;i++)rect(1121+i*21,99,16,38,cyan)
 line(1211,323,90,'01:12:54',cyan,'mono','right')
 rect(59,416,1162,3,'#235462')
 for(let i=0;i<59;i++){
  rect(60+i*20,422,2,i%5===0?19:9,i%5===0?'#628592':'#385863')
  rect(60+i*20,681-(i%5===0?19:9),2,i%5===0?19:9,'#3f6374')
 }
 for(let i=0;i<12;i++)rect(60+i*100,449,1,194,'#18323b')
 for(let i=0;i<115;i++){
  const from=Math.floor(june.trace.length*i/115),to=Math.floor(june.trace.length*(i+1)/115)
  const y=4+99*meter(Math.max(...june.trace.slice(from,to)))
  rect(63+i*10,562-y,6,2*y,cyan)
 }
 rect(61,683,1159,3,'#235462')
 return save('field')
}
async function desk(frame=0,loop=false){
 const {rect,line,c,wordmark,save}=graphic(1200,675)
 rect(0,0,1200,675,'#091825')
 rect(0,0,1200,85,'#122f3a')
 wordmark(54,23,.67,ice);line(133,58,36,'OPERATIONS',ice,'body')
 line(1149,56,32,frame?'PRIVATE LINE':'NIGHT SHIFT',folio,'mono','right')
 for(let n=0;n<4;n++){
  const y=168+n*136
  rect(54,y+58,1095,2,'#27404c')
  line(60,y+16,43,'0'+(n+1),folio)
  for(let i=0;i<126;i++){
   // The menu completes exactly one sweep every eight seconds. Each
   // channel has its own signal and the operator's line stays quiet.
   const sample=loop?192*n+(i+frame-1)%192:(i+73*n+frame*2)%1024
   const h=frame&&n===3?1.4:2+wav[sample]*77
   rect(195+i*6,y-h,4,2*h,n===3?amber:cyan)
  }
  line(1146,y+16,34,['ADA','ATLAS','EVE',frame?'YOU':'HQ'][n],ice,'mono','right')
 }
 return save(frame?(loop?'shift-':'night-')+String(frame).padStart(4,'0'):'desk')
}
async function standby(){
 const {rect,line,wordmark,save}=graphic(1200,675)
 rect(0,0,1200,675,'#050c11')
 wordmark(515,195,2.75,folio);line(600,438,72,'KESTREL',folio,'body','center')
 line(600,504,27,'PRIVATE SYSTEM',folio,'mono','center')
 rect(450,547,300,4,ink)
 rect(528,547,160,4,amber)
 return save('standby')
}
async function paper(){
 const {rect,line,save,wordmark,c}=graphic(1310,1700,2)
 rect(0,0,1310,1700,'#e2d9c7')
 wordmark(80,70,1.4,ink);line(203,135,62,'KESTREL',ink,'body')
 line(1227,127,33,'07 / STAFF',ink,'mono','right')
 rect(82,190,1145,5,ink)
 line(79,317,72,'NIGHT SHIFT',ink,'block')
 line(1227,310,35,'EQUIPMENT RETURN',ink,'mono','right')
 for(let i=0;i<13;i++){
  const y=415+84*i
  rect(82,y-40,1145,2,'#817c70')
  line(90,y+14,30,'K07    '+String(32962+i),ink)
  line(451,y+14,30,['HEADSET','RADIO KEY','CLIP LIGHT','CHARGER','FIELD RECORDER','CABLE KIT','POWER BANK','PAGER','EARPIECE','SLIDE TRAY','DESK MIC','SPARE CELLS','LOCKER KEY'][i],ink)
  rect(1128,y-12,24,24,ink);rect(1131,y-9,18,18,'#e2d9c7')
  if(i<4||i===6){
   c.save();c.translate(1130,y)
   c.lineWidth=4;c.strokeStyle='#325575';c.beginPath()
   c.moveTo(-3,-1);c.quadraticCurveTo(5,4,7,14);c.lineTo(30,-18-i*2);c.stroke()
   c.restore()
  }
 }
 for(let j=0;j<110;j++)rect(87+j*5,1545,1+rnd()*4,63,ink)
 return save('form')
}
if(replay){
 for(let i=1;i<=70;i++)await monitor(i)
}else if(menu){
 await desk();await paper();await standby();await desk(1)
 for(let i=1;i<=192;i++)await desk(i,true)
}else{
 await field();await desk();await paper();await standby()
 for(let i=1;i<=100;i++)await desk(i)
 const frames=process.argv.slice(2).map(Number)
 for(const n of (frames.length?frames:Array.from({length:70},(_,i)=>i+1)))await monitor(n)
}

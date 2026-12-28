/**
 * Original print, glass, timber and screen textures for June's three shots.
 * node Cinema/Signal/src/june/art.mjs
 */
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('../../../work/signal/june-art/',import.meta.url))
mkdirSync(dir,{recursive:true})
// Independent streams keep partial material builds identical to a clean build.
let seed=44041
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function r(a,b){return a+(b-a)*rnd()}
const PI=Math.PI
const save=(cv,name)=>writeFileSync(dir+name+'.png',cv.toBuffer('image/png'))
function round(g,x,y,w,h,radius,c,stroke=false){
  g.beginPath();g.roundRect(x,y,w,h,radius)
  if(stroke){g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
}
function line(g,...a){
 g.beginPath();a.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()
}
function ellipse(g,x,y,w,h,c){
 g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fillStyle=c;g.fill()
}
function handset(g,x,y,a,scale=1) {
  g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale)
  g.beginPath()
  g.moveTo(-76,19);g.bezierCurveTo(-78,-44,78,-44,76,19)
  g.quadraticCurveTo(76,32,64,32);g.lineTo(39,27);g.quadraticCurveTo(33,26,32,18)
  g.lineTo(31,4);g.bezierCurveTo(20,-6,-20,-6,-31,4)
  g.lineTo(-32,18);g.quadraticCurveTo(-33,26,-39,27);g.lineTo(-64,32);g.quadraticCurveTo(-76,32,-76,19)
  g.closePath();g.fillStyle='#ffffff';g.fill();g.restore()
}
function call(bars,dots,failed) {
  // Oversample the type for the macro lens at the end of the dolly.
  const scale=2,cv=createCanvas(1080*scale,2340*scale),g=cv.getContext('2d')
  g.scale(scale,scale)
  const white='#f0f4fb'
  const bg=g.createLinearGradient(0,0,320,2250)
  bg.addColorStop(0,'#213248');bg.addColorStop(.52,'#111e2c');bg.addColorStop(.94,'#101a29')
  g.fillStyle=bg;g.fillRect(0,0,1080,2340)
  g.fillStyle=white;g.textAlign='center';g.font='bold 47px "Helvetica Neue"';g.fillText('1:12',159,94)
  g.lineWidth=3;round(g,885,58,74,36,9,white,true);round(g,889,62,43,28,5,white);round(g,964,68,5,16,2,white)
  if(bars)for(let i=0;i<4;i++)round(g,785+i*20,96-(16+i*10),15,16+i*10,4,i<bars?white:'#4c6075')
  if(!bars){g.fillStyle=white;g.font='500 35px "Helvetica Neue"';g.fillText('No service',784,88)}
  g.fillStyle=white;g.font='500 168px "Helvetica Neue"';g.fillText('911',540,500)
  if(failed){g.fillStyle='#ff5347';g.font='500 83px "Helvetica Neue"';g.fillText('Call failed',540,632)}
  else{
    g.fillStyle='#e0e9f8';g.font='400 68px "Helvetica Neue"';g.fillText('Calling',515,612)
    for(let i=0;i<3;i++)ellipse(g,647+i*22,605,5.5,5.5,i<dots?'#dde7f7':'#667589')
  }
  g.strokeStyle=white;g.lineWidth=9;g.lineCap='round';g.lineJoin='round'
  if(!failed){
    for(let [i,label] of ['Mute','Keypad','Speaker'].entries()){
      const x=222+318*i,y=1492
      ellipse(g,x,y,117,117,'#ffffff21')
      g.save();g.translate(x,y)
      if(i===0){
        round(g,-20,-61,40,79,20,white);g.beginPath();g.arc(0,-2,39,0,PI);g.stroke()
        line(g,[0,39],[0,58]);line(g,[-19,58],[19,58])
        g.lineWidth=19;g.strokeStyle='#3a4859';line(g,[-49,-51],[49,45])
        g.lineWidth=8;g.strokeStyle=white;line(g,[-42,-50],[50,39])
      }else if(i===1){
        for(const x of [-38,0,38])for(const y of [-38,0,38])ellipse(g,x,y,12,12,white)
      }else{
        g.beginPath();g.moveTo(-53,-19);g.lineTo(-32,-19);g.lineTo(-3,-46);g.quadraticCurveTo(4,-49,4,-39);g.lineTo(4,39);g.quadraticCurveTo(4,49,-3,46);g.lineTo(-32,19);g.lineTo(-53,19);g.closePath();g.fillStyle=white;g.fill()
        for(const rad of [40,65]){g.beginPath();g.arc(-7,0,rad,-.72,.72);g.stroke()}
      }
      g.restore()
      g.fillStyle=white;g.font='46px "Helvetica Neue"';g.fillText(label,x,y+193)
    }
    ellipse(g,540,1985,125,125,'#ec3242');handset(g,540,1985,0,1.12)
  }else{
    for(let [i,label] of ['Cancel','Call back'].entries()){
      const x=315+450*i
      ellipse(g,x,1910,116,116,i?'#22b568':'#e33946')
      if (i)handset(g,x,1910,-.75*PI)
      else{g.lineWidth=18;line(g,[x-40,1870],[x+40,1950]);line(g,[x-40,1950],[x+40,1870])}
      g.fillStyle=white;g.font='49px "Helvetica Neue"';g.fillText(label,x,2110)
    }
  }
  round(g,354,2290,372,14,7,white)
  save(cv,failed?'failed':'calling-'+bars+'-'+dots)
}
function glass() {
 seed=2586094601
  const cv=createCanvas(1480,3200),g=cv.getContext('2d')
  g.fillStyle='#303030';g.fillRect(0,0,cv.width,cv.height)
  g.lineCap='round'
  for(let i=0;i<26;i++){
    const x=r(-90,1540),y=r(-200,3410),a=r(-1,1),w=r(300,470),h=r(.91,1.68)
    g.save();g.translate(x,y);g.rotate(a);g.scale(1,h)
    const gradient=g.createRadialGradient(0,0,5,0,0,w)
    gradient.addColorStop(0,'#ffffff20');gradient.addColorStop(.7,'#bbbbbb16');gradient.addColorStop(1,'#dddddd00')
    ellipse(g,0,0,w,w,gradient)
    if(i%2===0)for(let j=5;j<w*.89;j+=r(7,10)){
      const x0=r(.1,5.72);g.lineWidth=r(1.5,4.3);g.strokeStyle='#d7d7d726'
      g.beginPath()
      for(let k=0;k<=160;k++){
        const t=k*PI/80+x0,rad=j+4*Math.sin(t*3+j*.02)+j*.05*Math.cos(t)
        if(k===0||rnd()<.035)g.moveTo(rad*Math.cos(t),rad*Math.sin(t))
        else g.lineTo(rad*Math.cos(t),rad*Math.sin(t))
      }
      g.stroke()
    }
    g.restore()
  }
  for(let i=0;i<11000;i++){
   let x=r(0,1480),y=r(0,3200),k=r(.25,1.2)
   ellipse(g,x,y,k,k*r(.44,2),rnd()<.7?'#77777755':'#cccccc99')
  }
  for(let i=0;i<740;i++){
    const x=r(0,1480),y=r(0,3200),a=r(0,PI*2),k=r(.1,1)**4*250
    g.lineWidth=r(.15,1.15);g.strokeStyle=rnd()<.45?'#b0b0b024':'#10101040'
    line(g,[x,y],[x+k*Math.cos(a),y+k*Math.sin(a)])
  }
  // A small, incomplete swirl catches the final moving reflection.
  g.save();g.translate(940,811);g.rotate(-.31);g.scale(.93,1.34)
  for(let j=0;j<18;j++){
   g.beginPath()
   for(let i=0;i<=232;i++){
    const a=i*2*PI/232
    const k=6.6+j*7.15+a*.88+2.7*Math.sin(3*a+j*.152)
    const x=k*Math.cos(a)+4.7*Math.sin(2*a)
    const y=k*Math.sin(a)+.00117*x*x+3.1*Math.sin(2*a-.86)
    if(!i||rnd()<.046||y>112+x*.26)g.moveTo(x,y);else g.lineTo(x,y)
   }
   g.lineWidth=r(1.6,3.7);g.strokeStyle='rgba(229,219,209,'+(r(.18,.35)*(1-smooth((j-11)/7)))+')';g.stroke()
  }
  g.restore()
  save(cv,'glass')
}

function art() {
 seed=1870088157
 const cv=createCanvas(2250,1600),g=cv.getContext('2d')
 g.fillStyle='#f4edda';g.fillRect(0,0,2250,1600)
 const blue='#1b64ae',navy='#245181',red='#d63e27',amber='#f19318',green='#2d965e',yellow='#eabe12',brown='#78462c',violet='#7e44ad',pink='#e95b82'
 g.lineCap='round';g.lineJoin='round'
 function wax(c,pts,rad=10){
  const ex=r(-3,3),ey=r(-3,3)
  for(let i=0;i<12;i++){
   g.strokeStyle=c;g.globalAlpha=r(.13,.27);g.lineWidth=r(.19,1.06)*rad
   let prev=pts[0]
   const dx=ex+r(-.47,.47)*rad,dy=ey+r(-.52,.52)*rad
   g.beginPath();g.moveTo(prev[0]+dx,prev[1]+dy)
   for(const p of pts.slice(1)){
    const n=Math.ceil(Math.hypot(prev[0]-p[0],prev[1]-p[1])/19)
    for(let j=1;j<=n;j++) {
     const x=prev[0]+(p[0]-prev[0])*j/n +Math.sin(j*7.7+prev[0])*1.6
     const y=prev[1]+(p[1]-prev[1])*j/n +Math.sin(j*.66+prev[1])*1.8
     if(rnd()<.043)g.moveTo(x+dx,y+dy);else g.lineTo(x+dx+r(-2,2),y+dy+r(-2,2))
    }
    prev=p
   }
   g.stroke()
  }
  g.globalAlpha=1
 }
 const arc=(c,x,y,w,h,from=0,to=PI*2,b=10)=>wax(c,Array.from({length:23},(_,i)=>[x+w*Math.cos(from+(to-from)*i/22)+r(-3,3),y+h*Math.sin(from+(to-from)*i/22)+r(-3,3)]),b)
 function fill(c,pts,rad=18){
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
  g.save();g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c+'38';g.fill();g.clip();g.strokeStyle=c
  for(let y=Math.min(...ys);y<=Math.max(...ys)+68;y+=r(.45,.93)*rad) {
   g.globalAlpha=r(.22,.51);g.lineWidth=r(.51,1.4)*rad
   line(g,[Math.min(...xs)-15,y+r(-16,16)],[Math.max(...xs)+15,y-r(22,91)])
  }
  g.restore()
 }
 // The sun is off to one corner. A whole page, right down to the grass.
 for(let i=0;i<16;i++){
  const t=i*.393
  wax(amber,[[181+105*Math.cos(t),196+105*Math.sin(t)],[181+179*Math.cos(t),196+183*Math.sin(t)]],13)
 }
 ellipse(g,181,196,99,96,'#e9bc1666');arc(yellow,181,195,101,98,0,PI*2,16)
 for(let i=0;i<42;i++) {
  const x=r(20,2200),w=r(90,180)
  wax(rnd()<.5?green:'#88a737',[[x,1430],[x+49,1391],[x+w,1416]],9)
 }
 for(let x=15;x<2200;x+=r(18,43)){
  const y=r(1360,1520)
  wax(green,[[x-20,y-r(25,68)],[x,y],[x+14,y-r(19,65)]],5.5)
 }
 for(let i=0;i<7;i++)arc([red,amber,yellow,green,blue,violet,pink][i],1591,892,632-i*32,657-i*35,PI,2*PI,25)
 const house=[[1333,695],[1948,677],[1968,1381],[1341,1398],[1333,695]]
 fill(amber,house,20);wax(amber,house,17)
 const roof=[[1246,706],[1613,429],[2057,698],[1246,706]]
 fill(red,roof,22);wax(red,roof,16)
 wax(brown,[[1561,1398],[1551,1051],[1722,1047],[1725,1390]],20)
 for(const x of [1477,1822]){
   const window=[[x-57,788],[x+69,781],[x+77,952],[x-71,963],[x-57,788]]
   fill(blue,window);wax(blue,window,9)
   wax(navy,[[x+10,788],[x,951]]);wax(navy,[[x-67,878],[x+76,864]])
 }
 for(const [x,y] of [[1088,82],[1261,140],[1173,192]]){
  wax(navy,[[x-61,y-22],[x-22,y-19],[x,y+24],[x+33,y-11],[x+65,y-15]],7)
 }
 function person(x,y,k,hair,c,bow=false) {
  g.save();g.translate(x,y);g.scale(k,k)
  const shirt=[[-80,191],[65,190],[126,413],[-128,399],[-80,191]]
  fill(c,shirt);wax(c,shirt,14)
  wax(c,[[-80,210],[-151,289],[-252,285]],15);wax(c,[[73,201],[177,281],[229,273]],15)
  wax(navy,[[-56,404],[-71,543],[-132,542]],15)
  wax(navy,[[52,407],[86,547],[126,554]],15)
  arc(brown,0,44,139,142,.02,PI*2,11)
  arc(hair,-8,47,148,159,-3.42,.29,20)
  wax(hair,[[-123,2],[-101,-68],[-54,-33],[-46,-75],[-4,-26],[12,-76],[85,-38],[62,-95],[125,-37]],13)
  for(const dir of [-1,1]){
   arc(navy,dir*49,36,8,11)
   arc(red,dir*77,75,9,8)
   wax(brown,[[dir*220,272],[dir*258,266],[dir*273,234]],9)
   for(let q=247;q<310;q+=20)wax(brown,[[dir*253,265],[dir*303,q]],6)
  }
  arc(red,0,84,49,45,.21,PI-.14,10)
  if(bow){
   wax(hair,[[-137,-3],[-172,50],[-159,175],[-185,237]],20)
   wax(hair,[[127,-25],[169,76],[162,146],[179,215]],21)
   wax(pink,[[-103,-58],[-147,-131],[-53,-102],[-180,-33],[-103,-58]],16)
  }
  g.restore()
 }
 person(383,652,1.33,brown,blue)
 person(940,908,.87,amber,pink,true)
 // Handmade stars, heart and the name in wavering elementary-school print.
 wax(red,[[831,670],[771,624],[736,566],[749,512],[783,502],[825,519],[851,556],[892,501],[943,491],[970,521],[973,565],[931,612],[831,670]],16)
 wax(pink,[[856,616],[902,549],[847,580],[782,537],[805,576],[831,635],[919,560]],15)
 for(const [x,y] of [[106,655],[610,367],[1191,600],[466,1551]]){
   wax(amber,[[x-57,y-12],[x+49,y-21],[x-32,y+49],[x+1,y-65],[x+35,y+44],[x-57,y-12]],9)
 }
 g.save();g.translate(439,133);g.rotate(-.075)
 wax(blue,[[0,11],[112,2],[94,143],[91,195],[61,220],[22,216],[-9,179]],22)
 wax(red,[[159,27],[167,176],[187,211],[226,220],[265,211],[287,177],[282,22]],21)
 wax(green,[[343,226],[356,2],[465,210],[486,3]],24)
 wax(violet,[[673,16],[529,11],[527,224],[678,225]],22)
 wax(violet,[[534,113],[631,108]],21)
 g.restore()
 for(const [x,y] of [[122,1270],[1256,1176],[2020,1254]]){
  wax(green,[[x-12,1395],[x,y]],8);wax(green,[[x-4,y+86],[x+38,y+47]],9)
  for(let j=0;j<6;j++)arc(j%2?pink:violet,x+31*Math.sin(j*PI/3),y+31*Math.cos(j*PI/3),17,21,0,PI*2,8)
  arc(amber,x,y,12,15)
 }
 const img=g.getImageData(0,0,2250,1600),buf=img.data
 for(let j=0;j<buf.length;j+=4){
   const fleck=r(-9,8),intense=239-buf[j]
   const scratch=rnd()**8*.87
   for(let q=0;q<3;q++)buf[j+q]+=fleck+(intense>25?(235-buf[j+q])*scratch:0)
 }
 g.putImageData(img,0,0)
 save(cv,'family')
}

const table=Float32Array.from({length:262144},()=>r(-1,1))
const rand=(i,j)=>table[(i+(j*179)*457)&262143]
const smooth=t=>t*t*(3-2*t)
function noise(x,y){
 const X=Math.floor(x),Y=Math.floor(y),u=smooth(x-X),v=smooth(y-Y)
 return (1-v)*((1-u)*rand(X,Y)+u*rand(X+1,Y))+v*((1-u)*rand(X,Y+1)+u*rand(X+1,Y+1))
}
function timber() {
 seed=4003744802
 const w=4096,h=1984,cv=createCanvas(w,h),g=cv.getContext('2d')
 const im=g.createImageData(w,h),o=im.data
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=i/w,y=j/h
   const N=noise(x*8,y*17),M=noise(x*36+1,y*168)
   const warp=(.0052*noise(x*1.8,y*3)+.0016*noise(x*3,y*12)+.0023*N+.00023*M)
   const bulb=1-Math.min(1,Math.sqrt(((x-.48)*5)**2+((y-.21)*16)**2))
   const wire=.027*bulb**2*Math.sin((y-.21)*56)
   const v=y+warp+wire
   const board=noise(x*2.8,v*15.1),a=noise(x*4.8,v*213),b=noise(x*14.1,v*641),d=noise(x*6.52,v*42)
   const band= Math.abs(Math.sin(v*428.+6.*board+2*a+.5*b+1.1*d))**17
   const cracks=noise(x*145,v*901)
   const dry=r(-1,1)
   let L=123+23*board+21*d-17*band+16*a+8*b+4*N+3*M+3*dry+5*cracks-26*bulb
   if(Math.abs(cracks)>.74&&dry<.42)L-=r(8,26)
   let id=(j*w+i)*4
   o[id]=L*1.11+2*N
   o[id+1]=L*.807+1.77*N+2*d
   o[id+2]=L*.534+3.72*N+5*a
   o[id+3]=255
 }
 g.putImageData(im,0,0)
 for(let i=0;i<5900;i++){
  const x=r(-20,w),y=r(0,h),width=r(2,87),a=r(-.052,.052)
  g.lineWidth=r(.11,1.43);g.strokeStyle=rnd()<.51?'#e8bea12d':'#17090433'
  line(g,[x,y],[x+width,y+width*a])
 }
 for(let i=0;i<510;i++){
   const x=r(0,w),y=r(0,h),L=r(3,219),k=r(-1.18,1.21)
   g.lineWidth=r(.18,.92);g.strokeStyle=rnd()<.63?'#eacc9927':'#13050727'
   line(g,[x,y],[x+L,y+L*k])
 }
 save(cv,'oak')
}
function night() {
 seed=2580411221
 const cv=createCanvas(1024,1024),g=cv.getContext('2d')
 g.fillStyle='#173654';g.fillRect(0,0,1024,1024)
 for(let i=0;i<84;i++){
  const x=r(6,1022),y=r(6,1022),size=r(4,17)
  if(i%5===0){
   g.save();g.translate(x,y);g.rotate(r(-.5,.5));g.fillStyle='#f3dcac';g.beginPath()
   g.arc(0,0,size*1.3,.85*PI,2.15*PI);g.arc(size*.23,-size*.55,size*1.17,.08*PI,1.03*PI);g.fill()
   g.restore()
  }else{
   g.beginPath()
   for(let k=0;k<10;k++){
    const a=k*PI/5,T=k%2?.45*size:size
    const u=x+Math.sin(a)*T,v=y-Math.cos(a)*T
    if(k===0)g.moveTo(u,v);else g.lineTo(u,v)
   }
   g.closePath();g.fillStyle=i%3?'#b5bed1':'#c5d1da';g.fill()
  }
 }
 save(cv,'night')
}
if(process.argv.includes('screen')||process.argv.length<3){
 for(const bars of [0,1,2,3,4])for(const dots of [0,1,2,3])call(bars,dots,false)
 call(0,0,true)
}
if(process.argv.includes('glass')||process.argv.length<3)glass()
if(process.argv.includes('paper')||process.argv.length<3)art()
if(process.argv.includes('timber')||process.argv.length<3)timber()
if(process.argv.includes('night')||process.argv.length<3)night()


function shade() {
 seed=2586094601
 const w=3072,h=768,cv=createCanvas(w,h),g=cv.getContext('2d')
 const im=g.createImageData(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const t=y/h,u=x/w
  const fall=.27+.69*Math.sin(PI*(.98*t+.02))**1.2
  const edge=(Math.abs(t-.037)<.006||Math.abs(t-.959)<.006)?.58:1
  const seam=.69+.31*Math.sin(81*PI*u)**2
  const cloud=1+noise(27*u,7*t)*.052+noise(117*u,24*t)*.056
  const L=smooth(fall)*seam*edge*cloud
  const ix=(x+y*w)*4
  im.data[ix]=251*L+r(-12,12);im.data[ix+1]=(118+L*40)*L+r(-11,11)
  im.data[ix+2]=(61+47*L)*L+r(-8,8);im.data[ix+3]=255
 }
 g.putImageData(im,0,0)
 for(let i=0;i<6061;i++){
  g.strokeStyle=rnd()<.5?'#713c1e16':'#feffdc20'
  g.lineWidth=r(.11,1.2)
  if(i<w*1.44)line(g,[r(0,w),0],[r(0,w),h])
  else{const y=r(0,h);line(g,[0,y],[w,y+r(-6,6)])}
 }
 save(cv,'lamp')
}
if(process.argv.includes('shade')||process.argv.length<3)shade()


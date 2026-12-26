import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {Y,Z,O,TAU,bezier,unit,sub,offset,len,cross} from '../frame.ts'
import {mould,perimeter,fabric,join,type Row} from './shape.ts'
import {flax,tread,gunmetal,hide,blue,grommet} from './furniture.ts'

const windscreen=M.surface('#29272a',.914,.011,'radioFoam')
const base=M.surface('#303438',.429,.137,'abs')
const phoneKey=M.surface('#45474b',.513,.063,'keycap')
const flex=M.surface('#252425',.33,.09,'lead')
const receiver=M.surface('#22262a',.339,.119,'abs')
const screen=M.surface('#91a693',.297,.062,'plexi')

/** Curved handset spring. Ease the winding radius into flat leaders at
 * either plug. Tension bows the coil around the heel of the receiver. */
function coiled(b:Model,a:Vec,start:Vec,end:Vec,d:Vec,n:number){
 const length=len(sub(end,start)),bow=length*.205
 const axis=(t:number):Vec=>[start[0]+(end[0]-start[0])*t-bow*Math.sin(Math.PI*t),.00821,start[2]+(end[2]-start[2])*t]
 const tangent=(t:number)=>unit(sub(axis(t+.001),axis(t-.001)))
 const u:Vec=[-1,0,0],v:Vec=n>12?[-.983,0,.185]:[0,0,1]
 const plug=(p:Vec,dir:Vec)=>{
  b.cylinder(p,offset(p,dir,.012),.0038,M.rubber,9,true,.00265)
  for(let i=0;i<3;i++)b.cylinder(offset(p,dir,.004+i*.0028),offset(p,dir,.0055+i*.0028),.00398-i*.00023,base,9)
 }
 plug(a,u)
 plug(d,v)
 const points=bezier(a,offset(a,u,.031),offset(axis(0),tangent(0),-.014),axis(0),9)
 // Slow the first and last revolution where the winding narrows into
 // its straight lead. A fixed angular pitch there folds the jacket inward.
 const total=n*10,ease=n>12?17:11
 for(let j=1;j<=total;j++){
  const q=j<ease?j*j/(2*ease):j>total-ease?total-ease-(total-j)**2/(2*ease):j-ease*.5
  const t=j/total,ang=q*TAU*n/(total-ease),ramp=Math.min(1,j/ease,(total-j)/ease)
  const r=.00647*ramp*ramp*(3-2*ramp),side=unit(cross(tangent(t),Y))
  points.push(offset(offset(axis(t),side,Math.cos(ang)*r),Y,Math.sin(ang)*r))
 }
 points.push(...bezier(axis(1),offset(axis(1),tangent(1),.016),offset(d,v,n>12?.018:.064),d,11).slice(1))
 b.cable(points,.00175,flex,6)
}
/** The archival line uses an older moulded housing. All centres are taken
 * from the 360 × 640 registration grid of the 4K desk-phone scan. A shallow dished trough, hook, key
 * caps and inset glass preserve parallax at hand distance. */
function archivePhone(b:Model){
 const aged=M.surface('#d1bc97',.424,.032,'keycap')
 const ivory=M.surface('#d9cdb6',.312,.043,'abs')
 const worn=M.photograph('phoneShell','#fff6ee',.39,.037)
 const x=(i:number)=>(i-180)*.00053
 const z=(j:number)=>(j-338)*.000496
 const crop=(i:number,j:number,w:number,h:number)=>M.portion(worn,i/360,j/640,w/360,h/640)
 const a=.102
 for(const k of [-1,1])for(const j of [-1,1])b.cylinder([k*.071,0,j*.091],[k*.071,.024,j*.091],.0126,M.rubber,10)
 b.box([0,.018,0],[.176,.025,.244],base,.006)
 b.at([0,.048,0],0,()=>{
  mould(b,[[-.028,.177,.244],[-.018,.191,.267],[-.012,.196,.271]],aged,24,.229)
  mould(b,[[-.012,.194,.27],[-.009,.196,.272],[-.004,.199,.278],[.002,.198,.275]],ivory,32,.118)
  // Register the worn shell on the actual negative relief. Rounded returns
  // carry the edge of the photograph over the mould parting line.
  const lid=(u:number,v:number):Vec=>{
   let X=(u-.5)*.192,Z=(.5-v)*.27
   const dx=Math.max(0,Math.abs(X)-.08),dz=Math.max(0,Math.abs(Z)-.119)
   const k=dx&&dz?Math.max(dx,dz)/Math.hypot(dx,dz):1
   X-=Math.sign(X)*dx*(1-k)
   Z-=Math.sign(Z)*dz*(1-k)
   const d=Math.abs(X-x(72)),w=Math.max(0,Math.abs(Z)-.094)
   const r=(d**3+w**3)**(1/3)
   const q=Math.max(0,Math.min(1,(.032-r)/.013))
   const depth=(.0064+.0081*Math.exp(-((Math.abs(Z)-.093)**2)/.00066))*q*q*(3-2*q)
   const t=Math.max(Math.abs(2*u-1),Math.abs(2*v-1))
   return [X,.0201-depth-.0024*t**52,Z]
  }
  fabric(b,38,54,lid,crop(0,66,360,544))
  for(let i=0;i<4;i++)fabric(b,i%2?54:38,3,(u,v)=>{
   const [X,h,Z]=i===0?lid(u,1):i===1?lid(1,1-u):i===2?lid(1-u,0):lid(0,u)
   const t=.028*(1-(1-v)**3)
   return [X*(1+t),h-(h+.003)*v,Z*(1+t*.71)]
  },ivory)
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
   const u=[179,245,311][i],v=[332,395,457,522][j]
   b.box([x(u),.0207,z(v)],[.031,.002,.026],M.rubber,.0008)
   b.box([x(u),.0242,z(v)],[.03,.007,.0245],aged,.0029)
   b.top([x(u),.028,z(v)],.026,.0205,crop(u-24.5,v-20.5,49,41))
  }
  for(const j of [145,530])for(const side of [-1,1]){
   const xx=x(72)+side*.0308
   b.at([xx,.013,z(j)],0,()=>{
    mould(b,[[0,.007,.047],[.007,.006,.043],[.011,.004,.037],[.0118,.002,.028]],aged,16,.612)
   })
  }
  b.box([x(72),.009,z(165)],[.021,.011,.041],base,.0027)
  b.box([x(72),.018,z(165)],[.017,.025,.035],base,.003)
  b.top([x(72),.0308,z(165)],.015,.031,crop(58,136,28,58))
  b.at([x(242),.0204,z(180)],0,()=>{
   b.box(O,[.105,.041,.003],M.rubber,.0014)
   b.face([0,0,.0017],.10,.038,crop(148,142,188,76))
   b.text([0,.004,.0021],.083,.0097,'041   HOLD','#eecca2','micro',.731,'read')
   b.text([-.01,-.009,.0021],.063,.0044,'LOCAL  /  LINE 1','#b5dbb2','micro',.61,'read')
  },-Math.PI/2)
  b.box([x(242),.021,z(264)],[.099,.002,.017],M.patina,.0006)
  for(let i=0;i<3;i++){
   const u=x(181+61*i)
   b.box([u,.0237,z(264)],[.027,.0045,.012],i===0?M.seal:phoneKey,.002)
   b.at([u,.0261,z(264)],0,()=>b.text(O,.017,.004,['HOLD','PARK','FLASH'][i],'#f4e7cd','micro'),-Math.PI/2)
  }
  b.disc([x(138),.021,z(264)],Y,.0029,M.faultLED,11)
 },a)
 b.box([-.096,.027,.07],[.011,.014,.017],M.iron,.002)
 handset(b,[-.049,0,.19],-1.378,ivory)
 coiled(b,[-.098,.026,.07],[-.181,.009,.089],[-.204,.009,.193],[-.166,.023,.213],23)
}

/** Desk phone. A tripped hook switch, loose cord and lit park key distinguish
 * the abandoned training line from the other positions. */
export function telephone(b:Model,p:Vec,yaw=0,offHook=false,light=false){
 const skin=light?flax:base,grip=light?M.tint(flax,'#b6b293'):receiver
 b.at(p,yaw,()=>{
  if(offHook)archivePhone(b)
  else {
  b.box([0,.009,0],[.216,.018,.21],M.rubber,.005)
  b.box([0,.028,0],[.225,.031,.223],skin,.007)
  b.at([0,.053,0],0,()=>{
   b.box(O,[.231,.039,.225],skin,.008)
   b.box([.04,.019,0],[.14,.003,.204],light?M.putty:M.abs,.001)
   b.box([.039,.026,-.068],[.131,.014,.055],gunmetal,.003)
   b.at([.039,.033,-.068],0,()=>{
    b.face([0,0,.0007],.122,.046,light?screen:M.monitor)
    const ink=light?'#222c28':'#94dab9'
    b.text([0,.007,.0014],.099,.011,'EXT.   07',ink,'micro',light?0:.93,'read')
    b.text([-.018,-.011,.0014],.068,.006,'LOCAL  /  LINE 1',ink,'micro',light?0:.86,'read')
   },-Math.PI/2)
   for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    const x=-.003+.025*i,z=-.019+j*.024
    b.box([x,.025,z],[.022,.01,.02],light?M.ivory:phoneKey,.003)
    b.at([x,.0307,z],0,()=>b.text(O,.006,.008,'123456789*0#'[j*3+i],light?'#33353a':'#deded8','wide'),-Math.PI/2)
   }
   for(let j=0;j<6;j++){
    const z=-.024+j*.016
    b.box([.085,.024,z],[.032,.008,.012],j===0?M.amber:phoneKey,.002)
    b.box([.075,.028,z],[.005,.002,.003],j===1?M.pilot:M.iron)
    b.at([.089,.029,z],0,()=>b.text(O,.017,.003,['HOLD','PARK','CONF','REDIAL','MUTE','FLASH'][j],'#f9f8ed','label'),-Math.PI/2)
   }
   for(const i of [-1,1]){
    b.box([-.072,.022,i*.077],[.069,.006,.063],M.rubber,.002)
    for(const s of [-1,1])b.box([-.072+s*.034,.029,i*.076],[.008,.021,.064],skin,.003)
    for(let j=0;j<8;j++)b.top([-.099+.0078*j,.0255,i*.077],.0035,.043,base)
   }
   b.box([-.073,.026,-.071],[.036,.015,.016],M.patina,.002)
   for(let i=0;i<5;i++)b.box([-.074,.021,-.03+i*.011],[.042,.004,.005],M.vent,.001)
   for(let j=0;j<3;j++)b.box([.004+j*.037,.025,.084],[.032,.01,.015],j===2?M.seal:phoneKey,.002)
   handset(b,[-.072,.025,0],0,grip)
  },.143)
  coiled(b,[-.11,.027,.078],[-.177,.0085,.1],[-.159,.0085,.177],[-.072,.083,.124],11)
  }
  grommet(b,[.03,0,-.186],.017)
  b.cable(bezier([0,.021,-.099],[0,.004,-.164],[.053,.024,-.175],[.03,.003,-.186],9),.0033,M.loomTape,7)
 })
}
function handset(b:Model,p:Vec,yaw:number,m:M.Paint){
 b.at(p,yaw,()=>{
  // The grip changes section continuously between two oval transducers.
  // One half of its shell receives a lengthwise hand-wear photograph.
  const rows:Row[]=[
   [-.118,.014,.014,0,-.024],[-.116,.031,.024,0,-.025],[-.111,.045,.031,0,-.027],
   [-.103,.056,.036,0,-.028],[-.092,.064,.041,0,-.03],[-.081,.064,.043,0,-.033],
   [-.071,.059,.042,0,-.036],[-.058,.049,.038,0,-.041],[-.046,.042,.034,0,-.045],
   [-.031,.037,.03,0,-.048],[-.016,.035,.028,0,-.0495],[.003,.034,.027,0,-.05],
   [.024,.036,.028,0,-.049],[.038,.04,.03,0,-.047],[.052,.046,.034,0,-.043],
   [.065,.054,.038,0,-.038],[.078,.062,.041,0,-.033],[.089,.063,.041,0,-.031],
   [.101,.058,.037,0,-.028],[.11,.048,.032,0,-.025],[.115,.036,.027,0,-.023],
   [.118,.022,.02,0,-.023]
  ]
  const shell=m===receiver?M.photograph('phoneGrip','#c1c6c7',.297,.082):M.surface(m.color,.331,.042,'printerResin',5.2)
  b.at(O,0,()=>{
   for(const i of [0,1])fabric(b,12,rows.length-1,(u,v)=>perimeter(rows[Math.round(v*(rows.length-1))],(i+u)*.5,.681),i?m:shell)
   for(const t of [0,.5])b.tube(rows.map(r=>perimeter(r,t,.681)),.00055,M.tint(base,m===receiver?'#1e1c1b':'#7c6e5d'),5)
   for(const k of [0,rows.length-1]){
    const [y,w,d,,z]=rows[k]
    b.sphere([0,y,z!],[w*.553,.0025,d*.556],m,12,6)
   }
  },Math.PI/2)
  for(const s of [-1,1]){
   b.lathe([0,0,s*.084],[0,.024,s*.084],[[0,.024],[.073,.0288],[.17,.0306],[.28,.031],[.46,.0308],[.69,.0304],[.92,.026],[1,.022]],m,28)
   b.cylinder([0,.006,s*.084],[0,.007,s*.084],.03151,M.rubber,28,false)
   b.cylinder([0,.0083,s*.084],[0,.0093,s*.084],.0313,m,24,false)
  }
  b.box([0,.023,.117],[.014,.012,.008],M.rubber,.002)
 })
}
/** Weighted push-to-talk mic. The goose neck ends in a braided shock
 * collar, compression ferrules and a replaceable foam windscreen. */
export function mic(b:Model,p:Vec,yaw:number,ada=false){
 b.at(p,yaw,()=>{
  mould(b,[[0,.124,.162],[.01,.131,.166],[.031,.125,.155],[.037,.108,.144]],base,16,.41)
  b.top([0,.0375,.025],.098,.071,M.abs)
  b.box([0,.041,.031],[.085,.012,.044],phoneKey,.004)
  b.box([0,.047,.019],[.039,.003,.004],ada?M.bright('#ffc680',2.24,'rada'):M.pilot,.001)
  b.at([0,.0476,.036],0,()=>b.text(O,.051,.006,'TALK','#ddd9cb','wide'),-Math.PI/2)
  b.cylinder([0,.036,-.041],[0,.06,-.041],.022,M.ferrule,16)
  b.cylinder([0,.048,-.041],[0,.087,-.041],.012,M.rubber,12)
  b.tube(bezier([0,.08,-.041],[.011,.261,-.036],[0,.279,.038],[0,.322,.112],18),.0068,M.conduit,10)
  b.at([0,.321,.112],0,()=>{
   b.lathe([0,0,-.013],[0,0,.038],[[0,.008],[.17,.009],[.65,.016],[1,.016]],M.darkSteel,16)
   for(let j=0;j<4;j++)b.cylinder([0,0,.019+j*.004],[0,0,.021+j*.004],.0166,j===0&&ada?M.bright('#ffc680',2.3,'rada'):M.loomTape,14,false)
   b.lathe([0,0,.032],[0,0,.119],[[0,.017],[.071,.022],[.232,.024],[.771,.025],[.941,.021],[1,.011]],windscreen,18)
   b.sphere([0,0,.112],[.0196,.0196,.0095],windscreen,14,6)
  },-.517)
  grommet(b,[.037,0,-.212],.016)
  b.cable(bezier([0,.022,-.077],[0,.003,-.171],[.036,.027,-.19],[.037,.002,-.212],9),.0036,flex,7)
 })
}
/** Double operator headset hung by the padded crown. */
export function headset(b:Model,p:Vec,yaw:number,line:number){
 b.at(p,yaw,()=>{
  const arc=(min:number,max:number,r:number,z:number,n:number):Vec[]=>Array.from({length:n+1},(_,i)=>{
   const a=min+(max-min)*i/n
   return [Math.sin(a)*r,Math.cos(a)*r-.106,z]
  })
  for(const side of [-1,1])b.tube(arc(-1.61,1.61,.107,.012*side,20),.0046,gunmetal,7)
  b.tube(arc(-.982,.982,.105,0,14),.0141,hide,9,0,true)
  for(const s of [-1,1]){
   b.box([s*.106,-.12,0],[.02,.051,.034],base,.006)
   b.box([s*.106,-.155,0],[.011,.028,.02],M.ferrule,.002)
   const y=-.187-(line%5)*.0035
   // A thin shell, the movable yoke and the annular pad all share
   // the disc axis. Leave the inner side of the cushion open to the mesh.
   b.lathe([s*.114,y,0],[s*.072,y,0],[[0,.022],[.1,.032],[.31,.041],
    [.72,.044],[1,.043]],receiver,16)
   b.cylinder([s*.077,y,0],[s*.082,y,0],.0446,gunmetal,16,false)
   b.lathe([s*.078,y,0],[s*.05,y,0],[[0,.043],[.23,.048],[.62,.049],
    [.91,.045],[1,.039],[.88,.031],[.57,.028]],hide,18,false)
   b.disc([s*.062,y,0],[-s,0,0],.029,M.micfoam,16)
   b.cylinder([s*.113,y,0],[s*.116,y,0],.021,gunmetal,14)
   b.disc([s*.1162,y,0],[s,0,0],.017,M.vent,14)
   for(const sign of [-1,1]){
    const z=.035*sign
    b.tube(bezier([s*.105,-.147,0],[s*.111,-.152,z*.69],[s*.109,y+.02,z],[s*.109,y,z],7),.00276,M.ferrule,6)
    b.cylinder([s*.096,y,z],[s*.111,y,z],.0067,M.abs,10)
    b.disc([s*.1114,y,z],[s,0,0],.0041,M.patina,9)
   }
   if(s<0)b.at([-.115,y,0],0,()=>{
    b.cylinder([0,0,0],[-.008,0,0],.016,base,12)
    b.disc([-.0083,0,0],[-1,0,0],.011,M.iron,12)
    b.tube(bezier([-.004,0,.011],[-.008,-.036,.094],[.022,-.061,.152],[.078,-.056,.17],12),.0034,base,7)
    b.sphere([.081,-.055,.171],[.022,.01,.011],windscreen,10,6)
   },line%5===0?-.94:.31*Math.sin(line*1.763))
   else b.cylinder([.093,y-.032,.009],[.093,y-.055,.009],.0061,base,8,true,.00394)
  }
 })
}
const emptyHeads:Record<number,number[]>={2:[1,5,6],14:[2,4],4:[0,1],8:[1,4]}
export function phones(b:Model,p:Vec,yaw:number,n:number,start=1){
 b.at(p,yaw,()=>{
  const span=n*.321
  b.block(O,[span,.626,.061],blue,.013)
  for(const s of [-1,1])b.box([s*span*.463,.264,.039],[.038,.043,.037],gunmetal,.003)
  b.cylinder([-span*.48,.264,.05],[span*.48,.264,.05],.017,M.ferrule,12)
  for(let j=0;j<n;j++){
   const x=(j-(n-1)*.5)*.321,i=j+start
   b.box([x,.134,.035],[.059,.086,.009],gunmetal,.002)
   for(const s of [-1,1])K.bolt(b,[x,.134+.032*s,.041],.005,M.ferrule)
   b.box([x,.134,.107],[.056,.026,.147],M.patina,.004)
   b.box([x,.15,.137],[.061,.011,.098],tread,.003)
   b.cylinder([x,.137,.18],[x,.137,.191],.026,M.rubber,12)
   b.box([x,-.17,.041],[.24,.042,.026],base,.004)
   b.cylinder([x+.086,-.168,.052],[x+.086,-.168,.056],.009,M.ferrule,10)
   b.disc([x+.086,-.168,.057],Z,.006,M.obsidian,10)
   const present=!emptyHeads[start]?.includes(j)
   b.box([x,-.168,.055],[.016,.005,.003],present?M.pilot:M.iron)
   if(present){
    b.cylinder([x+.086,-.168,.054],[x+.086,-.168,.078],.006,M.abs,9)
    b.cylinder([x+.086,-.168,.078],[x+.086,-.168,.093],.0046,flex,8,true,.0032)
    const a=.151*Math.sin(i*3.694),drop=.187+(i%5)*.0035
    headset(b,[x,.169,.147],a,i)
    const from=x+.093*Math.cos(a)+.009*Math.sin(a),z=.147-.093*Math.sin(a)+.009*Math.cos(a)
    // Terminate the lead in the fixed jack even when the cups are turned.
    // The last quarter of the loop returns perpendicular to the boot.
    const sag=.46+.081*Math.sin(i*4.1)
    const bottom:Vec=[x+.113,-sag,.158]
    b.cable(join(
     bezier([from,.115-drop,z],[from,-.218,z],[x+.157,-sag,.178],bottom,14),
     bezier(bottom,[x+.069,-sag,.138],[x+.086,-.168,.215],[x+.086,-.168,.092],15)
    ),.0029,flex,7)
   }
  }
  K.rivets(b,[0,0,.031],span-.043,.582,.006)
 })
}

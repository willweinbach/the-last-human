import type {Model} from '../geometry.ts'
import type {Vec,StationID} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {meter} from '../instrument.ts'
import {Z,O,nY,X,TAU,bezier} from '../frame.ts'
import {mould,seam,join,fabric} from './shape.ts'
import {swingArm,post} from './mount.ts'
import {top,grommet,gunmetal,tread} from './furniture.ts'

const pitch=.01905
const rows:(string|[string,number])[][]=[
 ['ESC',['',1],'F1','F2','F3','F4',['',.52],'F5','F6','F7','F8',['',.48],'F9','F10','F11','F12'],
 ['~','1','2','3','4','5','6','7','8','9','0','-','+',['BACK',2]],
 [['TAB',1.5],'Q','W','E','R','T','Y','U','I','O','P','[',']',['\\',1.5]],
 [['CAPS',1.75],'A','S','D','F','G','H','J','K','L',';',"' ",['ENTER',2.25]],
 [['SHIFT',2.25],'Z','X','C','V','B','N','M',',','.','/',['SHIFT',2.75]],
 [['CTRL',1.25],['SYS',1.25],['ALT',1.25],['SPACE',6.25],['ALT',1.25],['FN',1.25],['OPT',1.25],['CTRL',1.25]]
]
const nav=[['PRT','LK','BRK'],['INS','HM','PG'],['DEL','END','DN'],[],['','^',''],['<','v','>']]
const pad=[[],['NUM','/','*','-'],['7','8','9','+'],['4','5','6'],['1','2','3','ENT'],['0','','.']]
const mouseSkin=M.surface('#3b393c',.348,.046,'abs',7.91)
const keyboardSkin=M.surface('#191b1f',.417,.079,'keycap')
const worn=M.surface('#38393b',.295,.131,'keycap')
const second=M.surface('#44484b',.551,.1,'keycap')

// Fitted crops of the worn keytops. Preserve the original two-line legends,
// offset letters and polished center. The photographed set omits F10.
const keyPhoto=M.photograph('serviceKeycaps','#f5f4f2',.371,.043)
const blankPhoto=M.photograph('fingerCap','#bbb9b6',.425,.032)
const colEdges=[
 [0,54,101,147,192,237,281,325,369,410,454,493,542,576,609,640],
 [0,50,96,143,190,235,280,324,367,410,452,493,532,566,640],
 [0,76,123,169,213,259,304,348,391,433,475,516,557,595,640],
 [0,90,136,181,226,271,313,357,400,444,486,525,562,640],
 [0,107,152,198,241,287,330,373,416,458,500,543,640],
 [0,52,92,136,359,401,442,489,528,564,601,640]
]
const rowEdges=[0,54,114,172,229,286,360]
function capSource(row:number,index:number){
 if(index<0)return
 const col=colEdges[row],l=col[index]+4.8,t=rowEdges[row]+5.4
 return M.portion(keyPhoto,l/640,t/360,(col[index+1]-l-5)/640,(rowEdges[row+1]-t-6.4)/360)
}
const bottom=[0,-1,2,3,4,1,5,6]

/** A low-profile switch under a hollow, tapered key with a gently
 * dished top. Shared outline samples keep the scanned edge on the cap. */
function keytop(b:Model,x:number,y:number,w:number,h:number,resin:M.Paint,ink:M.Paint,space:boolean,detail:boolean,overprint:boolean){
 const stops=[-1,-.78,0,.78,1]
 const profile=[[.0118,0,.0014],[.019,.00145,.00164],[.0211,.00263,.00179],[.02217,.00391,.00155]]
 const point=(i:number,j:number,k:number):Vec=>{
  const [z,t,r]=profile[k],W=(w-t)*.5,H=(h-t)*.5
  const a=stops[i],c=stops[j],corner=Math.abs(a*c)===1
  const p=a*(W-(corner?.2929*r:0)),q=c*(H-(corner?.2929*r:0))
  const dip=overprint?0:space?.00035*(1-c*c):-.00049*(1-a*a)
  return [x+p,y+q,z+dip*k/3]
 }
 b.box([x,y,.011],[w-.005,h-.005,.003],keyboardSkin)
 const walls=detail?16:8,steps=detail?3:2
 fabric(b,walls,steps,(u,v)=>{
  const n=Math.round(u*16),k=Math.round(v*3)
  if(n<4)return point(n,0,k)
  if(n<8)return point(4,n-4,k)
  if(n<12)return point(12-n,4,k)
  return point(0,16-n,k)
 },resin,true)
 fabric(b,walls/4,walls/4,(u,v)=>point(Math.round(u*4),Math.round(v*4),3),ink,false,false,
  ([p,q])=>[.5+(p-x)/(w-.00391),.5-(q-y)/(h-.00391)])
}

/** Ten-key or compact keyboard. Small high-use home keys have a polished
 * cap, a positive bar for index finding and an independent bevel. */
export function keyboard(b:Model,p:Vec,yaw=0,num=true,hero=true,consolePad=false){
 b.at(p,yaw,()=>{
  const pitchX=(num?22.62:18.32)*pitch,w=pitchX+.016
  b.at([0,.014,0],0,()=>{
   b.box(O,[w,.139,.017],M.abs,.004)
   b.box([0,0,.0085],[w-.007,.131,.003],keyboardSkin,.0012)
   for(const s of [-1,1])b.box([s*(w/2-.027),.052,-.012],[.019,.018,.014],M.rubber,.002)
   const key=(letter:string,x:number,y:number,count=1,secondary=false,tall=1,face?:M.Paint)=>{
    if(!letter)return
    const polished=['A','E','S','T','I','N','SPACE','BACK','ENTER'].includes(letter)
    const material=letter==='ESC'?M.amber:polished?worn:secondary?second:M.keycap
    const a=count*pitch-.0018,extra=(tall-1)*pitch
    const swatch=face??M.portion(blankPhoto,.097,.104,.807,.78)
    keytop(b,x,y,a,.0174+extra,material,swatch,letter==='SPACE',hero,!face)
    if(letter==='.')b.disc([x,y-.0025,.02228],Z,.00076,M.ivory,10)
    else if(!face&&letter!=='SPACE'){
     const l=letter.length
     b.text([x,y,.02228],l===1?.0044:Math.min(a-.004,l*.0029),l===1?.0051:.0032,letter,polished?'#b9b9b6':'#e2e4de','micro')
    }
    if(hero&&(letter==='F'||letter==='J'||letter==='5'&&x>pitchX*.33))b.box([x,y-.005,.02202],[.006,.0008,.0008],M.putty,.00026)
   }
   for(const [j,row] of rows.entries()){
    const left=-pitchX*.5,y=(2.5-j)*pitch+(j===0?.006:-.003)
    let x=left,i=0
    for(const item of row){
     const [letter,units]=typeof item==='string'?[item,1]:item
     const col=j===5?bottom[i]:j===0&&i>=10?i===10?-1:i-1:i
     key(letter,x+units*pitch*.5,y,units,j===0||units>1,1,letter?capSource(j,col):undefined)
     if(letter)i++
     x+=pitch*units
    }
    nav[j].forEach((txt,i)=>{
     const face=j===0?capSource(0,12+i):j===4&&i===1?capSource(5,9):j===5?capSource(5,[7,8,10][i]):undefined
     key(txt,left+pitch*(15.82+i),y,1,true,1,face)
    })
    if(num)pad[j].forEach((txt,i)=>{
     const tall=txt==='ENT'||txt==='+',wide=txt==='0'
     key(txt,left+pitch*(19.12+i+(wide?.5:0)),y-(tall?pitch*.5:0),wide?2:1,tall||j===1,tall?2:1)
    })
   }
   if(num){
    b.box([w*.5-.047,.051,.0106],[.068,.019,.0015],M.abs,.00065)
    for(let j=0;j<3;j++){
     const a=w*.5-.024-.022*j
     b.box([a,.054,.0115],[.009,.0035,.001],M.rubber)
     b.box([a,.054,.0122],[.007,.002,.0009],j===2?M.pilot:M.monitor,.00034)
     b.text([a,.047,.0119],.014,.0027,['SCROLL','CAPS','NUM'][j],'#cbccc6','micro')
    }
   }
   b.box([-.085,.072,0],[.014,.012,.009],keyboardSkin,.002)
  },-Math.PI/2+.075)
  // The rear USB lead runs flat along the desktop before bending into the brush strip.
  if(consolePad){
   const finish=M.photograph('workPad','#f4f4f4',.706,.024)
   b.box([0,-.002,0],[.524,.004,.283],tread,.0016)
   b.top([0,.00023,0],.518,.277,finish)
   b.box([-.195,.002,-.139],[.048,.008,.011],gunmetal,.002)
   b.box([-.195,.005,-.138],[.044,.005,.008],M.abs,.002)
   b.cable(join(bezier([-.085,.019,-.074],[-.111,.007,-.116],[-.138,.005,-.123],[-.194,.008,-.136],8),
    bezier([-.194,.008,-.136],[-.235,.014,-.156],[-.291,.002,-.111],[-.349,.003,-.131],9),
    bezier([-.349,.003,-.131],[-.377,.004,-.134],[-.414,.013,-.153],[-.412,-.005,-.186],8)),.0025,M.rubber,7)
   grommet(b,[-.412,-.004,-.186],.019)
   return
  }
  b.cable(join(bezier([-.085,.019,-.074],[-.085,.006,-.159],[-.229,.004,-.111],[-.251,.004,-.191],8),bezier([-.251,.004,-.191],[-.263,.004,-.219],[-.242,.026,-.242],[-.244,-.012,-.249],7)),.0025,M.rubber,7)
  grommet(b,[-.244,0,-.249],.019)
 })
}
export function mouse(b:Model,p:Vec,yaw=0,wired=true,wear=0){
 b.at(p,yaw,()=>{
  b.box([.005,.0016,-.008],[.185,.0032,.218],M.surface('#292c30',.831,.013,'mouse'),.0013)
  const mat=M.photograph('coffeeRings','#e5e2df',.813,.013)
  const surface=wear===1?M.portion(mat,.242,.015,.461,.969):wear===2?M.photograph('cleanPad','#d7d6d8',.793,.012):wear===3?M.portion(M.photograph('cleanPad','#b4aba1',.805,.017),.915,.079,-.688,.792):M.surface('#333337',.784,.01,'mouse')
  b.top([.005,.00347,-.008],.181,.213,surface)
  b.at([.008,.00345,.005],-.092,()=>{
   mould(b,[[0,.054,.094],[.005,.064,.111],[.011,.066,.117]],mouseSkin,22,.87)
   seam(b,[.007,.065,.115],.00073,M.rubber,22,.87)
   // Cross sections progress from the heel to the cable entry. The upper
   // paddles follow the shell curvature, parting around a recessed wheel.
   const rows=[
    [.0584,.004,.014],[.055,.014,.021],[.044,.0241,.032],[.031,.0296,.038],
    [.019,.032,.041],[.006,.033,.04],[0,.033,.039],[-.008,.0328,.037],
    [-.013,.032,.036],[-.024,.0305,.032],[-.034,.0285,.029],
    [-.04,.026,.0265],[-.047,.021,.023],[-.055,.014,.018],[-.0583,.004,.014]
   ]
   function skin(k:number,x:number):Vec{
    const [z,w,h]=rows[k]
    return [x*w,.0097+(h-.0097)*Math.max(0,1-x*x)**.59,z]
   }
   // Hermite interpolation spaces the heel samples along a soft crown.
   const heel=(u:number,v:number):Vec=>{
    const t=v*5,k=Math.min(4,Math.floor(t)),s=t-k
    const [a,c,d,e]=[-1,0,1,2].map(i=>skin(Math.max(0,k+i),2*u-1))
    return c.map((x,j)=>x+.5*s*((d[j]-a[j])+s*((2*a[j]-5*x+4*d[j]-e[j])+s*(3*(x-d[j])+e[j]-a[j])))) as Vec
   }
   fabric(b,18,12,heel,mouseSkin)
   fabric(b,10,9,(u,v)=>{
    const [x,y,z]=skin(5+Math.round(9*v),2*u-1)
    return [x,y-.0014,z]
   },M.rubber)
   for(const s of [-1,1]){
    const paddle=(u:number,v:number):Vec=>{
     const k=5+Math.round(v*9),[z,w]=rows[k]
     const inner=k>=8&&k<=10?.00439:k===7||k===11?.00232:.00063
     const q=s>0?u:1-u
     const [x,y]=skin(k,s*(inner/w+(1-inner/w)*q))
     return [x,y+.00044,z-.00056*(1-v)]
    }
    fabric(b,8,9,paddle,s<0?worn:M.tint(mouseSkin,'#464543'))
    const seamPts=Array.from({length:10},(_,i)=>paddle(s>0?0:1,i/9))
    b.tube(seamPts,.00053,M.abs,5)
   }
   b.box([0,.025,-.023],[.008,.011,.026],M.abs,.003)
   b.cylinder([-.0038,.03,-.024],[.0038,.03,-.024],.0092,tread,18)
   for(let j=0;j<10;j++)b.at([0,.03,-.024],0,()=>{
    b.box([0,.0092,0],[.0064,.0012,.0011],M.rubber)
   },(j-4)*.316)
   b.cylinder([0,.012,-.056],[0,.012,-.064],.0033,M.abs,8)
  })
  if(wired){
   grommet(b,[.051,0,-.241],.017)
   b.cable(bezier([.014,.0154,-.0585],[.011,.003,-.202],[.103,.027,-.167],[.051,.003,-.241],13),.0021,M.rubber,6)
  }
 })
}

/** Screen-mounted reading light. A hinged rear counterweight clamps over
 * the display frame and the angled diffuser lights the desk below it. */
function readingBar(b:Model,h:number){
 b.at([0,h*.5+.027,.002],0,()=>{
  b.box([0,.002,-.013],[.069,.011,.092],gunmetal,.003)
  b.box([0,-.007,.016],[.068,.016,.011],M.rubber,.003)
  b.cylinder([-.041,.007,-.053],[.041,.007,-.053],.012,M.patina,12)
  b.box([0,-.028,-.057],[.053,.072,.021],M.abs,.005)
  b.box([0,-.047,-.043],[.047,.031,.014],M.rubber,.003)
  b.box([0,.01,.039],[.039,.018,.027],M.abs,.004)
  b.cylinder([-.224,.01,.062],[.224,.01,.062],.0147,gunmetal,18)
  for(const side of [-1,1])b.cylinder([side*.223,.01,.062],[side*.228,.01,.062],.014,M.iron,12)
  b.at([0,.01,.062],0,()=>{
   b.box([0,-.011,0],[.424,.006,.018],M.rubber,.0012)
   b.box([0,-.0145,0],[.408,.0016,.011],M.bright('#fff3d5',3.71,'work'))
   b.light([0,-.021,0],nY,'#ffebc5',1.25,[.41,.028],1.21,'work',X)
  },-.388)
  b.box([.03,.024,.062],[.042,.002,.008],M.monitor)
  b.box([.034,.025,.062],[.002,.001,.002],M.pilot)
  b.cable(bezier([.015,-.011,-.066],[.061,-.021,-.112],[.082,-.09,-.108],[.101,-h*.367,-.076],12),.0023,M.rubber,7)
  b.box([.101,-h*.367,-.062],[.014,.016,.035],M.abs,.003)
 })
}
/** Shoulder rolls into a slim exposed rim. The hot-air slots are gaps
 * between blades above a recessed duct. Both ports face down under it. */
function displayBack(b:Model,w:number,h:number){
 const resin=M.surface('#27292b',.476,.058,'abs',4.9)
 const floor=-.18*h
 b.at(O,0,()=>{
  mould(b,[[.026,w*.89,h*.824,0,.02*h],[.028,w*.843,h*.78,0,.025*h],
   [.032,w*.753,h*.677,0,.045*h],[.039,w*.673,h*.539,0,.055*h],
   [.046,w*.643,h*.406,0,.025*h],[.051,w*.623,h*.367],
   [.052,w*.608,h*.36]],resin,28,.199)
  seam(b,[.0278,w*.846,h*.782,0,.025*h],.00083,M.rubber,28,.199)
 },-Math.PI/2)
 b.at([0,0,-.052],Math.PI,()=>{
  b.box([0,0,.002],[.134,.13,.009],gunmetal,.003)
  for(const s of [-1,1]){
   for(const t of [-1,1]){
    const a=.05*s,c=.05*t
    b.cylinder([a,c,.006],[a,c,.007],.006,M.iron,10)
    b.cylinder([a,c,.007],[a,c,.0097],.0041,M.darkSteel,8)
    b.disc([a,c,.0099],Z,.0021,M.abs,6)
   }
   const dx=w*.0112,W=dx*16,X=s*w*.164
   b.box([X,h*.18+.009,-.008],[W,.024,.011],M.vent)
   for(let j=0;j<=16;j++){
    const x=X+dx*(j-8)
    b.at([x,h*.18+.009,-.0031],0,()=>b.box(O,[dx*.53,.024,.0055],resin),-.239)
   }
   b.box([X,h*.18+.021,-.006],[W+.004,.002,.009],M.abs,.00073)
   // Power and display cable wells. The skirt on each side stands proud
   // of the downward facing receptacle and protects the plug.
   const x=s*.09
   b.box([x,floor-.015,-.019],[.057,.038,.011],M.vent,.003)
   b.box([x,floor-.001,-.008],[.042,.006,.019],M.rubber,.002)
   for(const k of [-1,1])b.box([x+.025*k,floor-.013,-.009],[.006,.032,.019],resin,.001)
   b.box([x,floor-.005,-.007],[.022,.006,.012],M.ferrule,.001)
   b.box([x,floor-.018,-.007],[.022,.024,.015],M.rubber,.002)
   for(let k=0;k<3;k++)b.box([x,floor-.014-.003*k,.00056],[.015,.0015,.001],M.abs)
   b.cylinder([x,floor-.029,-.007],[x,floor-.044,-.007],.006,M.rubber,8,true,.0051)
   for(let j=0;j<3;j++)b.cylinder([x,floor-.031-j*.004,-.007],[x,floor-.033-j*.004,-.007],.0066-j*.00035,M.abs,8,false)
  }
 })
}

type Feed=number|StationID|'ada'
/** Pivoting monitor, VESA yoke, recessed ports, stand and lead bundle.
 * The shared station transform passes through the front of the display. */
export function display(b:Model,p:Vec,yaw:number,w:number,id:Feed,tilt=-.093,emission=1.18,rail=0){
 const [x,y,z]=p
 const h=w*9/16,cy=y-top
 // The route pair has an offset low arm under each display. Its sliding
 // channel lifts the tilt axis and leaves both wiring drops accessible.
 const low=!!rail&&rail<1,arm=low?top+(id==='routes'?.091:.114):y
 if(rail)swingArm(b,x,arm,z,yaw,rail)
 b.at([x,top,z],yaw,()=>{
  if(!rail){
  b.box([0,.008,-.099],[.321,.016,.203],gunmetal,.006)
  b.box([0,.017,-.095],[.285,.009,.17],M.abs,.003)
  b.box([0,cy*.37,-.127],[.067,cy*.752,.043],gunmetal,.007)
  b.box([0,cy*.759,-.127],[.052,cy*.483,.037],M.ferrule,.004)
  b.box([0,cy*.589,-.128],[.071,.034,.048],M.abs,.006)
  }
  if(low)post(b,arm-top-.022,true)
  if(id==='ada'||id==='launch'){
   post(b,.115,id==='launch')
   b.box([0,(cy+.11)*.5,-.122],[.065,cy-.094,.044],gunmetal,.006)
   b.box([0,.128,-.122],[.077,.041,.054],M.abs,.005)
   b.box([0,(cy+.144)*.5,-.099],[.037,cy-.16,.004],M.iron,.001)
  }
  if(low){
   const base=arm-top,mid=(cy+base)/2
   b.box([0,mid,-.122],[.052,cy-base,.044],gunmetal,.008)
   b.box([0,mid,-.1],[.023,cy-base-.015,.004],M.iron,.001)
   b.box([0,base+.038,-.122],[.066,.044,.054],M.abs,.006)
   b.cylinder([0,base-.025,-.122],[0,base+.025,-.122],.034,M.patina,16)
   b.cylinder([0,base-.028,-.122],[0,base-.024,-.122],.029,M.rubber,16)
   for(const s of [-1,1])b.cylinder([s*.024,base,-.122],[s*.034,base,-.122],.013,M.iron,10)
  }
  b.cylinder([-.063,cy,-.122],[.063,cy,-.122],.031,M.abs,14)
  b.box([0,cy,-.09],[.079,.067,.085],M.darkSteel,.005)
  b.at([0,cy,-.008],0,()=>{
   if(id==='ada'){
    b.box([0,0,-.012],[w+.053,h+.053,.031],M.lacquer,.009)
    b.box([0,0,.002],[w+.029,h+.029,.011],M.rubber,.004)
    b.face([0,0,.008],w,h,M.identity(0))
    b.face([0,0,.0102],w+.011,h+.011,M.clear)
    for(const s of [-1,1]){
     b.box([0,s*(h*.5+.012),.008],[w+.036,.012,.009],M.abs,.002)
     b.box([s*(w*.5+.012),0,.008],[.012,h+.036,.009],M.abs,.002)
    }
    b.light([0,-.013,.037],Z,'#ffb06c',2.18,[w*.89,h*.86],1.87,'rada',X)
   }else meter(b,O,w,id,emission)
   if(id===3||id===12)readingBar(b,h)
   displayBack(b,w,h)
   for(const s of [-1,1]){
    b.box([s*w*.41,-h*.5-.016,.012],[.057,.008,.004],M.abs,.001)
    for(let k=0;k<4;k++)b.box([s*(w*.41+(k-1.5)*.011),-h*.5-.017,.015],[.007,.003,.004],k===3&&s===1?M.pilot:M.darkSteel)
   }
   if(typeof id!=='number'&&id!=='ada')b.light([0,-.057,.025],Z,'#a9dbff',.88,[w*.86,h*.68],1.4,'read',X)
  },tilt)
  const brush=rail&&id===7?-.211:-.269
  if(!low)grommet(b,[0,0,brush],.034)
  for(const s of [-1,1]){
   const u=.09*s,a=-.18*h-.043,c=Math.cos(tilt),d=Math.sin(tilt)
   const source=cy+a*c+.045*d,back=-.008+a*d-.045*c
   if(low){
    const v=arm-top+.056,ex=s*.084
    grommet(b,[ex,0,-.128],.015)
    b.box([s*.035,v,-.107],[.016,.019,.031],M.rubber,.003)
    b.box([s*.041,v,-.088],[.017,.014,.01],M.loomTape,.003)
    b.cable(join(
     bezier([u,source,back],[u,source-.043,back+.002],[s*.045,v+.038,-.083],[s*.042,v,-.088],9),
     bezier([s*.042,v,-.088],[s*.04,v-.059,-.092],[ex,.052,-.094],[ex,.002,-.128],10)
    ),s>0?.0051:.0042,s>0?M.rubber:M.loomTape,8)
    continue
   }
   b.cable(join(
    bezier([u,source,back],[u,source-.056,back+.005],[.036*s,.167,-.178],[.011*s,.126,-.166],8),
    bezier([.011*s,.126,-.166],[.007*s,.077,-.146],[s*.026,.061,brush+.019],[.008*s,-.004,brush],7)
   ),s===1?.0048:.0038,s===1?M.rubber:M.conduit,7)
  }
  if(!low)b.box([0,.138,-.153],rail?[.041,.012,.036]:[.072,.017,.055],M.loomTape,.002)
 })
}

/** Laminated spring arm, hinged shade and a routed braided flex. Origin is
 * the back of the task area. Light falls 27 cm in front of the clamp. */
export function lamp(b:Model,p:Vec,yaw:number,finish=M.ochre,power=5.25){
 const shell=M.surface('#fff3dc',.419,.051,'pearlCeramic')
 finish=M.surface(finish.color,.337,.168,'powder',7.14)
 b.at(p,yaw,()=>{
  b.cylinder([0,0,0],[0,.007,0],.095,M.rubber,24)
  b.lathe([0,.007,0],[0,.035,0],[[0,.097],[.3,.096],[.78,.069],[1,.042]],finish,28)
  b.cylinder([0,.034,0],[0,.101,0],.017,gunmetal,14)
  b.cylinder([0,.038,0],[0,.046,0],.022,M.ferrule,14)
  const joints:Vec[]=[[0,.092,0],[0,.438,-.104],[0,.622,.231]]
  for(const [j,[,y,z]] of joints.entries()){
   b.cylinder([-.023,y,z],[.023,y,z],.022,finish,16)
   for(const side of [-1,1]){
    b.cylinder([side*.021,y,z],[side*.026,y,z],.015,M.ferrule,12)
    b.cylinder([side*.024,y,z],[side*.03,y,z],.009,M.darkSteel,6)
    if(j===0)continue
    const [,a,c]=joints[j-1]
    const L=Math.hypot(y-a,z-c),theta=Math.atan2(z-c,y-a)
    b.at([side*.014,(y+a)/2,(z+c)/2],0,()=>{
     b.box(O,[.008,L,.016],finish,.002)
     b.box([0,0,.009],[.007,L*.85,.003],M.ferrule)
     b.cylinder([0,-L*.4,-.014],[0,L*.21,-.014],.004,M.darkSteel,8)
     for(let k=0;k<11;k++){
      const t=-L*.298+k*.006
      b.cylinder([0,t,-.014],[0,t+.003,-.014],.0053,M.ferrule,6,false)
     }
    },theta)
   }
  }
  b.cable([[0,.02,-.038],[0,.091,-.038],[0,.409,-.139],[0,.473,-.124],[0,.641,.185],[0,.642,.24],[0,.606,.247]],.0048,M.loomTape,7,.027)
  b.at(joints[2],0,()=>{
   b.cylinder([0,0,0],[0,-.067,0],.027,M.lacquer,16)
   b.cylinder([0,-.019,0],[0,-.054,0],.036,finish,20)
   b.lathe([0,-.176,0],[0,-.048,0],[[0,.105],[.11,.104],[.59,.078],[.845,.055],[1,.033]],finish,28,false)
   const lining=[[0,.032],[.31,.061],[.85,.098],[1,.102]]
   fabric(b,28,3,(u,v)=>{
    const [t,r]=lining[Math.round(v*3)]
    return [r*Math.cos(TAU*u),-.05-.126*t,-r*Math.sin(TAU*u)]
   },shell,true)
   b.cylinder([0,-.176,0],[0,-.171,0],.106,finish,30,false)
   b.cylinder([0,-.053,0],[0,-.075,0],.02,M.brass,18)
   b.sphere([0,-.117,0],[.044,.056,.044],M.bright('#ffd599',8.8,'work'),22,10)
   if(power)b.light([0,-.191,0],nY,'#ffbd7b',power,[.134,.134],1.89,'work',X)
  },-.362)
  grommet(b,[0,0,-.152],.018)
  b.cable(bezier([0,.018,-.061],[0,.002,-.124],[.016,.023,-.159],[0,.001,-.152],8),.0038,M.conduit,6)
 })
}

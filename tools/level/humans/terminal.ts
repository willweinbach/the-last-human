import type {Model} from '../geometry.ts'
import type {Vec,StationID} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {meter} from '../instrument.ts'
import {Z,O,nY,X,TAU,bezier} from '../frame.ts'
import {mould,seam,join,fabric} from './shape.ts'
import {swingArm,post} from './mount.ts'
import {top,gland,grommet,gunmetal,tread} from './furniture.ts'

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
// Top and bottom of the printed lands. The black gutters below each
// row, especially the spacebar, belong to the photographed backing.
const faceRows=[[5.7,45.2],[59.5,105.6],[119.7,164.9],[177.8,220.5],[234.1,277.1],[291.7,346.4]]
function capSource(row:number,index:number){
 if(index<0)return
 const col=colEdges[row],l=col[index]+5.8,[t,end]=faceRows[row]
 return M.portion(keyPhoto,l/640,t/360,(col[index+1]-l-5.8)/640,(end-t)/360)
}
const bottom=[0,-1,2,3,4,1,5,6]

/** Four quarter circles joined by the two dished spans. The face and
 * skirt terminate at identical coordinates so the scanned top fits without
 * a separate raised plane. The long spacebar bows in the other direction. */
function sculptedKey(b:Model,x:number,y:number,w:number,h:number,resin:M.Paint,ink:M.Paint,space:boolean,overprint:boolean){
 const profile=[[.0118,0,.00167],[.0198,.00141,.00185],[.02177,.00278,.00167],[.02217,.00391,.00141]]
 const steps=4,cols=steps*2+2,rows=space?2:1,edge=(cols+rows)*2
 const sample=(i:number,j:number,k:number):Vec=>{
  const [z,t,r]=profile[k],W=(w-t)/2,H=(h-t)/2
  const side=Math.sign(i-cols/2),rise=j*2/rows-1
  const a=Math.max(0,steps-Math.min(i,cols-i))*Math.PI/(2*steps)
  const u=side*(W-r+r*Math.sin(a)),v=rise*(H-r+r*Math.cos(a))
  const dip=overprint?0:space?.00035*(1-(v/H)**2):-.00049*(1-(u/W)**2)
  return [x+u,y+v,z+dip*k/3]
 }
 fabric(b,edge,3,(u,v)=>{
  const i=Math.round(u*edge),k=Math.round(v*3)
  if(i<cols)return sample(i,0,k)
  if(i<cols+rows)return sample(cols,i-cols,k)
  if(i<edge-rows)return sample(edge-rows-i,rows,k)
  return sample(0,edge-i,k)
 },resin,true)
 fabric(b,cols,rows,(u,v)=>sample(Math.round(u*cols),Math.round(v*rows),3),ink,false,false,
  ([p,q])=>[.5+(p-x)/(w-.00391),.5-(q-y)/(h-.00391)])
}

/** A low-profile switch under a hollow, tapered key with a gently
 * dished top. Shared outline samples keep the scanned edge on the cap. */
function keytop(b:Model,x:number,y:number,w:number,h:number,resin:M.Paint,ink:M.Paint,space:boolean,detail:boolean,overprint:boolean){
 b.box([x,y,.011],[w-.005,h-.005,.003],keyboardSkin)
 if(detail)return sculptedKey(b,x,y,w,h,resin,ink,space,overprint)
 const stops=[-1,-.78,0,.78,1]
 const profile=[[.0118,0,.0014],[.019,.00145,.00164],[.0211,.00263,.00179],[.02217,.00391,.00155]]
 const point=(i:number,j:number,k:number):Vec=>{
  const [z,t,r]=profile[k],W=(w-t)*.5,H=(h-t)*.5
  const a=stops[i],c=stops[j],corner=Math.abs(a*c)===1
  const p=a*(W-(corner?.2929*r:0)),q=c*(H-(corner?.2929*r:0))
  const dip=overprint?0:space?.00035*(1-c*c):-.00049*(1-a*a)
  return [x+p,y+q,z+dip*k/3]
 }
 const walls=8,steps=2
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
    if(hero&&(letter==='F'||letter==='J'||letter==='5'&&x>pitchX*.33)){
     const raised=letter==='5'
     const a=x+(raised?0:.00068),h=y-(raised?.005:.00547),z=raised?.02218:.02186
     b.cylinder([a-.00232,h,z],[a+.00232,h,z],.00048,raised?M.putty:worn,10)
    }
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
  // The rear USB lead runs flat along the desktop before bending into the gland.
  if(consolePad){
   const finish=M.photograph('workPad','#f4f4f4',.706,.024)
   b.box([0,-.002,0],[.524,.004,.283],tread,.0016)
   b.top([0,.00023,0],.518,.277,finish)
   // Adhesive cable keeper. The lead runs along its axis and settles
   // onto the pad on both sides, then drops to the desktop beyond it.
   b.box([-.195,.00083,-.135],[.045,.00143,.0117],M.abs,.00054)
   b.lathe([-.212,.0041,-.135],[-.178,.0041,-.135],
    [[0,.00273],[0,.00316],[.012,.00379],[.044,.004],[.956,.004],[.988,.00379],[1,.00316],[1,.00273]],gunmetal,20,false)
   b.cable(join(
    bezier([-.085,.0194,-.076],[-.085,.016,-.105],[-.113,.00273,-.135],[-.143,.00273,-.135],17),
    bezier([-.143,.00273,-.135],[-.153,.00273,-.135],[-.157,.0041,-.135],[-.169,.0041,-.135],7),
    [[-.169,.0041,-.135],[-.221,.0041,-.135]],
    bezier([-.221,.0041,-.135],[-.234,.0041,-.135],[-.24,.00273,-.135],[-.262,.00273,-.135],8),
    bezier([-.262,.00273,-.135],[-.281,.00273,-.135],[-.298,-.0015,-.132],[-.316,-.0015,-.132],9),
    bezier([-.316,-.0015,-.132],[-.339,-.0015,-.132],[-.359,-.0015,-.133],[-.374,-.0015,-.142],9),
    bezier([-.374,-.0015,-.142],[-.395,-.0015,-.154],[-.412,.022,-.186],[-.412,.004,-.186],19),
    [[-.412,.004,-.186],[-.412,-.005,-.186]]
   ),.0025,M.rubber,14)
   gland(b,[-.412,-.004,-.186],.019,.0025)
   return
  }
  // A short flexible tail carries the USB jacket clear of the tilted
  // case. Let the bend relax onto the worktop, then lift into a 21 mm
  // quarter-turn so the cable enters the compression ring vertically.
  const rest=-.134+.08*yaw
  const tip:Vec=[-.085,.0184,-.091]
  b.lathe([-.085,.0198,-.077],tip,
   [[0,.00426],[.22,.00426],[.89,.00334],[1,.00313],[1,.00232]],M.abs,12,false)
  b.cable(join(
   [[-.085,.0187,-.088],tip],
   bezier(tip,[-.085,.0154,-.121],[-.114,.0025,rest],[-.149,.0025,rest],11),
   bezier([-.149,.0025,rest],[-.199,.0025,rest],[-.244,.0025,-.139],[-.244,.0025,-.17],13),
   bezier([-.244,.0025,-.17],[-.244,.0025,-.195],[-.244,.027,-.203],[-.244,.027,-.228],10),
   bezier([-.244,.027,-.228],[-.244,.027,-.2396],[-.244,.0176,-.249],[-.244,.006,-.249],9),
   [[-.244,.006,-.249],[-.244,.001,-.249]]
  ),.0025,M.rubber,16)
  gland(b,[-.244,0,-.249],.019,.0025)
 })
}
/** The skirt uses the actual boundary of the heel and paddles. A
 * separate oval would show through the shell at the palm and nose. */
function mouseShell(b:Model,hero:boolean){
 const rows=[
  [.0584,.0039,.0097],[.0576,.0087,.016],[.055,.014,.021],[.044,.0241,.032],
  [.031,.0296,.038],[.019,.032,.041],[.006,.033,.04],[0,.033,.039],[-.008,.0328,.037],
  [-.013,.032,.036],[-.024,.0305,.032],[-.034,.0285,.029],[-.04,.026,.0265],
  [-.047,.021,.023],[-.055,.014,.018],[-.0575,.0085,.014],[-.0583,.0038,.0097]
 ]
 const section=(t:number)=>{
  const k=Math.min(rows.length-2,Math.floor(t)),s=t-k
  const a=rows[Math.max(0,k-1)],c=rows[k],d=rows[k+1],e=rows[Math.min(rows.length-1,k+2)]
  return c.map((x,j)=>x+.5*s*((d[j]-a[j])+s*((2*a[j]-5*x+4*d[j]-e[j])+s*(3*(x-d[j])+e[j]-a[j]))))
 }
 const back=hero?18:8,front=hero?20:9,width=hero?12:6
 const heel=(u:number,v:number):Vec=>{
  const [z,w,h]=section(6*v),x=v===0?2*u-1:Math.sin(Math.PI*(u-.5))
  return [x*w,.0097+(h-.0097)*Math.max(0,1-x*x)**.59,z]
 }
 const key=(s:number,u:number,v:number):Vec=>{
  const [z,w,h]=section(6+10*v)
  const slot=Math.min(1,Math.max(0,(.017-Math.abs(z+.024))/.0058))
  const edge=.00057+slot*slot*(3-2*slot)*.00383
  const q=s===1?u:1-u
  const x=edge+(w-edge)*(v===1?q:Math.sin(q*Math.PI/2))
  return [s*x,.0097+(h-.0097)*Math.max(0,1-(x/w)**2)**.59,z-.00082*(1-v)]
 }
 // Unroll the coating radially from the crown. The two end seams
 // narrow sharply, so give each point its own physical patch width.
 const coating=(m:M.Paint)=>([x,y,z]:Vec):[number,number]=>{
  const drop=.039-y
  return [.031+x*m.repeat*(1+.53*drop/.033),.037+(z-.006)*m.repeat*(1+.53*drop/.058)]
 }
 fabric(b,width*2,back,heel,mouseSkin,false,false,coating(mouseSkin))
 for(const s of [-1,1]){
  const paint=s<0?worn:M.tint(mouseSkin,'#464543')
  fabric(b,width,front,(u,v)=>key(s,u,v),paint,false,false,coating(paint))
  // A turned-down lip along each inner edge encloses the wheel recess.
  fabric(b,1,front,(u,v)=>{
   const [x,y,z]=key(s,s===1?0:1,v)
   return [x,y-(s===1?1-u:u)*.00143,z]
  },M.abs,false,false,([,y,z])=>[s*(y-.019)*M.abs.repeat,(z+.039)*M.abs.repeat])
 }
 fabric(b,1,front,(u,v)=>{
  const [x,y,z]=key(1,0,v)
  return [(2*u-1)*x,y-.00143,z]
 },M.rubber)
 for(const side of [-1,1])fabric(b,width,1,(u,v)=>v?key(side,u,0):heel((side<0?u:u+1)*.5,1),M.abs)
 // Close the short centre joint at both ends of the button split.
 for(const end of [0,1])fabric(b,1,1,(u,v)=>{
  const [x,y,z]=key(1,0,end)
  return [(2*u-1)*x,y-(end?1-v:v)*.00143,z]
 },M.abs)
 const bridge=b.patchData(M.abs)
 const first=bridge.s.vertices
 bridge.s.reserve(3,3)
 for(const p of [heel(.5,1),key(1,0,0),key(-1,1,0)])
  bridge.s.put(b.frame.world(p),b.frame.v,.04+p[0]*M.abs.repeat,.04-p[2]*M.abs.repeat,bridge.style)
 bridge.s.tri(first,first+1,first+2)
 const outline:Vec[]=[]
 for(let i=0;i<width*2;i++)outline.push(heel(i/(2*width),0))
 for(let j=0;j<=back;j++)outline.push(heel(1,j/back))
 for(let j=0;j<front;j++)outline.push(key(1,1,j/front))
 for(let i=width;i>=0;i--)outline.push(key(1,i/width,1))
 for(let i=width;i>0;i--)outline.push(key(-1,i/width,1))
 for(let j=front;j>=0;j--)outline.push(key(-1,0,j/front))
 for(let j=back;j>0;j--)outline.push(heel(0,j/back))
 const L=outline.length
 const shape=(u:number,y:number,k:number):Vec=>{
  const [x,,z]=outline[Math.round(u*L)%L]
  return [x*k,y,z*(1-(1-k)*.665)]
 }
 const skin=(profile:number[][],paint:M.Paint)=>{
  fabric(b,L,profile.length-1,(u,v)=>{
   const [y,k]=profile[Math.round(v*(profile.length-1))]
   return shape(u,y,k)
  },paint,true)
 }
 const joint=[.00683,.986]
 skin([[0,.829],[.00176,.917],[.00464,.973],joint],mouseSkin)
 skin([joint,[.00754,.982],[.00863,.996],[.0097,1]],M.rubber)
 const {s,style}=b.patchData(mouseSkin),start=s.vertices,N=b.frame.axis(nY)
 s.reserve(L+1,L*3)
 s.put(b.frame.p,N,.25,.25,style)
 for(let i=0;i<L;i++){
  const p=shape(i/L,0,.829)
  s.put(b.frame.world(p),N,.25+p[0]*mouseSkin.repeat,.25+p[2]*mouseSkin.repeat,style)
  s.tri(start,start+1+(i+1)%L,start+1+i)
 }
 b.box([0,.025,-.023],[.008,.011,.026],M.abs,.003)
 b.lathe([-.0038,.03,-.024],[.0038,.03,-.024],[[0,.00843],[.06,.00902],[.17,.0092],[.83,.0092],[.94,.00902],[1,.00843]],tread,hero?40:16)
 for(let j=0;j<10;j++)b.at([0,.03,-.024],0,()=>{
  b.box([0,.0092,0],[.0064,.0012,.0011],M.rubber)
 },(j-4)*.316)
 b.cylinder([0,.012,-.056],[0,.012,-.064],.0033,M.abs,hero?22:8)
}

export function mouse(b:Model,p:Vec,yaw=0,wired=true,wear=0,hero=false){
 b.at(p,yaw,()=>{
  b.box([.005,.0016,-.008],[.185,.0032,.218],M.surface('#292c30',.831,.013,'mouse'),.0013)
  const mat=M.photograph('coffeeRings','#e5e2df',.813,.013)
  const surface=wear===1?M.portion(mat,.242,.015,.461,.969):wear===2?M.photograph('cleanPad','#d7d6d8',.793,.012):wear===3?M.portion(M.photograph('cleanPad','#b4aba1',.805,.017),.915,.079,-.688,.792):M.surface('#333337',.784,.01,'mouse')
  b.top([.005,.00347,-.008],.181,.213,surface)
  b.at([.008,.00345,.005],-.092,()=>{
   mouseShell(b,hero)
  })
  if(wired&&hero){
   gland(b,[.051,0,-.241],.017,.0021)
   b.cable(join(
    bezier([.01387,.01545,-.0581],[.0153,.01545,-.074],[.018,.00557,-.093],[.0194,.00557,-.117],14),
    bezier([.0194,.00557,-.117],[.0202,.00557,-.127],[.022,.0021,-.133],[.031,.0021,-.145],10),
    bezier([.031,.0021,-.145],[.043,.0021,-.161],[.071,.0021,-.175],[.071,.0021,-.197],19),
    bezier([.071,.0021,-.197],[.071,.0021,-.218],[.051,.028,-.241],[.051,.009,-.241],20),
    [[.051,.009,-.241],[.051,-.001,-.241]]
   ),.0021,M.rubber,13)
  }else if(wired){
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
 * the back of the task area. The rubber sole can take up a difference
 * between the worktop datum and its actual finish without moving the arm. */
export function lamp(b:Model,p:Vec,yaw:number,finish=M.ochre,power=5.25,detail=false,soleDrop=0){
 const shell=M.surface('#fff3dc',.419,.051,'pearlCeramic')
 finish=M.surface(finish.color,.337,.168,'powder',7.14)
 b.at(p,yaw,()=>{
  // Roll the enamel over the iron weight and turn the collar on every base.
  // The rebate leaves the rubber foot 2 mm inside the widest rim.
  b.cylinder([0,-soleDrop,0],[0,.007,0],.095,M.rubber,96)
  b.lathe([0,.007,0],[0,.035,0],[[0,.0962],[.053,.0969],[.139,.097],[.244,.0961],
   [.368,.093],[.593,.081],[.788,.067],[.929,.053],[1,.042]],finish,96)
  b.lathe([0,.034,0],[0,.046,0],[[0,.0208],[.161,.022],[.842,.022],[.964,.02154],[1,.0206]],M.ferrule,40)
  b.cylinder([0,.034,0],[0,.101,0],.017,gunmetal,36)
  const joints:Vec[]=[[0,.092,0],[0,.438,-.104],[0,.622,.231]]
  for(const [j,[,y,z]] of joints.entries()){
   b.lathe([-.023,y,z],[.023,y,z],[[0,.0203],[.01,.02148],[.034,.022],[.966,.022],[.99,.02148],[1,.0203]],finish,36)
   for(const side of [-1,1]){
    b.cylinder([side*.021,y,z],[side*.026,y,z],.015,M.ferrule,32)
    b.lathe([side*.025,y,z],[side*.03,y,z],[[0,.009],[.788,.009],[1,.00798]],M.darkSteel,6)
    if(j===0)continue
    const [,a,c]=joints[j-1]
    const L=Math.hypot(y-a,z-c),theta=Math.atan2(z-c,y-a)
    b.at([side*.014,(y+a)/2,(z+c)/2],0,()=>{
     b.box(O,[.008,L,.016],finish,.002)
     b.box([0,0,.009],[.007,L*.85,.003],M.ferrule)
     // The tension rod is anchored at both ends. The wire wraps the
     // rod under slight preload between two captured collars.
     for(const t of [-L*.4,L*.21])b.box([0,t,-.012],[.009,.011,.014],gunmetal)
     b.cylinder([0,-L*.4,-.014],[0,L*.21,-.014],detail?.00364:.004,M.darkSteel,detail?12:8)
     if(detail){
      const start=-L*.298
      for(const t of [start,start+.063])b.cylinder([0,t-.00165,-.014],[0,t+.00165,-.014],.00567,M.iron,14)
      const coils=9,samples=9,n=coils*samples
      b.tube(Array.from({length:n+1},(_,i):Vec=>[.00485*Math.cos(TAU*i/samples),start+.063*i/n,-.014+.00485*Math.sin(TAU*i/samples)]),.00078,M.ferrule,5)
     }else for(let k=0;k<11;k++){
      const t=-L*.298+k*.006
      b.cylinder([0,t,-.014],[0,t+.003,-.014],.0053,M.ferrule,6,false)
     }
    },theta)
   }
  }
  b.cable([[0,.02,-.038],[0,.091,-.038],[0,.409,-.139],[0,.473,-.124],[0,.641,.185],[0,.642,.24],[0,.606,.247]],.0048,M.loomTape,7,.027)
  b.at(joints[2],0,()=>{
   b.cylinder([0,0,0],[0,-.067,0],.027,M.lacquer,40)
   b.cylinder([0,-.019,0],[0,-.054,0],.036,finish,48)
   // A spun bell. Tangent rolls between the three tapers soften the
   // shoulder by less than 0.8 mm. The opening, depth and neck stay fixed.
   // Match the reflector and folded edge to the same angular stations.
   const sides=96
   b.lathe([0,-.176,0],[0,-.048,0],[
    [0,.105],[.056,.104491],[.083,.104093],[.11,.103391],[.137,.102385],[.164,.101075],
    [.506,.08255],[.548,.080086],[.59,.077243],[.632,.074023],[.674,.070424],
    [.787,.060231],[.816,.057428],[.845,.05425],[.874,.050696],[.903,.046768],[1,.033]
   ],finish,sides,false)
   const lining=[[0,.032],[.31,.061],[.85,.098],[1,.102]]
   fabric(b,sides,3,(u,v)=>{
    const [t,r]=lining[Math.round(v*3)]
    return [r*Math.cos(TAU*u),-.05-.126*t,-r*Math.sin(TAU*u)]
   },shell,true)
   fabric(b,sides,3,(u,v)=>{
    const [r,y]=[[.102,-.176],[.10565,-.176],[.106,-.1754],[.10448,-.1714]][Math.round(v*3)]
    return [r*Math.cos(TAU*u),y,-r*Math.sin(TAU*u)]
   },finish,true)
   b.cylinder([0,-.053,0],[0,-.075,0],.02,M.brass,36)
   b.sphere([0,-.117,0],[.044,.056,.044],M.bright('#ffd599',8.8,'work'),80,40)
   if(power)b.light([0,-.191,0],nY,'#ffbd7b',power,[.134,.134],1.89,'work',X)
  },-.362)
  if(detail){
   gland(b,[0,0,-.152],.018,.0038)
   b.cylinder([0,.015,-.09],[0,.0135,-.103],.0056,M.abs,16,true,.00457)
   b.cable(join(
    bezier([0,.0137,-.101],[0,.012,-.118],[.004,.021,-.123],[.004,.021,-.136],12),
    bezier([.004,.021,-.136],[.004,.021,-.145],[0,.016,-.152],[0,.009,-.152],15),
    [[0,.009,-.152],[0,-.001,-.152]]
   ),.0038,M.conduit,12)
  }else{
   grommet(b,[0,0,-.152],.018)
   b.cable(bezier([0,.018,-.061],[0,.002,-.124],[.016,.023,-.159],[0,.001,-.152],8),.0038,M.conduit,6)
  }
 })
}

import type {Model} from '../geometry.ts'
import {type Vec,seeded} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {fabric,rolled} from './shape.ts'
import {Z,O,X} from '../frame.ts'
import {gunmetal,drawerShell,flax,blue} from './furniture.ts'
import {paper,print,kraft,green,form} from './traces.ts'

const rail=M.surface('#81867e',.428,.512,'swirls')
const jacket=M.surface('#4e595d',.51,.341,'enamel')
const board=M.surface('#ddd2bd',.731,.024,'paper')
const recess=M.surface('#343738',.738,.283,'ventDust')
const weave=M.surface('#536471',.871,.031,'cubicleWeave')
const shades=[M.abs,blue,M.tint(blue,'#583233'),green,flax,blue,gunmetal,drawerShell]
/** Register the scanned filing spines to separate solid volumes. Each one has
 * a page block, grain, front roll, two board flanges and a riveted finger hole. */
const divisions=[7,56,106,154,201,249,299,349,397,438,469,506,540,572,604,656]
export function files(b:Model,p:Vec,sequence:number[],seed:number,group:'full'|'alpha'|'subject'|'plain'='full'){
 const rand=seeded(seed)
 const mm=.001003
 b.at(p,0,()=>{
  let xx=0
  const seen=new Set<number>()
  for(const [i,k] of sequence.entries()){
   const binder=k<8||k===14
   const width=(divisions[k+1]-divisions[k])*mm-.002,h=.319+.019*rand(),z=rand()*.019
   const x=xx+width/2,m=binder?shades[k%8]:kraft
   const d=.265+rand()*.023
   const a=divisions[k],w=divisions[k+1]-a
   const show=!seen.has(k)&&(group==='full'||group==='alpha'&&k<4||group==='subject'&&k>=4&&k<8||k===14)
   seen.add(k)
   if(binder&&!show&&(i+seed)%7<2){
    manual(b,[xx,0,z],seed+i,.242+.06*rand(),width)
    xx+=width+.0024
    continue
   }
   b.at([x,0,z],0,()=>{
    b.box([0,h*.494,-d*.519],[width-.004,h*.98,d-.013],board)
    for(const s of [-1,1]){
     b.box([s*(width*.5-.001),h*.5,-d*.5],[.002,h,d],m)
     if(!binder)b.box([s*.004,h*.505,-d*.49],[.001,h*.981,d-.012],paper)
    }
    b.box([0,h*.5,-.005],[width,h,.011],m,.002)
    const spine=show||!binder?[.064,.883]:[.46+.02*rand(),.352]
    b.face([0,h*.5,.00099],width-.001,h-.005,M.portion(print('shelfFiles'),(a+2)/660,spine[0],(w-4)/660,spine[1]))
    if(binder){
     if(!show){
      b.disc([0,h*.914,.00125],Z,.0044,M.ferrule,10)
      b.disc([0,h*.914,.00153],Z,.0028,recess,10)
     }
     b.cylinder([0,h*.099,.0005],[0,h*.099,.002],.0075,M.ferrule,10,false)
     b.disc([0,h*.099,.0023],Z,.0064,recess,10)
    }
   })
   xx+=width+.0024
  }
 })
}
const edges=[0,52,102,145,187,234,279,317,367,410,462,504,547,591,640]
const colors=['#354460','#542b31','#6a643c','#273654','#3b3e41','#7a3e44','#4b646e']
/** Hollow spine over a separately bound page block. Local origin is the
 * left bottom corner of the spine. Horizontal volumes roll onto the board. */
export function manual(b:Model,p:Vec,k:number,h=.253,w=.036,yaw=0,flat=false){
 const cloth=M.surface(colors[k%colors.length],.789,.031,'fabric')
 const block=M.photograph('foldEdges','#fdf9ee',.783,.026)
 const d=h*.733,u=edges[k%14],W=edges[k%14+1]-u
 const spine=M.portion(print('clothSpines'),(u+2)/640,.008,(W-4)/640,.984)
 b.at(p,yaw,()=>b.at([0,flat?w:0,0],0,()=>{
  b.box([w/2,h/2,-d/2],[w-.005,h-.007,d-.009],board)
  for(const x of [.001,w-.001]){
   b.box([x,h/2,-d*.5],[.0022,h,d],cloth)
   b.box([x,h/2,-.011],[.0026,h-.002,.002],M.tint(cloth,'#222325'))
  }
  b.box([w*.5,h/2,-.002],[w-.003,h-.003,.004],cloth)
  fabric(b,7,1,(a,v)=>[a*w,h*v,.0047*Math.sin(Math.PI*a)],spine)
  b.box([w/2,h-.0022,-.003],[w-.004,.0028,.007],kraft)
  b.box([w/2,.002,-.003],[w-.004,.0028,.007],kraft)
  b.at([w*.5,h*.5,-d+.0043],Math.PI,()=>{
   b.at(O,0,()=>b.face(O,h-.007,w-.005,M.portion(block,.012,.09+.13*(k%5),.972,.244)),0,Math.PI/2)
  })
  b.at([w*.5,h-.0032,-d/2],Math.PI/2,()=>b.top(O,d-.009,w-.005,M.portion(block,.012,.43,.953,.312)))
 },0,flat?-Math.PI/2:0))
}

/** Continuous board face with a through slot. Four rows of vertices
 * beside each rounded end keep the contact shadow local to the cut. */
function slottedBoard(b:Model,m:M.Paint){
 const {s,style}=b.patchData(m),start=s.vertices
 const levels=[0,.023,.051,.079,.107,.129,.142,.145,
  ...Array.from({length:13},(_,i)=>.16+.013*Math.sin((i/12-.5)*Math.PI)),
  .175,.178,.194,.216,.233,.26]
 const fractions=[0,.028,.082,.18,.36,.54,.78,1]
 const n=fractions.length-1,pitch=n*2+7
 s.reserve(pitch*levels.length,6*pitch*levels.length)
 for(const [j,y] of levels.entries()){
  const span=.041+Math.sqrt(Math.max(0,.013**2-(y-.16)**2))
  const xs=fractions.map(t=>span+t*(.197-span))
  const coords=[...xs.map(v=>-v).reverse(),...Array.from({length:5},(_,k)=>span*(k-2)/3),...xs]
  for(const [i,x] of coords.entries()){
   const k=start+j*pitch+i
   s.put(b.frame.world([x,y,0]),b.frame.axis(Z),.16+(x+.197)*m.repeat,.08+(.26-y)*m.repeat,style)
   if(!i||!j||(j>8&&j<=20&&i>n&&i<=n+6))continue
   s.quad(k-pitch-1,k-pitch,k,k-1)
  }
 }
}
function boxFile(b:Model,p:Vec,c:number){
 const tapeX=.091*Math.sin(2.168*c+.53)
 const crimp=M.surface('#ffe0b7',.814,.017,'archiveBox')
 const face=M.tint(crimp,c%2?'#f9d7ae':'#fff0cc')
 const core=M.surface('#b38d68',.86,.015,'paper')
 b.at(p,0,()=>{
  // A hand opening cut all the way through two folded layers of board.
  // The turned upper edge protects fingers. Folder ends sit well behind it.
  b.box([0,.13,-.301],[.393,.26,.006],crimp)
  b.box([0,.003,-.152],[.394,.006,.302],crimp)
  b.box([0,.12,-.201],[.376,.232,.188],recess)
  b.box([0,.0735,-.005],[.394,.147,.006],face)
  b.box([0,.217,-.005],[.394,.088,.006],face)
  slottedBoard(b,face)
  b.box([0,.174,-.012],[.086,.012,.012],core,.003)
  for(const s of [-1,1]){
   b.box([s*.194,.133,-.155],[.006,.255,.295],crimp)
   const edge=(v:number):Vec=>{
    const a=(v-.5)*Math.PI
    return [s*(.041+.013*Math.cos(a)),.16+.013*Math.sin(a),0]
   }
   fabric(b,1,12,(u,v)=>{
    const [x,y]=edge(v)
    return [x,y,-.008*u]
   },core,false,s>0)
   b.tube(Array.from({length:13},(_,i)=>edge(i/12)),.00062,kraft,4)
   b.tube([[-.041,.16+.013*s,0],[.041,.16+.013*s,0]],.00059,kraft,4)
   b.box([0,.16+.01374*s,-.004],[.083,.0015,.008],core,.00051)
   b.box([s*.201,.25,-.152],[.005,.048,.313],crimp,.001)
   b.box([0,.25,-.152+s*.156],[.408,.048,.005],face,.001)
  }
  b.box([0,.274,-.152],[.406,.006,.316],face,.001)
  b.face([-.091+.012*Math.sin(c),.069,.00045],.116,.072,form(c%4))
  b.face([tapeX,.252,.00692],.042,.046,M.tape)
  b.top([tapeX,.2774,-.152],.042,.315,M.tape)
 })
}
function handle(b:Model,x:number,y:number,z:number){
 b.box([x,y,z],[.196,.051,.012],gunmetal,.004)
 b.box([x,y,z+.006],[.166,.033,.006],M.rubber,.002)
 b.at([x,y+.019,z+.012],0,()=>rolled(b,O,[.019,.202,.029],M.ferrule,.004),0,Math.PI/2)
 b.at([x,y+.014,z+.025],0,()=>rolled(b,O,[.019,.194,.009],rail,.002),0,Math.PI/2)
}
export function filesUnit(b:Model,p:Vec,yaw:number,count:number,seed:number,closed=false){
 b.at(p,yaw,()=>{
  const W=count*.918,H=2.084
  b.block([0,.372,0],[W,.744,.427],jacket,.008)
  b.box([0,.044,0],[W-.042,.088,.431],gunmetal,.002)
  b.box([0,.749,0],[W+.021,.024,.451],rail,.003)
  b.box([0,H,-.024],[W+.027,.037,.413],rail,.005)
  b.box([0,1.411,-.209],[W,1.329,.036],recess)
  b.solid([0,1.414,-.019],[W,1.34,.37])
  for(let j=0;j<count;j++){
   b.at([.918*(j-(count-1)/2),0,0],0,()=>{
    for(const s of [-1,1]){
     b.box([.449*s,1.384,-.019],[.019,1.399,.365],jacket,.003)
     b.box([.452*s,1.38,.164],[.014,1.397,.034],M.ferrule,.002)
    }
    for(let k=0;k<3;k++){
     const y=.199+k*.216
     b.box([0,y,.223],[.899,.207,.029],(j+seed)%2?drawerShell:flax,.004)
     handle(b,0,y+.026,.238)
     for(const s of [-1,1])b.box([s*.411,y,.239],[.017,.186,.003],M.patina)
    }
    if(closed&&j%2===0){
     for(const side of [-1,1]){
      const x=side*.218
      b.box([x,1.371,.176],[.429,1.195,.027],drawerShell,.007)
      for(const k of [-1,1]){
       b.cylinder([side*.432,1.362+k*.478,.191],[side*.432,1.439+k*.478,.191],.011,M.ferrule,8)
       b.box([side*.444,1.398+k*.478,.18],[.024,.053,.031],rail,.002)
      }
      b.tube([[side*.047,1.219,.184],[side*.047,1.219,.224],[side*.047,1.361,.224],[side*.047,1.361,.184]],.007,M.ferrule,8,.014)
     }
     return
    }
    for(let k=0;k<3;k++){
     const h=.771+k*.401
     b.box([0,h-.012,-.013],[.893,.024,.364],rail,.003)
     b.box([0,h-.016,.173],[.898,.027,.018],jacket,.002)
     const r=(k*2+j+seed)%6
     const patterns=[[4,5,6,7,0,1,2,3],[8,9,10,11,12,13,14,4,5,6,7,1,2],
      [6,7,0,1,2,3,10,11,8,9,12,13,4,5,6,7,0],[0,1,2,3,9,10,11,12,13],
      [4,5,6,7,0,1,2,3,5,4,7],[1,2,3,5,7,0]]
     const n=37*seed+k*3+j
     const rand=seeded(781+n)
     files(b,[r===5?.112:-.426,h,.101+rand()*.013],patterns[r],n,j===0&&k===0?'alpha':j===1&&k===0?'subject':'plain')
     if(r===0||r===3||r===5)b.at([r===5?-.209:.213,h,.142],(rand()-.5)*.071,()=>boxFile(b,O,n))
     if(r===1||r===4){
      let rise=0
      for(let i=0;i<(r===1?4:6);i++){
       const w=.026+rand()*.021
       manual(b,[.157+rand()*.024,h+rise,.112+rand()*.033],n+i,.204+rand()*.041,w,rand()*.123-.067,true)
       rise+=w
      }
     }
     if(r===5)for(let t=0;t<2;t++)manual(b,[.019+.043*t,h,.129-.013*t],n+t,.269-.046*t,.039)
     if(r===2)manual(b,[.365,h,.128],n,.214,.042,-.068)
    }
   })
  }
  for(let j=0;j<count;j++){
   const x=.918*(j-(count-1)*.5)
   b.box([x,H+.039,.099],[.831,.042,.162],jacket,.004)
   b.box([x,H+.012,.177],[.751,.015,.041],M.bright('#fce5ba',2.8,'work'),.002)
   b.light([x,H+.002,.213],[0,-.912,-.411],'#ffe5bd',2.1,[.751,.074],1.79,'work',X)
  }
 })
}

/** Peened edge returns, pressed vents, a recessed lift and pin hinges. */
export function lockers(b:Model,p:Vec,yaw:number,n:number,night=false){
 b.at(p,yaw,()=>{
  const rand=seeded(n*493)
  b.block([0,.955,0],[n*.393,1.91,.494],jacket,.009)
  b.box([0,.056,.005],[n*.393-.049,.112,.498],gunmetal,.005)
  b.box([0,1.922,0],[n*.393+.022,.028,.526],rail,.003)
  for(let j=0;j<n;j++)b.at([(j-(n-1)/2)*.393,0,0],0,()=>{
   const m=night?(j%3===1?jacket:blue):rand()<.4?M.putty:flax
   b.box([0,.999,.261],[.379,1.741,.028],m,.005)
   // A strip of uninterrupted enamel supplies the full door. The upper
   // and lower louvres are registered to the five pressed lips in each row.
   const scan=M.photograph('lockerSkin',night?(j%2?'#94a6b5':'#899ba6'):j%3===2?'#dddcd7':'#fffdf7',.484,.266)
   const crop=(x:number,y:number,w:number,h:number)=>M.portion(scan,x/360,y/640,w/360,h/640)
   const v=146+Math.floor(rand()*8)
   b.face([0,.999,.27542],.368,1.722,crop(19+rand()*187,v,74,346))
   for(const [y,k] of [[.325,563],[1.658,79]]){
    b.face([0,y,.276],.176,.12,crop(96,k-57,168,114))
    for(let i=0;i<5;i++){
     b.at([0,y+(2-i)*.0226,.279],0,()=>{
      b.box([0,-.005,-.001],[.153,.009,.005],recess,.0017)
      b.box([0,.001,0],[.162,.011,.007],m,.003)
      b.face([0,.001,.0037],.156,.008,crop(105,k+(i-2)*21.54-4,149,8))
     },-.57)
    }
   }
   rolled(b,[-.103,.981,.279],[.083,.179,.011],rail,.004)
   b.face([-.103,.992,.285],.072,.147,crop(309,277,38,83))
   b.box([-.103,.975,.289],[.056,.017,.022],M.ferrule,.004)
   b.cylinder([-.103,.925,.283],[-.103,.925,.295],.014,M.ferrule,14)
   b.face([-.103,.925,.2953],.003,.016,M.obsidian)
   for(const y of [.231,1.03,1.768]){
    b.cylinder([.181,y-.039,.276],[.181,y+.039,.276],.009,M.ferrule,9)
    b.box([.169,y,.276],[.017,.084,.005],M.darkSteel,.002)
   }
   if(j%4===3){
    b.tube([[-.108,.978,.289],[-.118,.948,.321],[-.088,.948,.321],[-.097,.979,.289]],.003,M.ferrule,6,.009)
    b.box([-.102,.939,.318],[.036,.043,.022],M.brass,.004)
   }
  })
 })
}
/** Removable panels on a resilient backing strip. No empty signage or
 * procedural type. Shallow acoustic fins break up hard wall reflections. */
export function lining(b:Model,p:Vec,yaw:number,w:number,h:number,wood=false){
 b.at(p,yaw,()=>{
  const count=Math.round(w/.612),width=w/count
  b.solid([0,h/2,.175],[w,h,.141])
  b.box([0,h/2,.142],[w,h,.076],gunmetal,.004)
  for(let i=0;i<count;i++){
   const x=(i-(count-1)/2)*width
   const m=wood?M.surface('#4e4d46',.89,.037,'cubicleWeave'):weave
   b.box([x,h*.5+.073,.186],[width-.011,h-.179,.031],m,.006)
   if(i%4===1||i%4===2){
    const n=wood?Math.floor(width/.04):7
    for(let k=0;k<n;k++){
     const u=x+(k-(n-1)/2)*(wood?.04:width/(n+.249))
     if(wood)rolled(b,[u,h*.5+.073,.208],[.027,h-.214,.013],M.oak,.002,true)
     else b.box([u,h*.5+.073,.219],[.031,h-.214,.052],jacket,.003)
    }
   }
   for(const y of [.224,h-.093])K.bolt(b,[x-width*.431,y,.202],.005,M.ferrule)
  }
  b.box([0,.09,.21],[w,.163,.051],gunmetal,.006)
  b.box([0,.145,.238],[w,.018,.012],rail,.002)
  b.box([0,h,.211],[w+.015,.039,.084],M.darkSteel,.003)
 })
}

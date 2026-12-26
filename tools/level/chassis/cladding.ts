/** Service face construction. The louver banks share a manufacturing
 * profile, while their individual returns capture the room lighting. */
import type {Model} from '../geometry.ts'
import type {Type} from '../racks.ts'
import {Z} from '../frame.ts'
import * as M from '../material.ts'
import {cap,sides,guide,lip,barrel,polish,grip,elastomer,stainless,lock} from './hardware.ts'
import {formed} from './formed.ts'
import {elevated} from './register.ts'
const pan=M.photograph('rackBezel','#f0f2f5',.471,.271)
const pitted=M.photograph('caseScratch','#b7bcc2',.472,.318)
const vent=M.photograph('vaultFeed','#ebeced',.389,.334)
const mill=M.photograph('perfoZinc','#65686c',.533,.412)
const edge=M.surface('#4f575d',.384,.434,'titan')
const paddle=M.surface('#3b3b3d',.399,.074,'toughCase')
const land=M.surface('#474b4e',.383,.351,'iron')
const dial=M.surface('#4c4e4e',.351,.056,'fingerprint')
const side=M.photograph('rackStile','#b2b9c0',.494,.211)
const green=M.bright('#66eab1',1.47,'server')
const blue=M.bright('#70d2ef',1.37,'server')
const dim=M.bright('#d9bc7c',1.23,'idle')
const warm=M.surface('#54524d',.433,.228,'powder')

export function stile(b:Model,x:number,y:number,w:number,variant:number,dir:number){
 const u=(variant*7%15)*.057
 const d=y-.005
 const width=Math.min(.045,w-.013)
 for(let j=0;j<2;j++){
  const m=M.portion(side,u+.017*j,0,width/.599,1)
  b.face([x,d+(j-.5)*1.068,.06041],width,1.065,m)
 }
 b.box([x+dir*.014,y,.06073],[.0034,2.142,.0027],edge,0,31)
 b.face([x-dir*.011,y,.061],.0022,2.145,barrel)
}
export function swinghandle(b:Model,x:number,style:Type,variant:number){
 const y=1.113+(variant%3-1)*.038
 const wide=style==='power'||style==='gpu'
 const w=wide?.042:.037
 formed(b,[x,y,.066],w+.0017,.282,.006,.012,.0015,elastomer)
 formed(b,[x,y,.075],w-.001,.273,.0097,.011,.0024,land)
 formed(b,[x,y+.012,.077],w-.009,.211,.00211,.009,.0011,guide)
 const lever=wide?paddle:grip
 const s=w*.239
 // A narrowed moulding, pivot pin, heel and finger purchase, each meeting
 // the next. The middle of the grip lifts clear of the recessed shield.
 for(const v of sides){
  formed(b,[x,y+.014+v*.075,.0851],w*.506,.027,.009,.007,.002,barrel)
 }
 b.cylinder([x-.012,y+.092,.084],[x+.012,y+.092,.084],.0051,lip,10)
 b.lathe([x,y-.075,.087],[x,y+.1,.087],[
  [0,s*.427],[.016,s*.897],[.058,s],[.124,s*.953],[.186,s*.825],
  [.342,s*.874],[.795,s*.936],[.913,s],[.966,s*.918],[1,s*.429]
 ],lever,10)
 formed(b,[x,y+.016,.0963],s*1.269,.129,.0045,s*.57,.0016,dial)
 for(let i=0;i<4;i++){
  b.box([x,y-.034+i*.0041,.09686],[s,.00116,.00128],polish,0,31)
 }
 lock(b,[x,y-.105,.0752],.00923,(variant%5-2)*.079)
 cap(b,x,y+.122,.075,lip,false,.0037)
}
/** An active environmental controller. The mechanical buttons, lens and
 * jack are reprojected onto their outer faces using the unscaled source. */
export function environmental(b:Model,x:number,y:number,z:number,w:number,id:number,on=true){
 const h=w*9/16,W=w-.002,H=h-.002
 const sx=(u:number)=>x+W*(u/1100-.5),sy=(v:number)=>y+H*(.5-v/619)
 const insert=(u:number,v:number,a:number,d:number,L:number)=>{
  elevated(b,[sx(u+a*.5),sy(v+d*.5),z+L],W*a/1100,H*d/619,L,edge,M.portion(pan,u/1100,v/619,a/1100,d/619))
 }
 formed(b,[x,y,z-.002],w+.005,h+.004,.009,.005,.0018,guide)
 formed(b,[x,y,z],w,h,.0023,.004,.001,pan,barrel)
 for(const a of [145,401]){
  // True bent strips over the air openings. Keep the folded leading edge
  // on the lip already machined into the control-unit image.
  for(let j=0;j<11;j++){
   const t=sy(125+37.66*j),u=sx(a)
   b.plane([u,t+.0012,z+.00125],[W*.19,0,0],[0,H*.045,-.0023],edge)
   b.face([u,t-.00095,z+.0025],W*.19,.00064,lip)
  }
 }
 insert(552,229,63,59,.0019)
 for(const v of [320,379])insert(553,v,61,31,.0011)
 const u=sx(856),t=sy(282),ww=W*.358,hh=H*.417
 b.face([u,t,z+.00031],ww,hh,on?M.screens(id%16,.684):M.monitor)
 b.face([u,t,z+.00097],ww+.001,hh+.001,M.clear)
 for(let k=0;k<4;k++){
  const a=sx(716+k*92)
  b.cylinder([a,sy(483),z-.0001],[a,sy(483),z+.0025],W*.0227,paddle,10,false,W*.0213)
  b.disc([a,sy(483),z+.0026],Z,W*.0216,dial,10)
 }
}

/** Folded sections under the crown and the toe. The openings have two
 * cut walls, an edge and a dark backing. */
function comb(b:Model,x:number,y:number,z:number,w:number,h:number,n:number,m:M.Paint){
 const step=w/n,r=step*.514
 b.face([x,y,z],w,h,M.portion(mill,.01,.155,.978,.319))
 for(let i=0;i<=n;i++){
  const u=x+(i-n*.5)*step
  b.box([u,y,z+.00192],[r,h,.00384],m,0,19)
  b.plane([u+r*.5-.00019,y,z+.00412],[.00045,0,-.00034],[0,h,0],edge)
 }
 for(const t of sides)b.box([x,y+t*(h*.5+.003),z+.00198],[w+r,.006,.004],m,0,31)
}
export function toe(b:Model,coat:M.Paint,variant:number){
 const y=.119
 formed(b,[0,y,.034],.516,.073,.008,.006,.00195,M.portion(pitted,.008,.354,.981,.244),coat)
 if(variant%3===0)comb(b,0,y,.03438,.421,.039,27,coat)
 else for(const s of sides){
  const q=M.portion(vent,.036,variant%2===1?.339:.387,.632,.242)
  b.face([s*.108,y,.03436],.204,.044,q)
  for(let i=-2;i<=2;i++)b.plane([s*.108,y+i*.008,.03564],[.204,0,0],[0,.0031,-.0021],guide)
 }
 for(const s of sides)cap(b,s*.242,y,.034,lip,true)
}
export function crown(b:Model,w:number,n:number,style:Type,coat:M.Paint,variant:number){
 const y=2.279,split=style==='power'||style==='liquid'||variant%8===0
 formed(b,[0,y,.064],w-.069,.116,.059,.009,.0037,M.portion(side,.079,.547,.822,.085),coat,3)
 b.box([0,y-.046,.0648],[w-.116,.003,.005],barrel,0,31)
 const cx=split?-.122:-.069
 if(variant%4===1||split){
  const x=cx+.004
  b.face([x,y,.06449],.269,.067,M.portion(vent,.031,.289,.652,.295))
  for(let i=0;i<7;i++){
   b.plane([x,y-.026+i*.0088,.06588],[.265,0,0],[0,.003,-.0024],variant%5===2?warm:land)
  }
 }else comb(b,cx,y,.06432,.349,.053,21,variant%2===1?land:coat)
 for(const s of sides)cap(b,s*(w*.5-.056),y,.064,stainless,false,.0061)
 const alert=n%9===3,signal=alert?M.faultLED:variant%6===1?blue:variant%9===0?dim:green
 const x=split?.248:.189
 if(split)environmental(b,.128,y,.0729,.177,variant,variant%6!==1)
 const cw=split?.033:.102
 formed(b,[x,y,.07],cw,.043,.007,.008,.002,guide)
 if(split){
  for(let i=-1;i<=1;i++){
   b.disc([x,y-.012*i,.0705],Z,.0044,lip,10)
   b.disc([x,y-.012*i,.0709],Z,.0031,i===0?signal:M.monitor,10)
  }
 }else{
  formed(b,[x,y,.073],.088,.03,.0032,.006,.001,M.monitor,barrel)
  if(variant%3===0){
   formed(b,[x-.004,y,.0749],.049,.007,.002,.003,.0008,signal,elastomer)
   for(const s of sides)cap(b,x+.012+s*.025,y+.0081,.073,lip,true,.0019)
  }else{
   for(let k=0;k<5;k++){
    const d=x+(k-2)*.0147
    b.disc([d,y,.0734],Z,.00433,polish,10)
    b.disc([d,y,.07378],Z,.00257,k===(variant%4)?signal:k===4&&variant%2===0?M.status:M.monitor,10)
   }
  }
 }
 if(b.room==='spine'&&n%3===0)b.light([x,y,.097],Z,alert?'#ff5447':signal===blue?'#70d2ef':signal===dim?'#d9bc7c':'#4feabd',alert?.14:.038,[.033,.011],.39,alert?'hazard':'server')
}

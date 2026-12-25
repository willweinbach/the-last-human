import {gates,locations,rooms,seeded,walls,agents,agentAt,type Wall,type Room,type Vec,type GateID,type Gate} from '../../shared/site.ts'
import {type Circuit} from '../../shared/level.ts'
import { X,Y,Z,nX,nY,nZ,O,TAU,deg,add,offset,vFixed } from './frame.ts'
import {Model} from './geometry.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
export const deck:Record<Room,number>={spine:4.65,ops:4.15,plant:4.85,archive:3.76,staff:3.43,lobby:4.4,compute:4.65}
const pitch=1.2
const darkFloor=M.surface('#79838a',.28,.13,'epoxy',.55)
const ceiling=M.surface('#bdc1c0',.88,.13,'ceiling')
const aluminumTile=M.surface('#c3c5c3',.35,.16,'pebble')
const wallSkin:Record<Room,M.Paint>={spine:M.service,ops:M.paint,plant:M.concrete,archive:M.bluePaint,staff:M.paint,lobby:M.concrete,compute:M.service}
const floorSkin:Record<Room,M.Paint>={spine:M.tile,ops:M.esd,plant:M.epoxy,archive:darkFloor,staff:M.esd,lobby:M.epoxy,compute:aluminumTile}
const skirtHeight=.108
const dash=M.surface('#643345',.38,.22,'enamel')
const guide=M.surface('#8c9ba0',.45,.08,'vinyl')
const stair=M.surface('#dee6e6',.4,.59,'diamond')
const chrome=M.surface('#a1b6c7',.31,.89,'chrome')
export function skin(b:Model){
 for(const r of locations){
  b.room=r
  b.part('floor',()=>floor(b,r))
  b.part('ceiling',()=>roof(b,r))
 }
 for(const w of walls)wall(b,w)
}
function floor(b:Model,r:Room){
 const [x,z,X2,Z2]=rooms[r].bounds
 const w=X2-x,h=Z2-z,cx=x+w/2,cz=z+h/2
 const rand=seeded(44+Number(rooms[r].number))
 const m=floorSkin[r]
 const side=r==='lobby'||r==='plant'?3.6:r==='staff'||r==='ops'?1.2:.6
 const nx=Math.round(w/side),nz=Math.round(h/side)
 const a=w/nx,d=h/nz
 // Retain actual gasket depth. On cast floors the expansion cuts are much narrower.
 b.bake(0,()=>b.top([cx,-.011,cz],w+.004,h+.004,M.rubber))
 const gap=side>.9?.004:.0027
 const row=[-1,1]
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const u=x+a*(.5+i),v=z+d*(.5+j)
  const color=parseInt(m.color.slice(1),16)
  const nu=rand(),off=Math.floor((nu-.5)*6)
  const tone=M.tint(m,'#'+(color+off*0x10101).toString(16).padStart(6,'0'))
  tone.rough+=(rand()-.4)*.049; tone.tile=gap
  b.bake(r==='spine'?1.37:1,()=>{
   b.box([u,-.021,v],[a-gap,.042,d-gap],tone,0,4)
  })
  if((r==='spine'||r==='compute')&&i%4===0&&j%5===0)b.near(5,()=>{
   for(const dx of row)for(const dz of row){
    b.disc([u+dx*(a/2-.017),.00035,v+dz*(d/2-.017)],Y,.0046,M.darkSteel,6)
   }
  })
 }
 if(r==='spine'){
  for(const i of row){
   for(const dz of [-1,1]){
    const z0=dz*3.2
    b.top([i*1.15,.001,z0],.032,3.56,K.line)
    b.top([i*1.15,.001,dz*10.5],.032,4.99,K.line)
   }
   b.top([i*1.15,.001,0],.032,2.82,K.line)
  }
  for(const z0 of [-6.6,6.6])for(const i of row){
   b.top([i*2.1,.001,z0-1.13],1.78,.035,K.line)
   b.top([i*2.1,.001,z0+1.13],1.78,.035,K.line)
  }
  // Vector-painted floor codes have physical pigment through the decal bank.
  for(const [v,a,t] of [[9.47,0,'NORTH HALL'],[-9.47,Math.PI,'NORTH HALL']] as const)b.at([0,.0014,v],a,()=>{
   b.at(O,0,()=>{
    b.text([0,0,0],1.48,.17,t,'#333c42','wide')
    for(const j of [-1,1])b.label([j*.91,0,0],.18,.21,{face:'arrow',text:'chev',color:'#384349',turn:-Math.PI/2})
   },-Math.PI/2)
  })
 }
 if(r==='plant'||r==='archive'){
  for(let sign of row){
   const mid=sign*1.28+(r==='plant'?6.6:-6.6)
   b.top([cx,.002,mid],w-.58,.04,r==='plant'?K.line:guide)
  }
 }
}
function roof(b:Model,r:Room){
 const [x,z,X2,Z2]=rooms[r].bounds,w=X2-x,h=Z2-z,cx=x+w/2,cz=z+h/2,H=deck[r]
 const drop=r==='staff'||r==='archive'||r==='ops'
 const mat=drop?ceiling:r==='lobby'?M.concrete:M.graphite
 b.bake(.46,()=>b.plane([cx,H,cz],[w,0,0],[0,0,h],mat))
 const sx=drop?.6:1.2,sz=1.2
 if(drop){
  for(let j=z+.6;j<Z2-.1;j+=sz)b.box([cx,H-.009,j],[w,.016,.023],M.patina)
  for(let i=x+.6;i<X2-.1;i+=sx)b.box([i,H-.012,cz],[.022,.013,h],M.satin)
  for(let j=z+2.4;j<Z2-.4;j+=4.8)for(let u=x+1.5;u<X2-.2;u+=4.8){
   b.at([u,H-.031,j+.6],0,()=>K.grille(b,O,.51,.49),Math.PI/2)
  }
 }else{
  const across=r==='spine'
  const dist=across?h:w,other=across?w:h
  const count=Math.ceil(dist/3.66),inc=dist/count
  b.at([cx,H,cz],across?0:Math.PI/2,()=>{
   b.bake(.52,()=>{
    for(let j=0;j<count;j++){
     const v=-dist/2+inc*(.52+j)
     b.box([0,-.11,v],[other,.22,.045],M.darkSteel)
     for(const yy of [-.012,-.217])b.box([0,yy,v],[other,.035,.164],M.patina,.003)
     for(let a=-other/2+.36;a<other/2;a+=2.4)b.box([a,-.104,v],[.012,.195,.143],M.zinc)
    }
   })
   for(let u=-other/2+.19;u<other/2;u+=.38)b.box([u,-.025,0],[.115,.05,dist],K.graphite)
  })
 }
}
function wall(b:Model,w:Wall){
 const mid=(w.start+w.end)/2,width=w.end-w.start
 const center:Vec=w.axis==='x'?[w.fixed,0,mid]:[mid,0,w.fixed]
 const a=w.axis==='x'?Math.PI/2:0
 const H=Math.max(w.low?deck[w.low]:0,w.high?deck[w.high]:0)
 const any=(w.low??w.high)!
 b.room=any
 b.at(center,a,()=>{
  if(w.gate){
   gate(b,w.gate,H);return
  }
  const exposed=!(w.high&&w.low)
  const glazed=exposed&&(any==='lobby'&&w.axis==='z'||any==='ops'&&w.axis==='z'||any==='staff'&&w.axis==='x'||any==='plant'&&w.axis==='x')
  if(glazed){
   b.at(O,w.high?0:Math.PI,()=>windows(b,any,width,H))
   return
  }
  b.part('wall',()=>{
   b.bake(0,()=>b.block([0,H*.5,0],[width,H+.06,.186],M.graphite))
   for(const hand of [1,-1]){
    const side=hand>0?w.high:w.low
    if(!side)continue
    b.room=side
    b.at(O,hand>0?0:Math.PI,()=>{
     wallPanels(b,side,width,deck[side])
    })
   }
  })
 })
}
function wallPanels(b:Model,r:Room,width:number,h:number) {
 const metal=r==='archive'||r==='compute'||r==='spine'
 const mat=wallSkin[r]
 const pitch=metal?1.18:3.6,count=Math.max(1,Math.round(width/pitch)),w=width/count
 const lower=metal||r==='plant'
 const part=lower?1.13:.58
 for(let j=0;j<count;j++){
  const x=w*(.5+j)-width/2
  b.face([x,(h+part)/2,.1003],w-.004,h-part-.004,mat)
  b.face([x,part/2,.1004],w-.004,part-.002,r==='plant'?M.blueWall:r==='archive'?M.blueWall:metal?M.patina:r==='lobby'?M.wood:mat)
  if(metal){
   b.near(8,()=>{
    for(const t of [.16,1.06,1.2,h-1,h-.14]){
     for(const sign of [-1,1])b.disc([x+sign*(w/2-.032),t,.101],Z,.006,M.darkSteel,6)
    }
   })
  }
 }
 b.box([0,skirtHeight*.5,.108],[width,skirtHeight,.026],M.ebony)
 b.box([0,skirtHeight+.007,.11],[width,.015,.03],M.patina)
 if(metal||r==='plant'){
  b.box([0,1.117,.112],[width,.043,.038],M.darkSteel,.005)
  b.box([0,1.124,.134],[width,.022,.014],M.surface(K.zoneTone(r),.42,.04,'vinyl'))
  b.box([0,h-.074,.139],[width,.148,.096],M.graphite)
 }
 if(width>4.1){
  b.near(9,()=>{
   for(let x=-width/2+1.5;x<width/2-.66;x+=3.6)K.outlet(b,[x,.36,.115])
  })
 }
 if(!metal&&r!=='lobby'&&width>2.5)for(let x=-width/2+.26;x<width/2;x+=4.8){
  b.box([x,h/2,.126],[.096,h,.063],M.satin,.004)
  b.box([x,h/2,.157],[.076,h,.01],M.service)
 }
}
function windows(b:Model,r:Room,w:number,h:number){
 const floor=r==='lobby'?.17:r==='plant'?2.43:1.00
 const head=h-(r==='lobby'?.75:.59)
 const n=Math.round(w/1.9),u=w/n,H=head-floor
 const field=M.sectorSky
 b.solid([0,h*.5,0],[w,h,.28],'glass')
 b.box([0,floor*.5,0],[w,floor,.23],r==='plant'?M.concrete:wallSkin[r])
 b.box([0,(h+head)/2,0],[w,h-head,.25],M.concrete)
 b.box([0,floor,.052],[w,.084,.34],M.patina,.004)
 b.box([0,head,0],[w,.101,.31],K.graphite)
 b.box([0,.053,.113],[w,.106,.027],M.ebony)
 const depth=r==='plant'?1.8:r==='ops'?4.8:r==='lobby'?6.2:5.4
 b.face([0,(floor+head)*.5,-depth],w+2*depth*6,H+depth*5,{...field,uv:[-.12,-.42,1.24,1.92]})
 b.face([0,(floor+head)*.5,-.61],w+7,H+2.6,{...field,uv:[0,0,1,1]})
 for(let j=0;j<=n;j++)b.box([j*u-w/2,(floor+head)*.5,0],[.086,H,.24],K.graphite,.009)
 for(let j=0;j<n;j++){
  const x=u*(.5+j)-w/2
  b.face([x,(floor+head)*.5,.008],u-.064,H,M.rain)
  b.box([x,head-.42,.018],[u,.054,.148],M.darkSteel,.004)
  for(const sign of [-1,1])b.box([x+sign*(u*.5-.048),(floor+head)*.5,.014],[.014,H,.048],M.rubber)
  if(j%2===0)b.light([x,(floor+head)*.5,.15],Z,'#9ac5f6',r==='plant'?15:62,[u*1.85,H],8,'always')
  if(r==='staff'||r==='ops'&&j%4===1){
   const draw=r==='staff'?.45+.43*Math.abs(Math.sin(j)): .42
   b.box([x,head-.13,.19],[u-.05,.095,.13],M.patina,.008)
   b.bake(0,()=>{for(let i=0;i<draw*H/.055;i++)b.at([x,head-.19-i*.055,.175],0,()=>b.box(O,[u-.075,.005,.076],M.satin),-.46)})
   for(const sign of [-1,1])b.cylinder([x+sign*u*.34,head-.1,.19],[x+sign*u*.34,head-draw*H-.14,.19],.002,M.rubber,4,false)
  }
 }
}
const gateMark:Record<Room,string>={lobby:'INTAKE',ops:'OPERATIONS',plant:'PLANT',spine:'NORTH HALL',compute:'COMPUTE HALL',staff:'SHIFT OFFICE',archive:'ARCHIVE VAULT'}
const taglines:Record<Room,string>={lobby:'ENTRY   /   WITNESS DESK',ops:'EMERGENCY DISPATCH',plant:'POWER   /   SHUTDOWN',spine:'SERVICE CORRIDOR',compute:'CONTINUITY SYSTEMS',staff:'CALL RECORDINGS',archive:'SECURE RECORDS'}
function gate(b:Model,id:GateID,H:number){
 const g=gates[id],w=g.width,h=g.kind==='hatch'?2.44:2.64
 const glass=g.kind==='glass',rail=g.kind==='hatch'
 const leaf=rail?M.blueWall:g.kind==='slide'?M.service:M.patina
 const signals:Circuit=g.kind==='hatch'?'switch':'server'
 b.room=g.low
 b.part('gate/'+id,()=>{
  b.box([0,(H+h)/2,0],[w,H-h,.205],M.ebony)
  b.box([0,.002,0],[w,.007,.36],M.aluminum)
  for(const i of [-1,1]){
   b.box([w*.5*i,h*.5,0],[.09,h,.217],K.graphite)
   b.box([0,.005,.05*i],[w-.02,.003,.015],M.rubber)
   const W=w*.5-.011
   const x=i*(w*.25+.003)
   b.act([x,h/2,0],{type:'gate',id,side:i as -1|1},()=>{
    if(glass){
     b.box([x,.292,0],[W,.575,.077],leaf,.008)
     b.box([x,h-.092,0],[W,.178,.077],leaf,.005)
     b.box([x,(.58+h-.18)/2,0],[W-.04,h-.76,.018],M.clear)
     for(let j=0;j<3;j++)b.box([x,1.235+j*.047,0],[W-.06,j===0?.054:.015,.019],M.satin)
    }else{
     b.box([x,h/2,0],[W,h-.012,.069],leaf,.009)
    }
    for(let j of [-1,1])b.box([x+W*.5*j,h/2,0],[j===-i?.035:.062,h-.01,.088],j===-i?M.rubber:M.darkSteel,.003)
    for(let d of [-1,1])b.at([x,0,0],d===1?0:Math.PI,()=>{
     const y=h*.5,sign=i*d,target=d>0?g.low:g.high
     const body=rail?K.graphite:M.patina
     b.box([0,.136,.043],[W-.032,.247,.017],M.aluminum,.002)
     if(!glass){
      const inset=rail?.072:.086
      b.box([0,1.307,.037],[W-2*inset,1.91,.012],body,.003)
      b.box([0,1.307,.045],[W-2*inset-.017,1.896,.012],leaf,.003)
      const col=rail?'#d7dee0':'#20313c'
      b.label([sign*.062,1.27,.052],.215,.215,{text:'chev',color:col,face:'arrow',turn:sign===1?0:Math.PI})
      b.face([0,.894,.052],W-2*inset-.02,.044,M.surface(K.zoneTone(target),.48,.09,'vinyl'))
      if(sign===1)b.text([0,.632,.052],W*.58,.044,'SLIDING DOOR',col,'wide')
      if(sign===-1)b.label([-.067,1.84,.052],.087,.078,{face:'logo',color:col,text:'mono'})
     }
     b.box([-sign*(W*.5-.062),h*.52,.055],[.056,.47,.027],M.darkSteel,.007)
     b.box([-sign*(W*.5-.066),h*.52,.069],[.021,.382,.007],M.rubber,.003)
     b.box([-sign*(W*.5-.058),h-.245,.042],[.016,.218,.009],M.bright('#e3faff',2.1,signals),.002)
    })
   })
  }
 })
 for(const d of [1,-1]){
  const target=d===1?g.low:g.high,r=d===1?g.high:g.low
  b.room=r
  b.part('frame/'+id,()=>b.at(O,d>0?0:Math.PI,()=>{
   const info=rooms[target]
   for(let j of [-1,1]){
    b.box([j*(w*.5+.04),h*.5,.134],[.18,h+.021,.112],M.patina,.009)
    b.box([j*(w*.5+.039),h*.5,.197],[.147,h-.035,.028],K.graphite,.004)
    b.box([j*(w*.5-.039),h*.5,.185],[.019,h-.019,.021],M.rubber)
    b.box([j*(w*.5+.04),.151,.22],[.173,.295,.061],M.aluminum,.005)
    b.box([j*(w*.5+.06),h-.16,.216],[.012,.22,.01],M.bright(info.color,2,'work'))
    for(const y of [.42,1.86,h-.08])b.near(6,()=>K.bolt(b,[j*(w*.5+.019),y,.218],.006))
   }
   const fw=w+.262
   b.box([0,h+.13,.111],[fw,.265,.25],M.ebony,.011)
   b.box([0,h+.207,.245],[fw-.02,.354,.046],K.graphite,.008)
   b.box([0,h+.396,.155],[fw-.014,.033,.216],M.patina,.004)
   b.box([0,h+.215,.268],[fw-.031,.306,.012],M.abs,.003)
   b.box([-fw/2+.2,h+.215,.278],[.307,.299,.014],M.surface(K.zoneTone(target),.51,.07,'enamel'))
   b.text([-fw/2+.195,h+.216,.286],.198,.185,info.number,K.one,'number',.84,'work')
   b.text([-.12,h+.252,.276],fw-.99,.127,gateMark[target],K.one,'wide',1.5,'work','left')
   b.text([-.12,h+.123,.276],fw-.99,.044,taglines[target],info.color,'micro',1.05,'work','left')
   b.label([fw/2-.202,h+.213,.277],.155,.16,{text:'go',face:'arrow',color:info.color,turn:-Math.PI/2},1.1,'work')
   b.box([0,h-.021,.182],[w-.12,.038,.142],M.ebony)
   b.box([0,h-.045,.204],[w-.27,.015,.072],M.bright(info.color,4.5,'work'),.003)
   b.light([0,h-.062,.211],nY,info.color,17,[w-.27,.092],2.4,'work')
   b.box([0,h-.019,.157],[.19,.072,.089],M.rubber,.01)
   b.box([0,h-.048,.199],[.15,.032,.027],M.optic,.009)
   // Weatherproof proximity reader and a tamper seal.
   const x=w/2+.257
   b.box([x,1.273,.145],[.151,.324,.094],M.ebony,.012)
   b.box([x,1.273,.197],[.129,.3,.021],M.abs,.005)
   b.face([x,1.304,.21],.098,.103,M.monitor)
   b.label([x,1.302,.211],.047,.045,{text:'mono',face:'logo',color:'#d7eeff'},.85,'read')
   b.box([x,1.38,.211],[.083,.008,.009],M.bright('#6dffc0',3.3,signals),.002)
   b.near(4,()=>{
    for(let j=0;j<5;j++)b.box([x,1.165+j*.011,.208],[.085,.004,.004],M.rubber)
    K.mark(b,[x,1.046,.101],.127,.068,id.toUpperCase(),'RF   200')
   })
   b.bake(0,()=>b.face([0,h+(deck[r]-h)*.5,.104],w,deck[r]-h,wallSkin[r]))
  }))
 }
}

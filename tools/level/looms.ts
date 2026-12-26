/** Rack looms. Four eleven-unit banks and one removable blank share a
 * rail datum with the compute chassis. Device placement and routing are
 * planned together so unpowered equipment never has a live data cord. */
import type {Model} from './geometry.ts'
import * as M from './material.ts'
import {Z} from './frame.ts'
import {powerStack} from './carriers.ts'
import {faceWidth,boltX} from './chassis/hardware.ts'
import {mount,reserve,housing} from './wiring/facets.ts'
import {socket,type Board} from './wiring/terminals.ts'
import {plug,saddle,terminate,outer,sections,type Lead} from './wiring/links.ts'
import {serviceLoop} from './wiring/route.ts'
import {vertical} from './wiring/trunk.ts'
import {bank,U,datum,plate,jacketFilm,flex,type Rand} from './wiring/stock.ts'
export {cords,cable} from './wiring/stock.ts'
export {link} from './wiring/links.ts'
export {vertical,rise} from './wiring/trunk.ts'

function bundle(b:Model,rnd:Rand,palette:number[],type:Board,t:number,ty:number,side:number,ports:Set<number>){
 const back=type==='rear',power=back&&side<0
 const lead:Lead=power?'IEC':type==='duplex'?'LC':'RJ'
 const n=power?2:back?2+Math.floor(2*rnd()):2+Math.floor(3*rnd())
 const lower=type==='network'&&rnd()<.5
 // The inner cord starts at the outside of the jack field and meets the
 // innermost aperture. Longer leads nest around it without braiding.
 const base=back?power?0:5:side<0?Math.floor(rnd()*(type==='duplex'?9-n:10-n)):23-Math.floor(rnd()*(10-n))
 const same=palette[Math.floor(palette.length*rnd())]
 const slack=(rnd()-.5)*.014
 const outlet=saddle(b,side,ty,n)
 for(let j=0;j<n;j++){
  const col=base-side*j
  const color=power?(j===0?5:4):type==='duplex'?(housing(col,t)?8:3):
   j===n-1&&rnd()<.22?palette[Math.floor(rnd()*palette.length)]:same
  if(ports.has(col))throw Error('Duplicate patch at column '+col)
  ports.add(col)
  const p=socket(type,t,col,lower)
  const start=plug(b,p,lead,color,housing(col,t),lower,j===0)
  terminate(b,start,outlet(j),lead,color,j,slack)
 }
}

function crosspatch(b:Model,type:Board,top:number,rnd:Rand,occupied:Set<number>[]){
 const lead=type==='duplex'?'LC':'RJ'
 const from=type==='duplex'?8:9,to=type==='duplex'?11:14
 const y1=top-U*2.5,y2=top-U*6.5
 const aType=housing(from,y1),fType=housing(to,y2)
 if(type==='duplex'&&aType!==fType)return
 const color=type==='duplex'&&aType?8:3
 occupied[2].add(from);occupied[6].add(to)
 const a=plug(b,socket(type,y1,from,true),lead,color,aType,true,true)
 const f=plug(b,socket(type,y2,to),lead,color,fType)
 // The return ring can turn a few degrees in a twisted hanging loop.
 // A flush lip closes the small wedges between the two cross sections.
 b.disc(f,Z,outer[lead],flex[color],sections[lead]*2)
 b.cable(serviceLoop(a,f,.218+.022*rnd(),.114+.038*rnd()),outer[lead],jacketFilm(color,outer[lead]),sections[lead])
}

function dress(b:Model,rnd:Rand,n:number,i:number,type:Board,palette:number[]){
 const top=datum+(i+1)*bank
 const ports=Array.from({length:11},()=>new Set<number>())
 // A rear service face has one matched pair of power leads and data ports.
 // On the passive optical shelves, each side can be patched independently.
 const rear=type==='rear',groups=3+Number((n+i)%3===1)
 const pairs=Array.from({length:groups},(_,j)=>Math.floor((j+.5)*11/groups+(rnd()-.5)*1.24))
 for(const side of [-1,1]){
  const count=rear?groups:2+(n+i+(side+1)/2)%2
  for(let g=0;g<count;g++){
   const t=top-(g+.5)*bank/count
   const row=rear?pairs[g]:Math.max(1,Math.min(9,Math.floor((top-t)/U+(rnd()-.5)*2.9)))
   const center=top-(row+.5)*U
   const ty=t+(rnd()<.47?-1:1)*.024+.009*(rnd()-.5)
   bundle(b,rnd,palette,type,center,ty,side,ports[row])
  }
 }
 if(!rear&&n%2===0&&i===2)crosspatch(b,type,top,rnd,ports)
 // Cassettes rest in removable pans. Some positions contain unpowered
 // spares, others are capped or carry a horizontal management channel.
 const finish=(n*7+i)%5
 for(let j=0;j<11;j++){
  const t=top-(j+.5)*U
  const loaded=ports[j].size>0
  const spare=rnd()<(rear?.46:type==='duplex'?.238:.315)
  const silver=finish===2||finish===4&&j<6
  if(loaded||spare)mount(b,t,type,(n+i*2+j)%6,ports[j],silver)
  else reserve(b,t,(n+i*5+j+Math.round(rnd()*3))%4)
 }
}

export function switches(b:Model,rnd:Rand,n:number,style:'switch'|'fiber'|'patch'){
 const glass=style==='fiber',patch=style==='patch'
 const palette=glass?[3,3,8,8,9,3,8,6,2]:patch?[1,1,0,6,4,4,6,0,0]:[1,0,2,4,2,2,6,0,0]
 for(const side of [-1,1]){
  // Dark power cords and the cooler network cables are dressed down
  // opposite sides of the rear equipment, including in the upright runs.
  const colors=patch&&side===-1?[5,4,5,5,4,5,4,4,5]:palette
  const order=colors.map((_,idx)=>colors[(idx+n+3+side)%colors.length])
  vertical(b,side,order,undefined,undefined,n*.79+side*.83)
 }
 for(let i=0;i<4;i++){
  const top=datum+(i+1)*bank
  if(i===0&&!patch&&n%3===0){powerStack(b,top-bank/2,bank);continue}
  const channel=glass?(i!==3||n%3===0):!patch&&i===1&&n%2===1
  const type:Board=channel?'duplex':patch?'rear':'network'
  dress(b,rnd,n,i,type,type==='network'&&glass?[1,2,0,0,6,5]:palette)
 }
 const y=datum+44.5*U
 b.box([0,y,.014],[faceWidth,U-.001,.02],plate,.001)
 b.face([0,y,.0241],.441,.0259,M.meshWire)
 for(const s of [-1,1]){
  b.box([boltX*s,y,.0256],[.009,.009,.0032],M.abs,0,31)
  b.face([boltX*s,y,.0273],.0068,.00145,M.darkSteel)
 }
}

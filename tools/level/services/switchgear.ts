/** Each cubicle is a separately serviceable breaker, instrumentation or line bay. */
import {seeded,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Z,bezier} from '../frame.ts'
import * as M from '../material.ts'
import * as I from '../instrument.ts'
import * as K from '../sitekit.ts'
import {gun,satin,navy,scarlet,oxide,boltBase,pair,ring,hinge,telltale} from './hardware.ts'
import {lineCard} from './contactors.ts'
import {cartridge} from './breakers.ts'
import {dial} from './standby.ts'

const enamel=M.surface('#a9b4b0',.48,.328,'servicemetal')
const paint=M.surface('#7d8681',.514,.171,'enamel')
const scribe=M.surface('#b4c1be',.512,.265,'serviceEnamel')
const phases=[M.surface('#963e2c',.386,.089,'lead'),M.surface('#326a74',.436,.1,'lead'),M.surface('#b4832c',.414,.09,'lead')]
const steel=M.surface('#70787b',.32,.762,'swirls')
const pilot=M.bright('#feba39',1.7,'server')

function isolator(b:Model,x:number,y:number,open:boolean){
 b.at([x,y,0],0,()=>{
  b.box([0,0,.016],[.228,.229,.034],M.abs,.005)
  b.box([0,0,.038],[.205,.207,.023],M.ochre,.008)
  b.cylinder([0,0,.044],[0,0,.071],.077,gun,20)
  b.cylinder([0,0,.069],[0,0,.084],.061,oxide,18)
  b.at([0,0,.107],0,()=>{
   b.box(O,[.042,.144,.056],scarlet,.008)
   b.box([0,.073,0],[.018,.019,.048],M.labelWhite,.003)
   for(let j=0;j<4;j++)b.box([0,-.019-j*.012,.028],[.036,.004,.007],oxide,.001)
  },0,open?1.57:0)
  b.face([0,.088,.05],.005,.014,M.abs)
  ring(b,[-.087,0,.051],.006,.0015,M.abs,12,4)
  K.rivets(b,[0,0,.05],.177,.177,.005)
 })
}
function breakers(b:Model,n:number){
 b.box([0,0,.008],[.842,1.096,.034],gun,.006)
 for(let j=0;j<5;j++)for(let i=0;i<3;i++)
  cartridge(b,[(i-1)*.268,(2-j)*.213,.025],i,j,(i+j+n)%5===0)
 for(const side of pair)b.box([side*.407,0,.031],[.017,1.072,.016],satin,.003)
}
function metering(b:Model,n:number){
 b.box([0,0,.008],[.816,1.132,.027],navy,.007)
 I.meter(b,[0,.241,.047],.613,n%2?4:9,1.06)
 for(const s of pair){
  dial(b,[.189*s,-.18,.034],.118,'volts',-.53+.031*s-.016*n)
  for(const i of [-1,0,1]){
   telltale(b,[.189*s+i*.067,-.409,.022],.016,i===0?M.pilot:i===s?M.seal:M.bright('#ffbe57',1.2,'blink'))
  }
 }
 K.rivets(b,[0,0,.023],.766,1.071)
}
function panel(b:Model,n:number,kind:number){
 const rnd=seeded(n*12971+kind*3)
 const m=n===6?M.service:n%3===0?scribe:n%5===0?paint:enamel
 b.box([0,1.211,-.472],[1.044,2.302,.91],navy,.008)
 b.box([0,.068,-.464],[1.052,.136,1.014],gun,.009)
 const heel=M.photograph('kickWear',n%2?'#bcc2bf':'#aeb3b5',.498,.543)
 const offset=.632+.047*(n%4),mirrored=n%3!==0
 b.face([0,.071,.0437],1.029,.109,M.portion(heel,mirrored?.992:.008,offset,mirrored?-.984:.984,.185))
 b.box([0,2.398,-.465],[1.048,.09,.956],steel,.007)
 for(const sign of pair){
  b.box([sign*.498,1.248,-.019],[.036,2.227,.063],gun,.004)
  boltBase(b,sign*.461,.137,.006,.015)
 }
 b.box([0,.386,-.004],[.947,.484,.049],m,.008)
 K.grille(b,[0,.38,.036],.746,.314,true)
 b.box([0,1.334,-.003],[.947,1.376,.052],m,.009)
 b.box([0,2.19,-.003],[.947,.305,.052],m,.007)
 b.box([0,2.194,.028],[.896,.234,.024],n%2===0?navy:gun,.005)
 b.box([-.294,2.195,.048],[.183,.143,.046],M.abs,.005)
 b.face([-.294,2.195,.072],.156,.119,M.vent)
 for(let j=0;j<6;j++)b.box([-.294,2.148+j*.019,.074],[.15,.007,.018],steel,.002)
 b.box([.092,2.201,.051],[.437,.084,.029],K.graphite,.004)
 b.face([.091,2.198,.066],.388,.053,M.vent)
 for(let k=0;k<10;k++)b.box([-.082+k*.038,2.198,.067],[.017,.046,.012],k<2+(n%3)?M.pilot:k<6+(n%4)?pilot:M.vent,.002)
 b.box([.371,2.202,.047],[.068,.111,.026],M.abs,.006)
 b.face([.371,2.203,.061],.037,.069,n%5===3?M.faultLED:M.pilot)
 for(const y of [.255,.532,.714,1.943,2.099,2.277])K.bolt(b,[.446,y,.025],.008,satin)
 for(const y of [.284,.904,1.64,2.192])hinge(b,[-.478,y,.024],.113,.009)
 b.at([0,1.375,.025],0,()=>{
  if(kind===0)breakers(b,n)
  if(kind===1)lineCard(b)
  if(kind===2)metering(b,n)
  if(kind===3){
   b.box([0,0,.017],[.833,1.139,.038],M.service,.005)
   b.face([0,0,.037],.828,1.119,M.photograph('gearDoor'))
   isolator(b,0,.094,n===5)
   K.grille(b,[0,.397,.053],.621,.141)
   K.grille(b,[0,-.372,.053],.621,.18)
   for(const side of pair){
    b.cylinder([side*.249,.08,.038],[side*.249,.08,.057],.035,gun,12)
    b.disc([side*.249,.08,.058],Z,.024,side===1?M.pilot:pilot,14)
   }
   K.rivets(b,[0,0,.038],.794,1.102)
  }
 })
 I.handle(b,[.442,1.237,.043],.245,.009)
 // The common ladder already has a full lower course of cables. Keep each
 // riser in its own lane to the underside of a five-port take-off box.
 for(const side of pair){
  const a=.281*side,dx=a+side*(rnd()-.5)*.015
  b.box([a,2.451,-.407],[.348,.032,.224],gun,.004)
  b.box([dx,3.258,-.243],[.227,.121,.383],navy,.009)
  b.box([dx,3.301,-.243],[.232,.014,.388],satin,.002)
  b.box([dx,3.197,-.243],[.193,.014,.345],M.patina,.002)
  for(const s of pair){
   b.box([dx,3.328,-.243+s*.175],[.159,.064,.027],gun,.003)
   for(const t of pair)b.cylinder([dx+t*.077,3.183,-.243+s*.147],[dx+t*.077,3.191,-.243+s*.147],.007,gun,6)
  }
  for(let i=0;i<5;i++){
   const v=i-2,x=a+v*.06,z=-.404+.024*v
   const u=dx+.023*v,w=-.243+.059*v
   b.cylinder([x,2.454,z],[x,2.52,z],.029,satin,6)
   b.cylinder([x,2.52,z],[x,2.529,z],.026,M.rubber,16)
   b.cylinder([x,2.529,z],[x,2.548,z],.0235,phases[i%3],12,false)
   b.cylinder([u,3.149,w],[u,3.192,w],.028,gun,6)
   b.cylinder([u,3.142,w],[u,3.154,w],.024,phases[i%3],12)
   const bend=.148+rnd()*.025
   const points=bezier([x,2.544,z],[x,2.854+bend,z],[u,3.08-bend,w],[u,3.147,w],12)
   b.cable(points,.021,i===2?phases[n%3]:M.conduit,10)
  }
 }
}
export function switchgear(b:Model,p:Vec,yaw:number,types:number[],prefix:string){
 const width=types.length*1.054
 b.part('Plant / '+prefix+' line',()=>b.at(p,yaw,()=>{
  b.solid([0,1.212,-.398],[width,2.424,1.059])
  for(let i=0;i<types.length;i++)b.at([(i-(types.length-1)/2)*1.054,0,0],0,()=>panel(b,i,types[i]))
  for(const side of pair){
   b.at([side*(width*.5-.001),1.228,-.471],side*Math.PI/2,()=>{
    b.box(O,[.907,2.236,.024],enamel,.006)
    b.face([0,0,.013],.887,2.216,M.photograph('steelDoor'))
    K.grille(b,[0,-.71,.028],.667,.44)
    K.grille(b,[0,.718,.028],.667,.327)
    K.rivets(b,[0,0,.013],.843,2.163)
   })
  }
  b.top([0,.003,.707],width+.113,1.105,M.walkmat)
  for(const sign of pair)b.top([0,.004,.707+sign*.535],width+.115,.039,K.line)
 }))
}

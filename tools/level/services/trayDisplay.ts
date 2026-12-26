/** The scanner retained one image as its belt stopped. The preview uses
 * the same tray orientation and article centres as the physical load. */
import type {Model} from '../geometry.ts'
import {Z,O,TAU} from '../frame.ts'
import * as M from '../material.ts'
import {form} from './formed.ts'
import {pair} from './hardware.ts'
import {domeScrew} from '../wayplates.ts'

const panel=M.surface('#28333a',.386,.13,'abs')
const lcd=(m:M.Paint,emit=1.18):M.Paint=>({...m,rough:.531,metal:.028,emit,circuit:'read'})
const tone=(c:string)=>lcd(M.surface(c,.511,.032,'screen',2.21))
const belt=tone('#24383e'),dense=tone('#153242'),lining=tone('#68858e')
const cell=tone('#37626e'),fibre=tone('#64817f'),copper=tone('#ac8868')
const copperFilm=lcd(M.photograph('hubCuTrace','#79c4dd'),1.56)
const board=lcd(M.photograph('repairMask','#6ca7d1'),1.52)
const shine=lcd(M.tint(M.spun,'#a2c1c4'),1.24)
const daylight=tone('#adc6c5')

function image(b:Model){
 // Keep the display layers within the thickness of its front polarizer.
 function rect(x:number,y:number,layer:number,w:number,h:number,m:M.Paint){
  b.face([x,y,layer*.00036],w,h,m)
 }
 function rounded(x:number,y:number,layer:number,w:number,h:number,r:number,m:M.Paint){
  b.at([x,y,layer*.00036-.00014],0,()=>form(b,O,[w,.00028,h],m,r,.000077,
   {steps:4,facets:1,omitBottom:true}),Math.PI*.5)
 }
 function wheel(x:number,y:number,layer:number,r:number,m:M.Paint){
  b.disc([x,y,layer*.00036],Z,r,m,32)
 }
 rect(0,0,0,.454,.2554,belt)
 for(const sign of pair){
  rect(sign*.199,0,1,.0017,.249,fibre)
  rect(sign*.188,0,1,.005,.249,cell)
  for(let i=-5;i<=5;i++)rect(sign*.209,.021*i,1,.008,.001,lining)
 }
 const scale=.561
 rounded(0,0,1,.574*scale,.416*scale,.0385,daylight)
 rounded(0,0,2,.549*scale,.39*scale,.0318,lining)
 rounded(0,0,3,.487*scale,.333*scale,.0185,daylight)
 // A shallow double wall, key matrix, cooling fan and pouch cells.
 b.at([.028*scale,.044*scale,0],0,()=>{
  rounded(0,0,4,.32*scale,.209*scale,.0078,dense)
  rounded(0,0,5,.309*scale,.197*scale,.0052,lining)
  rect(-.019,.018,6,.122,.057,board)
  rect(.061,-.002,6,.041,.088,copperFilm)
  for(let i=-1;i<=1;i++){
   const x=-.021+i*.038
   rect(x,-.031,6,.0364,.033,dense)
   rect(x,-.031,7,.0334,.03,cell)
   rect(x,-.016,8,.017,.0011,copper)
  }
  for(let i=0;i<9;i++)rect(.006+i*.003,-.001,7,.0014,.013,lining)
  wheel(-.057,.023,7,.02,dense)
  wheel(-.057,.023,8,.0158,cell)
  wheel(-.057,.023,9,.0056,shine)
  for(let i=0;i<11;i++)b.at([-.057,.023,0],0,()=>rect(0,.01,9,.0019,.008,lining),0,i*TAU/11)
  for(const t of pair){
   rect(t*.0695,.05,7,.021,.0038,dense)
   for(const side of pair)wheel(t*.079,side*.047,8,.0017,shine)
  }
 })
 // Wallet cards and wristwatch at the corresponding positions in the tray.
 b.at([.136*scale,-.115*scale,0],0,()=>{
  rounded(0,0,4,.11*scale,.071*scale,.004,copper)
  rect(.004,.001,5,.052,.033,fibre)
  rect(-.003,.002,6,.049,.029,copper)
  rect(-.019,.006,7,.006,.008,lining)
 },0,-.053)
 b.at([-.19*scale,-.011*scale,0],0,()=>{
  rect(0,0,4,.012,.103,lining)
  for(const s of pair){
   rect(s*.0043,.001,5,.0014,.098,cell)
   rect(0,s*.017,5,.014,.004,cell)
  }
  for(let k=0;k<6;k++)wheel(0,-.021-k*.0046,5,.00085,dense)
  rect(0,.046,5,.016,.009,dense)
  rect(0,.046,6,.012,.006,daylight)
  wheel(0,0,5,.013,dense)
  wheel(0,0,6,.0104,cell)
  wheel(.002,.001,7,.0055,shine)
  wheel(.002,.001,8,.0038,dense)
 })
}

export function trayDisplay(b:Model){
 b.at([-.188,0,.147],0,()=>{
  b.at([0,0,-.011],0,()=>form(b,O,[.503,.036,.306],panel,.021,.009),Math.PI/2)
  b.at([0,0,.004],0,()=>form(b,O,[.471,.008,.273],M.rubber,.008,.002),Math.PI/2)
  b.at([0,0,.0086],0,()=>image(b))
  b.face([0,0,.0123],.458,.26,{...M.clear,rough:.178})
  for(const s of pair)for(const t of pair)domeScrew(b,[s*.237,t*.138,.0072],.0031,s*.19+t*.78)
 })
}

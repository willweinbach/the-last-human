/** Cable tray drops stop short of the east window. Pipes and ducts turn into the slab. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {pipe,vent,tray} from '../overhead.ts'
import {pair,satin,gun,scarlet,stud} from './hardware.ts'

const quarter=Math.PI*.5
const west=3.107
const zinc=M.surface('#c0beba',.462,.482,'zinc')
const blue=M.surface('#2d4b67',.527,.086,'lead')
const black=M.surface('#323434',.541,.061,'lead')

function cableDrop(b:Model,z:number,y:number,width:number,control=false){
 const end=control?20.372:20.581,turn=end-.354
 const height=control?2.367:2.425
 tray(b,[(turn+west)*.5,y,z],turn-west,width,quarter,2)
 for(const sign of pair){
  const side=z+sign*width*.5
  const rim:Vec[]=[[turn,y+.065,side],[end+.064,y+.065,side],[end+.064,height-.014,side]]
  b.tube(rim,.039,zinc,6,.419)
  b.tube([[turn,y,side],[end,y,side],[end,height-.014,side]],.016,M.aluminum,6,.351)
  b.tube([[turn,y+.122,side],[end+.122,y+.122,side],[end+.122,height-.014,side]],.016,M.aluminum,6,.471)
  b.box([end+.062,(height+y-.312)*.5,side],[.14,y-.312-height,.012],zinc,.002)
  b.box([turn-.033,y+.052,side],[.068,.126,.029],satin,.002)
 }
 for(const v of [height+.05,height+.296,y-.317]){
  b.box([end-.009,v,z],[.021,.042,width],satin,.002)
  for(const s of pair)b.at([end+.046,v,z+s*width*.5],s>0?0:Math.PI,()=>stud(b,[0,0,.009],.008))
 }
 const n=Math.floor(width/.035)
 for(let i=0;i<n;i++){
  const x=end+.028+.005*Math.sin(i*1.55)
  const line=z+(i-(n-1)*.5)*.033
  const h=y+.028+.005*Math.cos(i*1.461)
  b.cable([[turn-.033,h,line],[x,h,line],[x,height-.019,line]],.0163,i%3?black:blue,7,.38)
  b.cylinder([x,height-.001,line],[x,height+.033,line],.0163,i%3?M.conduit:M.rubber,7,false)
 }
 if(control){
  b.box([end+.034,2.341,z],[.209,.051,width+.034],gun,.006)
 }else{
  b.box([end-.015,2.277,z],[.413,.296,width+.061],gun,.013)
  b.at([end-.225,2.277,z],-quarter,()=>{
   b.box([0,0,.003],[width+.04,.278,.03],M.service,.008)
   K.rivets(b,[0,0,.019],width,.227)
   b.box([0,0,.018],[width-.113,.117,.014],M.meshWire,.003)
   for(const t of pair)b.box([0,.041*t,.027],[width-.096,.011,.019],satin,.001)
  })
  // The lower drop and its two saddles stand clear of the window.
  b.solid([end+.088,1.082,z],[.386,2.144,.07])
  // Top and lower anchors straddle the wall, below the sill.
  b.box([end+.227,2.249,z],[.159,.201,.402],zinc,.006)
  for(let i=-1;i<=1;i++){
   const x=end+.057*i
   b.cylinder([x,.012,z],[x,2.152,z],.024,black,10)
   for(const y of [0,2.073])b.cylinder([x,y,z],[x,y+.067,z],.032,satin,8)
  }
  for(const y of [.412,1.367]){
   b.box([end+.176,y,z],[.208,.048,.037],satin,.004)
   b.box([end,y,z],[.208,.044,.069],zinc,.004)
  }
 }
}

export function pipeReturn(b:Model,z:number,y:number,r:number,m:M.Paint,clad=true){
 const end=20.235,corner=end-r*3.72
 pipe(b,[(west+corner)*.5,y,z],r,corner-west,m,quarter,clad)
 b.tube([[corner-.006,y,z],[end,y,z],[end,4.852,z]],r,m,16,r*3.72)
 b.cylinder([corner-.041,y,z],[corner+.033,y,z],r+.011,M.patina,16)
 b.cylinder([end,4.582,z],[end,4.642,z],r+.012,satin,16)
 b.cylinder([end,4.765,z],[end,4.818,z],r+.019,gun,16)
 b.box([end,4.817,z],[r*2.96,.062,r*2.96],zinc,.005)
}
function ductReturn(b:Model,z:number,y:number,w:number,h:number){
 const end=20.132,corner=end-h/2
 vent(b,[(west+corner)*.5,y,z],corner-west,w,h,quarter)
 const height=4.85-y+h*.5
 b.box([end,4.85-height*.5,z],[h,height,w],M.zinc,.012)
 b.box([end,4.768,z],[h+.057,.046,w+.058],M.patina,.004)
 for(const sign of pair)b.at([end,y+.156,sign*w*.5+z],sign>0?0:Math.PI,()=>{
  b.box([0,0,.006],[.03,.718,.028],satin,.003)
  for(const off of pair)K.bolt(b,[0,off*.291,.021],.008)
 })
}

export function distribution(b:Model){
 b.part('Plant / cable drops',()=>{
  cableDrop(b,.894,3.371,.564)
  cableDrop(b,4.071,3.371,.58)
  cableDrop(b,6.6,3.615,.43,true)
 })
 b.part('Plant / duct returns',()=>{
  for(const s of pair)pipeReturn(b,6.6+s*.393,3.445,.045,M.aluminum,false)
  for(const z of [1.527,4.772,8.441,11.98])pipeReturn(b,z,3.76,.065,z===1.527||z===11.98?scarlet:M.zinc)
  ductReturn(b,2.926,4.271,.937,.458)
  ductReturn(b,10.823,4.265,.789,.446)
 })
}

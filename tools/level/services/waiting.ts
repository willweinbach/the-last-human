/** Intake waiting bays. Hardware is centered on the steel seat beam rather than on each cushion. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {O,Y,TAU,bezier} from '../frame.ts'
import * as M from '../material.ts'
import {pair,satin,gun,stud} from './hardware.ts'
import {ink,walnut,stone,pewter,bronze,black} from './affidavit.ts'
import {pen,loosePacket} from './personal.ts'
import {form} from './formed.ts'
import {seat,back} from './seating.ts'
import {suitcase} from './baggage.ts'
import {domeScrew} from '../wayplates.ts'

const hide=M.surface('#253538',.54,.053,'hide')
const spruce=M.tint(M.coat,'#294c4b')
const dark=M.surface('#232527',.39,.18,'toughCase')
const graphite=M.surface('#444340',.454,.677,'swirls')

function seatPad(b:Model,i:number){
 form(b,[0,.403,0],[.542,.051,.529],pewter,.074,.016,{steps:6})
 b.at([0,0,.018],0,()=>seat(b,i,true))
 for(const s of pair){
  b.tube([[.162*s,.352,.128],[.184*s,.384,-.197],[.207*s,.518,-.256],[.211*s,.723,-.298]],.018,gun,10,.095)
  stud(b,[s*.162,.357,.131],.011)
 }
 b.at([0,.711,-.267],0,()=>{
  back(b,true)
  for(const s of pair)b.at([.205*s,-.11,-.079],Math.PI,()=>domeScrew(b,O,.009,s*.43))
 },-.199)
}
function seatRow(b:Model,p:Vec,yaw:number,N:number){
 const width=N*.631
 b.at(p,yaw,()=>{
  b.solid([0,.489,-.04],[width+.091,.978,.74],'chair')
  b.box([0,.328,-.045],[width+.043,.089,.129],graphite,.009)
  b.box([0,.304,-.045],[width+.031,.027,.138],satin,.003)
  for(const s of pair){
   const x=s*(width*.5-.328)
   b.box([x,.267,-.041],[.112,.068,.198],gun,.008)
   for(const dir of pair){
    b.tube([[x,.268,-.045],[x,.192,-.04],[x,.049,.224*dir-.036],[x,.038,.289*dir-.036]],.036,pewter,12,.041)
    b.cylinder([x,.01,.261*dir-.036],[x,.046,.261*dir-.036],.048,M.rubber,12)
    b.cylinder([x,0,.261*dir-.036],[x,.012,.261*dir-.036],.052,black,12)
    b.cylinder([x,.068,.216*dir-.036],[x,.084,.216*dir-.036],.017,satin,6)
   }
   b.box([s*(width*.5+.026),.329,-.045],[.02,.09,.131],M.rubber,.005)
  }
  for(let i=0;i<N;i++){
   const x=.631*(i+.5-N*.5)
   b.at([x,0,0],0,()=>seatPad(b,i))
  }
  for(let j=0;j<=N;j++){
   const x=.631*(j-N*.5)
   const rising=bezier([x,.342,-.066],[x,.481,-.066],[x,.495,-.15],[x,.587,-.15],9)
   const elbow=bezier([x,.587,-.15],[x,.644,-.15],[x,.657,-.116],[x,.658,-.057],8)
   b.tube([...rising,...elbow.slice(1),[x,.658,.161]],.022,pewter,12)
   b.tube([[x,.428,-.061],[x,.526,.119],[x,.653,.15]],.019,pewter,10,.043)
   form(b,[x,.668,.003],[.067,.037,.377],hide,.032,.012)
   form(b,[x,.683,.003],[.064,.033,.364],M.keycap,.031,.014)
   stud(b,[x,.326,.027],.012)
  }
 })
}

function umbrella(b:Model,p:Vec,yaw:number,a:number,m:M.Paint){
 b.at(p,yaw,()=>{
  b.cylinder(O,[0,.823,0],.005,pewter,10)
  b.cylinder(O,[0,.073,0],.008,dark,12)
  b.lathe([0,.055,0],[0,.699,0],[[0,.009],[.161,.019],[.513,.033],[.789,.051],[.913,.059],[1,.028]],m,19)
  for(let j=0;j<9;j++)b.at(O,j*TAU/9,()=>{
   b.tube([[0,.095,.013],[.009,.347,.03],[.007,.619,.059],[0,.695,.027]],.0039,m,6,.02)
   b.sphere([.009,.617,.061],[.003,.008,.004],satin,8,4)
  })
  b.cylinder([0,.377,0],[0,.409,0],.038,M.lanyard,16,false)
  b.cylinder([0,.693,0],[0,.725,0],.021,pewter,14)
  const h:Vec[]=[[0,.723,0],[0,.8,0]]
  for(let j=0;j<=16;j++)h.push([.048-.048*Math.cos(j*TAU/32),.851+.048*Math.sin(j*TAU/32),0])
  h.push([.096,.813,0])
  b.tube(h,.014,walnut,10,0,true)
  b.cylinder([0,.72,0],[0,.737,0],.016,bronze,14)
 },a)
}
function stand(b:Model,p:Vec){
 b.at(p,0,()=>{
  b.solid([0,.454,0],[.541,.908,.432])
  b.box([0,.021,0],[.468,.042,.346],dark,.009)
  b.box([0,.044,0],[.437,.011,.313],M.rubber,.005)
  b.top([0,.05,0],.408,.282,M.lens)
  for(const s of pair){
   b.tube([[s*.214,.031,-.144],[s*.214,.548,-.144],[s*.214,.548,.144],[s*.214,.031,.144]],.011,ink,9,.039)
   for(const y of [.174,.537])b.cylinder([-.21,y,.144*s],[.21,y,.144*s],.012,pewter,9)
  }
  for(const x of [-.078,.078])b.cylinder([x,.537,-.144],[x,.537,.144],.011,ink,10)
  umbrella(b,[-.154,.051,.013],.347,-.176,M.coat)
  umbrella(b,[.016,.051,-.019],-.813,.161,spruce)
  umbrella(b,[.139,.051,.048],2.445,.152,M.tint(M.coat,'#42353a'))
 })
}
function table(b:Model,p:Vec){
 b.at(p,.064,()=>{
  b.solid([0,.227,0],[.682,.454,.682])
  b.cylinder(O,[0,.011,0],.294,M.rubber,36)
  b.cylinder([0,.009,0],[0,.035,0],.309,gun,36)
  b.cylinder([0,.032,0],[0,.058,0],.151,bronze,22)
  b.cylinder([0,.054,0],[0,.418,0],.057,ink,20)
  b.cylinder([0,.394,0],[0,.428,0],.194,pewter,24)
  b.cylinder([0,.419,0],[0,.468,0],.352,walnut,48)
  b.cylinder([0,.468,0],[0,.476,0],.346,bronze,48,false)
  const stoneTop=.4764
  b.disc([0,stoneTop,0],Y,.344,stone,48)
  pen(b,[-.043,stoneTop,.036],.876)
  loosePacket(b,[-.126,stoneTop,-.049],-.403)
 })
}

export function waiting(b:Model){
 b.part('Intake / waiting',()=>{
  seatRow(b,[-6.254,0,20.923],Math.PI,4)
  seatRow(b,[-10.397,0,17.877],Math.PI/2,3)
  suitcase(b,[-7.91,0,20.511],Math.PI-.33)
  stand(b,[-10.492,0,20.292])
  table(b,[-8.748,0,19.781])
 })
}

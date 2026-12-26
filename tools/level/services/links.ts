/** Protected shutdown branches. Each common rail feeds seven independent,
 * ceramic-bodied bolt-down links. The dead front stands on four captive posts. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,satin,brass,gun,oxide,navy,stud,mountingSheet} from './hardware.ts'

const ceramic=M.surface('#e0dbd3',.279,.015,'pearlCeramic')
const phenolic=M.surface('#792d28',.377,.051,'enamel')
const phases=[M.surface('#733127',.473,.035,'lead'),M.surface('#313e60',.471,.045,'lead'),M.conduit]
const samples=[73,123,173,223,273,323,373]

function link(b:Model,side:number,row:number){
 const y=(3-row)*.055
 b.at([side*.135,y,0],0,()=>{
  const u=side>0?320.5:184.5,v=samples[row]
  b.box([0,0,.0132],[.102,.042,.0255],navy,.0035)
  for(const k of pair){
   // Bare ends of the fuse seat on separate copper pads.
   b.box([side*(k===1?.047:-.053),0,.029],[k===1?.063:.056,.025,.006],M.copper,.0013)
   b.box([k*.022,0,.0335],[.026,.017,.003],satin,.0008)
   b.box([k*.014,0,.043],[.004,.024,.024],satin,.001)
   stud(b,[k*.027,0,.035],.0062)
  }
  b.box([0,0,.043],[.024,.029,.029],ceramic,.0025)
  // Keep only the ceramic face of each individual survey sample. All tags,
  // brackets and fasteners are outside these fourteen rectangles.
  b.face([0,0,.05766],.021,.025,M.portion(M.busbar,(u-14.5)/520,(v-9.7)/520,29/520,19.4/520))
  b.box([side*.064,0,.0132],[.028,.035,.0255],phenolic,.003)
  b.box([side*.069,0,.034],[.032,.021,.004],satin,.001)
  stud(b,[side*.064,0,.036],.0073,brass)
  b.cylinder([side*.077,0,.037],[side*.092,0,.037],.0083,satin,12)
  b.cylinder([side*.091,0,.037],[side*.1,0,.037],.0086,M.rubber,12)
  const points=bezier([side*.099,0,.037],[side*.113,0,.037],[side*.115,-.004,.024],[side*.132,-.004,.024],7)
  b.cable(points,.0061,phases[(row+(side>0?0:1))%3],9)
 })
}

export function linkWindow(b:Model){
 b.box([0,.529,-.0495],[.692,.533,.052],oxide,.009)
 b.at([0,.529,-.0235],0,()=>{
  mountingSheet(b,[0,0,.0004],.632,.499)
  // The outer wireways collect the outgoing cables at different heights.
  for(const side of pair){
   const x=side*.067
   b.box([side*.285,0,.024],[.038,.411,.047],gun,.003)
   b.box([side*.285,0,.049],[.043,.414,.009],navy,.0018)
   for(const h of [-.158,0,.158])b.box([side*.285,h,.054],[.044,.011,.003],satin,.001)
   for(const k of pair){
    const y=k*.211
    b.cylinder([x,y,.0003],[x,y,.021],.023,phenolic,20)
    b.cylinder([x,y,.006],[x,y,.013],.025,phenolic,20)
    stud(b,[x,y,.026],.009,brass)
    const u=.294*side,v=.23*k
    b.cylinder([u,v,0],[u,v,.071],.011,satin,20)
    b.cylinder([u,v,.071],[u,v,.073],.013,M.rubber,20)
    domeScrew(b,[u,v,.079],.0072,1.31*k+.313*side)
   }
   b.box([x,0,.0235],[.032,.451,.005],M.copper,.001)
   for(let i=0;i<7;i++){
    link(b,side,i)
    stud(b,[x,(3-i)*.055,.032],.0068)
   }
   // Feed into each bus from the top raceway through a compression lug.
   b.cylinder([x,.229,.025],[x,.254,.025],.0105,phases[side>0?1:0],14)
   b.cylinder([x,.218,.025],[x,.237,.025],.0116,satin,14)
   b.box([0,side*.256,.029],[.551,.012,.058],gun,.002)
  }
  b.box([0,0,.076],[.627,.496,.006],M.clear,.0017)
 })
}

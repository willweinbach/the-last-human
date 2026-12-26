import {SCREEN_W,SCREEN_H,drawScreenBank} from '../../shared/readout.ts'
import {stationNames} from '../../shared/site.ts'
import type {Story} from '../../shared/story/protocol.ts'

// The uplink console has two separate glass faces. Its 249 mm voting panel
// and 157 mm clock share one high resolution upload, in proportion to height.
// An eighth of every supported detail height is an integer, including at 3x.
const single={companion:-1,split:1}
const uplink={companion:13,split:5/8}
const ballot=stationNames.indexOf('vote')
export function detailLayout(slot:number){
 return slot===ballot?uplink:single
}

export function drawDetail(ctx:CanvasRenderingContext2D,s:Story,time:number,scale:number,tapeTime:number|undefined,slot:number){
 const {companion,split}=detailLayout(slot)
 const w=SCREEN_W*scale,h=SCREEN_H*scale
 const strip=(index:number,top:number,size:number)=>{
  ctx.setTransform(1,0,0,size,-(index%4)*w,(top-(index>>2)*size)*h)
  drawScreenBank(ctx,s,time,0,scale,tapeTime,index)
 }
 strip(slot,0,split)
 if(companion>=0)strip(companion,split,1-split)
}

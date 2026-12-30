import {SCREEN_W,SCREEN_H,drawScreenBank} from '../../shared/readout.ts'
import {stationNames} from '../../shared/site.ts'
import type {Story} from '../../shared/story/protocol.ts'

// The uplink console has two separate glass faces. Its 249 mm voting panel
// and 157 mm clock share one high resolution upload, in proportion to height.
// An eighth of every supported detail height is an integer, including at 3x.
const single={companion:-1,split:1}
const uplink={companion:13,split:5/8}
const ballot=stationNames.indexOf('vote')
const player=stationNames.indexOf('call')
// The countdown sits below the y=304 divider, with its first glyph at x=525.
const footerX=512,footerY=306
export function detailLayout(slot:number){
 return slot===ballot?uplink:single
}
export function clockRegion(slot:number,scale:number){
 // At the vote console the clock also occupies the whole companion strip.
 const {split}=detailLayout(slot)
 return {x:split===1?footerX*scale:0,y:Math.floor(footerY*scale*split)}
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

// Between control changes, only the shared clock and the tape head move.
// Render each once into a one-screen scratch surface. The same footer is
// stamped on every console, except for the dedicated seven-segment clock.
export function updateInstruments(ctx:CanvasRenderingContext2D,s:Story,time:number,tapeTime:number|undefined,
 tick:boolean,playback:boolean,put:(x:number,y:number,pixels:ImageData)=>void,scale=1){
 const w=SCREEN_W*scale,h=SCREEN_H*scale,clock=uplink.companion
 const draw=(index:number,x=0,y=0)=>{
  ctx.setTransform(1,0,0,1,-(index%4)*w,-(index>>2)*h)
  drawScreenBank(ctx,s,time,0,scale,tapeTime,index)
  return ctx.getImageData(x,y,w-x,h-y)
 }
 if(tick){
  const footer=draw(15,footerX*scale,footerY*scale)
  for(let i=0;i<16;i++)if(i!==clock&&!(playback&&i===player))
   put((i%4)*w+footerX*scale,(i>>2)*h+footerY*scale,footer)
  put((clock%4)*w,(clock>>2)*h,draw(clock))
 }
 if(playback)put((player%4)*w,(player>>2)*h,draw(player))
}

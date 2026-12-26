import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {writeFileSync,mkdirSync} from 'node:fs'
import {drawScreenBank,SCREEN_W,SCREEN_H} from '../../shared/readout.ts'
import {newIncident} from '../../shared/story/core.ts'
const m=newIncident(4107)
const dir='.local/site'
mkdirSync(dir,{recursive:true})
for(const font of ['ibm-plex-mono','chakra-petch','barlow-condensed','anton'])GlobalFonts.registerFromPath('Cinema/work/'+font+'.ttf',font)
for(let b=0;b<2;b++){
 const canvas=createCanvas(SCREEN_W*4,SCREEN_H*4)
 drawScreenBank(canvas.getContext('2d') as unknown as CanvasRenderingContext2D,m,0,b,1,undefined,-1,'briefing')
 writeFileSync(dir+'/displays-'+b+'.png',canvas.toBuffer('image/png'))
}

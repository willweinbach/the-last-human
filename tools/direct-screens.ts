/** Film the functional instruments at native panel resolution. The screen shown in the
 * opening and the one in your hand in play use the same code, with only the facts common
 * to every case in the film. The game clock starts only after control passes to the player. */
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {readFileSync,mkdirSync,linkSync,unlinkSync,existsSync,writeFileSync,renameSync} from 'node:fs'
import {stationNames,type StationID} from '../shared/site.ts'
import {drawScreenBank,SCREEN_W,SCREEN_H} from '../shared/readout.ts'
import {newIncident} from '../shared/story/core.ts'

const master=JSON.parse(readFileSync('Cinema/edit.json','utf8'))
const out='Cinema/work/panels'
mkdirSync(out,{recursive:true})
for(const font of ['ibm-plex-mono','chakra-petch','barlow-condensed','anton']){
 const key=GlobalFonts.registerFromPath('Cinema/work/'+font+'.ttf',font)
 if(!key)throw Error('Missing stage font '+font)
}
const events:Record<string,{station:StationID|number,rate?:number}> = {
 rewind:{station:'call',rate:12},failed:{station:'routes'},buried:{station:'order'},
 dispatch:{station:'launch'},nightshift:{station:'launch'},record:{station:'recorder'},
 echo:{station:'echo'},copy:{station:'cradle'},clock:{station:13},
 carry:{station:'tape'},withdraw:{station:'vote',rate:24},breaker:{station:'kill',rate:24}
}
const selected=process.argv.slice(2)
for(const shot of master.shots){
 if(!(shot.name in events)||selected.length&&!selected.includes(shot.name))continue
 const {station,rate}=events[shot.name]
 const slot=typeof station==='number'?station:stationNames.indexOf(station)
 if(slot<0||slot>=16)throw Error('No station for '+shot.name)
 const dir=out+'/'+shot.name,scale=6,x=slot%4,y=slot>>2
 mkdirSync(dir,{recursive:true})
 const frames=rate?shot.end-shot.start:1
 const cache=new Map<string,string>()
 const canvas=createCanvas(SCREEN_W*scale,SCREEN_H*scale)
 const c=canvas.getContext('2d')
 c.translate(-x*canvas.width,-y*canvas.height)
 for(let i=0;i<frames;i++){
  const f=i+1,dst=dir+'/'+String(f).padStart(4,'0')+'.png'
  const m=newIncident(4107)
  const time=rate?Math.floor(i*rate/master.rate)/rate:0
  // A demonstration in the operator's briefing, independent of the live simulation.
  if(shot.name==='withdraw'){
   if(f>=shot.breaks[0])m.people.ada.stance='withdraw'
   if(f>=shot.breaks[1])m.people.atlas.stance='withdraw'
  }
  if(shot.name==='breaker'&&f>=shot.release)m.safety=true
  const tapeTime=shot.name==='rewind'?time+.28:undefined
  const key=JSON.stringify([m.people.ada.stance,m.people.atlas.stance,m.safety,tapeTime])
  const cached=cache.get(key)
  if(cached){
   if(existsSync(dst))unlinkSync(dst)
   linkSync(cached,dst)
  }else{
   drawScreenBank(c as unknown as CanvasRenderingContext2D,m,time,0,scale,tapeTime,slot,'briefing')
   writeFileSync(dst+'.tmp',canvas.toBuffer('image/png'))
   renameSync(dst+'.tmp',dst)
   cache.set(key,dst)
  }
 }
 writeFileSync(dir+'/screen.json',JSON.stringify({slot,frames,width:canvas.width,height:canvas.height})+'\n')
 console.log(shot.name,slot,frames,'frames',cache.size,'distinct readouts')
}

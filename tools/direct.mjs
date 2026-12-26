/** Block the full cinematic camera path in the interactive set. Frames
 * listed in edit.json use zero-based start, exclusive end, at 24 fps.
 * Direct the scout's output to the protected DCI frame, preserving every
 * optical centre and lens across the browser and Cycles cameras. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
const config=JSON.parse(readFileSync('Cinema/edit.json'))
const {rate,shots,width,height}=config
for(let i=0;i<shots.length;i++) {
 const s=shots[i]
 if(s.start!==(shots[i-1]?.end??0)||s.end<=s.start||!Number.isSafeInteger(s.end))throw Error('Gap or overlap '+s.name)
 if(s.room&&(s.lens<24||s.lens>85||s.from.length!==6||s.to.length!==6))throw Error('Camera incomplete '+s.name)
}
if(shots.at(-1).end!==rate*90)throw Error('Reel duration changed')
const env=process.env,folder=env.DIR||'.local/film/blocking'
env.DIR=folder
env.WIDTH=env.WIDTH||'1280';env.HEIGHT=String(Math.round(Number(env.WIDTH)*height/width))
env.PLAYWRIGHT_BROWSERS_PATH=env.PLAYWRIGHT_BROWSERS_PATH||process.cwd()+'/.local/playwright'
env.Q=env.Q||'high';env.ORIGIN=env.ORIGIN||'http://127.0.0.1:4491'
const stages=process.argv.slice(2)
const frames=[],index={}
for(const s of shots)if(s.room&&(!stages.length||stages.includes(s.name))){
 for(const t of (env.STOPS||'0,.5,1').split(',').map(Number)){
  const f=frames.length+1,k='custom'+f
  const u=.64*t+.36*t*t*(3-2*t)
  const cam=s.from.map((v,i)=>v+(s.to[i]-v)*u)
  const lens=360/Math.PI*Math.atan(18*height/width/s.lens)
  env['CAM'+f]=[...cam,lens].join(',')
  frames.push(k)
  index[k]={name:s.name,t,world:cam,lens:s.lens}
 }
}
mkdirSync(folder,{recursive:true})
writeFileSync(folder+'/camera.json',JSON.stringify(index,null,2))
if(env.OPTICS_ONLY)process.exit()
const p=spawn(process.execPath,['tools/scout.mjs',...frames],{stdio:'inherit',env})
for(const s of ['SIGTERM','SIGINT'])process.once(s,()=>p.kill(s))
p.on('close',code=>process.exit(code??1))

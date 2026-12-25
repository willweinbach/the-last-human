import {readFileSync} from 'node:fs'
import {stationNames,approach,stations,spawn,gates,gateNames,rooms} from '../shared/site.ts'
import {Walking} from '../shared/walk.ts'
import {Wayfinding,pathLength} from '../shared/paths.ts'
import {newIncident} from '../shared/story/core.ts'
import type {LevelIndex} from '../shared/level.ts'
const index:LevelIndex=JSON.parse(readFileSync('.local/site/site.json','utf8'))
const w=new Walking(index.solids)
console.time('nav')
const field=new Wayfinding(w)
console.timeEnd('nav')
let fail=0
const locks=newIncident(41).gates
for(const id of stationNames){
 const approachPoint=approach(id)
 const facing=stations[id].yaw
 const path=field.to(id,locks,[spawn.x,spawn.z])
 const free=w.clear(...approachPoint),at=w.pose()
 w.set(...approachPoint,-facing,-.26)
 const nearest=w.nearStation()
 const label=free&&nearest===id&&path.length?'OK':'FAULT'
 if(label!=='OK')fail++
 console.log(label,id,Math.round(pathLength(path)*10)/10+'m',path.length,nearest??'—',free?'clear':'occupied')
}
if(fail)process.exitCode=1

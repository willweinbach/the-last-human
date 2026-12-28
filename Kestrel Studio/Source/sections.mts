/** Read the placement names from the site construction modules. Do not write into the game export. */
import {readFileSync,writeFileSync} from 'node:fs'
import {humans} from '../../tools/level/humans/index.ts'
import {services} from '../../tools/level/services/index.ts'
import {vaults} from '../../tools/level/vaults/index.ts'
import {backbone} from '../../tools/level/hall.ts'
import {Model} from '../../tools/level/geometry.ts'
import {skin} from '../../tools/level/envelope.ts'
const b=new Model()
skin(b);backbone(b);humans(b);services(b);vaults(b)
const orig=JSON.parse(readFileSync(new URL('../Work/Site/site.json',import.meta.url),'utf8'))
const parts=[...b.sections.entries()].filter(([key,v])=>v.count>0).sort(([,a],[,b])=>a.mode.localeCompare(b.mode)||a.room.localeCompare(b.room)||a.distance-b.distance)
const names=parts.map(([key,p],i)=>{
 const seg=orig.batches[i]
 const consistent=seg&&p.room===seg.room&&p.mode===seg.mode&&p.actor==seg.actor
 const dims=[...p.west,...p.east]
 const delta=Math.max(...dims.map((x,j)=>Math.abs(x-seg.bounds.flat()[j])))
 const verify=consistent&&(delta<.055||p.count===seg.count&&p.vertices===seg.vertices)
 const title=key.split('/').slice(0,-4).join('/').trim().replace(/\s*\/\s*/g,'  /  ')
 return {i,title,key,verify,delta:+delta.toFixed(5),current:p.count/3,source:seg.count/3}
})
console.log(parts.length,orig.batches.length,names.filter(x=>!x.verify).slice(0,4))
if(parts.length!==orig.batches.length)throw Error('Check batch count')
writeFileSync(new URL('./sections.json',import.meta.url),JSON.stringify(names,null,1))

/** Serialize concurrent GPU studies in arrival order. Jobs keep their position
 * while another artist is saving frames. No running job is preempted. */
import {mkdirSync,readFileSync,writeFileSync,existsSync,renameSync,unlinkSync,readdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

export async function artSlot(label){
 const dir=resolve('.local/rooms'),line=join(dir,'render-line'),lock=join(dir,'art.lock')
 const pid=process.pid,key=Date.now()+'-'+String(pid).padStart(8,'0'),file=join(line,key)
 mkdirSync(line,{recursive:true})
 const mine=pid+' '+label
 const read=p=>{try{return readFileSync(p,'utf8')}catch{return null}}
 const done=p=>{try{unlinkSync(p)}catch(e){if(e.code!=='ENOENT')throw e}}
 const live=p=>{
  if(!Number.isSafeInteger(p)||p<=1)return false
  try{process.kill(p,0);return true}catch(e){return e.code!=='ESRCH'}
 }
 let owned=false
 const release=()=>{
  if(owned&&read(lock)===mine)done(lock)
  owned=false
  done(file)
  process.off('exit',release)
 }
 writeFileSync(file,mine,{flag:'wx'})
 process.once('exit',release)
 let rank=-1
 for(;;){
  const waiting=[]
  for(const job of readdirSync(line)){
   if(!/^\d{13}-\d{8}$/.test(job))continue
   const client=Number(job.split('-')[1])
   if(live(client))waiting.push(job)
   else done(join(line,job))
  }
  const ahead=waiting.sort().indexOf(key)
  if(ahead<0)throw Error('Render job removed unexpectedly')
  if(ahead===0){
   try{
    writeFileSync(lock,mine,{flag:'wx'})
    owned=true
    return release
   }catch(e){if(e.code!=='EEXIST')throw e}
   const owner=read(lock),client=Number(owner?.split(' ')[0])
   if(owner&&client>1&&!live(client)&&read(lock)===owner){
    try{renameSync(lock,lock+'.expired.'+Date.now())}catch(e){if(e.code!=='ENOENT')throw e}
   }
  }
  if(rank!==ahead){console.log('Waiting for shared render slot',ahead,read(lock)??'');rank=ahead}
  await delay(ahead===0?225:850)
 }
}

/** Keep the installed player usable while Vite is compiling, including
 * local screening cuts whose only in-game copy is under dist/film. */
import {constants,cpSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {entryHint,stampImages} from './stamp-images.ts'

function inventory(dir:string) {
 const rows:string[]=[]
 function visit(path:string) {
  const s=lstatSync(path,{bigint:true})
  if(!s.isDirectory()&&!s.isFile())throw Error('Unexpected link or device in player output '+path)
  rows.push([path.slice(dir.length),s.ino,path===dir?0:s.ctimeNs,s.size].join(':'))
  if(s.isDirectory())for(const name of readdirSync(path).sort())visit(join(path,name))
 }
 if(existsSync(dir))visit(dir)
 return JSON.stringify(rows)
}

function keepScreenings(root:string,old:string,next:string) {
 // Dispatch and all its captions always follow public. The two older
 // Briefing cuts are a matched pair. Preserve the installed pair when
 // it was printed more recently than its archive in public.
 const has=(dir:string,file:string)=>existsSync(join(dir,'film',file))
 const copy=(file:string)=>cpSync(join(old,'film',file),join(next,'film',file),
  {recursive:true,force:true,preserveTimestamps:true,mode:constants.COPYFILE_FICLONE})
 const pair=['briefing.mp4','briefing-hd.mp4']
 if(pair.every(file=>has(old,file))){
  const published=join(root,'public')
  const newer=pair.every(file=>!has(published,file)||
   lstatSync(join(old,'film',file)).mtimeMs>lstatSync(join(published,'film',file)).mtimeMs)
  if(newer)for(const file of pair)copy(file)
 }
 for(const name of ['ambulance-4k.mp4','review']){
  if(has(old,name)&&!has(next,name))copy(name)
 }
}

export async function buildPlayer(root:string,compile:(dir:string)=>Promise<void>){
 const dist=join(root,'dist')
 const initial=inventory(dist)
 const scratch=join(root,'.local')
 mkdirSync(scratch,{recursive:true})
 if(!lstatSync(scratch).isDirectory())throw Error('Local build area must be a directory')
 const temp=mkdtempSync(join(scratch,'client-build-'))
 const next=join(temp,'player')
 const backup=join(temp,'previous')
 try{
  await compile(next)
  if(!existsSync(join(next,'index.html')))throw Error('Missing game entry point')
  if(initial!==inventory(dist))throw Error('Installed player changed during build')
  keepScreenings(root,dist,next)
  if(initial!==inventory(dist))throw Error('Installed player changed during media copy')
  if(existsSync(dist))renameSync(dist,backup)
  try{
   if(initial!==inventory(backup))throw Error('Installed player changed during swap')
   renameSync(next,dist)
  }catch(error){
   if(!existsSync(dist)&&existsSync(backup))renameSync(backup,dist)
   throw error
  }
  if(existsSync(backup))rmSync(backup,{recursive:true})
 }finally{
  // If another process claimed dist and prevented rollback, the prior
  // version must survive here for manual recovery.
  if(!existsSync(backup))rmSync(temp,{recursive:true,force:true})
  else console.error('Previous player preserved at',backup)
 }
}

if(import.meta.main){
 const {build}=await import('vite')
 const {phoneScene}=await import('./level/phone.ts')
 await buildPlayer(process.cwd(),async outDir=>{
  const phone=await phoneScene('public')
  const url='/assets/phone-'+createHash('sha256').update(phone).digest('hex').slice(0,8)+'.bin'
  await build({define:{__PHONE_SCENE__:JSON.stringify(url)},build:{outDir,emptyOutDir:true}})
  writeFileSync(join(outDir,url),phone)
  console.log('Stamped',stampImages(outDir,await entryHint(outDir)),'startup images.')
 })
}

/**
 * Run an isolated art-department set build, ray-traced lighting, navigation test
 * and browser scout. The department is the only code compiled alongside the
 * envelope, so independent room artists can iterate without touching the game.
 */
import {join,resolve,dirname} from 'node:path'
import {mkdirSync,symlinkSync,writeFileSync,readFileSync,cpSync,copyFileSync,existsSync,readdirSync,unlinkSync,renameSync,statSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {createServer} from 'vite'
import {artSlot} from './art-slot.mjs'
const [id,...keys]=process.argv.slice(2)
const dep={humans:['call','order','launch','routes'],vaults:['cradle','echo','recorder','consent'],services:['kill','power','signature'],spine:['tape','vote']}
if(!(id in dep))throw Error('Specify one of '+Object.keys(dep).join(', '))
const target=resolve('.local/rooms',id)
const source=resolve('.')
const env={...process.env,PITCH:process.env.PITCH||'22',SHADOW:process.env.SHADOW||'10',BOUNCE:process.env.BOUNCE||'24',GLOSS:process.env.GLOSS||'2',WIDTH:process.env.WIDTH||'1440',HEIGHT:process.env.HEIGHT||'810',Q:process.env.Q||'standard',DIR:join(target,'proofs',process.env.TAG||'plates'),PLAYWRIGHT_BROWSERS_PATH:join(source,'.local/playwright'),UV_THREADPOOL_SIZE:'3'}
const out=p=>join(target,p)
function clone(one,other=one){
 mkdirSync(dirname(out(other)),{recursive:true})
 cpSync(one,out(other),{recursive:true,force:true})
}
function make(){
 for(const dir of ['tools','public','Cinema/work','.local/bin'])mkdirSync(out(dir),{recursive:true})
 for(const item of ['node_modules','output','public/materials','public/plates','public/instruments','public/surfaces']){
  if(!existsSync(out(item)))symlinkSync(join(source,item),out(item))
 }
 for(const folder of ['src/scene','src/lab.ts','tools/level','tools/light','tools/navigation.ts','tools/scout.mjs','shared','package.json','lab.html','.local/bin/transport'])clone(folder)
 for(const font of readdirSync('Cinema/work').filter(n=>n.endsWith('.ttf')))clone('Cinema/work/'+font)
 const load=id==='spine'?'import { backbone as assemble } from "./level/hall.ts"':'import { '+id+' as assemble } from "./level/'+id+'/index.ts"'
 const code=load+'\nimport {Model} from "./level/geometry.ts"\nimport {skin} from "./level/envelope.ts"\nimport {exportSite} from "./level/export.ts"\nconst b=new Model()\nskin(b)\nassemble(b)\nawait exportSite(b)\n'
 writeFileSync(out('tools/wing.ts'),code)
}
let child=null
async function run(...args){
 return new Promise((res,rej)=>{
  child=spawn(process.execPath,args,{cwd:target,env,stdio:'inherit'})
  child.on('error',rej)
  child.on('close',code=>{child=null;if(code===0)res(code);else rej(new Error('Failure '+args.join(' ')+' ('+code+')'))})
 })
}
let srv=null,release
for(const name of ['SIGTERM','SIGINT'])process.on(name,()=>{if(child)child.kill(name);release?.();process.exit(130)})
release=await artSlot(id)
try{
 make()
 if(!env.REUSE){
  await run('--max-old-space-size=5800','tools/wing.ts')
  await run('tools/level/monitors.ts')
  if(!env.NOLIGHT){
   await run('tools/light/stage.ts')
   await run('tools/light/probes.ts')
   await new Promise((yes,no)=>{
    child=spawn('.local/bin/transport',[],{cwd:target,env,stdio:'inherit'})
    child.on('error',no);child.on('close',code=>{child=null;if(code)no(Error('Bake failed'));else yes()})
   })
   await run('tools/light/publish.ts')
  }
 }
 try{await run('tools/navigation.ts')}catch{console.warn('Inspect all approach routes for this department.')}
 if(!env.NOLIGHT&&!env.NOFRAME){
  srv=await createServer({root:target,base:'/',cacheDir:out('.local/vite-cache'),configFile:false,clearScreen:false,logLevel:'warn',server:{port:4277+Object.keys(dep).indexOf(id),host:'127.0.0.1',strictPort:true,hmr:false,watch:null,fs:{strict:true,allow:[target,resolve('public'),resolve('node_modules')],deny:['.env','.env.*','*.pem','**/.git/**','**/.local/bin/**','**/tools/**','**/output/**']}}})
  await srv.listen()
  env.ORIGIN='http://127.0.0.1:'+srv.httpServer.address().port
  await run('tools/scout.mjs',...(keys.length?keys:dep[id]))
  console.log('Camera plates at',env.DIR)
 }
}finally{if(srv)await srv.close();release()}

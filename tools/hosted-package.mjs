// Run in a restored checkout after the browser and private speech builds.
// The CLI receives only the explicitly staged files. The game media is
// assembled by Vercel from the same five pinned private release archives.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,relative} from 'node:path'
import {rolldown} from 'rolldown'
import {verifyCut,media,versions} from './first-call.mjs'
import {notices} from './portable/build.mjs'
import {catalogue} from './hosted-speech.mjs'
import {verifyLibrary} from './hosted-library.mjs'
import {speechEngine} from '../hosting/engine.mjs'

const hash=input=>createHash('sha256').update(input).digest('hex')
const fileHash=file=>hash(readFileSync(file))
const read=path=>readFileSync(path,'utf8')
const list=dir=>readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>{
 if(f.isDirectory())return false
 assert(f.isFile(),'Unexpected entry in '+dir)
 return true
}).map(f=>relative(dir,join(f.parentPath,f.name))).sort()
const releases={'studio-01':['game.tar.aa','game.tar.ab','opening.tar'],'game-02':['runtime-02.tar'],'game-03':['runtime-03.tar']}

export function inventory(){
 const archives={}
 for(const [tag,names] of Object.entries(releases)){
  for(const line of read('tools/'+tag+'.sha256').trim().split('\n')){
   const [sum,name]=line.split(/\s+/)
   if(names.includes(name))archives[name]=sum
  }
 }
 assert.equal(Object.keys(archives).length,5)
 const files={}
 // Stamped manifest, unused prints and alternate artwork were absent
 // from the recovered original inventory. Check every other byte against
 // the restored game. Afterlight verifies the tape and all nine prints
 // separately, before replacing Dispatch in the upload.
 const skip=new Set(['surfaces/manifest.json','interface/letters-human.webp','film/briefing.mp4',
  'film/briefing-hd.mp4','film/briefing.vtt',...media])
 for(const name of list('public')){
  if(skip.has(name))continue
  assert(/^[\w./-]+$/.test(name)&&!name.includes('..'))
  files[name]=fileHash('public/'+name)
 }
 assert.equal(hash(JSON.stringify(Object.entries(files).sort())),
  '6291da5139b4c47862576066db4c20af6f4d7904df5c3ac4e1aa3e57c13835a3','Restored media differs from the verified production inventory')
 for(const ext of versions)delete files['film/dispatch'+ext]
 return {archives,public:files}
}

export async function stage(){
 verifyCut('dist')
 const spec=inventory()
 const engine=speechEngine('hosting/runtime')
 assert(engine.ready,'Missing private speech bundle')
 const {table,hot}=await catalogue()
 assert.deepEqual(JSON.parse(read('hosting/runtime/lines.json')),table,'Refresh the speech catalogue')
 verifyLibrary(table,'hosting/runtime/voices')
 const root=mkdtempSync('.local/hosted-')
 const copy=(from,to)=>{
  assert(lstatSync(from).isFile()&&/^[\w./@!+ -]+$/.test(to)&&!to.includes('..'),'Unexpected package entry')
  const dst=join(root,to)
  mkdirSync(dirname(dst),{recursive:true})
  copyFileSync(from,dst)
 }
 for(const file of ['api/radio.mjs','api/live.mjs','access.mjs','assemble.mjs','service.mjs','engine.mjs','library.mjs','package.json','package-lock.json','vercel.json'])
  copy('hosting/'+file,file)
 for(const actor of ['ada','atlas','eve']){
  const name='characters/'+actor+'/personality.md'
  copy('server/'+name,name)
 }
 // Bundle only the server-side radio dependency graph. No repository,
 // local credential helpers or client-selected module paths are staged.
 const bundle=await rolldown({input:'hosting/socket.mjs',platform:'node',external:['ws']})
 try{await bundle.write({file:join(root,'socket.mjs'),format:'esm'})}finally{await bundle.close()}
 for(const key of hot.keys()){
  const name='runtime/clips/'+key+'.pcm'
  copy('hosting/'+name,name)
 }
 for(const name of list('hosting/runtime')){
  if(name.startsWith('clips/'))continue
  assert(/^(lines\.json|voices\/(index\.json|(ada|atlas|eve)\.bin)|listen\/(encoder_model\.ort|decoder_model_merged\.ort|tokens\.txt|LICENSE)|speak\/(model\.int8\.onnx|tokens\.txt|voices\.bin|LICENSE|espeak-ng-data\/.+))$/.test(name),'Unexpected model file')
  copy('hosting/runtime/'+name,'runtime/'+name)
 }
 const assets=list('dist/assets')
 for(const file of assets)assert(/^[\w-]+-[\w-]{8}\.(bin|css|js|mp3|mp4|svg|webp|woff2)$/.test(file),'Unexpected asset '+file)
 for(const file of ['index.html','landing.html','surfaces/manifest.json',...media,...assets.map(x=>'assets/'+x)])
  copy('dist/'+file,'site-output/'+file)
 copy('Cinema/Afterlight/CREDITS.md','site-output/notices/afterlight.txt')
 for(const name of notices){
  const license='node_modules/'+name+'/LICENSE'
  copy(existsSync(license)?license:license+'.md','site-output/notices/'+basename(name)+'.txt')
 }
 for(const name of ['speak','listen'])copy('hosting/runtime/'+name+'/LICENSE','site-output/notices/'+name+'.txt')
 writeFileSync(join(root,'inventory.json'),JSON.stringify(spec))
 return root
}
if(import.meta.main)console.log(await stage())

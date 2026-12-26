/** Run from the game root after npm run build. Only the prepared game,
 * the production radio's dependency closure and license files travel.
 * node tools/portable/build.mjs "output folder that does not exist yet"
 */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {constants,chmodSync,copyFileSync,createReadStream,existsSync,lstatSync,mkdirSync,mkdtempSync,
  readFileSync,readdirSync,realpathSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {createGunzip} from 'node:zlib'

const template=import.meta.dirname
const text=file=>readFileSync(file,'utf8')
const json=file=>JSON.parse(text(file))
const regular=file=>{
  assert(lstatSync(file).isFile()&&realpathSync(file)===resolve(file),'Expected a regular file at '+file)
  assert(statSync(file).size>0,'Empty file at '+file)
}
function safeText(file){
  assert(!/(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\|\.local\/|sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{38,})/.test(text(file)),
    'Check for private material in '+basename(file))
}
async function digest(file){
  regular(file)
  const hash=createHash('sha256')
  for await(const data of createReadStream(file))hash.update(data)
  return hash.digest('hex')
}

export async function finalFilm(folder,base='.'){
  const conform=join(base,'Cinema/work/conform')
  const proof=join(conform,'The Last Human HD.mp4.json')
  assert(existsSync(proof),'Run the film conform and node tools/film-compatibility.mjs publish before packing.')
  const pair=json(proof)
  assert.equal(pair.frames,2160)
  assert.deepEqual(pair.cuts,json(join(base,'Cinema/edit.json')).shots.map(s=>s.start))
  assert.match(pair.audio,/^[a-f0-9]{64}$/)
  for(const [name,master,stamp] of [
    ['briefing.mp4',join(conform,'The Last Human.mp4'),'master'],
    ['briefing-hd.mp4',join(conform,'The Last Human HD.mp4'),'hd'],
    ['briefing.vtt',join(base,'Cinema/src/dialogue.vtt')]
  ]){
    assert(existsSync(master),'Finish and publish the opening film first, or pass --preview for a trial.')
    const intended=await digest(master)
    if(stamp)assert.equal(pair[stamp],intended,'The compatibility copy belongs to a different print.')
    for(const root of [join(base,'public'),folder])assert.equal(await digest(join(root,'film',name)),intended,
      'Stale opening. Publish the final cut and rebuild the client before packaging.')
  }
}

// Inspect just the compressed headers. Building geometry and its corner
// lighting must be the same revision as the startup image inventory.
async function header(file,layout=false){
  regular(file)
  const input=createReadStream(file),reader=createGunzip(),head=[]
  input.on('error',error=>reader.destroy(error))
  let bytes=0,need=layout?16:8
  try{
    for await(const part of input.pipe(reader)){
      head.push(part);bytes+=part.length
      if(bytes<need)continue
      const b=Buffer.concat(head)
      if(!layout)return b.subarray(0,8).toString('hex')
      need=16+b.readUInt32LE(4)
      assert(need>16 && need<16*1024*1024)
      if(bytes>=need)return JSON.parse(b.toString('utf8',16,need))
    }
    throw Error('Incomplete site data')
  }finally{input.destroy()}
}
export async function sceneFiles(dist,catalog){
  const scene=await header(join(dist,'site/kestrel.lh'),true)
  assert.equal(scene.manifest,await header(join(dist,'site/corners.lh')),'Stale lighting')
  assert.equal(scene.manifest,catalog.entry.stage,'Stale surface index')
  const plates=scene.prints.split(','),materials=scene.schema.split(',')
  assert.deepEqual([...plates,...materials].sort(),Object.keys(catalog.entries).sort(),'Incomplete set of surface pages')
  const stamped=['site/lettering','site/gloss','site/irradiance','site/irradiance-half',
    'instruments/relay','instruments/studio','materials/forest.sky','materials/clouds.sky','materials/horizon.sky',
    ...materials.flatMap(m=>['materials/'+m+'.color','materials/'+m+'.detail'])].map(n=>n+'.webp')
  assert.deepEqual(stamped.map(n=>'/'+n).sort(),Object.keys(catalog.images).sort(),'Incomplete launch images')
  return {stamped,plates}
}

// Keep the startup images and all 24 native pages for every source. Hash
// in numeric order, including the smaller base image where one is present.
export function checkSurfaces(dist){
  const catalog=json(join(dist,'surfaces/manifest.json'))
  assert.equal(catalog.version,1)
  assert.deepEqual([catalog.width,catalog.height,catalog.columns,catalog.rows,catalog.gutter],[640,540,6,4,16])
  assert.match(catalog.entry.stage,/^[a-f0-9]{16}$/)
  for(const [file,stamp] of Object.entries(catalog.images)){
    assert.match(file,/^\/(?:materials|site|instruments)\/[\w.-]+\.webp$/)
    assert.equal(createHash('sha256').update(readFileSync(join(dist,file))).digest('hex').slice(0,15),stamp,file)
  }
  let pages=0
  for(const [id,entry] of Object.entries(catalog.entries)){
    assert.match(id,/^[\w-]+$/)
    const hash=createHash('sha256'),dir=join(dist,'surfaces',id)
    let bytes=0
    function add(name){
      const data=readFileSync(join(dir,name))
      bytes+=data.length
      hash.update(data)
    }
    for(let i=0;i<catalog.columns*catalog.rows;i++){add(i+'.bin');pages++}
    if(existsSync(join(dir,'base.webp'))){
      add('base.webp')
      regular(join(dist,'plates',id+'.webp'))
    }
    assert.equal(bytes,entry.bytes,id+' byte count')
    assert.equal(hash.digest('hex'),entry.outputDigest,id+' content')
  }
  return {assembly:catalog.entry.stage,images:Object.keys(catalog.images).length,pages}
}

const modules={
  server:'bridge cast context diction direct game http intent live reading',
  shared:'site startup-image',
  'shared/radio':'turn wire',
  'shared/story':'aftermath bargain case-number clarification control-question conversation core delivery directions disclosure evidence followup interpret judgment landmarks memory protocol questions repairs reservations',
}
export const portableModules=Object.freeze(Object.entries(modules).flatMap(([dir,list])=>list.split(' ').map(id=>dir+'/'+id+'.ts')))
const notices=['three','meshoptimizer','ws','vite','rolldown','@fontsource-variable/inter','@fontsource-variable/archivo',
  '@fontsource/anton','@fontsource/barlow-condensed','@fontsource/bebas-neue','@fontsource/chakra-petch','@fontsource/ibm-plex-mono']

export async function assemble(destination,preview=false){
  const target=resolve(destination)
  assert(!lstatSync(target,{throwIfNoEntry:false}),'Choose a new output folder.')
  if(!preview)await finalFilm('dist')
  const stage=mkdtempSync(join(dirname(target),'.packing-'))
  let bytes=0,files=0
  function copy(from,to=from){
    regular(from)
    if(/\.(?:js|mjs|ts|json|css|html|txt|vtt|svg)$/.test(from))safeText(from)
    const dest=join(stage,to)
    mkdirSync(dirname(dest),{recursive:true})
    copyFileSync(from,dest,constants.COPYFILE_EXCL|constants.COPYFILE_FICLONE)
    bytes+=statSync(dest).size
    files++
  }
  try{
    // The build is a closed inventory. Unrelated files in dist never
    // enter the package. A missing expected file aborts the copy.
    const built=name=>copy('dist/'+name)
    const catalog=json('dist/surfaces/manifest.json')
    for(const id of Object.keys(catalog.entries))assert.match(id,/^[\w-]+$/)
    const {stamped,plates}=await sceneFiles('dist',catalog)
    const shell=new Set(['index.html'])
    for(const file of shell){
      built(file)
      if(/\.(?:js|css|html)$/.test(file))for(const m of text('dist/'+file).matchAll(/\/(assets\/[\w-]+\.(?:js|css|woff2))\b/g))
        shell.add(m[1])
    }
    assert([...shell].some(file=>file.endsWith('.js'))&&[...shell].some(file=>file.endsWith('.css')),'Missing browser bundle')
    for(const file of ['film/briefing.mp4','film/briefing.vtt','site/kestrel.lh','site/corners.lh',
      'audio/plant.mp3','audio/score.mp3','audio/touch.mp3','audio/witness.mp3','instruments/ada.mp4',
      'instruments/atlas.mp4','instruments/eve.mp4','interface/kestrel.svg','interface/letters-human.webp',
      'interface/operator.webp','interface/plate.webp','interface/ada.webp','interface/atlas.webp','interface/eve.webp',
      'surfaces/manifest.json','materials/groundSlate.master.webp',...stamped])built(file)
    if(!preview||existsSync('dist/film/briefing-hd.mp4'))built('film/briefing-hd.mp4')
    for(const id of plates){
      built('plates/'+id+'.webp')
      built('surfaces/'+id+'/base.webp')
    }
    for(const id of Object.keys(catalog.entries))for(let i=0;i<24;i++)built('surfaces/'+id+'/'+i+'.bin')
    await sceneFiles(join(stage,'dist'),json(join(stage,'dist/surfaces/manifest.json')))
    for(const file of portableModules)copy(file)
    for(const name of ['ada','atlas','eve'])copy('server/characters/'+name+'/personality.md')
    for(const name of ['index.js','wrapper.mjs','browser.js','LICENSE','package.json'])copy('node_modules/ws/'+name)
    for(const name of readdirSync('node_modules/ws/lib').sort()){
      assert(/^[\w-]+\.js$/.test(name))
      copy('node_modules/ws/lib/'+name)
    }
    for(const name of notices){
      const from='node_modules/'+name+'/LICENSE'
      copy(existsSync(from)?from:from+'.md','notices/'+basename(name)+'.txt')
    }
    for(const name of ['PLAY.txt','play.mjs','Play.cmd','Play.command'])copy(join(template,name),name)
    const cmd=join(stage,'Play.cmd')
    const batch=text(cmd).replace(/\r?\n/g,'\r\n')
    bytes+=Buffer.byteLength(batch)-statSync(cmd).size
    writeFileSync(cmd,batch)
    chmodSync(join(stage,'Play.command'),0o755)
    const pkg={name:'the-last-human',private:true,type:'module',engines:{node:'>=24'},scripts:{start:'node play.mjs'}}
    writeFileSync(join(stage,'package.json'),JSON.stringify(pkg,null,2)+'\n')
    if(preview)writeFileSync(join(stage,'PREVIEW.txt'),'Working build. The final opening film has not been verified in this copy.\n')
    const content=checkSurfaces(join(stage,'dist'))
    if(!preview)await finalFilm(join(stage,'dist'))
    assert(!lstatSync(target,{throwIfNoEntry:false}))
    bytes+=statSync(join(stage,'package.json')).size+(preview?statSync(join(stage,'PREVIEW.txt')).size:0)
    chmodSync(stage,0o755)
    renameSync(stage,target)
    return {...content,preview,files:files+(preview?2:1),bytes}
  }catch(error){
    rmSync(stage,{recursive:true,force:true})
    throw error
  }
}

if(import.meta.main){
  const {values,positionals}=parseArgs({options:{preview:{type:'boolean'}},allowPositionals:true})
  assert.equal(positionals.length,1,'Pass a new output folder inside an existing directory.')
  console.log(await assemble(positionals[0],values.preview))
}

/** Two exposures of the Dispatch waterfront. Store the mains contribution
 * as inverse coverage in the same texture, keeping all sky/foliage opaque.
 * The alpha channel is data. Decode the GPU texture without premultiplying. */
import {readFileSync,existsSync,mkdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import sharp from 'sharp'
import {sourceFile,sourceReference} from '../source-registry.ts'

const width=3840,height=2160
const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex')
const recordPath='design/native/valley.json'
const master='c9ee835fc0d59cb7d3df2819af8ae8dd31b08beec1aadd84fd92fd8f32a94fde'
const curve=(a:number,b:number,x:number)=>{
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
const byte=(x:number)=>Math.min(255,Math.max(0,Math.round(x)))

async function plate(data:Buffer){
 const src=sharp(data)
 const m=await src.metadata()
 if(m.width!==width||m.height!==height)throw Error('All three inputs must be native UHD plates')
 return src.ensureAlpha().raw().toBuffer()
}

async function survey(root:string){
 const manifest=JSON.parse(readFileSync(join(root,'survey.json'),'utf8'))
 const data=readFileSync(sourceFile('forest'))
 const input=sourceReference('forest',sha(data),width,height)
 if(!input.verified4K||manifest.original!==master||manifest.scene!==sha(readFileSync(join(root,'Waterfront-v001.blend')))||
  manifest.objects!==1252||manifest.blender!=='6dba84d904e6'||manifest.projection!=='EQUIRECTANGULAR'||manifest.samples<12)
  throw Error('Waterfront source or instrument changed')
 const exposure=async(name:string)=>{
  const data=readFileSync(join(root,name+'.png'))
  if(sha(data)!==manifest.exposures[name])throw Error('Unverified waterfront pass '+name)
  return plate(data)
 }
 const base=await plate(data),lit=await exposure('lit'),dark=await exposure('dark')
 const mask=Buffer.alloc(width*height)
 const plain=Buffer.from(base)
 let highlights=0,trees=0
 for(let p=0;p<base.length;p+=4){
  const y=Math.floor(p/(width*4))/height
  if(!lit[p+3])continue
  // Deep conifers and individual needles interrupt the horizon. Resolve
  // their existing anti-aliased silhouette against the fog behind them.
  const forest=curve(.525,.59,y)*(1-curve(31,66,base[p+2]))
  const a=(1-forest)*lit[p+3]/255
  if(a===0){trees++;continue}
  const fog=.17+.27*curve(.51,.735,y)
  const litAmount=Math.max(lit[p]-dark[p],lit[p+1]-dark[p+1],lit[p+2]-dark[p+2])
  const power=curve(1,118,litAmount)*a
  if(power>.1)highlights++
  for(let k=0;k<3;k++){
   const night=dark[p+k]*(1-fog)+base[p+k]*fog
   // A little air remains between the observer and every lit window.
   const lamp=(lit[p+k]-dark[p+k])*(1-.41*fog)
   const color=(1-a)*base[p+k]+a*night
   plain[p+k]=byte(color)
   base[p+k]=byte(color+lamp*a)
  }
  mask[p/4]=byte(power*238)
  base[p+3]=255-mask[p/4]
 }
 if(highlights<8000||trees<500000)throw Error('Missing skyline or treeline '+highlights+' / '+trees)
 const opts={raw:{width,height,channels:4 as const}}
 const texture=await sharp(base,opts).png({compressionLevel:5}).toBuffer()
 // A separate RGB stock on the film stage. Nothing in the horizon
 // texture is punched out when the atmospheric plate is used in Cycles.
 const film=await sharp(base,opts).removeAlpha().png().toBuffer()
 const folder='output/press'
 mkdirSync(folder,{recursive:true})
 const store=(id:string,bytes:Buffer)=>{
  const digest=sha(bytes),file=join(folder,id+'-'+digest.slice(0,16)+'.png')
  if(!existsSync(file))writeFileSync(file,bytes,{flag:'wx'})
  if(sha(readFileSync(file))!==digest)throw Error('Different production copy '+file)
  return {file,digest}
 }
 const report={...manifest,renderer:'Cinema/Signal/src/native/revision/waterfront.py',
  forest:sha(data),highlights,trees,texture:store('valley',texture),film:store('valley-film',film)}
 writeFileSync(recordPath+'.new',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
 renameSync(recordPath+'.new',recordPath)
 await sharp(plain,opts).removeAlpha().png().toFile(join(root,'unpowered.png'))
 await sharp(mask,{raw:{width,height,channels:1}}).png().toFile(join(root,'load.png'))
 console.log(highlights,'switched window samples and',trees,'tree samples preserved',report.texture.file)
}

export async function valley(target:string){
 const meta=JSON.parse(readFileSync(recordPath,'utf8'))
 const file='output/press/valley-'+meta.texture.digest.slice(0,16)+'.png'
 if(meta.original!==master||meta.texture.file!==file||sha(readFileSync(sourceFile('forest')))!==meta.forest)
  throw Error('Valley master has changed')
 const png=readFileSync(file)
 if(sha(png)!==meta.texture.digest)throw Error('Valley archival plate has changed')
 await sharp(png).webp({quality:96,alphaQuality:100,smartSubsample:true,effort:6}).toFile(target+'.pending')
 renameSync(target+'.pending',target)
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2])await survey(process.argv[2])
 await valley('public/materials/forest.sky.webp')
}


import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync} from 'node:fs'
import {packFixtureDepth} from '../../shared/fixture-depth.ts'
import {packCorners} from '../../shared/corner-light.ts'
import {gzipSync,constants} from 'node:zlib'
import sharp from 'sharp'
import {fixtureCorners,fixtureRuns} from './interiors.ts'
import {contactLight} from './links.ts'
import {receiverLight} from './receiver.ts'
import {apron} from './apron.ts'
import {probes} from '../../shared/probe.ts'
import {type LevelIndex} from '../../shared/level.ts'
const root='.local/site/',dst=root+'expose/'
mkdirSync(dst,{recursive:true})
const d:LevelIndex=JSON.parse(readFileSync(root+'site.json','utf8'))
const id=readFileSync(root+'ready','utf8')
if(id!==d.manifest||readFileSync(root+'encoded','utf8')!==id)throw Error('Rebuild lighting to match current geometry.')
const width=d.lightWidth,height=d.lightHeight
const tex=readFileSync(root+'flux.raw'),corners=readFileSync(root+'corners.raw')
if(tex.length!==width*height*4||corners.length!==4*d.nVerts)throw Error('Truncated pass.')
// Work on the in-memory copy so a repeat publication starts with the
// original transport solution and never adds the fitting return twice.
const fixtures=fixtureCorners(root,d,corners)
console.log('Recovered hidden paper samples',fixtures.pages,'and task lamp corners',fixtures.liners,'and collar samples',fixtureRuns(root,d,corners))
receiverLight(root,d,corners,tex)
console.log('Uplink guide light samples',contactLight(root,d,corners,tex))
// Keep the authored exposure. Browser decodes the non-linear HDR transfer function.
const pass=sharp(tex,{raw:{width,height,channels:4}})
const [full,low]=await Promise.all([
 pass.clone().webp({nearLossless:true,quality:78,alphaQuality:100,effort:5}).toFile(dst+'irradiance.webp'),
 pass.clone().resize(width/2,height/2).webp({quality:94,alphaQuality:82,effort:4}).toFile(dst+'irradiance-half.webp')
])
const header=Buffer.from(id,'hex')
const field=readFileSync(root+'fixtures.raw')
const visibility=packFixtureDepth(new Uint16Array(field.buffer,field.byteOffset,field.byteLength/2),d.lamps.length)
const bytes=gzipSync(Buffer.concat([header,packCorners(corners),visibility]),{level:5,strategy:constants.Z_FILTERED})
writeFileSync(dst+'corners.lh',bytes)
console.log('Light and shadow',(full.size/1e6).toFixed(2),'MB,',(low.size/1e6).toFixed(2),'MB compact,',(bytes.length/1e6).toFixed(2),'MB vertex data')

const env=probes(d.solids)
const reflection=await sharp(readFileSync(root+'specular.raw'),{raw:{width:env.width,height:env.height,channels:4}})
 .webp({quality:91,alphaQuality:90,effort:4,smartSubsample:true}).toBuffer()
const gloss=await apron(root,d,reflection)
writeFileSync(dst+'gloss.webp',gloss)
console.log('Environment reflections',env.list.length,(gloss.length/1e6).toFixed(2),'MB')

// The previous playable set remains available during construction and tracing.
// Check all output before the first rename. These live on the same volume.
const output=process.env.PREVIEW_SET?'.local/compare/'+process.env.PREVIEW_SET+'/site':'public/site'
if(process.env.PREVIEW_SET&&!/^[a-zA-Z0-9_-]+$/.test(process.env.PREVIEW_SET))throw Error('Invalid preview name')
mkdirSync(output,{recursive:true})
const items=['lettering.webp','irradiance.webp','irradiance-half.webp','gloss.webp','corners.lh','kestrel.lh']
for(const file of ['lettering.webp','kestrel.lh'])copyFileSync(root+file,dst+file)
if(readFileSync(root+'encoded','utf8')!==id||JSON.parse(readFileSync(root+'site.json','utf8')).manifest!==id)throw Error('Site changed during lighting export')
for(const file of items)renameSync(dst+file,output+'/'+file)
console.log('Published matching geometry and light',id,output)

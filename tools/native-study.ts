/** Build immutable 4K image prompt books. Source names double as registration
 * keys for the artist who fits the real geometry to the returned surface. */
import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs'
import sharp from 'sharp'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
const stock=(path:string)=>readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(row=>JSON.parse(row))
const jobs=new Map(readdirSync('design').filter(f=>f.endsWith('.jsonl')).flatMap(f=>stock('design/'+f).map(r=>[r.out,r] as const)))
const folder='design/native/'
const first=stock(folder+'stage.jsonl')
const retired=new Set('caseA02 caseB02 dirShift dirPlant dirArchive dirCompute caseA01 caseB01 caseA03 caseB03 roomsOne roomsTwo rack21 rack1 rack7 rack13 rack19 annunciator warningSet fireLeft fireRight tapeHeading routeHeading circuitNames operatorHeads vaultTitles killHeading feedHeading oathHeading vaultIndices'.split(' '))
const installed=new Set('servers accelerators switches rackback drives distribution transformer heatexchanger vaultDrives patchframe powerShelf cooling busbar circuitBoard airBank patchRear'.split(' '))
const near=new Set('readerPad gaugeFace feedMeter powerShelf capsuleLabel serviceKeycaps talkPanel deskRear phoneShell lampPrism serviceDocket deskForms'.split(' '))
const rooms=new Set('aluminum casting enamel fabric floorWear grille grime grip heatexchanger iron joist matting mechanic mug nylon paper plexi porcelain powder rain residue rubber screen scuff servicemetal steel vinyl wood clouds'.split(' '))
const list:{[key:string]:any[]}={architecture:[],instruments:[],house:[],hardware:[],proof:[]}
let valid=0
const used:string[]=[]
for(const [file,r]of jobs){
 const name=file.slice(0,-4)
 if(retired.has(name))continue
 if(!existsSync('output/imagegen/'+file))continue
 used.push(name)
 if(first.some(x=>x.out===file))continue
 const {width,height}=await sharp('output/imagegen/'+file).metadata()
 if(Math.max(width,height)===3840&&width*height===8294400){valid++;continue}
 const size=width>=height?'3840x2160':'2160x3840'
 const photo=plates.some(p=>p===name)||installed.has(name)
 const book=near.has(name)?'instruments':installed.has(name)?'hardware':photo?'proof':rooms.has(name)?'architecture':'house'
 let prompt:string
 if(!photo){
  prompt=r.prompt.replaceAll(/(seamless( repeating)?|tileable) square\b/gi,'$1 rectangular 16:9').replaceAll(/square field|square crop/gi,'field')
  prompt+=' Deliver a full native 3840 by 2160 photographic negative. Widen the field of view across the material to fill the entire native frame. Preserve fine detail even at single-pixel scale under magnification. Don’t add lettering, graphics, borders or other features.'
 }else{
  prompt='Use case: photorealistic-natural. The provided reference is my own original low-resolution photographic mockup of a prop surface for a movie and video game. I need a new NATIVE 4K photograph for manufacturing that EXACT SAME prop, at the same square-on angle, with identical contents and layout. Preserve the exact number and arrangement of all elements, the original colors, materials and existing text if any. No additional writing, numbers, logos, signatures, labels, or symbols. Realistic fine dirt, handling marks and grain, optically sharp at 100 percent magnification. Completely even cross-polarized light, no cast shadows, no lens perspective. Registration matters for physical parts. The target is an anamorphic full-bleed '+size+' scan which will be displayed at the original '+width+':'+height+' ratio. Fill the output from edge to edge with the original entire image, conforming the image to the new aspect ratio. Keep every feature at the same FRACTION of the width and height as in the source. No extra environment, no adjacent duplicates, no padding, no blank outside border, no rotation, no cropping.'
  if(name==='readerPad')prompt+=' Only the original 3x4 keypad and its original empty lower panel. The key legends from top to bottom must be 1 2 3, 4 5 6, 7 8 9, * 0 #.'
  if(name==='gaugeFace'||name==='feedMeter')prompt+=' The entire perimeter of the original dial is an ellipse touching the four edges of the image. No needle, spindle, hub or glass, just the face and correct scale exactly as in the source.'
  if(name==='serviceKeycaps')prompt+=' The top row must be the function keys and the bottom row contains the space bar as in the reference, six rows total. Retain exact QWERTY spelling.'
  if(name==='lampPrism')prompt+=' No outside border or surroundings at all, the prisms fill the entire image.'
 }
 list[book].push({out:file,size,prompt,...(photo?{reference:true}:{})})
}
for(const key of Object.keys(list)){
 if(key==='instruments')list[key].sort((a,b)=>[...near].indexOf(a.out.slice(0,-4))-[...near].indexOf(b.out.slice(0,-4)))
 console.log(key,list[key].length)
 writeFileSync(folder+key+'.jsonl',list[key].map(row=>JSON.stringify(row)).join('\n')+'\n')
}
writeFileSync(folder+'register.json',JSON.stringify({installed:used.sort(),retired:[...retired].sort(),tile:sheets.filter(k=>!installed.has(k)).sort()},null,2))
console.log('In service',used.length,'native originals',valid,'assigned',first.length+Object.values(list).flat().length)

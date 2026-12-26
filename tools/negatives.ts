/** Original, native-resolution source scans for the Kestrel set.
 * Reads the same shot manifests as the art department. The local thumbnail
 * builder, Blender stage and browser material compiler all consume these files.
 * No prompt runtime or credential is ever distributed with the web product.
 */
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {basename} from 'node:path'
import sharp from 'sharp'
import {reserveImage,type ImageUse} from './image-allowance.ts'
type Job={out:string,prompt:string,size:string,reference?:boolean|string}
const model='gpt-image-2.6-sunburst'
const secret=process.env.OPENAI_API_KEY
const root=process.env.NATIVE==='1'?'output/negative-4k':'output/imagegen'
const file=process.argv[2]
if(!file||!/^[a-z0-9-]+$/.test(file))throw Error('Pass a design manifest name')
const jobs=readFileSync((process.env.NATIVE==='1'?'design/native/':'design/')+file+'.jsonl','utf-8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s) as Job)
const take=process.argv.slice(3)
const waiting=jobs.filter(({out})=>!take.length||take.includes(out.replace(/\.png$/,'')))
const parallel=Math.min(2,Math.max(1,Number(process.env.PARALLEL)||2))
const src=(name:string)=>root+'/'+name
mkdirSync(root,{recursive:true})
for(const job of waiting){
 const {out,size,prompt}=job
 if(basename(out)!==out||!/^\w+\.png$/.test(out)||!prompt.trim())throw Error('Bad scan name')
 const [w,h]=size.split('x').map(Number)
 if(!existsSync(src(out))&&!(Math.max(w,h)===3840&&Math.min(w,h)===2160))throw Error('Production textures require native 4K '+size)
}
async function expose(job:Job){
 const {prompt,size,out}=job
 if(existsSync(src(out))){console.log('Already archived',out);return}
 if(!secret||!/^[\x21-\x7e]+$/.test(secret))throw Error('An OpenAI API key is required for new negatives')
 const started=performance.now()
 const headers:Record<string,string>={Authorization:'Bearer '+secret}
 let body:string|FormData,endpoint='generations'
 const fields={model,size,quality:'high',output_format:'png',prompt}
 if(job.reference){
  // Only reference our own commissioned game textures. Never submit private
  // photographs, local browser captures or a third-party product image.
  const ref=typeof job.reference==='string'?job.reference:out
  const old='output/imagegen/'+ref
  if(!/^\w+\.png$/.test(ref))throw Error('Not an art department texture')
  const doc=readFileSync(old)
  if(typeof job.reference==='string'){
   const items=JSON.parse(readFileSync('design/native/verified.json','utf8')).certified
   const digest=createHash('sha256').update(doc).digest('hex')
   if(!items.some((a:{id:string,sourceDigest:string})=>a.id+'.png'===ref&&a.sourceDigest===digest))throw Error('Unverified origin for variant')
  }else if(root!=='output/negative-4k')throw Error('Only named variants are supported here')
  const form=new FormData()
  for(const [k,v] of Object.entries(fields))form.append(k,v)
  form.append('image',new Blob([new Uint8Array(doc)],{type:'image/png'}),out)
  body=form;endpoint='edits'
 }else{
  headers['Content-Type']='application/json';body=JSON.stringify({...fields,n:1})
 }
 const settle=await reserveImage(out,fields)
 const r=await fetch('https://api.openai.com/v1/images/'+endpoint,{
  method:'POST',headers,body,signal:AbortSignal.timeout(360000)
 })
 if(!r.ok){
  const code=await r.json().then((e:any)=>String(e.error?.code||'failed').replace(/[^a-z0-9_-]/gi,'').slice(0,40)).catch(()=>'unavailable')
  throw Error(out+' HTTP '+r.status+' '+code)
 }
 const data=await r.json() as {data?:{b64_json?:string}[],usage?:ImageUse}
 await settle(data.usage)
 if(!data.data?.[0].b64_json)throw Error('Empty image for '+out)
 const decoded=Buffer.from(data.data[0].b64_json,'base64')
 const meta=await sharp(decoded).metadata()
 const dim=meta.width+'x'+meta.height
 if(meta.format!=='png')throw Error('Unexpected file format')
 if(size!==dim)throw Error('Incorrect image dimensions for '+out+' requested '+size+' obtained '+dim)
 writeFileSync(src(out),decoded,{flag:'wx'})
 console.log(out,dim,Math.round((performance.now()-started)/1000)+'s',createHash('sha256').update(decoded).digest('hex').slice(0,12))
}
let failed=false
async function queue(){
 while(waiting.length){
  const job=waiting.shift()!
  try{await expose(job)}
  catch(e){
   const reason=e instanceof Error?e.message:'Unknown failure'
   console.error(job.out,/^(\w+\.png HTTP|Incorrect image|Unexpected file|An OpenAI|Empty image)/.test(reason)?reason:'Service or file error')
   failed=true
   if(process.env.PILOT||reason.includes('HTTP 4')||/Image generation stopped|Image request falls|image allowance|receipts|ledger/i.test(reason)){waiting.length=0;return}
  }
 }
}
await Promise.all(Array.from({length:parallel},queue))
if(failed)process.exitCode=1

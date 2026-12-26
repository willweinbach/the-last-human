/** Stamp the public files copied by Vite. The production catalog changes
 * whenever a material, lightmap or instrument still changes, independently
 * of the native 4K pages. No media is re-encoded or duplicated. */
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {readScene} from '../src/scene/stream.ts'
import {includeFinishes} from '../src/scene/assets.ts'
import {surfaceID} from '../shared/surface-id.ts'
import {sheets,STRIDE} from '../shared/level.ts'
import {plates} from '../shared/plates.ts'
import {startupImage} from '../shared/startup-image.ts'

export function revisions(dir:string){
 const table:Record<string,string>={}
 for(const folder of ['materials','site','instruments']){
  const base=join(dir,folder)
  if(!existsSync(base))continue
  for(const name of readdirSync(base).sort()){
   const path='/'+folder+'/'+name
   if(!startupImage(path))continue
   table[path]=createHash('sha256').update(readFileSync(join(base,name))).digest('hex').slice(0,15)
  }
 }
 return table
}

// Only matching releases get an optional load hint. Old installations
// with a different surface order keep the ordinary scene-first path.
export async function entryHint(dir:string){
 const path=join(dir,'site','kestrel.lh')
 if(!existsSync(path))return
 const {level,vertices}=await readScene(new Response(new Uint8Array(readFileSync(path))))
 if(level.prints!==plates.join(',')||level.schema!==sheets.join(','))return
 const used=new Set<number>()
 for(let i=15;i<vertices.length;i+=STRIDE)used.add(surfaceID(vertices[i],vertices[i+15]))
 includeFinishes(used)
 return {stage:level.manifest,ids:[...used]}
}

export function stampImages(dir:string,entry?:{stage:string;ids:number[]}){
 const path=join(dir,'surfaces','manifest.json')
 if(!existsSync(path))return 0
 const catalog=JSON.parse(readFileSync(path,'utf8'))
 catalog.images=revisions(dir)
 catalog.entry=entry
 writeFileSync(path+'.new',JSON.stringify(catalog)+'\n')
 renameSync(path+'.new',path)
 return Object.keys(catalog.images).length
}

if(import.meta.main)console.log('Stamped',stampImages('dist',await entryHint('dist')),'startup images.')

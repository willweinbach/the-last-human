/** Stamp the public files copied by Vite. The production catalog changes
 * whenever a material, lightmap or instrument still changes, independently
 * of the native 4K pages. No media is re-encoded or duplicated. */
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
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

export function stampImages(dir:string){
 const path=join(dir,'surfaces','manifest.json')
 if(!existsSync(path))return 0
 const catalog=JSON.parse(readFileSync(path,'utf8'))
 catalog.images=revisions(dir)
 writeFileSync(path+'.new',JSON.stringify(catalog)+'\n')
 renameSync(path+'.new',path)
 return Object.keys(catalog.images).length
}

if(import.meta.main)console.log('Stamped',stampImages('dist'),'startup images.')

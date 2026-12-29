// Sentence IDs select authored speech. Do not upload the scene, the
// operator's typed line, an interpolated name, or a remembered quote.
export function phrases(line:string){
 return line.trim().replace(/\s+/g,' ').split(/(?<=[.!?…]) /u)
}
export async function phraseId(text:string){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return Array.from(new Uint8Array(bytes,0,16),v=>v.toString(16).padStart(2,'0')).join('')
}

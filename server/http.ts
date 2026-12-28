import {startupImage} from '../shared/startup-image.ts'
import {open,realpath,type FileHandle} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import type {IncomingMessage,ServerResponse} from 'node:http'
import {pipeline} from 'node:stream/promises'
import {fileURLToPath} from 'node:url'

export const root=fileURLToPath(new URL('../',import.meta.url))
const types:Record<string,string>={
 '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
 '.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm',
 '.lh':'application/octet-stream','.bin':'application/octet-stream','.svg':'image/svg+xml','.ico':'image/x-icon',
 '.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif',
 '.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.vtt':'text/vtt; charset=utf-8',
 '.mp4':'video/mp4','.webm':'video/webm','.wav':'audio/wav','.mp3':'audio/mpeg','.m4a':'audio/mp4',
 '.ogg':'audio/ogg','.opus':'audio/ogg','.aac':'audio/aac','.flac':'audio/flac','.webmanifest':'application/manifest+json'
}
export function origin(req:IncomingMessage) {
 if (req.socket.remoteAddress!=='127.0.0.1' || !req.socket.localPort)return
 const host=req.headers.host
 if (host!=='127.0.0.1:'+req.socket.localPort && host!=='localhost:'+req.socket.localPort)return
 return 'http://'+host
}
export function headers(res:ServerResponse,host:string) {
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('Cross-Origin-Opener-Policy','same-origin')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Permissions-Policy','camera=(), microphone=(self), geolocation=(), display-capture=()')
 res.setHeader('Content-Security-Policy',[
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  "form-action 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
  "worker-src 'self' blob:", "img-src 'self' data: blob:", "media-src 'self' blob: data:",
  "connect-src 'self' "+host.replace('http://','ws://')+" blob: data:",
 ].join('; '))
 res.setHeader('Cache-Control','no-store')
}
export function reject(res:ServerResponse,status=404) {
 if (res.headersSent) {res.destroy();return}
 res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'})
 res.end(status===404?'Not found':'Request declined')
}
export function pathname(input:string|undefined) {
 if(!input?.startsWith('/') || input.startsWith('//') || input.length>2048)return
 try {
  const path=decodeURIComponent(input.split('?')[0])
  if (/[?#\\%:\u0000-\u001f]/.test(path) || path.includes('//'))return
  if (path.split('/').some(part=>part.startsWith('.') && part!=='.vite'))return
  return path==='/'?'/index.html':path
 } catch { return }
}

// Only the app shell and browser-side modules reach the development server.
// In particular never forward arbitrary Vite plugin routes, @fs or private files.
export const publicAsset=(p:string)=>
 /^\/(?:audio|film|interface|instruments|materials|plates|set|site|surfaces)\//.test(p)
export const devAllowed=(p:string)=>
 publicAsset(p) ||
 /^\/(?:index\.html|landing\.html|lab\.html|favicon\.ico|@vite\/(?:client|env))$/.test(p) ||
 /^\/(?:src|shared|assets)\//.test(p) ||
 /^\/node_modules\/(?:\.vite\/deps|@fontsource(?:-variable)?|three|meshoptimizer|vite\/dist\/client)\//.test(p)

export function assetCache(target:string,fresh:boolean) {
 if(fresh)return 'no-store'
 if(target.startsWith('/assets/'))return 'private, max-age=31536000, immutable'
 // The catalog remains current. Only stamped image and page URLs can
 // bypass revalidation when a player returns to the same installation.
 const match=/^(.+)\?v=[a-f0-9]{15}$/.exec(target)
 if(match&&(startupImage(match[1])||/^\/surfaces\/[\w-]+\/(?:\d+\.bin|base\.webp)$/.test(match[1])))
  return 'private, max-age=3600, immutable'
 return 'private, no-cache'
}

export function rangeFor(header:string,size:number) {
 const match=/^bytes=(\d*)-(\d*)$/i.exec(header.trim())
 if (!match || !size || (!match[1]&&!match[2]))return
 const first=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
 const last=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1
 if (!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first>=size||first>last)return
 return {start:first,end:last}
}

export async function asset(req:IncomingMessage,res:ServerResponse,dist:string,path:string,fresh=false) {
 const mime=types[extname(path).toLowerCase()]
 if(!mime)return reject(res)
 const base=await realpath(dist)
 const file=await realpath(resolve(base,'.'+path))
 if (!file.startsWith(base+sep))return reject(res)
 // Keep the metadata, range and bytes tied to the same file even when a
 // new film or 4K surface is installed during a browser request.
 const entry=await open(file,'r')
 try {await deliver(req,res,path,mime,entry,fresh)}
 finally {await entry.close()}
}

async function deliver(req:IncomingMessage,res:ServerResponse,path:string,mime:string,entry:FileHandle,fresh:boolean) {
 const info=await entry.stat()
 if (!info.isFile())return reject(res)
 const size=info.size
 // A texture can be replaced atomically by a different image with the same
 // byte count. Include the file identity and preserve timestamp precision.
 const tag='"'+size.toString(16)+'-'+info.ino.toString(16)+'-'+info.mtimeMs.toString(16)+'"'
 res.setHeader('Content-Type',mime)
 res.setHeader('Cache-Control',assetCache(req.url??path,fresh))
 res.setHeader('Accept-Ranges','bytes')
 res.setHeader('ETag',tag)
 if (!fresh&&req.headers['if-none-match']===tag) {res.writeHead(304).end();return}
 const requestRange=req.headers.range && (!req.headers['if-range']||req.headers['if-range']===tag)
 const range=requestRange?rangeFor(req.headers.range!,size):undefined
 if(requestRange && !range) {
  res.writeHead(416,{'Content-Range':'bytes */'+size}).end()
  return
 }
 if(range)res.setHeader('Content-Range','bytes '+range.start+'-'+range.end+'/'+size)
 res.setHeader('Content-Length',range?range.end-range.start+1:size)
 res.writeHead(range?206:200)
 if (req.method==='HEAD'||!size) {res.end();return}
 await pipeline(entry.createReadStream(range),res)
}

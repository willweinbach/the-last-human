import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// Keep secrets out of the Vite environment, subprocess arguments and logs.
// The local helper also refuses interactive terminals and regular files.
export function readCredential():string|undefined {
 if(process.platform!=='darwin')return
 try {
  const path=fileURLToPath(new URL('../.local/bin/credential',import.meta.url))
  const raw=execFileSync(path,['read'],{
   stdio:['ignore','pipe','ignore'],timeout:3500,maxBuffer:1024,
  })
  const key=raw.toString('utf8').trim()
  raw.fill(0)
  if(/^sk-[A-Za-z0-9_-]{38,900}$/.test(key))return key
 } catch {
  // Missing credential, unavailable Keychain or denied access means local play.
 }
}

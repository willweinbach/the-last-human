import {spawn} from 'node:child_process'
import {accessSync, constants} from 'node:fs'
import {fileURLToPath} from 'node:url'

export function openFnKey() {
  if (process.platform !== 'darwin') return
  const helper = fileURLToPath(new URL('../.local/bin/fn-key', import.meta.url))
  try { accessSync(helper, constants.X_OK) }
  catch { return }
  const child = spawn(helper, {stdio: ['ignore', 'pipe', 'ignore']})
  const input = child.stdout
  child.once('error', () => input.destroy())
  input.once('close', () => child.kill())
  return input
}

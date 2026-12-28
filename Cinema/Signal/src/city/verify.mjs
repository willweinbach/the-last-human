// Decode each take and check the working frame, not the later matte.
// Run from any path with the game's normal Node dependencies installed.
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {readFile, readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const dir = process.env.CITY_OUTPUT || fileURLToPath(new URL('../../../work/signal/', import.meta.url))
const width = Number(process.env.CITY_WIDTH || 4096)
const height = Math.floor(width * 1080 / 2048)
const shots = {tower:108, skyline:92, hospital:72}
const partial = process.argv.includes('--anchors')
const encode = number => String(number).padStart(4, '0') + '.png'
sharp.cache(false)
sharp.concurrency(1)
for (const [shot, count] of Object.entries(shots)) {
  const frames = partial ? [1, count / 2, count] : Array.from({length:count}, (_, i) => i+1)
  const folder = join(dir, shot)
  const files = (await readdir(folder)).filter(f => /^[0-9]{4}\.png$/.test(f)).sort()
  if (!partial) assert.deepEqual(files, frames.map(encode))
  const motion = []
  let previous
  let darkest = 255, brightest = 0
  for (const n of frames) {
    const name = encode(n)
    const source = await readFile(join(folder, name))
    const frame = sharp(source, {failOn:'warning'})
    const info = await frame.metadata()
    assert.deepEqual([info.format, info.width, info.height, info.channels, info.depth],
      ['png',width,height,3,'ushort'], shot+' '+name)
    const trim = Math.round(width * 158 / 4096)
    const pixels = await frame
      .extract({top:trim, left:0, width, height:height-2*trim})
      .resize(160,72,{fit:'fill'}).greyscale().raw().toBuffer()
    const mean = pixels.reduce((sum,v) => sum+v,0) / pixels.length
    darkest = Math.min(darkest,mean)
    brightest = Math.max(brightest,mean)
    assert(mean>4 && mean<215, shot+' '+name+' has suspect exposure')
    if (previous) {
      const delta = pixels.reduce((sum,v,i) => sum+Math.abs(v-previous[i]),0) / pixels.length
      assert(delta>.07, shot+' '+name+' has no visible motion')
      motion.push({frame:n,delta})
    }
    previous = pixels
  }
  const summary = values => values.map(v => v.toFixed(2)).join('–')
  const differences = motion.map(m=>m.delta)
  const range = summary([Math.min(...differences), Math.max(...differences)])
  console.log(shot, frames.length + ' frames decoded, 16-bit RGB, '+width+' × '+height,
    'luma '+summary([darkest,brightest]), 'motion '+range)
}

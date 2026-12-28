/** Finish the master and HD copy for the short opening. Run from the game root. */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, renameSync, copyFileSync, constants } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { makePrint } from '../../../tools/film-compatibility.mjs'

const [workspace, action] = process.argv.slice(2)
assert(workspace && (!action || action === '--install'))
const stage = resolve(workspace, 'stage')
const source = join(stage, 'Dispatch.mp4')
const hd = join(stage, 'Dispatch HD.mp4')
const cc = join(import.meta.dirname, 'dispatch.vtt')
const { shots, frames, rate } = JSON.parse(readFileSync(join(import.meta.dirname, 'edit.json')))
assert.equal(frames / rate, 75)
const proof = await makePrint(source, hd, frames, shots.map(s => s.start), 8)
proof.edition = 'dispatch'
proof.captions = createHash('sha256').update(readFileSync(cc)).digest('hex')
writeFileSync(hd + '.json', JSON.stringify(proof, null, 2) + '\n')
console.log('Checked both prints, %d frames and %d cuts', frames, shots.length)

if (action === '--install') {
  const install = (src, dst) => {
    const next = dst + '.next'
    copyFileSync(src, next, constants.COPYFILE_FICLONE)
    renameSync(next, dst)
  }
  for (const path of ['Dispatch.mp4', 'Dispatch HD.mp4', 'Dispatch HD.mp4.json']) {
    install(join(stage, path), join('Cinema/work/conform', path))
  }
  const assets = [
    [source, '.mp4', proof.master],
    [hd, '-hd.mp4', proof.hd],
    [cc, '.vtt', proof.captions]
  ]
  for (const [src, suffix] of assets) {
    for (const folder of ['public/film', 'dist/film']) {
      install(src, join(folder, 'dispatch' + suffix))
    }
  }
  // Switch the HTML last. Derive every resource URL from its own content,
  // including captions that browsers may cache separately from the movie.
  for (const file of ['landing.html', 'dist/landing.html', 'index.html', 'dist/index.html']) {
    const html = readFileSync(file, 'utf8')
    const updated = html.replace(/\/film\/(?:briefing|dispatch)(-hd\.mp4|\.mp4|\.vtt)(?:\?cut=[a-f0-9]+)?(?=")/g,
      (_, suffix) => '/film/dispatch' + suffix + '?cut=' + assets.find(([, s]) => s === suffix)[2].slice(0, 16))
    assert(updated.includes('/film/dispatch.mp4?cut=' + proof.master.slice(0, 16)))
    if (file.endsWith('index.html')) {
      assert(updated.includes('/film/dispatch-hd.mp4?cut=' + proof.hd.slice(0, 16)))
      assert(updated.includes('/film/dispatch.vtt?cut=' + proof.captions.slice(0, 16)))
    }
    if (html === updated) continue
    writeFileSync(file + '.next', updated)
    renameSync(file + '.next', file)
  }
  console.log('Local game cut', proof.master.slice(0, 16))
}

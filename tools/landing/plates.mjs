/** Cut graded RGB straight from the camera originals. Keep shot-relative
 * grades, grain seeds and black frames identical to the full opening. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

const { shots, width, height } = JSON.parse(readFileSync(new URL('../../Cinema/Signal/edit.json', import.meta.url)))
const root = 'Cinema/work/signal-native'

// A single trailer range can cross several camera cuts.
export function exposures(first, count) {
  assert(Number.isInteger(first) && first >= 0 && Number.isInteger(count) && count > 0)
  const ranges = []
  for (const shot of shots) {
    const start = Math.max(first, shot.start)
    const end = Math.min(first + count, shot.start + shot.count)
    if (end > start) ranges.push({ shot, skip: start - shot.start, length: end - start })
  }
  assert.equal(ranges.reduce((n, r) => n + r.length, 0), count, 'Incomplete trailer range')
  return ranges
}

export function fromCameras(cuts, work, encode) {
  const ranges = cuts.map(([first, count, clip]) => clip ? [] : exposures(first, count))
  const names = new Set(ranges.flat().map(r => r.shot.name))
  execFileSync(process.execPath, [
    'Cinema/Signal/src/conform.mjs', '--native', 'verify', ...names
  ], { stdio: 'inherit' })
  const scratch = mkdtempSync(join(work, 'plates-'))
  try {
    const files = ranges.map((parts, i) => {
      if (!parts.length) return null
      const target = join(scratch, i + '.rgb')
      const fd = openSync(target, 'wx')
      try {
        for (const { shot, skip, length } of parts) {
          execFileSync(join(root, 'negative/finish'), [
            join(root, shot.name), shot.grade, shot.start, shot.first, shot.count, skip, length
          ].map(String), { stdio: ['ignore', fd, 'inherit'] })
        }
      } finally {
        closeSync(fd)
      }
      assert.equal(statSync(target).size, width * height * 3 * cuts[i][1])
      return target
    })
    encode(files)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

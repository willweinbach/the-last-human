/** Diagnose the finished *video*. Decode every frame and list shots and moments
 * to inspect at native size. Edge spread depends on scene content, so this is a
 * review aid, never a substitute for checking the subject and camera motion. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [movie, directory, name] = process.argv.slice(2)
const cut = JSON.parse(readFileSync(new URL('../../edit.json', import.meta.url)))
const shots = name ? cut.shots.filter(s => s.name === name).map(s => ({ ...s, start: 0 })) : cut.shots
assert(shots.length && movie && directory, 'review.mjs <movie> <new report directory> [single shot name]')
mkdirSync(directory, { recursive: true })
const [v] = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', movie
])).streams
const frames = shots.reduce((n,s) => n + s.count, 0)
assert.deepEqual([v.width, v.height, v.avg_frame_rate, +v.nb_frames], [4096, 2160, '24/1', frames])
const report = execFileSync('ffmpeg', [
  '-v','error','-nostdin','-xerror','-threads','2','-i',movie,'-map','0:v','-an','-filter_threads','1',
  '-vf', 'crop=4096:1844:0:158,blurdetect=block_width=128:block_height=128:block_pct=25:radius=15,' +
    'blackframe=amount=99:threshold=25,freezedetect=noise=-55dB:duration=0.25,metadata=print:file=-',
  '-f','null','-'
], { encoding:'utf8', maxBuffer: 10*1024*1024 })
writeFileSync(join(directory, 'analysis.txt'), report)
const rows = []
for (const line of report.trim().split(/\r?\n/)) {
  const f = /^frame:(\d+)/.exec(line)
  if (f) {
    assert.equal(+f[1], rows.length)
    rows.push({ frame: rows.length, black: false, frozen: false })
  } else {
    const [tag, value] = line.split('=')
    if (tag === 'lavfi.blur') rows.at(-1).edge = Number(value)
    if (tag === 'lavfi.blackframe.pblack') rows.at(-1).black = +value >= 99
    if (tag === 'lavfi.freezedetect.freeze_start') rows.at(-1).frozen = true
  }
}
assert.equal(rows.length, frames)
const list = []
for (const s of shots) {
  const slice = rows.slice(s.start, s.start + s.count)
  const ordered = slice.filter(r => Number.isFinite(r.edge) && !r.black).sort((a,b) => a.edge - b.edge)
  assert(ordered.length, 'No picture in ' + s.name)
  const median = ordered[Math.floor(ordered.length / 2)]
  const widest = ordered.at(-1)
  const local = r => s.first + r.frame - s.start
  for (const r of slice) {
    r.shot = s.name
    r.source = local(r)
    // List frames outside the local distribution as well as black or held pictures.
    r.inspect = r.black || r.frozen || !Number.isFinite(r.edge) || r.edge > 1.25 * median.edge
  }
  const key = { name:s.name, first:s.first, count:s.count, median:median.edge, widest:widest.edge,
    localFrame:local(widest), inspect:slice.filter(r => r.inspect).map(local) }
  list.push(key)
  console.log(s.name, s.count, median.edge.toFixed(2), widest.edge.toFixed(2), 'at',local(widest),
    'inspect',key.inspect.length)
}
writeFileSync(join(directory,'frames.csv'), 'editFrame,shot,cameraFrame,edgeSpread,black,hold,review\n' +
  rows.map(r => [r.frame+1,r.shot,r.source,r.edge,r.black,r.frozen,r.inspect].join(',')).join('\n') + '\n')
writeFileSync(join(directory,'shots.json'), JSON.stringify(list,null,2)+'\n')

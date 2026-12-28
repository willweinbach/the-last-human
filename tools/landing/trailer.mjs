/** A separate 42-second web trailer. Cut the supplied Signal master and
 * its four isolated stems without changing the opening or its subtitles.
 * All timecode is 24 fps. Two shots come from the in-engine gallery. */
import { execFileSync } from 'node:child_process'
import { fromCameras } from './plates.mjs'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { art, work, fps, camera, checkVideo, encode, rgbToVideo } from './video.mjs'

const out = art + '/'
mkdirSync(out, { recursive: true })
mkdirSync(work, { recursive: true })
const source = process.env.SIGNAL_FILM || 'public/film/briefing.mp4'
const native = process.argv.includes('--native')
if (!native) checkVideo(source, 4096, 2160, 2160)
const length = 42
const ff = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args.map(String)], {
    maxBuffer: 5e7
  })
const cuts = [
  // First source frame, number of frames, optional gallery shot.
  [878, 54],
  [968, 90],
  [1099, 24], // 00.00  Call 041
  [47, 36],
  [180, 18],
  [291, 18],
  [438, 12], // 07.00  Three machines
  [531, 228], // 10.50  The decision
  [1396, 48],
  [1467, 42],
  [9, 68, 'explore'], // 20.00  The threat
  [1660, 36],
  [6, 34, 'negotiate'],
  [1828, 30], // 26.58  Return to dispatch
  [1890, 126],
  [2016, 144] // 30.75  Eve and title
]
assert.equal(
  cuts.reduce((n, shot) => n + shot[1], 0),
  fps * length
)

// Dialogue timing comes from the same edition as the caption source.
const dialogue = [
  [39.0, 44.9, 0.48],
  [0.15, 3.2, 7.12],
  [22.125, 31.6, 10.5],
  [59.08, 65.78, 19.96],
  [68.25, 71.95, 26.54],
  [78.8, 84, 30.8]
]
const channels = {
  Dialogue: dialogue,
  Score: [
    [36.2, 43.2, 0, -2],
    [55.01, 90, 7.01]
  ],
  Ambience: [
    [36.5, 43.5, 0],
    [0.1, 3.6, 7],
    [22.125, 31.625, 10.5],
    [58.2, 68.95, 20]
  ],
  Foley: [
    [39.0, 44.9, 0.48],
    [45.1, 46.1, 6],
    [1.96, 3.46, 7, -3],
    [55.02, 57.86, 7.91, -3],
    [22.125, 31.625, 10.5],
    [61, 62.75, 22],
    [69.16, 70.66, 26.583],
    [76.17, 77.42, 29.5],
    [78.75, 90, 30.75]
  ]
}
const sample = (seconds) => Math.round(seconds * 48000)
const mix = new Float32Array(sample(length) * 2)
for (const [stem, cues] of Object.entries(channels)) {
  const bytes = ff('-i', 'Cinema/Signal/sound/' + stem + '.flac', '-ac', 2, '-ar', 48000, '-f', 'f32le', '-')
  const src = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4)
  for (const [from, until, at, gain = 0] of cues) {
    const n = sample(until - from)
    const volume = Math.pow(10, gain / 20)
    const fade = sample(stem === 'Dialogue' ? 0.018 : 0.043)
    for (let i = 0; i < n; i++) {
      const env = volume * Math.sin(Math.min(i / fade, (n - 1 - i) / fade, 1) * Math.PI * 0.5) ** 2
      const srcIdx = 2 * (sample(from) + i),
        dst = 2 * (sample(at) + i)
      mix[dst] += env * src[srcIdx]
      mix[dst + 1] += env * src[srcIdx + 1]
    }
  }
}
assert(mix.every(Number.isFinite))
const soundtrack = join(work, 'mix.f32')
writeFileSync(soundtrack, new Uint8Array(mix.buffer))

const sourceCues = readFileSync('Cinema/Signal/briefing.vtt', 'utf8').trim().split(/\n\n+/).slice(1)
const time = (seconds) => new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23)
const parse = (v) => v.split(':').reduce((t, x) => 60 * t + Number(x), 0)
let subtitles = 'WEBVTT\n\n',
  last = 0
for (const [from, until, at] of dialogue) {
  for (const cue of sourceCues) {
    const [span, ...words] = cue.split('\n')
    const [a, b] = span.split(' --> ').map(parse)
    if (a < from || a >= until) continue
    const start = at + a - from,
      end = at + Math.min(b, until) - from
    assert(start >= last)
    last = end
    subtitles += time(start) + ' --> ' + time(end) + '\n' + words.join('\n') + '\n\n'
  }
}
function printTrailer(plates = []) {
  const input = ['-f', 'f32le', '-ar', 48000, '-ac', 2, '-i', soundtrack]
  const graph = []
  const seek = []
  let frame = 0
  for (const [i, [first, frames, clip]] of cuts.entries()) {
    seek.push((frame / fps).toFixed(9))
    frame += frames
    // Use native frames for gameplay, with no scaling. Only the film is
    // resampled, once, from its 4096-wide active picture down to UHD.
    input.push('-threads', 1, '-t', frames / fps)
    if (clip) input.push('-framerate', fps, '-start_number', first, '-i', join(camera(clip), '%04d.png'))
    else if (plates[i]) input.push('-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', '4096x2160',
      '-framerate', fps, '-i', plates[i])
    else input.push('-ss', first / fps, '-i', source)
    const colour = plates[i] ? 'in_range=full:out_range=limited:out_color_matrix=bt709:' : ''
    const lens = clip ? 'crop=3840:1728,' + rgbToVideo :
      'crop=4096:1844:0:158,scale=3840:1728:' + colour +
      'flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p'
    const fade = i === 0 ? ',fade=in:0:12' : i === cuts.length - 1 ? ',fade=out:127:17' : ''
    graph.push('[' + (i + 1) + ':v]' + lens + ',setsar=1,setpts=PTS-STARTPTS' + fade + '[v' + i + ']')
  }
  graph.push(cuts.map((_, i) => '[v' + i + ']').join('') + 'concat=n=' + cuts.length + ':v=1:a=0[clip]')
  graph.push('[0:a]alimiter=limit=0.82:attack=5:release=80:level=0:latency=1[audio]')
  console.log('Encoding', length, 'seconds')
  const next = join(work, 'trailer.mp4')
  ff(
    '-xerror', '-filter_complex_threads', 3,
    ...input,
    '-filter_complex',
    graph.join(';'),
    '-map',
    '[clip]',
    '-map',
    '[audio]',
    ...encode,
    '-force_key_frames',
    seek.join(','),
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-metadata',
    'title=The Last Human — Trailer',
    next
  )
  checkVideo(next, 3840, 1728, length * fps)
  renameSync(next, out + 'trailer.mp4')
  writeFileSync(out + 'trailer.vtt', subtitles)
}

if (native) fromCameras(cuts, work, printTrailer)
else printTrailer()

/** Prepare the landing mix and radio excerpts from the local Signal files. */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { cuts } from '../../src/audio/cuts.ts'

const folder = 'src/landing/art/'
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args.map(String)])
const [start, length] = cuts.touch.radio
ffmpeg(
  '-ss',
  start,
  '-t',
  length,
  '-i',
  'public/audio/touch.mp3',
  '-ac',
  1,
  '-b:a',
  '112k',
  folder + 'tune.mp3'
)
ffmpeg(
  '-i',
  'Cinema/Signal/sound/Score.flac',
  '-i',
  'Cinema/Signal/sound/Ambience.flac',
  '-filter_complex',
  "[0:a][1:a]amix=inputs=2:weights='1 1.2':normalize=0,afade=t=in:d=1,afade=t=out:st=87:d=3",
  '-codec:a',
  'libmp3lame',
  '-b:a',
  '160k',
  folder + 'kestrel.mp3'
)

// Each performance has different dynamics, especially Ada's whispered
// first line. Aim for -18 to -20 LUFS with some headroom above the peaks.
const gains = { june: 6.2, ada: 11.5, atlas: -0.4, stay: 9.9 }
const rate = 30
const span = 400
const envelopes = { rate }
for (const name of ['june', 'ada', 'atlas', 'eve']) {
  const track = name === 'eve' ? 'stay' : name
  const file = folder + track + '.mp3'
  const limit = name === 'ada' ? 'limit=.78:attack=5:release=40' : 'limit=.76:attack=5:release=55'
  ffmpeg(
    '-i',
    'Cinema/Signal/audio/' + track + '.mp3',
    '-af',
    'volume=' + gains[track] + 'dB,alimiter=' + limit + ':latency=1:level=0',
    '-ac',
    1,
    '-ar',
    44100,
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '128k',
    file
  )
  // Compute the envelope offline so the browser only needs a playback clock.
  const buffer = ffmpeg('-i', file, '-ac', 1, '-ar', rate * span, '-f', 'f32le', '-')
  const audio = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4)
  const signal = []
  for (let i = 0; i < audio.length; i += span) {
    let energy = 0
    for (const value of audio.subarray(i, i + span)) energy += value * value
    signal.push(Math.sqrt(energy / span))
  }
  const peak = Math.max(...signal)
  if (!peak) throw Error('Missing signal in ' + track)
  if (name === 'june') {
    const bars = Array.from({ length: 44 }, (_, i) => {
      const cell = signal.slice(
        Math.floor((i * signal.length) / 44),
        Math.floor(((i + 1) * signal.length) / 44)
      )
      const h = Math.round(2 + 14 * Math.sqrt(Math.max(...cell) / peak))
      return 'M' + (i * 3 + 1) + ' ' + (16 - h) + 'v' + 2 * h
    })
    writeFileSync(
      'src/landing/wave.svg',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 32" preserveAspectRatio="none"><path stroke="white" stroke-width="1.9" d="' +
        bars.join('') +
        '"/></svg>\n'
    )
  }
  // A short release keeps quiet syllables visible without smearing pauses.
  let level = 0
  envelopes[name] = signal.map((rms) => {
    level = Math.max(Math.sqrt(rms / peak), level * 0.68)
    return Math.round(level * 100)
  })
}
writeFileSync(folder + 'levels.json', JSON.stringify(envelopes) + '\n')

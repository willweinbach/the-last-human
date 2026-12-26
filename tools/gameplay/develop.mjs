/** Assemble a single continuous, wall-clock take from the game window.
 * Each output sample displays the most recently presented picture. No optical
 * flow, retiming, camera interpolation, compositing or replacement sounds. */
import {once} from 'node:events'
import {spawn, execFileSync} from 'node:child_process'
import {readFile, writeFile, stat, rename} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import assert from 'node:assert/strict'
import {trackParts} from './capture.mjs'

const quantile = (list, q) => list.slice().sort((a, b) => a - b)[Math.floor((list.length - 1) * q)]
const markTime = (record, name) => {
  const matches = record.marks.filter(m => m.name === name)
  assert.equal(matches.length, 1, 'Requested mark must be unique')
  return matches[0].time
}
const probe = path => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams',
  '-of', 'json', path], {encoding:'utf8'})).streams
export function presentationOrder(arrivals) {
  assert(arrivals.length > 1 && arrivals.every(({time,id}) =>
    Number.isFinite(time) && /^\d{5,}\.jpg$/.test(id)))
  assert.equal(new Set(arrivals.map(f=>f.id)).size, arrivals.length, 'Repeated image file')
  let inversions = 0, latest = -Infinity
  for (const {time} of arrivals) {
    assert(latest-time < 250, 'Capture clock discontinuity')
    if (time < latest) inversions++
    latest = Math.max(latest,time)
  }
  return {frames:arrivals.slice().sort((a,b)=>a.time-b.time),inversions}
}

export async function develop(directory, {rate = 30, from, to, align = 0, threads = 3, crf = 15} = {}) {
  const dir = resolve(directory)
  const record = JSON.parse(await readFile(join(dir, 'take.json'), 'utf8'))
  assert(!record.aborted, 'Interrupted take. Original media retained for inspection.')
  const {viewport, tracks, errors} = record
  const {width, height} = viewport
  assert(Number.isFinite(align) && Math.abs(align) <= 100)
  assert([24, 25, 30, 48, 50, 60].includes(rate))
  assert.equal(errors.length, 0, errors.join('\n'))
  // Chromium JPEG encoding can complete out of order. Keep the immutable
  // arrival log, and cut only by the compositor's own presentation clock.
  const {frames,inversions} = presentationOrder(record.frames)
  const first = frames[0].time
  const start = from ? markTime(record, from) : first
  const stop = to ? markTime(record, to) : record.end
  assert(start >= first && stop > start && stop <= record.end)
  const count = Math.floor((stop - start) * rate / 1000)
  const samples = count * 48000 / rate
  const output = join(dir, 'picture.mp4')
  const args = ['-y','-loglevel','error','-threads','2','-f','image2pipe','-c:v','mjpeg','-framerate',String(rate),'-i','pipe:0']
  const filters = [], audio = []
  for (const [i, channel] of tracks.entries()) {
    const file = join(dir, 'channel-' + i + '.s16le')
    assert.equal((await stat(file)).size, channel.samples * 4)
    for (const part of trackParts(channel)) {
      if (!part.samples) continue
      const inside = part.anchors.filter(([, t]) => t >= start && t <= stop)
      const anchors = inside.length >= 2 ? inside : part.anchors
      assert(anchors.length >= 2, 'The audio clock did not stabilize on track ' + i)
      const offsets = anchors.map(([n,t]) => t - n * 1000 / channel.rate)
      const base = quantile(offsets, .5)
      const time = base + 1000 * part.start / channel.rate + align
      const delay = Math.max(0, Math.round((time - start)*48))
      const trim = Math.max(0, Math.round((start - time)*channel.rate/1000))
      // Check the gap before the following run, even if the requested
      // cut lies entirely inside that gap and neither run would be mixed.
      const lost = channel.gaps.filter(([n,len]) => (!channel.spans || n+len === part.start) &&
        base+(n+len)*1000/channel.rate+align > start && base+n*1000/channel.rate+align < stop)
      if (channel.spans) assert(!lost.length, 'Unexplained missing audio on track ' + i)
      if (delay >= samples || trim >= part.samples) continue
      const drift = quantile(offsets.map(x => Math.abs(base - x)), .95)
      assert(drift < 35, 'Clock discontinuity. Review the source recording')
      args.push('-f','s16le','-ar',String(channel.rate),'-ac','2','-i',file)
      const k = audio.length
      const cut = 'atrim=start_sample=' + (part.offset + trim) + ':end_sample=' + (part.offset + part.samples)
      filters.push('['+(k+1)+':a]'+cut+',asetpts=PTS-STARTPTS,aresample=48000,adelay='+delay+'S:all=1,apad,atrim=end_sample='+samples+'[t'+k+']')
      audio.push({index:i, trim:part.offset + trim, delay, drift, lost})
    }
  }
  assert(audio.length > 0)
  filters.push(audio.map((_,i)=>'[t'+i+']').join('')+'amix=inputs='+audio.length+':normalize=0:duration=longest[a]')
  args.push('-filter_complex_threads','2','-filter_complex',filters.join(';'),'-map','0:v','-map','[a]',
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
    '-c:v','libx264','-preset','fast','-crf',String(crf),'-pix_fmt','yuv420p','-threads',String(threads),
    '-c:a','aac','-b:a','256k','-movflags','+faststart',output)
  const ff = spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']})
  const exit = once(ff,'exit')
  let previous, index = 0, changed = 0, last = -1
  const present = []
  try {
    for (let i = 0; i < count; i++) {
      const at = start + i * 1000 / rate
      while (index + 1 < frames.length && frames[index + 1].time <= at) index++
      if (index !== last) {
        previous = await readFile(join(dir, 'frames', frames[index].id))
        last = index
        changed++
      }
      present.push(index)
      if (!ff.stdin.write(previous)) await once(ff.stdin,'drain')
    }
    ff.stdin.end()
    assert.equal((await exit)[0],0)
  } finally {
    if (ff.exitCode === null) ff.kill()
  }
  const [v,a] = probe(output)
  assert.deepEqual([v.width,v.height,Number(v.nb_frames),a.channels,Number(a.sample_rate)], [width,height,count,2,48000])
  assert(Math.abs(Number(a.duration) - count / rate) < .003)
  const onScreen = frames.filter(f => f.time >= start && f.time <= stop)
  const times = onScreen.slice(1).map((f, i) => f.time - onScreen[i].time)
  const summary = {width,height,rate,start,stop,count,changed,audio,align,firstFrame:first,inversions,captured:onScreen.length,
    capturedPerSecond:1000 * onScreen.length / (stop-start),p95:quantile(times,.95),slowest:quantile(times,1)}
  await writeFile(join(dir, 'timing.json'),JSON.stringify({summary,present},null,1))
  await rename(output, join(dir, 'gameplay.mp4'))
  return summary
}

if (import.meta.main) {
  const {RATE, FROM, TO, ALIGN, THREADS, CRF} = process.env
  console.log(JSON.stringify(await develop(process.argv[2], {rate:+RATE||30, from:FROM, to:TO, align:+ALIGN||0,
    threads:+THREADS||3, crf:+CRF||15})))
}

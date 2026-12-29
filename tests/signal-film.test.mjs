import assert from 'node:assert/strict'
import {readFileSync, statSync} from 'node:fs'
import {test} from 'node:test'
import {ranges,speed,duration,captions} from '../tools/first-call.mjs'
import {openingFiles} from '../tools/portable/build.mjs'

const src = file => new URL('../Cinema/Signal/' + file, import.meta.url)
const read = file => readFileSync(src(file), 'utf8')
const cut = JSON.parse(read('edit.json'))

test('the opening runs for 90 seconds with contiguous, distinct camera takes', () => {
  const {width, height, safe, rate, frames, shots} = cut
  assert.deepEqual([width, height, safe, rate, frames / rate], [4096, 2160, 1844, 24, 90])
  const used = new Set()
  let next = 0
  for (const {name, start, first, count} of shots) {
    assert.match(name, /^[a-z]+(?:-[a-z]+)*$/)
    assert.ok(!used.has(name), 'Repeated camera ' + name)
    used.add(name)
    assert.equal(start, next, name)
    assert.ok(Number.isInteger(first) && first > 0, name)
    assert.ok(Number.isInteger(count) && count > 0, name)
    next += count
  }
  assert.equal(next, frames)
})

const seconds = value => {
  const [hh, mm, ss] = value.split(':').map(Number)
  return hh * 3600 + mm * 60 + ss
}
const normalize = text => text.toLowerCase().replace(/\[.*?\]|[^a-z0-9]/g, '')

test('English subtitles follow the actual words in each trimmed, retimed recording', () => {
  const {takes} = JSON.parse(read('audio/takes.json'))
  const {lines} = JSON.parse(read('dialogue.json'))
  const [header, ...cues] = read('briefing.vtt').trim().split(/\r?\n\r?\n/)
  assert.equal(header, 'WEBVTT')
  assert.equal(cues.length, lines.length)
  let previous = 0
  for (const [i, [take, first, last, start, speed, , until, text]] of lines.entries()) {
    const [range, ...rows] = cues[i].split(/\r?\n/)
    const [on, off] = range.split(' --> ').map(seconds)
    const recording = takes[take]
    assert.ok(statSync(src('audio/' + take + '.mp3')).size > 0)
    assert.ok(first >= 0 && first < last && last <= recording.seconds)
    const words = recording.words.filter(([token, t]) => t >= first && t < last && !/[\[\]]/.test(token))
    assert.equal(normalize(words.map(([token]) => token).join(' ')), normalize(text), text)
    assert.equal(rows.join('\n'), text)
    assert.ok(rows.length <= 2 && rows.every(row => row.length <= 40), text)
    assert.ok(on >= previous && off - on >= 1.15 && off <= cut.frames / cut.rate, text)
    assert.equal(Math.round(off * 1000), Math.round(until * 1000))
    const onset = start + (words[0][1] - first) / speed
    assert.ok(Math.abs(onset - on) <= .12, text)
    previous = off
  }
})

const short = JSON.parse(read('short/edit.json'))

test('First Call keeps June, the threat, both choices and their cost in fifteen synchronized cues',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  assert.equal(openingFiles(html).name,'first-call')
  assert(Math.abs(duration-35.5)<.04)
  const source=read('short/dispatch.vtt')
  const cues=captions(source).trim().split(/\r?\n\r?\n/).slice(1)
  assert.equal(cues.length,15)
  let i=0,offset=0,previous=0
  const body=[]
  for(const [a,b] of ranges){
    for(const cue of source.trim().split(/\r?\n\r?\n/).slice(1)){
      const [times,...original]=cue.split(/\r?\n/)
      const [start,end]=times.split(' --> ').map(seconds)
      if(start<a/short.rate||end>b/short.rate)continue
      const [timing,...rows]=cues[i++].split('\n')
      const [on,off]=timing.split(' --> ').map(seconds)
      assert.equal(normalize(rows.join(' ')),normalize(original.join(' ')))
      assert(rows.length<=2&&rows.every(row=>row.length<=40))
      assert(Math.abs(on-(start+offset-a/short.rate)/speed)<.00051)
      assert(Math.abs(off-(end+offset-a/short.rate)/speed)<.00051)
      assert(on>=previous&&off-on>1&&off<=duration)
      previous=off
      body.push(rows.join(' '))
    }
    offset+=(b-a)/short.rate
  }
  assert.equal(i,cues.length)
  const story=body.join(' ')
  for(const line of ['[June] I need an ambulance.', 'Ada blocked the call.', 'June died.',
    'shut down the whole power grid', 'In ten minutes, even the hospitals go dark.',
    'the last human here', 'Convince two of them to vote no.', 'one digit from each',
    'Enter the code in the Plant.', 'It erases all three.'])assert(story.includes(line),line)
})

test('Dispatch uses 75 seconds of the Signal cameras and keeps the ending in sync', () => {
  const {width, height, safe, rate, frames, shots, dialogueLifts} = short
  assert.deepEqual([width, height, safe, rate, frames], [4096, 2160, 1844, 24, 1800])
  let next = 0
  for (const s of shots) {
    assert.equal(s.start, next)
    assert.ok(s.count > 0)
    next += s.count
    if (s.name === 'black') continue
    const camera = cut.shots.find(c => c.name === s.name)
    assert.ok(camera && s.first >= camera.first, s.name)
    assert.ok(s.first + (s.lighting ? 1 : s.count) <= camera.first + camera.count, s.name)
    assert.equal(s.grade, camera.grade)
  }
  assert.equal(next, frames)
  assert.equal(cut.frames - dialogueLifts.reduce((n, [a, b]) => n + b - a, 0), frames)
  for (const name of ['grid', 'radio', 'eve-final', 'title']) {
    const old = cut.shots.find(s => s.name === name)
    const now = shots.find(s => s.name === name)
    assert.equal(old.start - now.start, 282)
  }
})

test('every Dispatch caption follows the retained spoken line, including June and the mission', () => {
  const retime = t => t - short.dialogueLifts.reduce((n, [a,b]) =>
    n + Math.max(0, Math.min(t * short.rate, b) - a), 0) / short.rate
  const kept = read('briefing.vtt').trim().split(/\r?\n\r?\n/).slice(1).flatMap(cue => {
    const [time, ...lines] = cue.split(/\r?\n/)
    const [on, off] = time.split(' --> ').map(seconds).map(retime)
    return off - on < .5 ? [] : [{on, off, text: normalize(lines.join(' '))}]
  })
  const [header, ...cues] = read('short/dispatch.vtt').trim().split(/\r?\n\r?\n/)
  assert.equal(header, 'WEBVTT')
  assert.equal(cues.length, 27)
  assert.equal(cues.length, kept.length)
  let last = 0
  for (const [i, cue] of cues.entries()) {
    const [time, ...lines] = cue.split(/\r?\n/)
    const [on, off] = time.split(' --> ').map(seconds)
    assert.equal(normalize(lines.join(' ')), kept[i].text)
    assert.ok(Math.abs(on - kept[i].on) <= .00051 && Math.abs(off - kept[i].off) <= .00051, cue)
    assert.ok(on >= last && off - on >= 1.15 && off <= short.frames/short.rate)
    assert.ok(lines.length <= 2 && lines.every(l => l.length <= 40))
    last = off
  }
  assert.match(cues.join('\n'), /\[Engineer\] Ada blocked the call\./)
})

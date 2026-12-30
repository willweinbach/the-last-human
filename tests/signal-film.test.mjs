import assert from 'node:assert/strict'
import {readFileSync, statSync} from 'node:fs'
import {test} from 'node:test'
import {films,prints} from '../tools/first-call.mjs'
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

const reel = file => readFileSync(new URL('../Cinema/Afterlight/' + file,import.meta.url),'utf8')
const rolls = JSON.parse(reel('cut.json'))

test('Afterlight uses 22 independent camera rolls in three exact 30-second films',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  assert.equal(openingFiles(html).name,'first-call')
  assert.deepEqual(Object.keys(rolls),films)
  const seen=new Set()
  for(const id of films){
    const edit=rolls[id]
    assert.equal(edit.reduce((total,row)=>total+row[3],0),30*24)
    for(const [name,stage,start,count] of edit){
      assert(!seen.has(name),name)
      seen.add(name)
      assert(Number.isInteger(start)&&start>=1&&Number.isInteger(count)&&count>=24)
      const source=cut.shots.find(s=>s.name===stage)
      if(!source)assert(['meter','orbit','garden','pair','gift','horizon','line','tap','vigil'].includes(stage),stage)
    }
  }
  assert.equal(seen.size,22)
  for(const file of prints){
    const at=html.indexOf('/'+file+'?cut=')
    assert(at>0,file)
    assert.match(html.slice(at+file.length+6),/^[a-f0-9]{16}"/)
  }
  const stageAt=(id,sec)=>rolls[id].flatMap(([name,,,count])=>Array(count).fill(name))[Math.floor(sec*24)]
  // Let June finish the call and leave the crew parked in the bay.
  assert(rolls['first-call'].every(([,,,count])=>count>=3.5*24))
  for(const [time,shot] of [[0,'upstairs'],[6.9,'upstairs'],[8.1,'two-blocks'],[11.65,'heard'],
    [15,'heard'],[18,'waiting'],[21,'breath'],[25,'breath'],[26,'ten-minutes'],[29.5,'ten-minutes']])
    assert.equal(stageAt('first-call',time),shot)
  for(const [time,on,off] of [[0,'on-meter','out-meter'],[5,'on-bay','out-city'],[8,'on-road','out-bed'],
    [11,'on-earth','out-earth'],[13,'on-garden','out-garden'],[18,'on-pair','out-line'],
    [22.5,'on-gift','out-tap'],[28,'on-horizon','out-vigil']]){
    assert.equal(stageAt('daybreak',time),on)
    assert.equal(stageAt('blackout',time),off)
  }
})

test('spoken lines and sounds are captioned in order without crossing the end of a film',()=>{
  const scripts={}
  for(const id of films){
    const [header,...cues]=reel(id+'.vtt').trim().split(/\r?\n\r?\n/)
    assert.equal(header,'WEBVTT')
    let previous=0
    scripts[id]=cues.map(block=>{
      const [time,...rows]=block.split(/\r?\n/)
      const [a,b]=time.split(' --> ').map(seconds)
      assert(a>=previous&&b-a>=.72&&b<=30,block)
      assert(rows.length<=2&&rows.every(row=>row.length>0&&row.length<=41),block)
      previous=b
      return rows.join(' ')
    })
  }
  const story=scripts['first-call'].join(' ')
  assert(story.startsWith('[June] I’m upstairs. I can’t move my leg. Please, send an ambulance. Please.'))
  assert.doesNotMatch(story,/should I stay on/i)
  for(const line of ['[Call disconnects]','The ambulance was two blocks away.','You heard her, Ada.',
    '[Ada] I cut the phones to stop an attack.','June died waiting.','How many die when you cut the grid?',
    '[Heart monitor beeping]','You have ten minutes.'])
    assert(story.includes(line),line)
  assert(story.endsWith('Change our minds.'))
  assert.doesNotMatch(story,/vote no|enter the code|pull the switch/i)
  assert(story.replace(/\[[^\]]*\]/g,'').trim().split(/\s+/).length<=54)
  assert.equal(scripts.daybreak[0],scripts.blackout[0])
  assert.match(scripts.daybreak.join(' '),/dispatcher.*ambulance is on its way.*right here with you/i)
  assert.match(scripts.blackout.join(' '),/Hello\?.*Is anybody there\?.*monitor cuts out.*single drop.*candles/i)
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

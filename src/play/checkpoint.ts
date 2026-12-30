import {agents, gateNames, locations, stationNames, onFloor} from '../../shared/site.ts'
import {hiddenFiles} from '../../shared/discoveries.ts'
import {type Walking} from '../../shared/walk.ts'
import {newIncident} from '../../shared/story/core.ts'
import {approaches, cares, files, LIMIT, pledges, type Beat, type Memory, type Story} from '../../shared/story/protocol.ts'
import {messages, promisedCompany} from '../../shared/story/memory.ts'
import {choiceEvidence, witnessEvidence} from '../../shared/story/reservations.ts'
import {witnessIntent} from '../../shared/story/interpret.ts'
import {preferred} from '../../shared/story/bargain.ts'
import {destination, type Destination} from './map-targets.ts'
import {heardMotive} from './arguments.ts'
import {hintLifetime, type RouteState} from './navigation.ts'
import type {OpeningRecord} from '../radio/arrival.ts'

// One unfinished shift in this tab. Never copy the game object wholesale.
// In particular no recordings, transcripts, typed drafts, names, quotations,
// open microphone or unfinished confirmation should survive a navigation.
export const tabKey = 'kestrel.shift.v1'
const entryKey = 'kestrel.intro.v1'
type Intro = 'watched' | 'skipped' | 'briefing'

// The browser can evict a tab between the last film frame and the first
// playable checkpoint. This short-lived marker contains no player input.
export function markEntry(seed?: number, intro?: Intro) {
  try {
    if (seed !== undefined && intro)
      sessionStorage.setItem(entryKey, JSON.stringify({seed, intro, at: Date.now()}))
    else sessionStorage.removeItem(entryKey)
  } catch { /* Storage is optional, including in embedded browsers. */ }
}
export function pendingEntry(seed?: number): {seed: number, intro: Intro} | undefined {
  try {
    const raw = sessionStorage.getItem(entryKey)
    if (!raw || raw.length > 128) return
    const entry = JSON.parse(raw)
    const age = Date.now() - entry.at
    if (Number.isSafeInteger(entry.at) && age >= 0 && age < 300_000 &&
        Number.isInteger(entry.seed) && entry.seed >= 0 && entry.seed <= 0xffffffff &&
        (seed === undefined || seed === entry.seed) &&
        ['watched','skipped','briefing'].includes(entry.intro))
      return {seed: entry.seed, intro: entry.intro}
  } catch { /* Ignore stale or unreadable data. */ }
}
const storyKeys = [
  't', 'introductoryRound', 'room', 'visited', 'notesRead', 'seen', 'active', 'inventory', 'signedAt',
  'tape', 'feed', 'transfer', 'manual', 'patched', 'stay', 'trial', 'faults', 'audit', 'release',
  'access', 'testimony', 'sequence', 'corruptions', 'bridged', 'refusal', 'safety', 'checked', 'warning',
  'triggerAt', 'gates', 'unlocked', 'codeEntry', 'codeError'
] as const
const memoryKeys = [
  'dawn', 'dawnRetraction', 'mark', 'conversationTurns', 'hinted', 'cluePin', 'digit', 'reprisal',
  'heard', 'testimonyFrom', 'actionLog', 'concerns', 'moves', 'trust', 'misreads', 'closings', 'relisten', 'turns', 'repliesOwed',
  'threats', 'falsehoods', 'regrets', 'addressed', 'petition', 'stance', 'reason', 'convincedAt',
  'guide', 'open', 'acting', 'next', 'actions', 'promisedHelp', 'filterPaused', 'metAt', 'cautioned', 'alternativePledge'
] as const
const alternativeSources = [...pledges, 'dawn'] as const

function fields<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  const result = {} as Pick<T, K>
  for (const key of keys) if (Object.hasOwn(source, key)) result[key] = source[key]
  return result
}
function facts(m: Memory) {
  const d = m.debate
  const appearance = m.offers.filter(p => p.target === 'testify' && (p.said
    ? witnessIntent(p.said) === true : m.recalled?.appearance.includes(p.at))).map(p => p.at)
  return {
    ...fields(m, memoryKeys),
    signed: !!m.message,
    recalled: {
      choice: choiceEvidence(m)?.yes,
      witness: witnessEvidence(m)?.yes,
      company: promisedCompany(m)?.at,
      lastAt: m.history.at(-1)?.at ?? m.recalled?.lastAt,
      preference: preferred(m),
      // Preserve which quick replies are available without storing dialogue.
      heardMotive: heardMotive(m),
      appearance
    },
    offers: m.offers.map(o => fields(o, ['target','at','status','changed','handedOver','retracted'])),
    debate: d && {harm: !!d.harm, alternative: !!d.alternative, clue: d.clue}
  }
}

function event(b: Beat): Beat {
  // A robot can echo the player's words, even on an unsolicited call.
  // The log needs its timing and signal, never its audio transcript.
  const text = b.type === 'call' ? 'Incoming call.' : b.type === 'reply' ? 'Radio contact.' : b.text
  const detail = b.signal?.startsWith('reprisal-') ? b.detail : undefined
  return {...fields(b, ['type','at','from','atStation','target','signal','until']), text, detail}
}
function state(s: Story, w: Walking, opening: OpeningRecord, route: RouteState | Destination = {}) {
  const {pin, followingTip, silenced, hintUntil, hintLevel}: RouteState = typeof route === 'string' ? {pin: route} : route
  return {
    seed: s.seed, world: fields(s, storyKeys),
    people: agents.map(id => facts(s.people[id])), log: s.log.map(event),
    pose: [w.x, w.z, w.yaw, w.pitch], doors: gateNames.map(id => fields(w.doors[id], ['open','target','held','blocked'])),
    pin, followingTip, silenced, hintUntil, hintLevel, opening
  }
}
export type Checkpoint = ReturnType<typeof state>
export function saveShift(s: Story, w: Walking, opening: OpeningRecord, route?: RouteState | Destination) {
  if (s.ending || s.t >= LIMIT) return ''
  return JSON.stringify(state(s, w, opening, route))
}
const finite = (n: number) => Number.isFinite(n)
const within = (n: number, a: number, b: number) => finite(n) && n >= a && n <= b
const one = <T extends string>(options: readonly T[], value: unknown) => options.includes(value as T)
const optional = <T extends string>(options: readonly T[], value: unknown) => value === undefined || one(options, value)
const list = <T extends string>(options: readonly T[], value: unknown) =>
  Array.isArray(value) && value.every(item => one(options, item))
const flag = (value: unknown) => typeof value === 'boolean'
const short = (value: unknown) => typeof value === 'string' && value.length <= 1800
const times = (values: (number|undefined)[]) => values.every(t => t === undefined || finite(t))
const reasons = ['init','safe','witness','audit','record','standby','mercy','copy','self','fear','pledge',
  'recall','exposed','rearmed','persuaded']

function validPerson(m: Checkpoint['people'][number]) {
  const r = m.recalled
  const d = m.debate
  const dawn = ['memory', 'defence']
  return one(reasons,m.reason) && one(['connect','withdraw'],m.stance) &&
    list(cares,m.concerns) && list(files,m.heard) && list(agents,m.testimonyFrom) && list(approaches,m.moves) &&
    optional(stationNames,m.mark) && optional(stationNames,m.guide) &&
    optional(hiddenFiles,m.hinted) && optional(hiddenFiles,m.cluePin) && optional(dawn,m.dawn) &&
    optional(alternativeSources,m.alternativePledge) &&
    (!m.dawnRetraction || one(dawn,m.dawnRetraction.promise) && flag(m.dawnRetraction.afterVote)) &&
    (!m.reprisal || one(['warning','active'],m.reprisal.phase) && finite(m.reprisal.since) && finite(m.reprisal.until) && times([m.reprisal.jolt]) &&
      one(['threat','lie','insult','broken'],m.reprisal.cause)) &&
    (m.digit === undefined || Number.isInteger(m.digit) && within(m.digit,0,9)) &&
    [m.addressed,m.petition,m.open,m.acting,m.promisedHelp,m.cautioned,m.signed].every(flag) &&
    [m.trust,m.turns,m.threats,m.falsehoods,m.regrets,m.convincedAt,m.next,m.actions,m.metAt].every(finite) &&
    Array.isArray(m.actionLog) && m.actionLog.every(short) &&
    (!d || flag(d.harm) && flag(d.alternative) && optional(files,d.clue)) &&
    Array.isArray(r.appearance) && r.appearance.every(finite) && optional(pledges,r.preference) &&
    times([r.company,r.lastAt,m.conversationTurns,m.repliesOwed]) &&
    [m.misreads,m.closings].every(n => n === undefined || Number.isInteger(n) && within(n,0,2)) &&
    [r.witness,r.choice,r.heardMotive,m.relisten].every(v => v === undefined || flag(v)) &&
    Array.isArray(m.offers) && m.offers.every(p => one(pledges,p.target) &&
      one(['open','honored','released','broken'],p.status) && finite(p.at) && finite(p.changed))
}
const feeds = ['idle','dispatch','cradle']
function valid(c: Checkpoint) {
  const w = c.world, o = c.opening
  return Number.isInteger(c.seed) && within(c.seed,0,0xffffffff) && within(w.t,0,LIMIT) && w.t < LIMIT &&
    [w.signedAt,w.audit,w.corruptions,w.triggerAt,w.faults].every(finite) &&
    [w.manual,w.patched,w.stay,w.release,w.access,w.testimony,w.bridged,w.refusal,w.safety,w.checked,w.warning].every(flag) &&
    [w.unlocked,w.codeError].every(v => v === undefined || flag(v)) &&
    optional(agents,w.active) && one(locations,w.room) && list(locations,w.visited) && list(locations,w.notesRead ?? []) &&
    list(stationNames,w.seen) && list(files,w.inventory) &&
    (w.codeEntry === undefined || typeof w.codeEntry === 'string' && /^\d{0,3}$/.test(w.codeEntry)) &&
    one(feeds,w.feed) && one(['rack','held','case','copy'],w.tape) &&
    (!w.transfer || one(feeds,w.transfer.for) && one(agents,w.transfer.from) && finite(w.transfer.until)) &&
    Array.isArray(w.trial) && w.trial.length === 3 && w.trial.every(Number.isInteger) &&
    Array.isArray(w.sequence) && w.sequence.length <= 4 && w.sequence.every(Number.isInteger) &&
    list(gateNames,Object.keys(w.gates)) && list(agents,Object.values(w.gates)) &&
    c.people.length === agents.length && c.people.every(validPerson) &&
    c.pose.length === 4 && c.pose.every(finite) && onFloor(c.pose[0],c.pose[1]) && Math.abs(c.pose[3]) < 1.6 &&
    c.doors.length === gateNames.length && c.doors.every(d => flag(d.blocked) && within(d.open,0,1) &&
      within(d.target,0,1) && within(d.held,0,2)) &&
    [o.first,o.heard,o.asked].every(flag) && list(agents,o.introduced) &&
    times([o.playedAt,o.officeAt,o.opsAt,o.moved,o.lastStart,w.introductoryRound]) &&
    (c.followingTip === undefined || flag(c.followingTip)) && optional(stationNames,c.silenced) &&
    (c.hintUntil === undefined || within(c.hintUntil,0,w.t+hintLifetime)) &&
    (c.hintLevel === undefined || Number.isInteger(c.hintLevel) && within(c.hintLevel,1,3)) &&
    (c.pin === undefined || short(c.pin)) && c.log.every(b => within(b.at,0,w.t) && short(b.type) && short(b.text) &&
      optional(agents,b.from) && optional(stationNames,b.target) && optional(stationNames,b.atStation) &&
      (b.signal === undefined || short(b.signal)) && (b.detail === undefined || short(b.detail)))
}

// Decode against a fresh instance. Never merge unknown keys from storage
// onto the running game, the case or a class instance.
export function readShift(raw: string | null, seed?: number) {
  if (!raw || raw.length > 1_000_000) return
  try {
    const c: Checkpoint = JSON.parse(raw)
    if (!valid(c) || seed !== undefined && c.seed !== seed) return
    const s = newIncident(c.seed)
    Object.assign(s, fields(c.world,storyKeys))
    s.log = c.log.map(event)
    agents.forEach((id, i) => {
      const m = s.people[id], saved = c.people[i], d = saved.debate
      Object.assign(m, fields(saved,memoryKeys))
      m.message = saved.signed ? messages[id] : ''
      m.recalled = saved.recalled
      m.offers = saved.offers.map(p => ({
        ...fields(p,['target','at','changed','status','retracted','handedOver']), said:''
      }))
      if (d) m.debate = {harm: d.harm ? 'risk' : undefined,
        alternative: d.alternative ? 'alternative' : undefined, clue:d.clue}
    })
    const pin = c.pin ? destination(s,c.pin) : undefined
    return {story:s, pose:c.pose, doors:c.doors, opening:c.opening, pin,
      followingTip:c.followingTip, silenced:c.silenced, hintUntil:c.hintUntil, hintLevel:c.hintLevel}
  } catch {
    // An obsolete or truncated checkpoint must never prevent Begin Shift.
    return
  }
}
export type Resume = NonNullable<ReturnType<typeof readShift>>

export function restorePosition(w: Walking, saved: Resume) {
  gateNames.forEach((id, n) => Object.assign(w.doors[id],fields(saved.doors[n],['held','open','target','blocked'])))
  // Stationary open doors won't trigger a motor update on the next step.
  w.refresh()
  const [x,z,yaw,pitch] = saved.pose
  w.set(x,z,yaw,pitch)
}

export function tabShift(seed?: number) {
  try { return readShift(sessionStorage.getItem(tabKey),seed) } catch { return }
}
export function storeShift(raw: string) {
  try {
    if (raw) sessionStorage.setItem(tabKey,raw)
    else sessionStorage.removeItem(tabKey)
    return true
  } catch { return false }
}


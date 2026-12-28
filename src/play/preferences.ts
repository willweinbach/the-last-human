import {newIncident} from '../../shared/story/core.ts'
import {standard, loadLayout} from './keyboard.ts'
import type {Quality} from '../scene/camera.ts'
import {selectPicture, type Picture} from './picture.ts'

export const defaults = {
  keys: standard(),
  picture: 'automatic' as Picture,
  quality: 'high' as Quality,
  fourK: false,
  sensitivity: 1,
  fov: 66,
  captions: true,
  captionSize: 1,
  contrast: false,
  reduced: false,
  autoRoute: true,
  confirmTap: false,
  toggleRun: false,
  touch: false,
  invert: false,
  drag: false,
  muted: false,
  master: 0.85,
  effects: 1,
  music: 0.78,
  voice: 1,
  audible: true
}
export type Preferences = typeof defaults
export function configureGraphics(pref: Preferences, query: URLSearchParams) {
  const quality = query.get('q')
  if (quality === 'compact' || quality === 'standard' || quality === 'high') pref.quality = quality
  const fourK = query.get('fourK')
  if (fourK === '1' || fourK === '0') pref.fourK = fourK === '1'
  return fourK === '1' || fourK === '0' || quality === 'compact' || quality === 'standard' || quality === 'high'
}
export const useFourK = (pref: Preferences) => pref.quality === 'high' && pref.fourK

const storage = 'kestrel.controls.v4'
const previousStorage = 'kestrel.controls.v3'
const legacyStorage = 'kestrel.controls.v2'
const bounds: Partial<Record<keyof Preferences, [number, number]>> = {
  sensitivity: [0.25, 2.5],
  fov: [52, 90],
  captionSize: [0.85, 1.6]
}
export function restorePreferences(raw: unknown, touch: boolean, reduced: boolean, legacyArrowLook = false, legacyTalk = false): Preferences {
  const pref: Preferences = {...defaults, keys: standard(), touch, reduced, quality: touch ? 'compact' : 'high'}
  if (!raw || typeof raw !== 'object') return pref
  const saved = raw as Record<string, unknown>
  for (const key of Object.keys(pref) as (keyof Preferences)[]) {
    const value = saved[key]
    if (key === 'keys') {
      pref.keys = loadLayout(value, legacyArrowLook, legacyTalk)
      continue
    }
    if (key === 'touch' || key === 'picture' || typeof pref[key] !== typeof value) continue
    if (key === 'quality' && value !== 'high' && value !== 'standard' && value !== 'compact') continue
    if (typeof value === 'number') {
      const [min, max] = bounds[key] ?? [0, 1]
      if (!Number.isFinite(value) || value < min || value > max) continue
    }
    Object.assign(pref, {[key]: value})
  }
  if (typeof saved.picture === 'string' && selectPicture(pref, saved.picture)) return pref
  if (pref.quality === 'high' && pref.fourK) pref.picture = '4k'
  else if (pref.quality === 'standard') pref.picture = 'balanced'
  else if (pref.quality === 'compact' && !touch) pref.picture = 'light'
  return pref
}
export function preferences(): Preferences {
  let saved: unknown
  let legacyArrowLook = false
  let legacyTalk = false
  try {
    const current = localStorage.getItem(storage)
    const previous = current === null ? localStorage.getItem(previousStorage) : null
    legacyArrowLook = current === null && previous === null
    legacyTalk = current === null
    saved = JSON.parse(current ?? previous ?? localStorage.getItem(legacyStorage) ?? '{}')
  } catch {
    /* Private sessions can decline local storage. */
  }
  return restorePreferences(
    saved,
    matchMedia('(pointer: coarse)').matches,
    matchMedia('(prefers-reduced-motion: reduce)').matches,
    legacyArrowLook,
    legacyTalk
  )
}
export function save(pref: Preferences) {
  const {touch, ...rest} = pref
  try {
    localStorage.setItem(storage, JSON.stringify(rest))
  } catch {
    /* Keep these choices for this visit. */
  }
}

export function caseSeed(value: string | null) {
  const trimmed = value?.trim()
  if (trimmed && /^\d{1,10}$/.test(trimmed) && Number(trimmed) <= 4294967295) return Number(trimmed)
}
export function randomSeed() {
  return Math.floor(Math.random() * 1_000_000)
}
// Keep a deliberately replayed seed identical. A fresh case changes the
// first destination and the fault in June’s log, even on adjacent plays.
export function anotherCase(previous: number, draw = randomSeed) {
  const current = newIncident(previous)
  const distinct = (candidate: number) => {
    const next = newIncident(candidate)
    return next.people.ada.priority !== current.people.ada.priority && next.case.fault !== current.case.fault
  }
  for (let i = 0; i < 24; i++) {
    const candidate = draw()
    if (distinct(candidate)) return candidate
  }
  // A stalled random source cannot freeze the menu. These three cases
  // have three different opening requests and three different faults.
  return [0, 1, 2].find(distinct) ?? (previous + 1) % 1_000_000
}

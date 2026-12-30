import {pixelRatio, raster, type Sizing} from '../scene/raster.ts'
import type {Preferences} from './preferences.ts'

export const pictures = {automatic: 'Automatic', '4k': '4K', balanced: 'Balanced', light: 'Light'}
export type Picture = keyof typeof pictures

export function selectPicture(p: Preferences, choice: string) {
  if (!Object.hasOwn(pictures, choice)) return false
  p.picture = choice as Picture
  p.quality = choice === 'balanced' ? 'standard' :
    choice === 'light' || (choice === 'automatic' && p.touch) ? 'compact' : 'high'
  p.fourK = choice === '4k'
  return true
}

export function pictureSize(p: Preferences, sizing: Sizing, w: number, h: number, deviceScale: number, limit = 8192) {
  const ratio = pixelRatio(p.quality, deviceScale)
  return raster(Math.floor(w * ratio), Math.floor(h * ratio), p.quality, p.fourK, limit, sizing)
}

// Ignore loading hitches, focus changes and short dips. A single sustained
// slow spell can reduce the render targets once per shift. Never change a
// saved preference or rebuild the scene as part of this measurement.
export const WARMUP_SECONDS = 2.5
export const SAMPLE_SECONDS = 4
export const SLOW_FRAME_SECONDS = 1 / 28
export const SLOW_PROPORTION = .75
export const MINIMUM_FRAMES = 24
export const STALL_SECONDS = .5

export class PictureTiming {
  private frames = 0
  private slow = 0
  private elapsed = 0
  private waiting = 0
  reduced = false

  reset() {
    this.elapsed = this.frames = this.slow = this.waiting = 0
  }

  sizing(p: Preferences, overridden: boolean): Sizing {
    if (overridden || p.picture !== 'automatic' || p.quality !== 'high') return 'fixed'
    return this.reduced ? 'reduced' : 'native'
  }

  sample(delta: number, allowed: boolean, drawing = true) {
    if (this.reduced) return false
    if (!allowed || !(delta > 0 && delta <= STALL_SECONDS)) {
      this.reset()
      return false
    }
    this.elapsed += delta
    if (this.elapsed <= WARMUP_SECONDS) return false
    // The browser can deliver a steady 60 Hz tick while the device is
    // still drawing the previous two frames. Count actual submissions.
    this.waiting += delta
    if (!drawing) return false
    this.frames++
    if (this.waiting > SLOW_FRAME_SECONDS) this.slow++
    this.waiting = 0
    if (this.elapsed < WARMUP_SECONDS + SAMPLE_SECONDS || this.frames < MINIMUM_FRAMES) return false
    this.reduced = this.slow / this.frames >= SLOW_PROPORTION
    this.reset()
    return this.reduced
  }
}

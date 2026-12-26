import {Radio} from '../radio/index.ts'
import {Sound} from '../audio/index.ts'
import type {Preferences} from './preferences.ts'
export {Radio, Sound}

export function configure(sound: Sound | undefined, radio: Radio | undefined, p: Preferences) {
  sound?.settings(p)
  radio?.setAudible(p.audible && !p.muted)
  radio?.setVolume(p.muted ? 0 : p.master * p.voice)
}

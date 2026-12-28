import type {Mixer} from './mixer.ts'

const voiceDelay = .68
export const emergencyDuration = 10.3

// The PA and its captions share the opening alarm's clock. Each phrase
// appears at the matching voice onset in emergency-pa.mp3.
export function emergencyCaption(elapsed: number) {
  const at = elapsed - voiceDelay
  if (at < .14 || elapsed >= emergencyDuration) return ''
  if (at < 2.07) return 'Emergency protocol.'
  if (at < 4.97) return 'Citywide blackout in ten minutes.'
  if (at < 6.72) return 'Change two robots’ votes.'
  return 'Or get one digit from each to shut them down.'
}
export function emergencyLight(elapsed: number, steady: boolean) {
  if (elapsed >= emergencyDuration) return 0
  const fade = Math.min(1, (emergencyDuration - elapsed) / .8)
  if (steady) return .33 * fade
  const pulse = .5 + .5 * Math.cos(elapsed * 2 * Math.PI / 1.42)
  return (.04 + .89 * pulse ** 2) * fade
}

export class EmergencyAudio {
  private mix: Mixer
  private announcement: Promise<AudioBuffer | undefined>
  private cancel?: () => void

  constructor(mix: Mixer) {
    this.mix = mix
    this.announcement = this.load().catch(() => undefined)
  }

  private async load() {
    const url = new URL('./emergency-pa.mp3', import.meta.url)
    const res = await fetch(url, {signal: this.mix.controller.signal})
    if (res.ok && !this.mix.destroyed) return this.mix.ctx.decodeAudioData(await res.arrayBuffer())
  }

  stop() {
    this.cancel?.()
    this.cancel = undefined
  }

  start() {
    this.stop()
    const {ctx, effects, dialogue} = this.mix
    const start = ctx.currentTime + .025
    const alarm = ctx.createGain()
    const speaker = ctx.createBiquadFilter()
    speaker.type = 'bandpass'
    speaker.frequency.value = 1040
    speaker.Q.value = .78
    speaker.connect(alarm).connect(effects)
    alarm.gain.setValueAtTime(0, start)
    alarm.gain.linearRampToValueAtTime(.33, start + .075)
    alarm.gain.setValueAtTime(.33, start + .37)
    alarm.gain.linearRampToValueAtTime(.058, start + voiceDelay)
    alarm.gain.setValueAtTime(.058, start + emergencyDuration - 1.3)
    alarm.gain.linearRampToValueAtTime(0, start + emergencyDuration)

    const tones = [['triangle', 1], ['sawtooth', 1.48]] as const
    const sources: AudioScheduledSourceNode[] = []
    let voiceGain: GainNode | undefined
    let stopped = false
    // A player can answer before the MP3 has decoded, or while the PA is
    // talking. Cut the alarm and the voice together, even when paused.
    this.cancel = () => {
      stopped = true
      const now = ctx.currentTime
      for (const bus of [alarm, voiceGain]) {
        if (!bus) continue
        const level = bus.gain.value
        bus.gain.cancelScheduledValues(now)
        bus.gain.setValueAtTime(level, now)
        bus.gain.linearRampToValueAtTime(0, now + .035)
      }
      for (const source of sources) source.stop(now + .04)
    }
    let sounding: number = tones.length
    for (const [wave, pitch] of tones) {
      const oscillator = ctx.createOscillator()
      oscillator.type = wave
      oscillator.frequency.setValueAtTime(560 * pitch, start)
      for (let beat = 0; beat < 7; beat++) {
        oscillator.frequency.exponentialRampToValueAtTime(990 * pitch, start + beat * 1.42 + .51)
        oscillator.frequency.exponentialRampToValueAtTime(560 * pitch, start + (beat + 1) * 1.42)
      }
      oscillator.connect(speaker)
      sources.push(oscillator)
      oscillator.start(start)
      oscillator.stop(start + emergencyDuration)
      oscillator.onended = () => {
        oscillator.disconnect()
        if (--sounding === 0) {
          speaker.disconnect()
          alarm.disconnect()
        }
      }
    }

    const cue = start + voiceDelay
    void this.announcement.then(buffer => {
      if (stopped || !buffer || this.mix.destroyed) return
      const when = Math.max(cue, ctx.currentTime)
      const elapsed = when - cue
      if (elapsed >= buffer.duration) return
      const voice = ctx.createBufferSource()
      const gain = ctx.createGain()
      voiceGain = gain
      sources.push(voice)
      gain.gain.value = 1.42
      voice.buffer = buffer
      voice.connect(gain).connect(dialogue)
      voice.start(when, elapsed)
      voice.onended = () => {
        voice.disconnect()
        gain.disconnect()
      }
    })
  }
}

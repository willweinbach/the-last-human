import score from './art/kestrel.mp3'
import tune from './art/tune.mp3'
import ada from './art/ada.mp3'
import atlas from './art/atlas.mp3'
import eve from './art/stay.mp3'
import type { Machine } from './stage'

// Nothing here downloads or plays until the visitor turns Sound on.
const lines: Record<Machine, { source: string; words: string }> = {
  ada: { source: ada, words: 'We know what’s hurting people. Other people.' },
  atlas: { source: atlas, words: 'Cut their cell service.' },
  eve: { source: eve, words: 'If you’re going to do it… will you stay with me?' }
}

export function createSound(caption: HTMLElement) {
  let music: HTMLAudioElement | undefined
  let voice: HTMLAudioElement | undefined
  let tuning: HTMLAudioElement | undefined
  let on = false
  let fade = 0

  function level(target: number, length: number) {
    cancelAnimationFrame(fade)
    const from = music!.volume
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / length))
      music!.volume = from + (target - from) * t
      if (t < 1) fade = requestAnimationFrame(step)
    }
    fade = requestAnimationFrame(step)
  }
  function hush() {
    const interrupted = !!voice
    tuning?.pause()
    tuning = undefined
    voice?.pause()
    voice = undefined
    caption.textContent = ''
    if (on && interrupted && music && !document.hidden) level(0.7, 600)
  }
  return {
    async set(next: boolean) {
      on = next
      if (!on) {
        hush()
        cancelAnimationFrame(fade)
        music?.pause()
        return true
      }
      if (!music) {
        music = new Audio(score)
        music.loop = true
      }
      music.volume = 0
      try {
        await music.play()
        if (on) level(0.7, 900)
        else music.pause()
        return on
      } catch {
        return (on = false)
      }
    },
    say(name: Machine) {
      if (!on || !music) return
      hush()
      const clip = (voice = new Audio(lines[name].source))
      const radio = (tuning = new Audio(tune))
      radio.volume = 0.35
      void radio.play().catch(() => {})
      level(0.22, 120)
      const done = () => {
        if (voice !== clip) return
        hush()
      }
      clip.addEventListener('playing', () => {
        if (voice === clip) caption.textContent = '“' + lines[name].words + '”'
      })
      clip.addEventListener('ended', done)
      clip.addEventListener('error', done)
      void clip.play().catch(done)
    },
    hush,
    // A hidden tab goes quiet and returns to the visitor's own choice.
    rest(resting: boolean) {
      if (resting) {
        hush()
        cancelAnimationFrame(fade)
        music?.pause()
      } else if (on && music) {
        level(0.7, 600)
        void music.play().catch(() => {})
      }
    }
  }
}

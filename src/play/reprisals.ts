import {agents, agentName, type Agent} from '../../shared/site.ts'
import {blocked, effectEnd, repairHint, secondsUntil, warningSeconds} from '../../shared/story/reprisal.ts'
import type {Story} from '../../shared/story/protocol.ts'

const effects = {
  ada: ['will cut the lights', 'cut the lights'],
  atlas: ['will block file sharing', 'blocked file sharing'],
  eve: ['will speed up the clock', 'sped up the clock']
}

// The radio keeps its DOM while the player types. Each robot has its own
// button so a phase change never replaces another robot under the pointer.
export const reprisalPanel = `<aside class="reprisals" aria-label="Robot threats" hidden>
  ${agents.map(id => `<button type="button" data-go="respond/${id}" aria-haspopup="dialog" hidden>
    <span aria-live="polite" aria-atomic="true"><strong></strong><span></span></span>
    <time role="timer"></time>
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path d="m5 3 5 5-5 5" stroke="currentColor" stroke-width="2" fill="none"/></svg>
  </button>`).join('')}
</aside>`

// A jolt looks like the full penalty until its few seconds are up.
const shown = (s: Story, id: Agent) => blocked(s, id) ? 'active' : 'warning'

export function updateReprisals(panel: HTMLElement, s: Story) {
  if (panel.hidden && agents.every(id => !s.people[id].reprisal)) return
  // Keep the last reply in view when the new rows shrink the transcript.
  // Leave the scroll position alone when the player is reading older lines.
  const changed = agents.some((id, i) => {
    const effect = s.people[id].reprisal
    const button = panel.children[i] as HTMLButtonElement
    return effect ? button.hidden || button.dataset.phase !== shown(s, id) || button.dataset.cause !== effect.cause : !button.hidden
  })
  const log = changed ? panel.parentElement?.querySelector<HTMLElement>('.transcript') : undefined
  const pinned = log && log.scrollHeight - log.clientHeight - log.scrollTop < 50
  let visible = false
  for (const [i, id] of agents.entries()) {
    const effect = s.people[id].reprisal
    const button = panel.children[i] as HTMLButtonElement
    if (!effect) {
      if (!button.hidden) button.hidden = true
      continue
    }
    visible = true
    const warning = shown(s, id) === 'warning'
    const [copy, clock] = button.children
    if (button.dataset.phase !== shown(s, id) || button.dataset.cause !== effect.cause) {
      button.dataset.phase = shown(s, id)
      button.dataset.cause = effect.cause
      const title = agentName(id) + ' ' + effects[id][warning ? 0 : 1]
      copy.children[0].textContent = title
      button.title = 'Open Quick Replies for ' + agentName(id)
    }
    // The player may have just raised or lowered the safety cover while
    // this warning was on screen. Update the remedy without moving focus.
    const action = repairHint(s, s.people[id])
    if (copy.children[1].textContent !== action) copy.children[1].textContent = action
    const seconds = Math.max(1, Math.ceil(secondsUntil(s, effectEnd(s, id)!) - 1e-9))
    const leading = warning && seconds > warningSeconds
    const time = leading ? 'Warning' : warning ? 'in ' + seconds + 's' : seconds + 's left'
    if (clock.textContent !== time || button.hidden) {
      clock.textContent = time
      clock.setAttribute('aria-label', leading ? 'Warning' : (warning ? 'Starts in ' : 'Ends in ') + seconds + (seconds === 1 ? ' second' : ' seconds'))
    }
    if (button.hidden) button.hidden = false
  }
  if (panel.hidden === visible) panel.hidden = !visible
  if (log && pinned) log.scrollTop = log.scrollHeight
}

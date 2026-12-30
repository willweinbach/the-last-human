import {agentName, agents, people} from '../../shared/site.ts'
import {codeMatches, hasAllDigits, keypadChoices} from '../../shared/story/shutdown.ts'
import type {Story} from '../../shared/story/protocol.ts'

/** Use physical numbers here, independent of custom game bindings. */
export function keypadAction(code: string) {
  const match = /^(?:Numpad|Digit)([0-9])$/.exec(code)
  if (match) return 'key-' + match[1]
  if (code === 'Enter' || code === 'NumpadEnter') return 'enter'
  if (code === 'Delete' || code === 'Backspace' || code === 'Clear') return 'clear'
}

export function codeSlots(s: Story) {
  return `<div class="shutdown-slots" role="group" aria-label="Shutdown code in order">
    <span>Shutdown code</span>
    ${agents.map(id => {
      const digit = s.people[id].digit
      return `<span class="shutdown-slot${digit === undefined ? '' : ' known'}">
        ${agentName(id)} <b>${digit ?? '<span aria-hidden="true">–</span><span class="sr">unknown</span>'}</b>
      </span>`
    }).join('')}
  </div>`
}

export function keypad(s: Story) {
  if (s.ending) return ''
  const slots = codeSlots(s)
  if (s.unlocked && codeMatches(s)) return `<div class="shutdown-keypad accepted">${slots}<p role="status">Code accepted. Switch unlocked.${s.safety ? '' : ' The cover is down.'}</p></div>`
  if (!hasAllDigits(s)) {
    const missing = agents.filter(id => s.people[id].digit === undefined)
    const calls = missing.map(id =>
      `<button type="button" data-go="act/radio-${id}" aria-label="Call ${agentName(id)}">
        <span>${people[id].channel}</span>${agentName(id)}
      </button>`).join('')
    return `<div class="shutdown-keypad waiting">${slots}
      <p>Ask ${missing.length === 3 ? 'each robot' : missing.map(agentName).join(' and ')} for ${missing.length === 1 ? 'one digit' : 'one digit each'}.</p>
      <div class="shutdown-calls segments">${calls}</div>
    </div>`
  }
  const value = s.codeEntry ?? ''
  const status = s.codeError ? 'Wrong code. Try Ada, Atlas, then Eve.' : value.length === 3 ? 'Press Enter to unlock.' : 'Enter the three digits in order.'
  const boxes = agents.map((id, i) =>
    `<b${i === value.length ? ' class="current"' : ''}>${value[i] ?? '–'}</b>`).join('')
  const keys = keypadChoices(s).map(c =>
    `<button type="button" data-go="act/${c.id}"${c.disabled ? ' disabled' : ''}
      aria-keyshortcuts="${c.id === 'clear' ? 'Backspace Delete' : c.title}">${c.title}</button>`).join('')
  return `<div class="shutdown-keypad${s.codeError ? ' rejected' : ''}">${slots}
    <div class="shutdown-readout" role="status" aria-atomic="true">
      <span>${status}</span>
      <div aria-hidden="true">${boxes}</div>
      <span class="sr">${value.length} of 3 digits entered. ${value.split('').join(' ')}</span>
    </div>
    <div role="group" aria-label="Enter shutdown code" class="shutdown-keys">${keys}</div>
  </div>`
}

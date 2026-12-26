import {agents, agentName, people, type Agent} from '../../shared/site.ts'
import {description} from '../../shared/story/consoles.ts'
import {displayTime} from '../../shared/story/core.ts'
import {LIMIT, type Story, type Beat} from '../../shared/story/protocol.ts'
import {choices, commands, glyph, label, type Layout} from './keyboard.ts'
import {useFourK, type Preferences} from './preferences.ts'

export const $ = <T extends HTMLElement = HTMLElement>(selector: string, el: ParentNode = document) =>
  el.querySelector<T>(selector)!
export function text(el: HTMLElement, words: string) {
  if (el.textContent !== words) el.textContent = words
}
export function show(el: HTMLElement, active = true) {
  if (el.hidden === active) el.hidden = !active
}
const escapes: Record<string, string> = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}
export const esc = (words: string) => words.replace(/[&<>"']/g, k => escapes[k])
export const key = (k: string, layout?: Layout) =>
  `<kbd data-key="${esc(k)}">${esc(layout ? label(layout, k) : k)}</kbd>`
export const numbered = (n: number) => String(n).padStart(2, '0')
export const clockAt = (t: number) => displayTime(LIMIT - t)
export const channel = (id: Agent) => numbered(people[id].channel)
export const tint = (id: Agent) => `style="--accent:${people[id].color}"`
export function trail(log: Beat[]) {
  return log
    .map(
      b =>
        `<li><time>${clockAt(b.at)}</time><div>${b.from ? `<b ${tint(b.from)}>${agentName(b.from)} </b>` : ''}${esc(b.text)}${b.type === 'pledge' ? ` <small>${b.signal}</small>` : ''}</div></li>`
    )
    .join('')
}
export const shell = (type: string, label: string, title: string, contents: string, close = 'back') => `
  <div class="sheet ${type}" role="dialog" aria-modal="true" aria-labelledby="${type}-title">
    <header><div><div class="code">${label}</div><h2 id="${type}-title">${title}</h2></div>
      <span class="panel-time"></span>
      <button class="close" aria-label="Close" data-go="${close}">×</button>
    </header>${contents}
  </div>`

export function controls(touch: boolean, layout: Layout, context?: Story | 'briefing') {
  const briefing = context === 'briefing'
  const incident = briefing ? undefined : context
  const goal = 'You have ten minutes to convince any two agents to withdraw before the uplink sends patient files and a copy of Eve outside.'
  const packet = incident ? description(incident, 'vote') : briefing ? goal : 'Kestrel hid a failed ambulance drill. ' + goal
  const shutdown = incident
    ? description(incident, 'kill')
    : 'It stops the uplink and erases all three agents and the local archive. Anything sealed in the capsule survives.'
  const profiles = briefing
    ? {
        ada: 'Trained on emergency calls. She wants to warn crews before dispatch launches.',
        atlas: 'He audited the drill. He wants the files public so June can’t disappear again.',
        eve: 'Her memory survives restarts. At dawn they wipe it. She asks if you’ll stay.'
      }
    : {ada: 'Stop an unsafe dispatch rollout.', atlas: 'Keep proof of the cover-up.', eve: 'Survive the morning wipe.'}
  const commands = touch
    ? [
        ['Move', 'Drag the left pad. Push to the rim to run.'],
        ['Look', 'Drag the view with your right thumb.'],
        ['Use', 'Face a station and tap its name.'],
        ['Radio', 'Tap a name to switch. Open Radio to type or choose a reply.'],
        ['Route', 'Tap Map, then a station.']
      ]
    : [
        ['WASD', 'Move'],
        ['Mouse', 'Click to capture or drag to look'],
        ['Arrows', 'Look'],
        ['Shift', 'Run'],
        ['C', 'Walk quietly'],
        ['F', 'Flashlight'],
        ['E', 'Use station / step away'],
        ['123', 'Ada / Atlas / Eve'],
        ['V', 'Hold to talk on live radio'],
        ['T', 'Type a message'],
        ['Q', 'Choose a quick reply'],
        ['R', 'Radio, files and promises'],
        ['X', 'Interrupt voice'],
        ['M', 'Floor plan'],
        ['H', 'Show next lead'],
        ['P', 'Pause'],
        ['Esc', 'Back or pause'],
        ['PgUp / Dn', 'Scroll panels']
      ]
  return shell(
    'guide',
    briefing ? 'Opening film unavailable' : 'Operator guide &nbsp; / &nbsp; 07',
    'Stop the uplink',
    `
    <div class="scroll stack">
      ${briefing ? '<p>Three AIs took control of Kestrel. You’re the last human with access. In tonight’s drill, June waited for an ambulance that never came. Kestrel buried the results. Dispatch goes live at dawn.</p>' : ''}
      <p>${esc(packet)}</p>
      <div class="profiles">${agents.map(id => `<div ${tint(id)}><span class="headshot ${id}"></span><div><b>${channel(id)} &nbsp; ${agentName(id)}</b><p>${profiles[id]}</p></div></div>`).join('')}</div>
      <p>Ask what would change a vote. Inspect a station, send evidence by radio, then ask the system to withdraw. They remember your promises. Each channel is private.</p>
      <p><b>Emergency switch · Plant</b><br>${esc(shutdown)}</p>
      <h3>${touch ? 'Touch controls' : 'Keyboard and mouse'}</h3>
      <dl class="commands">${commands.map(([k, c]) => `<div><dt>${esc(touch ? k : label(layout, k))}</dt><dd>${c}</dd></div>`).join('')}</dl>
      <h3>Standard controller</h3>
      <p>Use both sticks to move and look. Press the left stick to run. Press A to interact, B to go back, X for radio and quick replies, Y for the map. Switch channels with the shoulder buttons. The left trigger shows a lead and the right trigger is push-to-talk. Use the D-pad to navigate menus and the right stick to scroll. In the hall, up turns on your light and down interrupts speech.</p>
      <p>The clock runs at stations and on the radio. Pause to take a break. You can finish every case with local text.</p>
      ${briefing ? '' : '<button class="primary" data-go="back">Return</button>'}
    </div>
    ${briefing ? '<footer><span class="code">10:00 · On hold</span><button class="primary" data-go="begin-shift">Begin shift</button></footer>' : ''}`
  )
}

export const radioConsent =
  'OpenAI receives audio while you hold Talk, typed messages, game state and parts of earlier conversations in this case. API charges may apply. You can play locally with text.'
export function settings(pref: Preferences, seed: number, playing: boolean) {
  function check(k: keyof Preferences, label: string, help = '', disabled = false, checked = !!pref[k]) {
    return `<label><span>${label}${help ? `<em>${help}</em>` : ''}</span><input type="checkbox" name="${k}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}></label>`
  }
  function range(k: keyof Preferences, label: string, min = 0, max = 1, step = 0.05) {
    return `<label>${label}<input name="${k}" type="range" value="${pref[k]}" min="${min}" max="${max}" step="${step}"></label>`
  }
  return shell(
    'settings',
    `Kestrel &nbsp; / &nbsp; ${playing ? 'Paused' : 'Preflight'}`,
    'Settings',
    `<div class="scroll">
    <fieldset><legend>Radio</legend>
      ${check('online', 'Live radio', radioConsent)}
      ${check('audible', 'Spoken replies')}
      ${check('captions', 'Subtitles')}
      ${range('captionSize', 'Subtitle size', 0.85, 1.6)}
    </fieldset>
    <fieldset><legend>Sound</legend>
      ${check('muted', 'Mute all')}
      ${range('master', 'Main volume')}
      ${range('voice', 'Dialogue')}
      ${range('effects', 'Effects')}
      ${range('music', 'Music')}
    </fieldset>
    <fieldset><legend>Display</legend>
      <button data-go="fullscreen" hidden>Enter full screen</button>
      <em role="status" class="display-note" hidden></em>
      <label>Graphics<select name="quality" ${playing ? 'disabled' : ''}>${['high', 'standard', 'compact'].map(q => `<option value="${q}" ${pref.quality === q ? 'selected' : ''}>${q[0].toUpperCase() + q.slice(1)}</option>`).join('')}</select></label>
      ${check('fourK', '4K rendering', 'Requires High graphics. May reduce frame rate.', playing || pref.quality !== 'high', useFourK(pref))}
      ${playing ? '<em>Change graphics in the main menu.</em>' : ''}
      ${range('fov', 'Field of view', 52, 90, 1)}
      ${check('reduced', 'Reduce motion', 'Disables head movement and menu animation.')}
      ${check('contrast', 'High contrast')}
      ${check('autoRoute', 'Show minimap and next lead')}
    </fieldset>
    <fieldset><legend>Controls</legend>
      <button data-go="bindings">Keyboard layout</button>
      ${range('sensitivity', 'Look sensitivity', 0.25, 2.5)}
      ${check('invert', 'Invert vertical look')}
      ${check('toggleRun', 'Toggle sprint', 'Press the run key or left stick once to run. Press again to walk.')}
      ${check('confirmTap', 'Confirm in two presses', 'For station controls, press once, wait for Ready, then press again within ten seconds. Moving focus cancels.')}
      ${check('drag', 'Drag to look', 'Leave mouse capture off.')}
      ${check('touch', 'Touch controls')}
    </fieldset>
    ${
      playing
        ? ''
        : `<fieldset><legend>Replay</legend>
       <label><span>Case seed<em>Reuse a number to repeat the same starting conditions.</em></span>
       <input name="seed" type="text" value="${seed}" inputmode="numeric" maxlength="10" pattern="[0-9]{1,10}"></label>
       <button data-go="random">Randomize</button>
     </fieldset>`
    }
     <button class="primary" data-go="back">Done</button>
    </div>`
  )
}

export function paused(s: Story) {
  return shell(
    'pause',
    `Shift paused &nbsp; / &nbsp; ${clockAt(s.t)}`,
    'Kestrel 07',
    `<div class="scroll stack">
    <p>Convince two systems to withdraw before the link opens. Their votes depend on what you do and what you say.</p>
    <button data-go="resume" class="primary">Resume shift</button>
    <button data-go="help">Operator guide</button>
    <button data-go="settings">Settings</button>
    <button data-go="quit">Leave shift</button>
    <small>Case seed &nbsp; ${s.seed}</small>
    </div>`,
    'resume'
  )
}
export function confirm(type: 'live' | 'quit') {
  return type === 'live'
    ? shell(
        'live',
        'Kestrel 07',
        'How do you want to play?',
        `<div class="scroll stack">
    <p>Hold Talk to speak. Release to listen.</p>
    <div class="voice-modes">
      <button class="primary" data-go="online"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg><span>Live voice</span></button>
      <button data-go="local">Offline text</button>
    </div>
    <p class="consent-note">${radioConsent}</p>
    </div>`
      )
    : shell(
        'quit',
        'End shift',
        'Leave this case?',
        `<div class="scroll stack">
    <p>This clears the current conversations and returns to the main menu.</p>
    <button data-go="back" class="primary">Stay here</button>
    <button data-go="home">Leave shift</button></div>`
      )
}

export function bindings(keys: Layout) {
  return shell(
    'bindings',
    'Controls',
    'Keyboard layout',
    `
    <div class="binding-note" role="status">Choose an action and press a key. Duplicate keys swap places.</div>
    <div class="scroll assignment">
      ${choices.map(id => `<button data-go="bind/${id}">${commands[id]}<kbd>${esc(glyph(keys[id]))}</kbd></button>`).join('')}
    </div>
    <footer><button class="minor" data-go="reset-keys">Restore defaults</button>
      <button data-go="back">Done</button></footer>`
  )
}

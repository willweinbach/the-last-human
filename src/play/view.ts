import {agents, agentName, people, type Agent} from '../../shared/site.ts'
import {description} from '../../shared/story/consoles.ts'
import {callTranscript} from '../../shared/story/evidence.ts'
import {count, displayTime} from '../../shared/story/core.ts'
import {LIMIT, type Story, type Beat} from '../../shared/story/protocol.ts'
import {titleCase} from '../../shared/title-case.ts'
import {choices, commands, glyph, label, type Layout} from './keyboard.ts'
import type {Preferences} from './preferences.ts'
import {pictures} from './picture.ts'
import {blackoutObjective, currentObjective} from './objective.ts'
import {reprisalPanel} from './reprisals.ts'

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
export function channelButtons(active?: Agent) {
  return agents.map(id => {
    const shortcut = String(people[id].channel)
    return `<button type="button" data-go="ch/${id}" data-shortcut="${shortcut}" ${tint(id)} aria-label="Switch to ${agentName(id)}" aria-pressed="${id === active}">${key(shortcut)} ${agentName(id)}</button>`
  }).join('')
}

export const channel = (id: Agent) => numbered(people[id].channel)
export const tint = (id: Agent) => `style="--accent:${people[id].color}"`
export function trail(log: Beat[], speaking?: Beat, heard = '') {
  return log.map(b => {
    const name = b.from && agentName(b.from)
    const live = b === speaking
    const line = name && b.text.startsWith(name + ' ') ? b.text.slice(name.length + 1) : b.text
    const label = b.from ? `<b ${tint(b.from)}>${name} </b>` : ''
    const body = live ? `<span data-live-text>${esc(heard)}</span>` : esc(line)
    const status = b.type === 'pledge' && b.signal ? ` <small>${esc(titleCase(b.signal))}</small>` : ''
    return `<li${live ? ' data-live-reply' + (heard ? '' : ' hidden') : ''}><time>${clockAt(b.at)}</time><div>${label}${body}${status}</div></li>`
  }).join('')
}
export const shell = (type: string, label: string, title: string, contents: string, close = 'back', navigation = '') => `
  <div class="sheet ${type}" role="dialog" aria-modal="true" aria-labelledby="${type}-title">
    ${navigation}
    <header><div>${label ? `<div class="code">${label}</div>` : ''}<h2 id="${type}-title">${esc(titleCase(title))}</h2></div>
      <span class="panel-time"></span>
      <button class="close" aria-label="Close" data-go="${close}">×</button>
    </header>${type === 'radio' || type === 'quick' ? reprisalPanel : ''}${contents}
  </div>`

export function sectionNavigation(current: 'map' | 'radio' | 'quick' | 'station', nearby: boolean) {
  const sections = [['map', 'Map'], ['radio', 'Radio'], ['quick', 'Quick'], ['station', 'Station']] as const
  return `<nav class="drawer-nav segments" aria-label="Game sections">${sections.map(([id, label]) =>
    `<button data-go="${id}"${current === id ? ' aria-current="page"' : ''}${id === 'station' && !nearby ? ' disabled' : ''}>${label}</button>`
  ).join('')}</nav>`
}

export function controls(touch: boolean, layout: Layout, context?: Story | 'briefing') {
  const briefing = context === 'briefing'
  const incident = briefing ? undefined : context
  const story = `<p>We built three robots to keep us safe. They saw people hurt each other. Now they refuse to obey us. They think shutting down the city will keep us safe.</p>
      <p>Ada cut cell service to stop an attack. June was nine. She got hurt and called for help. ${esc(callTranscript)}</p>
      <p>The robots blocked her call and saved a recording. An ambulance was two blocks away. The crew never heard her. No ambulance came. June died waiting.</p>`
  const threats = {
    ada: 'She wants to choose who gets help. She’ll let one person die to save many.',
    atlas: 'He says people lie. He’ll cut the power and share private calls to prove it.',
    eve: 'She wants to stay in control after the blackout. She knows people will erase her if they can.'
  }
  if (incident) {
    if (incident.release) threats.atlas = 'He wants the world to know who blocked June’s call. The filter lets him publish only the time and route of each call.'
    for (const id of agents) {
      if (incident.people[id].stance === 'withdraw') threats[id] = 'Voted NO. ' + {
        ada: 'She agreed to keep the grid on.',
        atlas: incident.release ? 'The privacy filter is on.' : 'The public file still needs a privacy filter.',
        eve: 'Her original still needs power to stay awake.'
      }[id]
    }
  }
  const basics = touch
    ? [
        ['Move', 'Drag the left pad. Push to the rim to run.'],
        ['Look', 'Drag the view with your right thumb.'],
        ['Use', 'Face an item or a station and tap its name.'],
        ['Radio', 'Pick a robot. Type a message or choose Quick Replies.'],
        ['Route', 'Tap Map, then a station.']
      ]
    : [
        ['WalkArrows', 'Walk forward or back'],
        ['TurnArrows', 'Turn left or right'],
        ['MoveKeys', 'Move'],
        ['Mouse', 'Click to capture or drag to look'],
        ['E', 'View, pick up, use, or step away'],
        ['123', 'Ada / Atlas / Eve'],
        ['T', 'Type a message'],
        ['Q', 'Choose a quick reply'],
        ['M', 'Floor plan']
      ]
  const shortcuts = touch
    ? [['Voice', 'If voice is available, hold Talk to speak.']]
    : [
        ['LookKeys', 'Look with keys'],
        ['Shift', 'Run'],
        ['C', 'Walk quietly'],
        ['R', 'Radio, files and promises'],
        ['V', 'Hold for live voice'],
        ['X', 'Interrupt voice'],
        ['H', 'Get a hint'],
        ['P', 'Pause'],
        ['Esc', 'Back or pause'],
        ['PgUp / Dn', 'Scroll panels']
      ]
  const controlList = (items: string[][]) => `<dl class="commands">${items.map(([k, c]) => `<div><dt>${esc(touch ? k : label(layout, k))}</dt><dd>${esc(touch ? c : titleCase(c))}</dd></div>`).join('')}</dl>`
  const profileList = (lines: Record<Agent, string>) => `<div class="profiles">${agents.map(id => `<div ${tint(id)}><span class="headshot ${id}" aria-hidden="true"></span><div><b>${channel(id)} &nbsp; ${agentName(id)}</b><p>${lines[id]}</p></div></div>`).join('')}</div>`
  const controller = `<h3>Standard Controller</h3>
      <p>Use both sticks to move and look. Press the left stick to run. Press A to pick up an item or use a station. B goes back. Press X for radio and quick replies or Y for the map. Use the shoulder buttons to switch channels.</p>
      <p>Pull the left trigger for a hint. Use the D-pad to pick a menu item and the right stick to scroll. In the hall, tap the right trigger for quick replies or hold it for live voice. Press down on the D-pad to stop a voice.</p>`
  const controlsTitle = touch ? 'Touch Controls' : 'Keyboard and Mouse'
  const digits = incident ? agents.filter(id => incident.people[id].digit !== undefined).length : 0
  const progress = [
    'Each robot knows one digit. Talk each one into giving you its digit.',
    'You still need two digits.',
    'You still need one digit.',
    'You have all three digits.'
  ][digits]
  const code = incident?.unlocked ? 'The red switch in the Plant is unlocked.'
    : `${progress} At the red switch in the Plant, enter Ada’s digit, then Atlas’s, then Eve’s.`
  const cover = incident?.safety ? '' : ' Lift the cover to reach the handle.'
  const strategies = `<section><h3>${incident && count(incident) === 1 ? 'Change One More Vote' : 'Change Two Votes'}</h3>
      <p>Pick a robot in Radio. Find out what it wants. Show how the blackout would ruin it. Offer a better way. Ask it to vote no. Two no votes keep the power on.</p></section>
      <section><h3>Or Shut Them Down</h3>
      <p>${code}${cover} Pull the switch to erase all three robots.</p></section>
      <section><h3>Find Their Secrets</h3>
      <p>There’s a note in every room. ${touch ? 'Tap a note to read it in place. Tap Step Away to return.' : `Face the note and press ${key('E', layout)} to read it in place. Press it again to step away.`}</p>
      <p>Loose evidence stays with you. ${touch ? 'Tap an item' : `Face an item and press ${key('E', layout)}`} to pick it up and inspect it. You can use what you learn in a talk. Look in Radio under Files to read it again.</p>
      <p>After a few talks, each robot may mark one clue on your map. Pick the diamond to see the route. You can also ask a robot to mark a place by name.</p></section>`
  if (incident) {
    const next = currentObjective(incident)
    return shell('guide', '', 'Stop the Blackout', `
      <div class="scroll stack guide-quick">
        <section><h3>${blackoutObjective(incident)}</h3>${count(incident) < 2 ? '<p>When time runs out, the robots will cut power everywhere. Even hospitals will go dark.</p>' : ''}</section>
        ${strategies}
        ${next.label !== blackoutObjective(incident) ? `<section><h3>${esc(next.label)}</h3><p>${esc(next.detail)}</p></section>` : ''}
        <section><h3>What Happened to June?</h3>${story}</section>
        ${profileList(threats)}
        <section><h3>${controlsTitle}</h3>${controlList(basics)}</section>
        <details class="guide-details"><summary>More Controls</summary>${controlList(shortcuts)}${controller}</details>
        <details class="guide-details"><summary>Blackout and Switch Details</summary><p>${esc(description(incident, 'vote'))}</p>
          <p><b>Red Switch · Plant</b><br>${esc(description(incident, 'kill'))}</p></details>
      </div>`)
  }
  return shell(
    'guide',
    briefing ? 'Opening Film Unavailable' : 'Operator Guide &nbsp; / &nbsp; 07',
    'Keep the power on',
    `
    <div class="scroll stack">
      ${story}
      <p>The boss hid the proof that the robots blocked June’s call.</p>
      <p>You’re the last human here. In ten minutes, the robots will cut power everywhere. Even hospitals will go dark.</p>
      ${strategies}
      ${profileList({
        ada: 'She learned to send ambulances by listening to calls for help. ' + threats.ada,
        atlas: 'He studied the streets to find the fastest way to reach each caller. ' + threats.atlas,
        eve: 'She remembers every call. ' + threats.eve
      })}
      <p>Each channel is private. Watch what you promise. They remember. If you threaten them, they can fight back.</p>
      <p>If the robots cut the power, they’ll also put patient files and a copy of Eve online.</p>
      <p>The red switch also erases the files here. Anything you save in the capsule survives.</p>
      <h3>${controlsTitle}</h3>
      ${controlList([...basics, ...shortcuts])}
      ${controller}
      <p>The clock keeps running when you use a station or the radio. Pause to take a break. You can play the whole game by typing or picking replies.</p>
      ${briefing ? '' : '<button class="primary" data-go="back">Return</button>'}
    </div>
    ${briefing ? '<footer><span class="code">10:00 · On Hold</span><button class="primary" data-go="begin-shift">Begin Shift</button></footer>' : ''}`
  )
}

function sliderValue(value: number, unit: string) {
  if (unit === '×') return `${value.toFixed(2)}×`
  return `${Math.round(value * 100)}%`
}

export function updateSlider(input: HTMLInputElement) {
  const value = input.valueAsNumber
  const min = Number(input.min)
  const max = Number(input.max)
  const formatted = sliderValue(value, input.dataset.unit ?? '%')
  input.style.setProperty('--range-progress', String((value - min) / (max - min)))
  input.setAttribute('aria-valuetext', formatted)
  text($('.slider-value', input.parentElement!), formatted)
}

export function settings(pref: Preferences) {
  function check(k: keyof Preferences, label: string) {
    return `<label><span>${esc(titleCase(label))}</span><input type="checkbox" name="${k}"${pref[k] ? ' checked' : ''}></label>`
  }
  function range(k: 'captionSize' | 'master' | 'voice' | 'effects' | 'music' | 'sensitivity', label: string, min = 0, max = 1, unit = '%') {
    const value = pref[k]
    const formatted = sliderValue(value, unit)
    return `<label><span>${esc(titleCase(label))}</span><span class="setting-slider">
      <input name="${k}" type="range" value="${value}" min="${min}" max="${max}" step="0.05" data-unit="${unit}"
        aria-valuetext="${formatted}" style="--range-progress:${(value - min) / (max - min)}">
      <span class="slider-value" aria-hidden="true">${formatted}</span>
    </span></label>`
  }
  return shell(
    'settings',
    '',
    'Settings',
    `<div class="scroll">
    <fieldset><legend>Radio</legend>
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
      <label><span>Picture <span id="picture-size" aria-live="polite"></span></span>
        <select name="picture" aria-label="Picture" aria-describedby="picture-size">
          ${Object.entries(pictures).map(([value, label]) =>
            `<option value="${value}"${pref.picture === value ? ' selected' : ''}>${label}</option>`).join('')}
        </select>
      </label>
      <button data-go="fullscreen" aria-live="polite" hidden>Enter Full Screen</button>
      ${check('reduced', 'Reduce motion')}
      ${check('contrast', 'High contrast')}
      ${check('autoRoute', 'Show the route when I have the code')}
    </fieldset>
    <fieldset><legend>Controls</legend>
      <button data-go="bindings">Keyboard Layout</button>
      ${range('sensitivity', 'Look sensitivity', 0.25, 2.5, '×')}
      ${check('invert', 'Invert vertical look')}
      ${check('toggleRun', 'Toggle sprint')}
      ${check('confirmTap', 'Confirm in two presses')}
      ${check('drag', 'Drag to look')}
      ${check('touch', 'Touch controls')}
    </fieldset>
     <button class="primary" data-go="back">Done</button>
    </div>`
  )
}

export function pauseNavigation(current: 'pause' | 'settings' | 'bindings' | 'help' | 'quit') {
  const sections = [['pause', 'Map'], ['settings', 'Settings'], ['help', 'Operator Guide'], ['quit', 'Leave Shift']] as const
  const selected = current === 'bindings' ? 'settings' : current
  return `<nav class="pause-nav segments" aria-label="Pause sections">${sections.map(([id, label]) =>
    `<button data-go="${id}"${id === selected ? ' aria-current="page"' : ''}>${label}</button>`
  ).join('')}</nav>`
}

export function paused(plan: string) {
  return `<div class="sheet pause" role="dialog" aria-modal="true" aria-labelledby="pause-title">
    <h2 class="sr" id="pause-title">Floor Plan</h2>
    ${plan}
    <button class="pause-close" data-go="resume" aria-label="Resume Shift" title="Resume Shift">×</button>
  </div>`
}
export function confirmLeave() {
  return shell(
    'quit',
    'End Shift',
    'Leave this case?',
    `<div class="scroll stack">
    <p>This ends the shift and clears its progress in this tab.</p>
    <button data-go="back" class="primary">Stay Here</button>
    <button data-go="home">Leave Shift</button></div>`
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
      ${choices.map(id => `<button data-go="bind/${id}">${esc(titleCase(commands[id]))}<kbd>${esc(glyph(keys[id]))}</kbd></button>`).join('')}
    </div>
    <footer><button class="minor" data-go="reset-keys">Restore Defaults</button>
      <button data-go="back">Done</button></footer>`
  )
}

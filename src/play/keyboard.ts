export const commands = {
  KeyW: 'Move forward',
  KeyS: 'Move back',
  KeyA: 'Step left',
  KeyD: 'Step right',
  ArrowLeft: 'Look left',
  ArrowRight: 'Look right',
  ArrowUp: 'Look up',
  ArrowDown: 'Look down',
  ShiftLeft: 'Run',
  KeyC: 'Walk quietly',
  KeyE: 'View an item or use a station',
  KeyM: 'Floor plan',
  KeyH: 'Next lead',
  KeyR: 'Radio',
  KeyQ: 'Quick replies',
  KeyT: 'Type a message',
  Digit1: 'Call Ada',
  Digit2: 'Call Atlas',
  Digit3: 'Call Eve',
  KeyV: 'Hold to talk',
  KeyX: 'Interrupt speech',
  KeyP: 'Pause'
}
export type Command = keyof typeof commands
export type Layout = Record<Command, string>
const lookBindings = {
  ArrowLeft: ['KeyJ', 'Numpad4'],
  ArrowRight: ['KeyL', 'Numpad6'],
  ArrowUp: ['KeyI', 'Numpad8'],
  ArrowDown: ['KeyK', 'Numpad2']
} as const
// Steer with one hand. A saved, explicit assignment always takes precedence.
const arrowShortcuts = new Map<string, Command>([
  ['ArrowUp', 'KeyW'],
  ['ArrowDown', 'KeyS'],
  ['ArrowLeft', 'ArrowLeft'],
  ['ArrowRight', 'ArrowRight']
])
const defaultTalkKey = 'Space'
export const physical = (code: string) => (code === 'ShiftRight' ? 'ShiftLeft' : code)
export const choices = Object.keys(commands) as Command[]
export const standard = () => Object.fromEntries(
  choices.map(code => [code, code === 'KeyV' ? defaultTalkKey : lookBindings[code as keyof typeof lookBindings]?.[0] ?? code])
) as Layout
export const permitted = (code: string) =>
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Right|Left)|ShiftLeft|Fn|Space|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|Minus|Equal|Backquote|Backslash|Numpad[0-9])$/.test(
    code
  )

export function loadLayout(raw: unknown, legacyArrowLook = false, legacyTalk = false) {
  const local = standard()
  if (typeof raw !== 'object' || !raw) return local
  const used = new Set<string>()
  for (const action of choices) {
    const code = (raw as Record<string, unknown>)[action]
    if (typeof code !== 'string' || !permitted(code) || used.has(code)) return standard()
    local[action] = code
    used.add(code)
  }
  if (legacyArrowLook) {
    // Free up the old default arrow assignments without moving custom keys.
    for (const action of Object.keys(lookBindings) as (keyof typeof lookBindings)[]) {
      if (local[action] !== action) continue
      const replacement = lookBindings[action].find(code => !used.has(code))
      if (!replacement) continue
      local[action] = replacement
      used.add(replacement)
    }
  }
  if (legacyTalk && (local.KeyV === 'KeyV' || local.KeyV === 'Fn') && !used.has(defaultTalkKey)) {
    local.KeyV = defaultTalkKey
  }
  return local
}

const assignedAction = (layout: Layout, code: string) => choices.find(key => layout[key] === code)

export function actionFor(layout: Layout, code: string) {
  const key = physical(code)
  return assignedAction(layout, key) ?? arrowShortcuts.get(key)
}

export function rebind(layout: Layout, command: Command, raw: string) {
  const code = physical(raw)
  if (!permitted(code) || !choices.includes(command)) return false
  const swap = assignedAction(layout, code)
  if (swap) layout[swap] = layout[command]
  layout[command] = code
  return true
}

const marks: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ShiftLeft: 'Shift',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  Backslash: '\\',
  Minus: '−',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']'
}
export function glyph(code: string) {
  return marks[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')
}

export function label(layout: Layout, id: string): string {
  const basic = (value: string) => glyph(layout[value as Command] ?? value)
  if (id === 'WASD' || id === 'MoveKeys') return ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(basic).join(' ')
  if (id === 'LookKeys') return ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].map(basic).join(' ')
  if (id === 'WalkArrows' || id === 'TurnArrows') {
    const codes = id === 'WalkArrows' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
    return codes.map(code => {
      const command = arrowShortcuts.get(code)!
      return actionFor(layout, code) === command ? glyph(code) : basic(command)
    }).join(' ')
  }
  if (id === '123') return ['Digit1', 'Digit2', 'Digit3'].map(basic).join(' ')
  if (/^[A-Z]$/.test(id)) return basic('Key' + id)
  if (/^[0-9]$/.test(id)) return basic('Digit' + id)
  if (id === 'Shift') return basic('ShiftLeft')
  return basic(id)
}

export function labels(container: ParentNode, layout: Layout) {
  for (const el of container.querySelectorAll<HTMLElement>('[data-shortcut]')) {
    const caption = el.getAttribute('aria-label')
    const id = el.dataset.shortcut!
    const shortcut = label(layout, id)
    if (caption) el.title = `${caption} (${shortcut})`
    if (/^(?:[A-Z0-9]|Space|Fn)$/.test(shortcut)) el.setAttribute('aria-keyshortcuts', shortcut)
    else el.removeAttribute('aria-keyshortcuts')
  }
  for (const el of container.querySelectorAll<HTMLElement>('[data-key]')) {
    const value = label(layout, el.dataset.key!)
    if (el.textContent !== value) el.textContent = value
  }
}

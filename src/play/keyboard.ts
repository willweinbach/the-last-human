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
  KeyE: 'Use a station',
  KeyF: 'Flashlight',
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
export const physical = (code: string) => (code === 'ShiftRight' ? 'ShiftLeft' : code)
export const choices = Object.keys(commands) as Command[]
export const standard = () => Object.fromEntries(choices.map(code => [code, code])) as Layout
export const permitted = (code: string) =>
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Right|Left)|ShiftLeft|Space|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|Minus|Equal|Backquote|Backslash|Numpad[0-9])$/.test(
    code
  )

export function loadLayout(raw: unknown) {
  const local = standard()
  if (typeof raw !== 'object' || !raw) return local
  const used = new Set<string>()
  for (const action of choices) {
    const code = (raw as Record<string, unknown>)[action]
    if (typeof code !== 'string' || !permitted(code) || used.has(code)) return standard()
    local[action] = code
    used.add(code)
  }
  return local
}

export const actionFor = (layout: Layout, code: string) => choices.find(key => layout[key] === physical(code))

export function rebind(layout: Layout, command: Command, raw: string) {
  const code = physical(raw)
  if (!permitted(code) || !choices.includes(command)) return false
  const swap = actionFor(layout, code)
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
  if (id === 'WASD') return ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(basic).join(' ')
  if (id === 'Arrows') return ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'].map(basic).join(' ')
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
    if (/^[A-Z0-9]$|^Space$/.test(shortcut)) el.setAttribute('aria-keyshortcuts', shortcut)
    else el.removeAttribute('aria-keyshortcuts')
  }
  for (const el of container.querySelectorAll<HTMLElement>('[data-key]')) {
    const value = label(layout, el.dataset.key!)
    if (el.textContent !== value) el.textContent = value
  }
}

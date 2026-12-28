import type {StationID} from '../../shared/site.ts'

// The cutaway and its index use the same 20-unit engraving. Numbers
// identify radio channels and rooms, never a second set of channels.
const symbols: Record<StationID, string> = {
  launch: 'M3 11V9a7 7 0 0 1 14 0v4M3 9h3v6H3zM14 9h3v5h-3zM16 15q0 3-7 3',
  recorder: 'M2 4h16v12H2zM5 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M11 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 13h8',
  cradle: 'M1 10Q10-3 19 10Q10 23 1 10M7 10a3 3 0 1 1 6 0a3 3 0 1 1-6 0',
  tape: 'M3 4h14v12H3zM3 9h14M7 13h1m4 0h1',
  call: 'M4 2l4 4-2 3q1 3 5 5l3-2 4 4-3 2Q4 16 2 5z',
  order: 'M4 2h9l3 3v13H4zM7 8l6 6m-6 0 6-6',
  power: 'M12 1L4 11h5l-1 8 8-11h-5z',
  kill: 'M6 4a8 8 0 1 0 8 0M10 1v9',
  signature: 'M3 13l-1 5 5-1L18 6l-4-4zM11 5l4 4M10 18h8',
  vote: 'M3 9h14v9H3zM6 13h8M7 4l2 2 5-5',
  routes: 'M2 3h11q8 0 2 7H6q-7 0-2 7h13m-3-3 3 3-3 2',
  consent: 'M4 2h12v16H4zM7 10l2 2 4-5',
  echo: 'M2 8v4m4-8v12M10 1v18M14 5v10m4-7v4'
}

export function stationIcon(id: StationID) {
  return `<svg class="station-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"
    x="-.92" y="-.92" width="1.84" height="1.84" fill="none" stroke="currentColor"
    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[id]}"/></svg>`
}

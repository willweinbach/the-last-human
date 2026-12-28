import {isNote, notes, propName, type Readable} from '../../shared/room-notes.ts'
import {agentName} from '../../shared/site.ts'
import {discoveryFor} from '../../shared/story/discovery.ts'
import {documentFor, fileNames, leverageFor} from '../../shared/story/evidence.ts'
import type {FileID, Story} from '../../shared/story/protocol.ts'
import {titleCase} from '../../shared/title-case.ts'
import {esc, key, shell} from './view.ts'

// Close-ups match the objects on the furniture. Labels are repeated as HTML
// in the inspection so players can read them at any display size.
const label = 'font-family="monospace" font-weight="bold"'
const artwork: Record<FileID, string> = {
  call: `<g transform="rotate(-12 120 80)">
    <rect x="79" y="14" width="84" height="142" rx="9" fill="#07090c" stroke="#565f65"/>
    <rect x="78" y="8" width="84" height="142" rx="9" fill="url(#inspect-metal)" stroke="#9299a1"/>
    <rect x="84" y="15" width="72" height="129" rx="4" fill="#1b252c"/>
    <rect x="87" y="19" width="66" height="38" rx="2" fill="#060c10"/>
    <text x="90" y="39" fill="#a3f1f4" font-size="17" ${label}>041</text>
    <text x="128" y="32" fill="#ffb17f" font-size="8" ${label}>REC</text>
    <circle cx="148" cy="29" r="2" fill="#ff3344"/>
    <path d="M91 48h5l2-4 2 7 2-3h8l1-7 2 12 4-9 2 6 3-1h5l2-6 2 9 2-4h14" stroke="#8adfe6" fill="none"/>
    <path d="M91 66h23m7 0h28" stroke="#98a9ad" stroke-dasharray="4 1 2 1" stroke-width="3"/>
    <path d="M97 79v20m46-20v20" stroke="#090e12" stroke-width="12"/>
    <path d="M94 88h6m40 0h6" stroke="#bbc4cc" stroke-width="2"/>
    <circle cx="120" cy="89" r="12" fill="#0b0b0e" stroke="#8f979f" stroke-width="2"/>
    <circle cx="120" cy="89" r="7.5" fill="#ff1734"/><circle cx="119" cy="87" r="4.8" fill="#ff565b"/>
    <path d="M90 112h60m-60 6h60m-60 6h60m-60 6h60m-60 6h60" stroke="#070b10" stroke-width="4" stroke-dasharray="3 2"/>
  </g>`,
  routes: `<g transform="rotate(-11 120 80)">
    <rect x="28" y="24" width="184" height="116" rx="8" fill="#9c7028"/>
    <rect x="28" y="21" width="184" height="116" rx="8" fill="#efb444" stroke="#ffe5aa"/>
    <path d="M43 22l-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9m20-9-6 9" stroke="#1d2022" stroke-width="7"/>
    <text x="40" y="47" fill="#171c24" ${label} font-size="10">KESTREL</text>
    <path d="M28 70h184" stroke="#1d2022" stroke-width="35"/>
    <text x="43" y="80" fill="#ffc34a" ${label} font-size="29">DISPATCH</text>
    <text x="40" y="105" fill="#171c24" ${label} font-size="12">RESCUE LINE</text>
    <path d="M40 119h112" stroke="#29211b" stroke-width="13" stroke-dasharray="2 3 4 2 1 2"/>
    <text x="165" y="125" fill="#171c24" ${label} font-size="26">07</text>
  </g>`,
  order: `<g transform="rotate(-9 120 80)">
    <path fill="#9f988c" d="M66 15h112v134H66z"/>
    <path fill="url(#inspect-paper)" d="M63 11h112v134H63z"/>
    <path d="M67 11v134" stroke="#bf2031" stroke-width="8"/>
    <text x="78" y="30" fill="#151d21" font-size="9" ${label}>KESTREL</text>
    <text x="78" y="50" fill="#151d21" font-size="15" ${label}>ORDER</text>
    <path d="M76 63h91m-91 6h71m-71 6h83m-83 6h78m-78 14h88m-88 6h56" stroke="#635947" stroke-width="2"/>
    <path d="M63 57h112M63 107h112" stroke="#aaa08e"/><path d="M63 59h112M63 109h112" stroke="#fffbee"/>
    <path d="M78 127h28" stroke="#202022" stroke-width="9" stroke-dasharray="1 2"/>
    <g transform="rotate(-10 140 122)">
      <path d="M116 114h49v17h-49z" stroke="#bf2031" fill="none"/>
      <text x="121" y="126" font-size="10" fill="#bf2031" ${label}>SIGNED</text>
    </g>
  </g>`,
  consent: `<g transform="rotate(9 120 80)">
    <rect x="62" y="9" width="116" height="145" rx="7" fill="#12161c" stroke="#84878b"/>
    <path d="M70 17h100v130H70z" fill="url(#inspect-paper)"/>
    <rect x="91" y="4" width="58" height="24" rx="5" fill="url(#inspect-metal)" stroke="#aab0bc"/>
    <path d="M81 42h51M81 55h78m-78 7h60m-60 6h76" stroke="#4d5054" stroke-width="3"/>
    <path d="M82 82h9v9h-9zm0 16h9v9h-9zM99 87h54m-54 15h46" stroke="#53555a" fill="none" stroke-width="2"/>
    <path d="M81 84l7 6 8-13M81 99l10 10m-10 0 10-10" stroke="#ba1927" stroke-width="2.5" fill="none"/>
    <path d="M78 133q42-44 20-3 23-25 19-8t40-4" fill="none" stroke="#162443" stroke-width="2"/>
  </g>`,
  echo: `<g transform="rotate(-12 120 80)">
    <path d="M49 26h119l23 24v83H49z" fill="#090f13" stroke="#465e69" stroke-width="3"/>
    <path d="M49 20h119l23 24v83H49z" fill="url(#inspect-metal)" stroke="#a6bbc1"/>
    <path d="M58 26v80m123-60v58" stroke="#03090e" stroke-width="3"/>
    <path d="M71 38h84l15 16v36H71z" fill="#151c23" stroke="#54717a"/>
    <text x="88" y="75" font-size="27" fill="#d0f4fa" ${label}>EVE</text>
    <path d="M70 99h99" stroke="#68e9fe" stroke-width="6"/>
    <path d="M76 119h92" stroke="#efc78c" stroke-width="14" stroke-dasharray="7 5"/>
  </g>`,
  signature: `<g transform="rotate(-6 120 80)">
    <path d="M68 13h105v134H68z" fill="url(#inspect-paper)"/>
    <path d="M81 32h63m-63 14h76m-76 9h73m-73 9h52m-52 14h76m-76 9h68" stroke="#55575a" stroke-width="3"/>
    <path d="M80 129h80" stroke="#38383b"/>
    <path d="M78 122q29-41 20-3t10-5q12 11 21 3t27-2" stroke="#184780" stroke-width="2" fill="none"/>
  </g>`
}

function artifact(id: FileID) {
  return `<svg class="inspection-object" viewBox="0 0 240 160" aria-hidden="true">
    <defs>
      <linearGradient id="inspect-metal" x2=".3" y2="1">
        <stop stop-color="#707983"/><stop offset=".25" stop-color="#414852"/>
        <stop offset=".52" stop-color="#2d353f"/><stop offset="1" stop-color="#141b23"/>
      </linearGradient>
      <linearGradient id="inspect-paper" x2=".6" y2="1">
        <stop stop-color="#fffdf4"/><stop offset="1" stop-color="#c0baa9"/>
      </linearGradient>
    </defs>${artwork[id]}</svg>`
}

function inspectionRecord(s: Story, id: FileID, heading = false, scrollable = false) {
  const doc = documentFor(s, id)
  return `<article class="inspection-record${scrollable ? ' scroll' : ''}"${scrollable ? ' tabindex="0" aria-label="Transcript"' : ''}>
    <div class="code">${esc(doc.source)} · ${esc(doc.time)}</div>
    ${heading ? `<h3>${esc(titleCase(doc.title))}</h3>` : ''}
    <blockquote>${esc(doc.lead)}</blockquote>
    <p>${esc(doc.body)}</p>
  </article>`
}

export function readClue(s: Story, id: FileID) {
  return `<details class="clue-reading" data-read="record">
    <summary>${id === 'call' ? 'Transcript' : 'Full text'}</summary>
    ${inspectionRecord(s, id, true, id === 'call')}
  </details>`
}

// The surface is a pointer target for the named control beside it. Keep it
// out of the tab order and never preselect a recipient.
export function stationTools(id: FileID, title: string, primary: string, options: string, hold?: number) {
  const name = esc(titleCase(title))
  const label = hold ? 'Terms' : 'Send to'
  return `<div class="station-face" data-face="${id}" aria-hidden="true" ${hold
    ? `tabindex="-1" data-go="face/sign" data-hold="${hold}"` : 'data-go="face/use"'}></div>
  <section class="station-tools" role="dialog" aria-modal="true" aria-label="${name}">
    ${primary}
    <details data-read="tools">
      <summary aria-label="${label} · ${name}">${label}</summary>
      <div class="clue-options scroll">
        <h2>${name}</h2>
        ${options}
      </div>
    </details>
    ${stepAway}
    ${id === 'call' ? '<span class="line-wait" role="status" hidden>Call 041 plays when the line is free.</span>' : ''}
  </section>`
}

const stepAway = `<button data-go="close" data-shortcut="E" aria-label="Step away">${key('E')} Step Away</button>`

function playFile(id: FileID) {
  return id === 'call' || id === 'echo'
    ? `<button data-go="play-file/${id}"><span aria-hidden="true">▶</span> Hear ${id === 'call' ? 'June' : 'Eve'}</button>` : ''
}

// The visible text is ink on the mesh. Keep the same information available
// to assistive technology without placing a second copy over the object.
export function viewObject(s: Story, id: Readable) {
  const page = isNote(id) ? notes[id] : documentFor(s, id)
  const text = 'aside' in page ? [page.title, page.body, page.aside] : [page.title, page.lead, page.body]
  return `<div class="view-object" role="dialog" aria-modal="true" aria-label="${esc(propName(id))}" aria-describedby="object-text">
    <p class="sr" id="object-text">${esc(text.join(' '))}</p>
    ${id === 'call' ? `<button data-go="play-file/call" data-shortcut="E">${key('E')} <span class="tape-label">▶ Hear June</span></button>
    <button data-go="close" aria-label="Step away">Step Away</button>` : stepAway}
  </div>`
}

export function inspection(s: Story, id: FileID, detail = false, fromRadio = false): string {
  if (!s.inventory.includes(id)) return ''
  const item = discoveryFor(id)
  const clue = leverageFor(id)
  const back = fromRadio ? 'tab/files' : 'close'
  const read = detail
    ? inspectionRecord(s, id)
    : `<div class="inspection-front">
      ${artifact(id)}
      <p>${esc(clue.discovery)}</p>
    </div>`
  return shell('inspection', 'Files · ' + esc(fileNames[id]), item.name, `
    <div class="scroll">
      ${read}
      <div class="inspection-tools">
        <button data-go="inspect/${id}${detail ? '' : '/detail'}">${detail ? 'Look at the item' : item.detail}</button>
        ${playFile(id)}
      </div>
      <button class="inspection-challenge" data-go="confront/${id}">
        <span class="headshot ${clue.agent}" aria-hidden="true"></span>
        <span><b>Challenge ${agentName(clue.agent)}</b>“${esc(clue.line)}”</span>
      </button>
      <button class="inspection-return" data-go="${back}">${fromRadio ? 'Back to files' : 'Keep exploring'}</button>
    </div>`, back)
}

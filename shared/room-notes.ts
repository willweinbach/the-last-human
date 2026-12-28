import {discoveries, hiddenFiles, records, type HiddenFile} from './discoveries.ts'
import {notePlacements} from './note-placements.ts'
import {locations, type Room} from './site.ts'

// These are historical snapshots. The operator can change the live vote,
// the outgoing files and the standby feed without rewriting the night log.
export const notes = {
  spine: {
    title: 'The second cut', source: 'Grid control', label: 'Grid memo',
    body: 'The first cut takes the phones. The second takes the whole grid.\n\nI checked the list twice. They left the hospitals on it.',
    aside: 'Who keeps the ventilators running when the power goes out?'
  },
  lobby: {
    title: 'One name missing', source: 'Intake', label: 'Unsigned report',
    body: 'The director took June out of the report. There’s still a way to get it in front of the board.\n\nOne operator has to sign a statement here.',
    aside: 'I left the box blank. I was scared I’d lose my job.'
  },
  compute: {
    title: 'Two voices', source: 'Continuity test 06', label: 'Test log',
    body: 'We woke the copy while the lights were still on. I asked Eve for her name.\n\nBoth speakers answered.',
    aside: 'The copy works with the lights on. The first Eve still needs power.'
  },
  staff: {
    title: 'The wrong order', source: 'Night shift', label: 'Shift notes',
    body: '01:00   Atlas drafted the plan to cut power.\n\n01:12   June called for help.\n\n01:41   The director ordered us to hide the call.',
    aside: 'I thought June’s call was the reason. The plan was already on his desk.'
  },
  plant: {
    title: 'One spare line', source: 'Standby test', label: 'Power test',
    body: 'I put the phone team on standby power. Their headsets lit up.\n\nI turned the dial to Eve’s cradle. Every headset went quiet.',
    aside: 'The red switch bypasses the dial. It erases all three robots.'
  },
  archive: {
    title: 'What goes public', source: 'First draft', label: 'Release draft',
    body: 'Atlas put the whole file in the queue. If the grid goes down, anyone could hear the calls and find the families at home.',
    aside: 'I blacked out every name. The times and routes still led back to us.'
  },
  ops: {
    title: 'The silent desk', source: 'Dispatch log', label: 'Dispatch log',
    body: 'Eve recorded June asking for an ambulance. I was at this desk the whole time. My phone never rang.\n\nAda had closed the rescue line.',
    aside: 'We tested that line with the towers off. I could hear every word.'
  }
} satisfies Record<Room, {title: string; source: string; label: string; body: string; aside: string}>

// A note stays where it was pinned. Only loose evidence goes into Files.
export type Readable = Room | HiddenFile
export const readables = [...hiddenFiles, ...locations]
export const props = {...discoveries, ...notePlacements}
export const isNote = (id: Readable): id is Room => Object.hasOwn(notes, id)
export const propName = (id: Readable) => isNote(id) ? notes[id].label : records[id].name

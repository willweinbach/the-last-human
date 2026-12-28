import {acknowledgeMark} from './markers.ts'
import {records} from '../discoveries.ts'
import {event, pushOnce} from './core.ts'
import {leverageFor} from './evidence.ts'
import {isFile, type Act, type FileID, type Story} from './protocol.ts'

export const discoveryFor = (id: FileID) => records[id]

/** The inventory is also the source of truth for hiding the object in the
 * room. Reading it privately neither visits the terminal nor calls a robot. */
export function pickup(s: Story, id: FileID): Act {
  if (s.ending) return {success: false, message: 'The shift is over.'}
  if (!isFile(id) || id === 'signature') return {success: false, message: 'Only you can sign the report.'}
  if (!pushOnce(s.inventory, id)) return {success: false, message: 'You already have this.'}
  acknowledgeMark(s, id)
  const {discovery} = leverageFor(id)
  event(s, 'evidence', discovery, undefined, id, {signal: 'picked', detail: discoveryFor(id).name})
  return {success: true, changed: true, message: discovery, cue: 'pickup'}
}

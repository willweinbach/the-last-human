import {agents, stations, type StationID} from '../../shared/site.ts'
import {discoveries, type HiddenFile} from '../../shared/discoveries.ts'
import {discoveryFor} from '../../shared/story/discovery.ts'
import type {Story} from '../../shared/story/protocol.ts'

// The terminal and its loose record grant the same evidence, but they
// stand in different places. Never resolve an item pin as a console.
type ClueTarget = `clue-${HiddenFile}`
export type Destination = StationID | ClueTarget
export const clueTarget = (file: HiddenFile): ClueTarget => `clue-${file}`
export const isClue = (id: string): id is ClueTarget =>
  id.startsWith('clue-') && Object.hasOwn(discoveries, id.slice(5))
export const clueFile = (id: ClueTarget) => id.slice(5) as HiddenFile

export function markerOwner(s: Story, id: Destination) {
  if (!isClue(id)) return agents.find(a => s.people[a].mark === id)
  const file = clueFile(id)
  return s.inventory.includes(file) ? undefined : agents.find(a => s.people[a].cluePin === file)
}

export function destination(s: Story, id: string): Destination | undefined {
  if (Object.hasOwn(stations, id)) return id as StationID
  if (isClue(id) && markerOwner(s, id)) return id
}

export function mapNode(id: Destination) {
  if (!isClue(id)) return stations[id]
  const file = clueFile(id)
  const {p, room} = discoveries[file]
  return {p, room, label: discoveryFor(file).name}
}

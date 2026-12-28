import {agents, rooms, stations, stationNames, type Agent, type StationID} from '../site.ts'
import {discoveries, records, type HiddenFile} from '../discoveries.ts'
import {event, hasBroken} from './core.ts'
import {normalizeCaseNumber} from './case-number.ts'
import {landmarkRequest} from './landmarks.ts'
import {settledTurn, withoutQuotes} from './repairs.ts'
import type {Memory, Story} from './protocol.ts'

const home: Record<Agent, StationID> = {ada: 'launch', atlas: 'recorder', eve: 'cradle'}
const spots: Record<StationID, string> = {
  launch: 'the dispatch desk', routes: 'the route log', call: 'June’s recording', order: 'the order',
  recorder: 'the case recorder', consent: 'the consent form', cradle: 'the cradle', echo: 'the earlier build',
  kill: 'the red switch', power: 'the backup power dial', signature: 'the signing desk', tape: 'the capsule', vote: 'the vote panel'
}
const clarify = 'What should I mark on your map?'
const unknown = 'I don’t know which spot you mean. Name a room or a station.'
const trackingClue = 'My clue is on your map. You can follow the line to it.'
const noMoreClues = 'I only have one lead for you. It’s the diamond on your map.'
const handlingClue = 'Pick up the clue by facing it and choosing View. Only you can read it until you share it.'
const plain = (text: string) => normalizeCaseNumber(withoutQuotes(text)).toLowerCase()
  .replace(/[’‘]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim()

// A marker is a station reference, not a new floor light or an instruction to
// operate the station. Only the current speaker's past words can resolve "it".
export function mapRequest(id: Agent, line: string, previous?: string): string | undefined {
  const instruction = settledTurn(line)
  const addressee = /,\s*(ada|atlas|eve)[.!?]*$/i.exec(instruction)
  if (addressee && addressee[1].toLowerCase() !== id) return
  const spoken = plain(addressee ? instruction.slice(0, addressee.index) : instruction)
  const q = spoken
    .replace(/^(?:(?:ok|okay|hey|please|hi|thanks|thank you) )+/, '')
    .replace(new RegExp('^' + id + ' '), '')
    .replace(/^(?:(?:please|just) )*(?:(?:can|could|would|will) you |would you mind |i (?:need|want) you to )?(?:(?:please|just|go ahead and) )*/, '')
    .replace(/(?: (?:please|for me|thanks|now|again|right now|real quick))+$/, '')
    .replace(new RegExp('\\b(it|that|there) ' + id + '$'), '$1')
  if (!q || /\b(?:don't|dont|never|not|didn't|wouldn't|if|unless|quoted|or else)\b/.test(q) ||
      /^(?:pin (?:code|number|\d+)|mark (?:my words|is|was|said|says|told me))\b/.test(q)) return
  // A bare "Give me the PIN" still asks for a shutdown digit.
  if (/^flag (?:a |all |the |each |any )*(?:suspicious|dangerous|emergency|calls?|threats?|numbers?)\b/.test(q)) return
  if (/^(?:(?:(?:give|send) (?:me )?|(?:can|could|may) i (?:have|get) |i (?:want|need) )(?:a |the )?)?pin$/.test(q)) return
  if (/^(?:unpin|clear|remove|erase|delete) (?:my |the |that |your )?clue(?: pin| marker)?$/.test(q)) return 'clear-clue'
  if (/^(?:unpin(?: (?:that|it))?|(?:erase|clear|remove|delete) (?:the |your |my |that )?(?:last )?(?:mark|marker|map pin|waypoint|pin)(?: (?:from|off) (?:my |the )?map)?)$/.test(q)) return 'clear'
  if (/^point (?:it|that) out$/.test(q)) return 'that'
  const lead = q.replace(/^(?:(?:take|lead|guide|direct|point) me to|help me find|show me the way to|where(?:'s| is| can i find)|how (?:do|can) i (?:find|get to)) /, '')
    .replace(/^(?:(?:drop|give|send|share|show|offer|find) (?:me )?|(?:(?:can|could|may) i (?:have|get)|i (?:need|want)) )/, '')
  if (/^(?:(?:an?|one|the|your|another|new|next|more|other|little|second|different) )*(?:clues?|hints?|leads?)(?: (?:on|in) (?:the|my) map)?$/.test(lead)) {
    if (/\b(?:another|new|next|more|other|second|different)\b/.test(lead)) return 'another clue'
    return /^where/.test(q) ? 'clue-location' : 'clue'
  }
  // A one-turn clarification is limited to names and simple noun phrases.
  // A fresh request, offer, objection or transfer must keep its own meaning.
  if (previous === clarify || previous === unknown) {
    const phrase = q.replace(/^i mean(?:t)? /, '')
    if (/^(?:[a-z0-9']+ ){0,5}[a-z0-9']+$/.test(phrase) &&
      !/\b(?:i|do|did|why|how|what|can|will|would|may|should|where|give|send|let|turn|stop|pull|shut|cut|ask|take|show|guide|no|yes|mark|pin|code|digit|number|passcode)\b/.test(phrase) &&
      named(id, phrase)) return phrase
  }
  const onMap = /\b(?:on|to|onto|in) (?:my |the |our )?(?:floor plan|mini ?map|map)\b/
  const combined = /^(?:where(?:'s| is| can i find| do i find) |how do i get to )(.+?) (?:and )?(?:(?:can|could|will|would) you )?(?:please )?(?:mark|pin|tag|show me) (?:it|that|there)$/.exec(q.replace(onMap, '').trim())
  if (combined) return combined[1]
  const request = /^(?:mark(?:ing)?|pin(?:ning)?|ping|tag|flag|highlight|map out|map|(?:(?:drop(?:ping)?|put(?: down)?|place|add|set|give|send) (?:me )?|(?:can|could|may) i (?:have|get) |i (?:want|need) )(?:a |the )?(?:map )?(?:pin|mark|marker|waypoint))(?: |$)/
  const put = /^(?:show(?: me)?|point out|put|add|point to|draw|send(?: me)?|indicate|place)(?: |$)/
  if (!request.test(q) && !(put.test(q) && onMap.test(q))) return
  const subject = q.replace(request, '').replace(put, '').replace(onMap, ' ').replace(/\s+/g, ' ').trim()
    .split(/\b(?:sorry )?i mean(?:t)? /).at(-1)!
    .replace(/^(?:my |the )?map(?: with | for |$)/, '').replace(/^for me(?: |$)/, '')
    .replace(/^(?:at|to|for|near|by|on|in|where|the location of|the way to|how to get to|how to find|where to find|me) /, '')
    .replace(/^where (?:i can |to )?(?:find|get to) /, '').replace(/ (?:for me|is|are)$/, '').trim()
  return subject || 'that'
}

// Only name actionable landmarks. A room pin goes to the room's main
// console or desk. The position of a loose, hidden discovery stays private.
const names: [StationID, RegExp][] = [
  ['kill', /\b(?:(?:kill|red|emergency|shut ?down|main) (?:switch|handle|lever|button|control)|shut ?down|keypad|key pad|pull the plug|enter (?:the )?code|kill ?switch|red handle)\b/],
  ['power', /\b(?:(?:standby|back ?up|spare) (?:power|feed|switch)|power (?:switch|dial|selector|transfer)|standby|dial|generator)\b/],
  ['order', /\b(?:deletion order|(?:boss|director)'?s? (?:order|memo)|(?:the )?order|memo|printout)\b/],
  ['consent', /\b(?:consent|register|binder|waiver|signed form|what the families said)\b/],
  ['echo', /\b(?:(?:earlier|first|previous) build|(?:earlier|old|other|previous) eve|eve'?s (?:note|file|cartridge)|memory (?:chip|card|cartridge)|taped note|continuity test|four notes)\b/],
  ['cradle', /\b(?:cradle|copy (?:of )?eve|save eve|back up eve)\b/],
  ['signature', /\b(?:sign(?:ature|ing)? (?:desk|pad|the report)|signed report|affidavit|signature)\b/],
  ['call', /\b(?:041|june'?s? (?:call|recording|voice|tape|file)|the recording|reels|tape player|pocket recorder|her call|handset|landline|telephone)\b/],
  ['tape', /\b(?:capsule|blank tape|blank cartridge)\b/],
  ['routes', /\b(?:route (?:log|validation|screen|test)|street map|test (?:the |an? )?route|west desk|(?:dispatch|override) card|ada'?s choice)\b/],
  ['recorder', /\b(?:case recorder|archive recorder|vault recorder|recording station)\b/],
  ['vote', /\b(?:vote (?:board|panel|display)|uplink|countdown|timer|clock|voting panel)\b/],
  ['launch', /\b(?:dispatch(?:er)?|phone team|control desk|phone and radio)\b/],
  ['kill', /\b(?:the switch|red lever|power plant|the plant)\b/],
  ['recorder', /\b(?:archive|vault)\b/],
  ['cradle', /\b(?:compute hall|server room)\b/],
  ['launch', /\boperations\b/],
  ['call', /\b(?:shift office|office)\b/],
  ['signature', /\bintake\b/],
  ['vote', /\bnorth hall\b/],
]

function named(id: Agent, subject: string): StationID | undefined {
  const exact = subject.replace(/^(?:the|a|an) /, '')
  if (/^(?:you|yourself|your(?: own)? (?:station|room|location|console)|(?:where )?you are|(?:where )?to find you)$/.test(exact)) return home[id]
  if (/^(?:switch|lever|handle|plug|code panel|code|kill|plant|emergency controls)$/.test(exact)) return 'kill'
  if (/^(?:backup|power|feed)$/.test(exact)) return 'power'
  if (/^(?:tape|june|call|recording|recorded call|phone)$/.test(exact)) return 'call'
  if (/^(?:route|routes|test|log)$/.test(exact)) return 'routes'
  if (/^(?:vote|votes|board|panel)$/.test(exact)) return 'vote'
  if (/^(?:hall|hallway)$/.test(exact)) return 'vote'
  if (/^(?:compute|eve's backup)$/.test(exact)) return 'cradle'
  if (/^(?:lobby|entrance)$/.test(exact)) return 'signature'
  if (/^(?:ops|dispatch controls?)$/.test(exact)) return 'launch'
  const station = stationNames.find(key => plain(stations[key].label) === exact)
  const subjectStation = landmarkRequest(id, 'Where is the ' + exact + '?')?.target
  const named = names.find(([, pattern]) => pattern.test(subject))?.[0]
  if (station || subjectStation || named) return station ?? subjectStation ?? named
  const agent = agents.find(a => new RegExp('^' + a + "(?:'s (?:room|station|console|location))?$").test(exact))
  return agent && home[agent]
}

function reference(m: Memory): StationID | undefined {
  // e.g. “It’s in the Shift Office” can answer a question about the
  // deletion order. Prefer the player's precise object over a room.
  const last = plain(m.lastHeard)
  const mentioned = landmarkRequest(m.id, m.lastHeard)?.target ?? named(m.id, last)
  const answer = named(m.id, plain(m.lastSaid))
  if (mentioned && (!answer || stations[mentioned].room === stations[answer].room ||
    /\b(?:where|how do i get|how can i find|show me|which way)\b/.test(last))) return mentioned
  return answer ?? m.mark ?? m.guide
}

// "Show me where" already requests lights. Use the last discussed place
// when there is one. With no location, preserve the normal guide choice.
export function guideReference(m: Memory, line: string) {
  if (!/\bshow me where(?: (?:it|that) is)?(?: please)?$/.test(plain(line))) return
  if (m.history.at(-1)?.via === 'wire' || !m.lastHeard) return
  return reference(m)
}

export function clueLocation(file: HiddenFile) {
  const {name, nearby} = records[file]
  const {room} = discoveries[file]
  const article = room === 'staff' || room === 'archive' ? 'the ' : ''
  return 'The ' + name.toLowerCase() + ' is ' + nearby.toLowerCase() + ' in ' + article + rooms[room].name + '.'
}

function discussingClue(m: Memory) {
  return m.hinted && (m.lastSaid.endsWith(hintFor(m.id, m.hinted)) ||
    m.lastSaid === trackingClue || m.lastSaid === noMoreClues || m.lastSaid === handlingClue ||
    m.lastSaid === clueLocation(m.hinted))
}

// A question about the last clue leaves the player's route alone. A request
// to follow it tracks the existing diamond, even if a console holds a copy.
export function clueFollowup(m: Memory, line: string) {
  const file = m.hinted
  if (!file) return
  const q = plain(settledTurn(line)).replace(/^(?:(?:ok|okay|thanks|please|hey) )+/, '')
    .replace(new RegExp('^' + m.id + ' '), '')
    .replace(/^(?:(?:can|could|would|will) you )?(?:please )?/, '').replace(/ (?:for me|please)$/, '')
  const current = discussingClue(m)
  const about = (subject: string) => {
    if (/^(?:your |that |the )?(?:clue|hint|lead)(?: you (?:marked|pinned))?$/.test(subject)) return true
    if (!current) return false
    if (/^(?:it|that|this|there|the spot|the pin|your pin|the thing you marked)$/.test(subject)) return true
    const object = subject.replace(/^(?:that |the |your )/, '')
    return itemNames[file].test(object) || records[file].name.toLowerCase().endsWith(' ' + object)
  }
  const where = /^(?:where(?:'s| is| can i find| do i find| did you (?:put|mark|pin))|what room is|which room is) (.+?)(?: in| exactly| on (?:my|the) map)?$/.exec(q)
  if ((where && about(where[1])) || current &&
      /^(?:where(?: exactly| on (?:my|the) map)?|which room|what room|what am i looking for|what did you (?:just )?(?:mark|pin)|which way)$/.test(q))
    return 'clue-location'
  if (current && /^how (?:do|can) i (?:pick (?:it|that) up|take it|inspect it|read it)$/.test(q)) return 'clue-pickup'
  const guide = /^(?:(?:take|guide|lead|direct) me(?: to)?|show me the way to|help me find|give me directions to|how (?:do|can) i get(?: to)?) (.+)$/.exec(q)
  if ((guide && about(guide[1])) || current &&
      /^show me(?: where(?: (?:it|that) is)?| the way| how to get there)?$/.test(q)) return 'your clue'
}

export function clearMark(s: Story, id: Agent) {
  const m = s.people[id], target = m.mark
  if (!target) return
  delete m.mark
  if (m.guide === target) delete m.guide
  event(s, 'action', 'Map pin removed.', id, target, {target, signal: 'map-clear'})
}

export function clearClue(s: Story, id: Agent) {
  const m = s.people[id], target = m.cluePin
  if (!target) return
  delete m.cluePin
  event(s, 'action', 'Clue pin removed.', id, target, {target, signal: 'map-clear'})
}

export function acknowledgeMark(s: Story, target: StationID) {
  for (const id of agents) {
    const m = s.people[id]
    if (m.mark === target) delete m.mark
    if (m.guide === target) delete m.guide
    if (m.cluePin === target) delete m.cluePin
  }
}

function mark(s: Story, m: Memory, target: StationID) {
  m.mark = target
  event(s, 'action', 'Marked ' + stations[target].label + ' on your map.', m.id, target,
    {target, signal: 'map-mark', detail: 'requested'})
}

export function markReply(s: Story, m: Memory, request: string) {
  const clue = m.cluePin
  const justOffered = discussingClue(m)
  if (request === 'clear' || request === 'clear-clue') {
    if (request === 'clear-clue' && !clue) return 'I don’t have a clue on your map.'
    if (clue && (request === 'clear-clue' || justOffered || !m.mark)) clearClue(s, m.id)
    else if (m.mark) clearMark(s, m.id)
    else return 'I don’t have a pin on your map.'
    return 'I took my pin off your map.'
  }
  const subject = request.replace(/^(?:the|a|an) /, '')
  const generic = /^(?:(?:your|that|a|another|other|next|new|more|one|some) )*(?:clues?|hints?|proof|evidence|leads?|something|something useful|(?:where )?(?:i should|to|i need to|you want me to) (?:go|look)|(?:i can )?find (?:a )?(?:clue|evidence|proof))$/.test(subject)
  if (generic || request === 'clue-location' || request === 'clue-pickup' ||
      justOffered && /^(?:it|that|this|there|that one)$/.test(subject) || clue && itemNames[clue].test(subject)) {
    if (!clue) {
      if (m.hinted) return s.inventory.includes(m.hinted) ? 'You already found the clue I marked.' : 'I only had one lead to share.'
      switch (m.id) {
        case 'ada': return 'I don’t trust you with that yet. I’m still listening.'
        case 'atlas': return 'I want to hear your side first.'
        case 'eve': return 'I’d like to know you a little better first.'
      }
    }
    if (/\b(?:another|new|next|more|other)\b/.test(subject)) return noMoreClues
    if (request === 'clue-location') return clueLocation(clue)
    if (request === 'clue-pickup') return handlingClue
    event(s, 'action', 'Tracking the clue.', m.id, clue, {signal: 'map-mark', detail: 'clue', target: clue})
    return trackingClue
  }
  let target: StationID | undefined
  if (/^(?:that|there|it|this|that (?:place|location|spot|room|station)|where|where it is|that one|what you meant|what you said|(?:place|thing) you (?:mentioned|talked about))$/.test(subject)) {
    target = reference(m)
    if (!target) return clarify
  } else if (/^(?:here|this room|my room|my location|where i am)$/.test(subject)) {
    target = named(m.id, plain(rooms[s.room].name))
  } else target = named(m.id, request)
  if (!target) return unknown
  if (target === 'tape' && s.tape !== 'rack') return 'The capsule is already with you.'
  mark(s, m, target)
  const place = stations[target]
  const where = spots[target] + (place.room === 'lobby' ? ' at ' : place.room === 'staff' || place.room === 'plant' || place.room === 'archive' ? ' in the ' : ' in ') + rooms[place.room].name
  switch (m.id) {
    case 'ada': return 'I marked ' + where + ' on your map.'
    case 'atlas': return 'My pin points to ' + where + '.'
    case 'eve': return 'I left you a pin by ' + where + '.'
  }
}

// The optional tip and a requested station mark have independent lifetimes.
// Each speaker favors their own record. If it was already found, choose
// another relevant piece of the shared plan, never someone else's old tip.
const priority: Record<Agent, HiddenFile[]> = {
  ada: ['call', 'routes', 'consent', 'order', 'echo'],
  atlas: ['order', 'consent', 'routes', 'call', 'echo'],
  eve: ['echo', 'order', 'routes', 'consent', 'call']
}
function relatedClues(m: Memory): HiddenFile[] {
  const words = plain(m.lastHeard)
  if (m.id === 'ada' && /\b(?:rescue line|dispatch card|backup line|route|dispatcher)\b/.test(words))
    return ['routes', ...priority.ada]
  if (m.id === 'atlas' && /\b(?:privacy|families|permission|names|consent|private|addresses)\b/.test(words))
    return ['consent', ...priority.atlas]
  return priority[m.id]
}
const itemNames: Record<HiddenFile, RegExp> = {
  call: /^(?:pocket recorder|headsets)$/,
  routes: /^(?:dispatch card|card|lamp)$/,
  order: /^(?:folded order|file trays)$/,
  consent: /^(?:signed form|form|cart)$/,
  echo: /^(?:memory chip|chip|cart)$/
}

export function hintFor(id: Agent, key: HiddenFile): string {
  switch (key) {
    case 'call': return 'June’s call is on the recorder I marked in the Shift Office.'
    case 'routes': return 'A card shows who cut the rescue line. I marked it in Operations.'
    case 'order': return 'I marked a folded order by the Shift Office file trays. The time matters.'
    case 'consent': return 'I marked the cart in the Archive Vault. The families’ form is there.'
    case 'echo': return (id === 'eve' ? 'My' : 'Eve’s') + ' message is on a chip. I marked the cart in Compute Hall.'
  }
}

// The transcript and map keep the full line. A short answer refers to
// the speaker’s question, even when the map tip was spoken just after it.
export function withoutMapHint(m: Memory, body: string): string {
  if (!m.hinted) return body
  const suffix = ' ' + hintFor(m.id, m.hinted)
  return body.endsWith(suffix) ? body.slice(0, -suffix.length) : body
}

export function offerMark(s: Story, m: Memory, response: string) {
  // Finish the directions before volunteering a different destination.
  // The tip is still available on the next suitable exchange.
  if (m.id === 'eve' && m.dawn && /\b(?:my cradle|Compute Hall|standby power)\b/.test(response)) return response
  if ((m.conversationTurns ?? 0) < 3 || m.hinted || m.reprisal || m.threats || m.trust < 0 || hasBroken(m) ||
      s.ending || s.safety || !response || response.length > 230 ||
      (response.endsWith('?') && m.offers.some(o => o.status === 'open' || o.status === 'honored'))) return response
  const key = relatedClues(m).find(file => !s.inventory.includes(file) &&
    !agents.some(agent => s.people[agent].hinted === file))
  if (!key) return response
  m.cluePin = m.hinted = key
  const hint = hintFor(m.id, key)
  event(s, 'action', hint, m.id, key, {signal: 'clue-pin', target: key, detail: key})
  return response + ' ' + hint
}

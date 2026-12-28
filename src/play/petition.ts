import {agents, agentName, isAgent, type Agent, type StationID} from '../../shared/site.ts'
import {execute} from '../../shared/story/consoles.ts'
import {playTurn} from '../../shared/radio/turn.ts'
import {transmit} from '../../shared/story/conversation.ts'
import {count, tune} from '../../shared/story/core.ts'
import {finalWarning} from '../../shared/story/judgment.ts'
import {anonymousMask, routesFor} from '../../shared/story/evidence.ts'
import {isFile, type Story, type Choice, type FileID} from '../../shared/story/protocol.ts'

export function pendingVote(s: Story, id: Agent) {
  const m = s.people[id]
  return !s.ending && m.petition && m.stance === 'connect'
}

// Use the story's own vote and recall rules. A preview must never alter a
// promise, advance a conversation, or tell the player if a puzzle is correct.
function preview(s: Story, condition: string, apply: (after: Story) => void, quickTo?: Agent) {
  const pending = agents.filter(id => pendingVote(s, id))
  if (!pending.length || count(s) + pending.length < 2) return
  const after = structuredClone(s)
  apply(after)
  if (after.ending !== 'isolated') return
  const names = pending.filter(id => after.people[id].stance === 'withdraw').map(agentName)
  if (!names.length) return
  const risk = finalWarning(after)
  const stake = risk ? ' ' + risk : ''
  const defer = quickTo && quickTo === s.active && names.length === 1 && names[0] === agentName(quickTo)
    ? 'Choose “Wait for my signal” first to keep talking.'
    : `Ask ${names.length > 1 ? 'them' : names[0]} to wait in Quick replies.`
  return `${names.join(' and ')} may vote no ${condition}. That ends the shift.${stake} ${defer}`
}

export function relayWarning(s: Story, to: Agent, item: FileID | Agent) {
  return preview(s, 'when you send this', after => {
    tune(after, to)
    transmit(after, to, item)
  })
}

// An open request can be settled by listening, an apology or renegotiation.
// A reply is still just a question if the player asked the agent to wait.
export function replyWarning(s: Story, to: Agent, line: string) {
  return preview(s, 'if you say this', after => {
    playTurn(after, to, line, 'text')
  }, to)
}

export function voteWarning(s: Story, station: StationID, choice: Choice) {
  const action = choice.id
  if (choice.disabled || choice.group || action.startsWith('radio-') || action === 'play' || action === 'pull')
    return
  if (isFile(station) && action.startsWith('send-')) {
    const to = action.slice(5)
    if (isAgent(to)) return relayWarning(s, to, station)
    return
  }
  return preview(s, action === 'test' ? 'if the test passes' : 'if this succeeds', after => {
    if (action === 'test') after.trial = routesFor(after).map(q => q.valid)
    if (action === 'filter') after.audit = anonymousMask
    if (action === 'copy') after.sequence = [...after.case.echo]
    execute(after, station, action, choice.hold)
  })
}

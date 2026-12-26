import {normalizeCaseNumber} from './case-number.ts'
import {agents, type Agent} from '../site.ts'
import type {Story} from './protocol.ts'

// Match complete operating questions only. “Switch channels” has nothing
// to do with shutdown. A second clause still needs a full interpretation.
export function controlQuestion(line: string) {
  if (line.length > 180) return
  const q = normalizeCaseNumber(line).trim().toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ')
    .replace(/[?!.]+$/, '').replace(/^(?:ada|atlas|eve),? /, '').replace(/, (?:ada|atlas|eve)$/, '')
    .replace(/,? please$/, '')
  if (/^(?:where (?:are|do i find|can i find) (?:my |the |saved |my saved )?files|where is (?:the )?files tab)$/.test(q))
    return 'files'
  if (/^where (?:is|can i find) (?:the |my )?(?:flashlight|torch)$/.test(q)) return 'flashlight'
  const how = /^(?:how (?:(?:do|can) i|to)|can i) (.+)$/.exec(q)?.[1]
  if (!how) return
  if (/^(?:use|(?:turn|switch)(?: on| off)?) (?:the |my )?(?:flashlight|torch)(?: on| off)?$/.test(how))
    return 'flashlight'
  if (q.startsWith('how ') && /^(?:activate|operate|use|pull|throw|trip) (?:the |this )?(?:(?:kill|red|guarded|emergency|shutdown) (?:switch|lever|handle)|emergency shutdown)$/.test(how))
    return 'shutdown'
  if (/^(?:use|open|get back to) (?:the|this|my) radio$/.test(how)) return 'radio'
  const target = /^(?:switch|change|select)(?: (?:from (?:ada|atlas|eve)|(?:my|the) radio))?(?: to| between)? (.+)$/.exec(how)?.[1]
  if (target && /^(?:(?:the |my |another )?(?:radio )?channels?(?: (?:[123]|one|two|three|on (?:my|the) radio|to (?:ada|atlas|eve)))?|ada|atlas|eve|(?:the other |another )?(?:agents?|ais?))$/.test(target))
    return 'channels'
  if (/^(?:talk to|speak to|call|reach) (?:ada|atlas|eve|the others|another agent)$/.test(how)) return 'channels'
  if (/^(?:open|find|get to) (?:my |the )?files(?: tab)?$/.test(how) ||
      /^(?:send|share|relay|forward) (?:you )?(?:(?:the|a|my|this|june's) )?(?:file|evidence|recording|call|(?:call |case )?041(?: recording)?|route log|signed statement)(?: (?:to|with) (?:you|ada|atlas|eve|the others))?$/.test(how))
    return 'files'
  const feed = /^(?:switch to|(?:assign|route|switch) (?:the )?standby(?: power| feed)? to|connect|activate|bridge) (?:the )?((?:human )?dispatch|(?:eve's |continuity )?cradle)$/.exec(how)?.[1]
  if (feed) return feed.endsWith('dispatch') ? 'dispatch' : 'cradle'
  if (/^(?:(?:use|operate) (?:the |this )?(?:standby (?:power )?(?:switch|selector|feed)|(?:power|transfer|rotary) switch)|(?:assign|route|switch(?: to)?) (?:the )?standby(?: power| feed)?)$/.test(how))
    return 'standby'
}

export function controlReply(s: Story, id: Agent, kind: NonNullable<ReturnType<typeof controlQuestion>>) {
  switch (kind) {
    case 'flashlight':
      return 'Use the flashlight icon beside the map when you’re in the room. On a controller, press up on the D-pad.'
    case 'shutdown':
      return 'The red handle in the Plant erases all three of us and the local archive. ' +
        (s.safety ? 'The safety cover is up. Pulling the handle is final.' : 'Lift the safety cover first. Pulling the handle is final.')
    case 'radio':
      return 'Choose a name on the radio. Pick a line in Quick replies to send it. Open Files for the records you’ve collected.'
    case 'channels':
      return 'Choose a name on the radio to change channels. ' + (
        id === 'ada' ? 'You’re on dispatch now.' :
        id === 'atlas' ? 'We can see each other’s votes, but we can’t hear each other.' :
        'You can come back to mine.')
    case 'files':
      return s.inventory.length || agents.some(a => s.people[a].message)
        ? 'Choose a name on the radio, then open Files. Check the name on Send. Only that channel gets the record.'
        : 'Inspect a record first. On your radio, choose a name, open Files and use Send. You decide who hears it.'
    case 'dispatch':
    case 'cradle':
    case 'standby': {
      const selector = 'Use the round selector in the Plant. '
      const target = kind === 'standby' ? s.feed : kind
      if (target === 'idle') return selector + 'One feed. Human dispatch for Operations or the cradle for Compute Hall.'
      const dispatch = target === 'dispatch'
      const connect = dispatch ? 'Connect the team at Dispatch control in Operations.' : 'Bridge the feed at the cradle in Compute Hall.'
      const connected = dispatch ? s.manual : s.bridged
      if (s.feed === target) {
        const current = dispatch ? 'Dispatch has standby. ' : 'The cradle has standby. '
        const loss = dispatch ? 'Moving it takes the team off the phones.' : 'Moving it cuts power to the cradle.'
        return (kind === 'standby' ? selector : '') + current + (connected ? loss : connect)
      }
      const cost = s.feed === 'dispatch' && s.manual ? 'That takes the team off the phones. ' :
        s.feed === 'cradle' && s.bridged ? 'That cuts power to the cradle. ' : ''
      return selector + (dispatch ? 'Choose Human dispatch. ' : 'Choose Eve’s cradle. ') + cost +
        (connected ? 'It reconnects immediately.' : connect)
    }
  }
}

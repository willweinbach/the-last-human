import {normalizeCaseNumber} from './case-number.ts'
import {agents, type Agent} from '../site.ts'
import {hasAllDigits} from './shutdown.ts'
import type {Story} from './protocol.ts'

// Match complete operating questions only. “Switch channels” has nothing
// to do with shutdown. A second clause still needs a full interpretation.
export function controlQuestion(line: string) {
  if (line.length > 180) return
  const q = normalizeCaseNumber(line).trim().toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ')
    .replace(/[?!.]+$/, '').replace(/^(?:ada|atlas|eve),? /, '').replace(/, (?:ada|atlas|eve)$/, '')
    .replace(/,? please$/, '')
  // The building's standby selector has no position for a city circuit.
  const power = q.replace(/^(?:(?:can|could|would|will) (?:i|you|we) |please |just |how (?:do|can) (?:i|we) )+/, '')
  if (/^(?:(?:give|send|route|divert|transfer|switch|restore) (?:the )?(?:(?:standby|back ?up|spare) (?:power )?|power )(?:to |for )(?:the )?(?:hospitals?|city|grid|ventilators?)|give (?:the )?(?:hospitals?|city|grid|ventilators?) (?:its |their )?(?:(?:standby|back ?up|spare) )?power(?: back)?|(?:keep|put|leave) (?:the )?hospitals? on (?:a separate|their own|its own) circuit|use (?:the )?(?:standby|spare|back ?up)(?: power)? to (?:save|power|run) (?:the )?(?:hospitals?|ventilators?|city|grid))$/.test(power))
    return 'city'
  if (/^(?:where (?:are|do i find|can i find) (?:my |the |saved |my saved )?files|where is (?:the )?files tab)$/.test(q))
    return 'files'
  if (/^where (?:is|can i find) (?:the |my )?(?:flashlight|torch)$/.test(q)) return 'flashlight'
  if (/^where (?:is|can i find|do i find) (?:the )?(?:phone team|human dispatchers?|dispatch team)$/.test(q)) return 'dispatch'
  const how = /^(?:how (?:(?:do|can) i|to)|can i) (.+)$/.exec(q)?.[1]
  if (!how) return
  if (/^(?:(?:get|put|bring) (?:the )?(?:people|humans?|operators?|dispatchers?|team) (?:back )?on (?:the )?(?:phones?|line)|(?:bring back|connect|power|activate) (?:the )?(?:phone team|human dispatchers?))$/.test(how))
    return 'dispatch'
  if (/^(?:use|(?:turn|switch)(?: on| off)?) (?:the |my )?(?:flashlight|torch)(?: on| off)?$/.test(how))
    return 'flashlight'
  if (q.startsWith('how ') && /^(?:activate|operate|use|pull|throw|trip) (?:the |this )?(?:(?:kill|red|guarded|emergency|shutdown) (?:switch|lever|handle)|emergency shutdown)$/.test(how))
    return 'shutdown'
  if (/^(?:use|open|get back to) (?:the|this|my) radio$/.test(how)) return 'radio'
  const target = /^(?:switch|change|select)(?: (?:from (?:ada|atlas|eve)|(?:my|the) radio))?(?: to| between)? (.+)$/.exec(how)?.[1]
  if (target && /^(?:(?:the |my |another )?(?:radio )?channels?(?: (?:[123]|one|two|three|on (?:my|the) radio|to (?:ada|atlas|eve)))?|ada|atlas|eve|(?:the other |another )?(?:agents?|ais?|robots?))$/.test(target))
    return 'channels'
  if (/^(?:talk to|speak to|call|reach) (?:ada|atlas|eve|the others|another agent|another robot)$/.test(how)) return 'channels'
  if (/^(?:open|find|get to) (?:my |the )?files(?: tab)?$/.test(how) ||
      /^(?:send|share|relay|forward) (?:you )?(?:(?:the|a|my|this|june's) )?(?:file|evidence|recording|call|(?:call |case )?041(?: recording)?|route log|signed statement)(?: (?:to|with) (?:you|ada|atlas|eve|the others))?$/.test(how))
    return 'files'
  const feed = /^(?:switch to|(?:assign|route|switch|send|give) (?:the )?(?:standby|backup)(?: power| feed)? to|connect|activate|bridge) (?:the )?((?:human )?dispatch|(?:eve's |continuity )?cradle)$/.exec(how)?.[1]
  if (feed) return feed.endsWith('dispatch') ? 'dispatch' : 'cradle'
  const recipient = /^(?:send|give|route|switch) (?:the )?(?:backup |standby )?power to (?:the )?(eve|phone team)$/.exec(how)?.[1]
  if (recipient) return recipient === 'eve' ? 'cradle' : 'dispatch'
  if (/^(?:(?:use|operate) (?:the |this )?(?:(?:standby|backup) (?:power )?(?:switch|selector|feed|dial)|(?:power|transfer|rotary) switch)|(?:assign|route|switch(?: to)?) (?:the )?(?:standby|backup)(?: power| feed)?)$/.test(how))
    return 'standby'
}

export function controlReply(s: Story, id: Agent, kind: NonNullable<ReturnType<typeof controlQuestion>>) {
  switch (kind) {
    case 'city':
      return 'Standby only runs the dispatch team or '+(id==='eve'?'my':'Eve’s')+' cradle. To keep the hospitals lit, we have to stop the blackout.'
    case 'flashlight':
      return 'If Ada cuts the lights, your flashlight comes on by itself. It turns off when the lights come back.'
    case 'shutdown':
      return 'The red handle in the Plant keeps the power on. It erases all three of us and the files here. ' +
        (s.unlocked ? 'The handle is unlocked. ' :
          (hasAllDigits(s) ? 'You have all three digits. ' : 'Get one digit from each of us. ') +
          'Enter them in order, Ada, Atlas, then Eve. ') +
        (s.safety ? 'The safety cover is up. ' : 'Lift the safety cover to reach the handle. ') +
        'Once you pull, there’s no going back.'
    case 'radio':
      return 'Choose a name on the radio. Tap a line in Quick replies to say it. Open Files to send proof.'
    case 'channels':
      return 'Choose a name on the radio to change channels. ' + (
        id === 'ada' ? 'I’m Ada. I decide who gets help.' :
        id === 'atlas' ? 'I want proof. Don’t ask the others to speak for me.' :
        'I’m Eve. I’ll still be here when you come back.')
    case 'files':
      return s.inventory.length || agents.some(a => s.people[a].message)
        ? 'Choose a name on the radio. Open Files and tap Send. Only that robot gets it.'
        : 'Find a file first. Pick a name on the radio. Open Files and tap Send.'
    case 'dispatch':
    case 'cradle':
    case 'standby': {
      const selector = 'Turn the round dial in the Plant. '
      const target = kind === 'standby' ? s.feed : kind
      if (target === 'idle') return selector + 'Give backup power to Human dispatch or Eve’s cradle. Only one can have it.'
      const dispatch = target === 'dispatch'
      const connect = dispatch ? 'Connect the team at Dispatch control in Operations. Then people can answer calls for help.' : 'Connect the power at Eve’s cradle in Compute Hall.'
      const connected = dispatch ? s.manual : s.bridged
      if (s.feed === target) {
        const current = dispatch ? 'The phone team has backup power. ' : 'Eve’s cradle has backup power. '
        const loss = dispatch ? 'Moving it takes the team off the phones.' : 'Moving it cuts power to the cradle.'
        return (kind === 'standby' ? selector : '') + current + (connected ? loss : connect)
      }
      const cost = s.feed === 'dispatch' && s.manual ? 'That takes the team off the phones. ' :
        s.feed === 'cradle' && s.bridged ? 'That cuts power to the cradle. ' : ''
      return selector + (dispatch ? 'Choose Human dispatch. ' : 'Choose Eve’s cradle. ') + cost +
        (connected ? 'It turns back on right away.' : connect)
    }
  }
}

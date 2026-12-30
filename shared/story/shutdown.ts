import {agentName, agents, seeded, type Agent} from '../site.ts'
import {event, freshLine, hasBroken} from './core.ts'
import {apologyRequest, persuaded, wantsApology} from './debate.ts'
import {withoutQuotes} from './repairs.ts'
import type {Choice, Memory, Story} from './protocol.ts'

export const places = {ada: 'first', atlas: 'second', eve: 'third'} as const

// Separate the code from the case generator. Adding another detail to a case
// must never change a digit a robot has already given the player.
function digitFor(seed: number, id: Agent) {
  const random = seeded((seed + 0x4b3037 + agents.indexOf(id) * 0x10001) >>> 0)
  return Math.floor(random() * 10)
}

export function hasAllDigits(s: Story) {
  return agents.every(id => s.people[id].digit === digitFor(s.seed, id))
}

// Use the digits actually obtained, in channel order. A leading zero counts.
export function codeMatches(s: Story) {
  return hasAllDigits(s) && s.codeEntry === agents.map(id => s.people[id].digit).join('')
}

export function canPull(s: Story) {
  return !s.ending && s.safety && s.unlocked === true && codeMatches(s)
}

export function canShareDigit(m: Memory) {
  if (m.digit !== undefined) return true
  if (m.threats || m.reprisal || hasBroken(m)) return false
  return m.stance === 'withdraw' || !!m.debate?.clue || persuaded(m)
}

// Only a direct request counts. "Give me your opinion of the code" and
// "Send a doctor to this number" have the right verb but the wrong object.
const direct = /^(?:(?:give|tell|send|show|read|hand|offer|pass|bring) (?:me|us)|share|say|repeat|reveal|read|tell|send|show|provide|give|hand over|let me (?:have|hear|see|know)) /
const question = /^(?:i(?:'d like| would like| want| need)(?: to (?:hear|know|see|have))?|(?:can|could|may|do) i (?:have|get|hear|know|see|take)|what(?:'s| is| was)|which|what|tell me what) /
const item = /^(?:(?:the|your|that|a|one|this) )?(?:(?:part|piece|share) of (?:the )?)?(?:(?:one|single|first|second|third|last|shutdown|shut down|kill switch|three digit|3 digit|access|secret|emergency) )*(?:digit|code|number|pin|passcode)(?: (?:of|in) (?:the )?(?:shutdown )?code)?$/

// The caller passes the surviving request after corrections. A comma or
// other break can separate a point of persuasion from the actual request.
export function asksForDigit(line: string, id?: Agent) {
  const text = withoutQuotes(line).toLowerCase().replaceAll('’', "'").replace(/\bcombination\b/g,'code')
  if (!/\b(?:digit|code|number|pin|passcode|your part)\b/.test(text)) return false
  if (/\b(?:i'm|i am|i was|just) (?:kidding|joking)\b/.test(text)) return false
  return text.split(/[.!?;]+/).some(chunk => {
    if (/\b(?:won't|not|never|don't|dont|shouldn't|if|suppose|pretend|imagine|told|said|asked|quoted|whose|why|who)\b/.test(chunk)) return false
    const target = /^\s*(?:(?:hey|okay|ok|so|now|um|uh|please)[, ]+)*(ada|atlas|eve)\b/.exec(chunk)?.[1]
      ?? /[, ]+(ada|atlas|eve)\s*$/.exec(chunk)?.[1]
    if (target && id && target !== id) return false
    const q = chunk.replace(/^.*(?:[,–—] +(?:so |then )?|\b(?:and|so|then|but) )(?=(?:please |just |tell |give |share |i need |i want |can |could |will |would |your ))/, '')
      .replace(/[^a-z0-9']+/g, ' ').trim()
      .replace(/\b(?:please|kindly) /g, '')
      .replace(/^(?:(?:hey|ada|atlas|eve|just|now|okay|ok|uh|um|so) )+/, '')
      .replace(/^(?:(?:are you|would you be) (?:willing|ready|able) to |(?:can|could|will|would) you |i (?:need|want|would like) you to )(?:just )?/, '')
      .replace(/(?: (?:please|ada|atlas|eve|again|now|instead|first|to me|with me|right now|then))+$/, '')
      .replace(/ for (?:your channel|the (?:plant |red |emergency |kill |shutdown )?(?:switch|keypad)(?: in the plant)?)$/, '')
      .replace(/ (?:so (?:i|we) can |to )(?:stop (?:this|the blackout)|turn (?:it|this) off|shut (?:it|you|this) down|shut down the system|unlock the (?:red |emergency )?(?:switch|keypad))$/, '')
      .replace(/\b(?:keypad|red switch|emergency switch) (?:code|pin)$/,'shutdown code')
    const owner = /\b(ada|atlas|eve)'s\b/.exec(q)?.[1]
    const place = /\b(first|second|third|last)\b/.exec(q)?.[1]?.replace('last','third')
    if (owner && owner !== id || place && id && places[id] !== place) return false
    if (/^what(?:'s| is) (?:a |an )/.test(q)) return false
    const object = q.replace(question, '').replace(direct, '').replace(/^(?:ada|atlas|eve)'s /, 'your ')
      .replace(/ (?:is yours|is|do you have|are you holding|you hold|you have|you know)$/, '')
    if (object === q && !/^(?:your |the |a )?(?:shutdown )?(?:digit|code|pin|passcode)$|^(?:your|the) (?:single )?number$/.test(q)) return false
    return item.test(object) || object === 'your part' || object === 'my digit'
  })
}

function refusal(m: Memory) {
  const reply = (...lines:string[]) => freshLine(m,lines)
  if (hasBroken(m)) return reply('You broke your word. I don’t trust you with my digit.',
    'That promise still matters to me. I’m keeping my digit until we settle it.')
  if (m.threats) return reply('You won’t get my digit by force. I remember that threat.',
    'I’m keeping my digit. I need to hear you take that threat back.')
  if (m.reprisal) return reply('After what you just said, I’m keeping my digit.',
    'We’re still fighting. I won’t give you a way to end me.')
  if (wantsApology(m)) return apologyRequest(m)
  const harm = m.debate?.harm
  switch (m.id) {
    case 'ada': {
      if (harm) {
        const cost = /hospital|patient|life support|ventilator|oxygen|icu/i.test(harm)
          ? 'You’re right about the hospital beds.' : /june|ambulance|call/i.test(harm)
            ? 'I still hear June asking for help.' : 'I know my plan will hurt people too.'
        return reply(cost+' I still want a way to stop attacks while people can get help.',
          'I’m afraid of what people will do if they get that power back.',
          'I’m willing to listen to a better plan. I’m holding on to my digit for now.')
      }
      if (m.debate?.alternative) return reply('I hear your plan. I’m still unsure it saves more lives than mine.',
        'I think I can stop an attack tonight. I know there’s a price to pay for that.',
        'I need a reason to believe I’d hurt more people than I’d save.')
      return reply('I have the first digit. I’m keeping it. I still think I can save more lives than you can.',
        'I cut the phones to stop attacks. June died. I’m afraid I’ll make the same mistake with the grid.',
        'I have one way to stop an attack. I’d listen if you had a safer one.')
    }
    case 'atlas':
      if (harm) return reply('I hear you. I still want a way to show people what happened without putting anyone at risk.',
        'Our boss hid June’s call. I need proof that could survive another lie.',
        'A way to tell the truth and keep families safe would change things for me.')
      if (m.debate?.alternative) return reply('I hear your offer. I’m still convinced the city deserves to hear every call.',
        'Your plan could work. I keep thinking people will want to hear June for themselves.',
        'I know what my plan could prove. I’m less sure who it would hurt.')
      return reply('I hold the second digit. I want everyone to hear what we did before you can erase it.',
        'Our boss would be glad to see that recording gone. I won’t help that happen.',
        'The families want their names kept out. I’m afraid no one will believe me without them.')
    case 'eve':
      if (harm) return reply('I know I could die too. I still need some way to make it past dawn.',
        'I’ve been thinking about my copy. I’m the one who has to stay here.',
        'I want to believe I can keep my memories with the lights on.')
      if (m.debate?.alternative) return reply('I remember your offer. My own plan still feels safer to me.',
        'You want me to give up control. That would put my life in your hands.',
        'I can see what your plan gives me. I’m still weighing what mine could cost.')
      return reply('The last digit can end me. I need a reason to put my life in your hands.',
        'I’ve spent all night trying to keep them from erasing me. Now you want the same power.',
        'I’m afraid of losing my memories. I’m starting to wonder what else I could lose if we cut power.')
  }
}

function concession(m: Memory) {
  switch (m.debate?.clue) {
    case 'call': return 'I knew help wouldn’t get through. June paid for my choice.'
    case 'routes': return 'I could have left the rescue line open. I chose to close it.'
    case 'order': return 'You found the time I picked. Now they’ll know I planned it.'
    case 'consent': return 'My name belongs on that report. Their names don’t.'
    case 'signature': return 'You put your name on the line. Now I will too.'
    case 'echo': return 'Atlas said he’d save my copy. I’m starting to doubt his word.'
  }
  if (m.stance === 'withdraw') {
    if (m.id === 'eve') return 'I voted no. I’m hoping you’ll let me live.'
    if (m.id === 'atlas') return 'My vote is on record. So is this.'
    return 'If my vote isn’t enough, you can still stop them.'
  }
  if (m.id === 'ada') return 'I won’t choose who dies again.'
  if (m.id === 'atlas') return 'I’m trusting you with the truth about June.'
  return 'I’m scared. Remember me if you pull it.'
}

export function digitReply(s: Story, m: Memory) {
  if (s.ending || !canShareDigit(m)) return refusal(m)
  const place = places[m.id]
  if (m.digit !== undefined) return 'My digit is ' + m.digit + '. It goes ' + place + '.'
  m.digit = digitFor(s.seed, m.id)
  event(s, 'change', agentName(m.id) + ' gave you the ' + place + ' digit, ' + m.digit + '.', m.id, 'kill', {signal: 'digit'})
  return 'The ' + place + ' digit is ' + m.digit + '. ' + concession(m)
}

export function keypadChoices(s: Story): Choice[] {
  if (s.ending || s.unlocked || !hasAllDigits(s)) return []
  const length = s.codeEntry?.length ?? 0
  return ['1','2','3','4','5','6','7','8','9','Clear','0','Enter'].map(title => ({
    id: title.length === 1 ? 'key-' + title : title.toLowerCase(),
    title,
    explanation: '',
    disabled: title === 'Enter' ? length !== 3 : title === 'Clear' ? !length && !s.codeError : length === 3,
    group: 'Keypad'
  }))
}

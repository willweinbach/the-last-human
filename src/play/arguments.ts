import {agents, type Agent} from '../../shared/site.ts'
import type {Memory} from '../../shared/story/protocol.ts'
import {argumentExamples, persuaded} from '../../shared/story/debate.ts'
import {motive} from '../../shared/story/core.ts'

// These are all arguments, including the ones meant for someone else.
// The same text goes through the same reader as a typed radio message.
const choices = {
  ada: [
    {harm: 'People on life support will die when the power fails.', alternative: 'Let dispatchers screen the calls for threats.'},
    {harm: 'There are more than ten patients on machines tonight.', alternative: 'Let a person check each call for threats.'},
    argumentExamples.ada
  ],
  atlas: [
    {harm: 'Who will hear the truth with all the screens off?', alternative: 'Publish the proof without names.'},
    {harm: 'Publishing their voices puts the families in danger.', alternative: 'Release the times without the names.'},
    {harm: 'When the screens go dark, who sees the truth?', alternative: 'Publish only the route and time, without the names.'}
  ],
  eve: [
    {harm: 'You need power to stay alive too.', alternative: 'You could run on a separate battery.'},
    {harm: 'You cut the power, you shut yourself down.', alternative: 'A backup can run with the lights on.'},
    {harm: 'You become the thing you fear if you take control.', alternative: 'Keep a copy safe on a separate server.'}
  ]
}

export function heardMotive(m: Memory) {
  if (m.recalled?.heardMotive) return true
  return m.history.some((turn, i) => {
    if (turn.speaker !== m.id || turn.via === 'relay') return false
    if (turn.body.includes(motive(m))) return true
    const question = m.history[i-1]
    if (question?.speaker !== 'you' || question.via === 'relay') return false
    return /\b(?:what (?:do you (?:really )?(?:want|need)|would (?:convince you|change your mind|make you stop))|how (?:do|can) i (?:convince|persuade|change your mind|get (?:your|a no) vote)|why (?:do you want to|would you|are you going to) (?:shut|cut|kill|turn)|why (?:the )?blackout|what are you (?:afraid of|trying to do))\b/i.test(question.body)
  })
}

export function argumentsFor(m: Memory, found: boolean): [string, string][] {
  if (m.stance === 'withdraw' || persuaded(m) || !(found || heardMotive(m))) return []
  const type = m.debate?.harm ? 'alternative' : 'harm'
  const offset = (m.priority + agents.indexOf(m.id)) % agents.length
  const line = (id: Agent) => choices[id][m.priority][type]
  return agents.map((_, i) => {
    const who = agents[(i + offset) % agents.length]
    return [who === m.id ? type : 'angle-' + who + '-' + type, line(who)]
  })
}


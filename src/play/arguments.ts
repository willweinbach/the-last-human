import {agents, type Agent} from '../../shared/site.ts'
import type {Memory} from '../../shared/story/protocol.ts'
import {argumentExamples, asksMotive, linesSpent, persuaded, wantsApology} from '../../shared/story/debate.ts'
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
    {harm: 'If the power goes out, you go dark too.', alternative: 'Your backup can run with the lights on.'},
    {harm: 'You become the thing you fear if you take control.', alternative: 'Keep your copy safe on a separate server.'}
  ]
}

export function heardMotive(m: Memory) {
  if (m.recalled?.heardMotive) return true
  return m.history.some((turn, i) => {
    if (turn.speaker !== m.id || turn.via === 'relay') return false
    if (turn.body.includes(motive(m))) return true
    const question = m.history[i-1]
    if (question?.speaker !== 'you' || question.via === 'relay') return false
    return asksMotive(question.body)
  })
}

export function argumentsFor(m: Memory, found: boolean): [string, string][] {
  if (m.stance === 'withdraw' || persuaded(m) || wantsApology(m) || m.relisten || linesSpent(m) || !(found || heardMotive(m))) return []
  const type = m.debate?.harm ? 'alternative' : 'harm'
  // After a closed hearing the lines are new, so crossing off the wrong
  // ones doesn't leave the answer behind. The right one also moves.
  const fresh = m.closings ?? 0, pick = (m.priority + fresh) % 3
  const offset = (m.priority * (type === 'harm' ? 1 : 2) + (type === 'harm' ? 0 : 1) + fresh + agents.indexOf(m.id)) % agents.length
  // Anyone may plead for the patients, so that can't be the wrong answer.
  // Ada's call plan stands in for it on the other channels.
  const line = (who: Agent) => who === 'ada' && who !== m.id && type === 'harm'
    ? choices.ada[(pick + 1) % 3].alternative : choices[who][pick][type]
  return agents.map((_, i) => {
    const who = agents[(i + offset) % agents.length]
    return [who === m.id ? type : 'angle-' + who + '-' + type, line(who)]
  })
}


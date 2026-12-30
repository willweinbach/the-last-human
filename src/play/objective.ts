import {agentName, agents} from '../../shared/site.ts'
import {count, hasBroken} from '../../shared/story/core.ts'
import {linesSpent, persuaded, wantsApology} from '../../shared/story/debate.ts'
import {leverageFor} from '../../shared/story/evidence.ts'
import {nextTask} from '../../shared/story/judgment.ts'
import {isFile, type Story, type Task} from '../../shared/story/protocol.ts'
import {repairHint} from '../../shared/story/reprisal.ts'
import {canShareDigit} from '../../shared/story/shutdown.ts'

export type Objective = Task

/** The player picks an approach. Only a fully earned code suggests a
 * location on the map. A found clue can change the conversation in place. */
export function currentObjective(s: Story): Objective {
  const id = s.active ?? 'ada', m = s.people[id]
  const digits = agents.filter(id => s.people[id].digit !== undefined).length
  if (s.unlocked) return {
    target: 'kill', label: 'Switch Unlocked', detail: (s.safety ? 'Pull' : 'Lift the cover and pull') + ' the red switch in the Plant to erase the robots. You can still change their votes instead.'
  }
  if (digits === 3) return {
    target: 'kill', label: 'You Have All Three Digits', detail: `At the red switch in the Plant, enter Ada’s digit, then Atlas’s, then Eve’s.${s.safety ? '' : ' Lift the cover to reach the handle.'}`
  }
  const label = blackoutObjective(s)
  const talk = (detail: string): Objective => ({target: 'vote', label, detail})
  if (m.digit === undefined && !canShareDigit(m) && (m.reprisal || m.threats || hasBroken(m))) {
    const start = m.stance === 'withdraw' ? agentName(id) + ' voted no. ' : ''
    const repair = !m.reprisal && hasBroken(m) ? 'Keep your promise or ask to change it.' : repairHint(s, m)
    return talk(start + repair)
  }
  if (m.stance === 'withdraw') return talk(m.digit === undefined
    ? `${agentName(id)} voted no. Ask for a digit or talk to another robot.`
    : `${agentName(id)} voted no and gave you a digit. Try another channel.`)
  if (m.digit !== undefined) return talk(`You have ${agentName(id)}’s digit. You can still ask for a no vote.`)
  if (wantsApology(m)) return talk(`${agentName(id)} wants to hear you’re sorry for mixing up the channels.`)
  if (persuaded(m)) return talk(`${agentName(id)} is ready to listen. Ask for a no vote or a digit.`)
  if (linesSpent(m)) return talk(`${agentName(id)} wants to hear your own case or see a file.`)
  if (m.relisten) return talk(`${agentName(id)} is listening again. What matters most to them?`)
  if (m.debate?.clue && canShareDigit(m)) return talk(`${agentName(id)} admitted it. Ask for the digit or make a case for a no vote.`)
  if (m.debate?.harm) return talk(`${agentName(id)} sees the risk. What could work instead?`)
  if (m.debate?.alternative) return talk(`${agentName(id)} heard your plan. ` + {
    ada: 'Who gets hurt if the power goes?',
    atlas: 'Who could see the truth in the dark?',
    eve: 'What happens to Eve when the power goes?'
  }[id])
  if (s.inventory.some(file => leverageFor(file).agent === id))
    return talk(`You found something you can use with ${agentName(id)}. Look in Files or make your own case.`)
  return talk('Each robot holds one digit. Pick a channel and make your case.')
}

// The old station puzzles remain available as an optional lead. Do not
// point someone at a locked switch when there is no code to enter.
export function requestedLead(s: Story): Task {
  const objective = currentObjective(s)
  const m = s.active && s.people[s.active]
  if (objective.target === 'kill' || m?.debate || m?.digit !== undefined) return objective
  const task = nextTask(s)
  return task.target === 'kill' && !s.safety ? objective : task
}

export function objectiveDestination(s: Story, {target}: Task) {
  if (target === 'vote' || (target === 'tape' && s.tape !== 'rack') || (isFile(target) && s.inventory.includes(target))) return
  return target
}

export function blackoutObjective(s: Story) {
  const votes = count(s)
  return votes === 0 ? 'Get Two No Votes or All Three Digits' : votes === 1 ? 'One More No Vote Stops the Blackout' : 'The Grid Stays On'
}

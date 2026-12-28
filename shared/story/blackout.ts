import {agentName, agents, isAgent, type Agent} from '../site.ts'
import {freshLine,powered} from './core.ts'
import {persuaded} from './debate.ts'
import {debatePrompt, missingPoint} from './reservations.ts'
import {reprisalReply} from './reprisal.ts'
import {canShareDigit, hasAllDigits, places} from './shutdown.ts'
import {accepts, currentVote} from './judgment.ts'
import {planHistory} from './order.ts'
import type {Story} from './protocol.ts'

// Public information only. The radio tracks private digits. One robot
// cannot tell the player what another gave them on a different channel.
export function stopOptions(s: Story) {
  const votes = agents.some(id => s.people[id].stance === 'withdraw')
  const need = votes ? 'One more no vote stops the blackout.' : 'Two no votes stop the blackout.'
  if (s.unlocked) return need+' Or pull the red switch in the Plant. You unlocked it. It will erase all three of us.'
  if (hasAllDigits(s)) return need+' Or enter your three digits in the Plant and pull the red switch. That erases all three of us.'
  return need+' Call us by radio. Tell us why we’re wrong. Or get one digit from each of us. Enter the code in the Plant and pull the red switch.'
}

export function switchStatus(s:Story) {
  if (s.unlocked) return 'The code worked. '+(s.safety?'Pull':'Lift the cover and pull')+' the red switch in the Plant to stop the blackout. It erases all three of us.'
  if (s.codeError) return 'That code was wrong. The switch is still locked. Enter the digits from Ada, Atlas and Eve in that order.'
  if (hasAllDigits(s)) return 'You have all three digits. The switch is still locked. Enter them in order. Ada, Atlas, Eve. '+(s.safety?'Then pull':'Then lift the cover and pull')+' the switch.'
  return (s.safety?'The cover is up.':'The cover is down.')+' The switch is locked. You need one digit from each of us.'
}

// Operating questions don't ask a robot to reveal its own digit. Match
// whole questions only so a real instruction in a second clause survives.
function strategy(s: Story, id: Agent, words: string) {
  const m = s.people[id]
  const q = words.replace(/^(ada|atlas|eve)[, ]+/, (whole, name) => name === id ? '' : whole)
    .replace(/\s+/g, ' ').replace(/,? please$/, '').replace(/\b(what|where|who)'s\b/g, '$1 is')
    .replace(/\b(?:three|3)[- ]digit (?:code|pin)\b|\bcombination\b/g, 'code')
    .replace(/\b(?:shut ?down|kill switch|switch|emergency) (code|digits?|keypad)\b/g, '$1')
  const asks = (...forms:RegExp[]) => forms.some(re => re.test(q))
  if (/^what (?:happens|will happen|would happen) to (?:you|eve) (?:when|if|once) (?:the )?(?:power|grid|lights?) (?:go|goes|went|fail|fails|die|dies)(?: out| off| down| dark)?$/.test(q)) {
    if (id !== 'eve' && /\bto you\b/.test(q)) return id === 'ada'
      ? 'I lose the lines. Someone in a hospital bed loses the machine keeping them alive.'
      : 'My screens go dark. I could send the proof and nobody would see it.'
    if (id !== 'eve') return 'Eve needs power here, even if a copy gets out. You can ask her on channel 3.'
    return powered(s) ? 'You gave me standby power. I could stay awake here. I still don’t know who else would survive.'
      : 'A copy might make it out. I’m the one here, and I need power to stay alive.'
  }
  if (asks(
    /^when (?:did (?:you|atlas|the robots) (?:first )?(?:plan (?:this|it|the (?:attack|blackout))|decide to (?:cut|turn off|shut off) (?:the )?(?:power|grid))|was the (?:attack|blackout) planned)$/,
    /^who (?:planned (?:this|it|the (?:attack|blackout))|decided to cut (?:the )?power)$/,
    /^did (?:you|atlas|the robots) plan (?:this|it|the blackout) (?:before|after) june (?:called|died)$/
  )) return planHistory(s,id)
  if (/^is (?:the )?(?:power|grid|electricity) (?:still |already )?(?:on|off|out|down|working)$/.test(q))
    return 'The city still has power. The blackout starts at zero unless you stop it.'
  if (asks(
    /^what (?:else )?(?:do|can|should) (?:i|we) do(?: now| first| next| here)?$/,
    /^(?:what (?:comes )?next|what now|where (?:do|should|can) (?:i|we) (?:start|begin))$/
  )) {
    if (m.debate && !hasAllDigits(s)) return missingPoint(m) ?? debatePrompt(s,m) ?? stopOptions(s)
    return stopOptions(s)
  }
  if (asks(
    /^what (?:is my (?:goal|job|task|mission)|am i (?:meant|supposed) to do|do i (?:need|have) to do|are my (?:options|choices))$/,
    /^i(?:(?:'m| am) (?:lost|confused)| (?:do not|don't) (?:get it|understand))$/,
    /^how (?:do|can) (?:i|we) (?:win|(?:stop|prevent) (?:you|the robots|this|the attack|the blackout|the power from going out)|keep (?:the )?(?:lights|power) on|save the city|stop you from cutting (?:the )?power)$/
  )) return stopOptions(s)
  if (/^do (?:i|we) need (?:both )?(?:the code and (?:two )?(?:no )?votes|(?:two )?(?:no )?votes and the code)$/.test(q))
    return 'No. Two no votes stop the blackout right away. The code lets you pull the red switch instead.'
  if (/^do i (?:have|need) to (?:get (?:a |your )?(?:no )?vote|convince (?:you|all three|everyone)) (?:first |in order )?to get (?:your |the |a )?(?:code|digit)$/.test(q))
    return 'No. You can ask for a digit without asking for a vote. Make a good case, or use a clue to catch us in a lie.'
  if (asks(
    /^(?:how|where) (?:do|can) (?:i|we) (?:find|use|pick up|inspect) (?:the |a )?(?:hidden )?(?:items?|objects?|clues?|hints?|proof|evidence)$/,
    /^what (?:do|can|should) (?:i|we) do with (?:the |a |this |these )?(?:items?|objects?|clues?|proof|evidence|files?)$/
  )) return 'Look closely at things in each room. Choose View to read a clue. Bring it up on the radio if you catch me in a lie.'
  if (/^(?:do|must) i (?:have to |need to )?(?:send|find|collect) (?:you )?(?:anything|everything|files|evidence|items|clues|all the (?:files|items|clues))$/.test(q))
    return 'No. You could change my mind just by talking. You could also use what you find here against me.'
  if (asks(
    /^where (?:is|do i find|can i find) (?:the )?(?:code )?keypad$/,
    /^(?:how|where) (?:do|can|should) i (?:put in|type|use|enter|punch in) (?:the |my )?(?:code|digits|numbers)(?: in)?$/,
    /^(?:in )?(?:what|which) order (?:are the digits in|do i (?:enter|use) (?:them|the (?:code|digits|numbers)))$/,
    /^what is the order (?:of|for) (?:the )?(?:code|digits|numbers)$/,
    /^how (?:do|can) i (?:pull the plug|shut (?:you|the robots|all of you) down|shut down (?:the robots|all of you)|unlock the (?:red )?(?:switch|handle))$/,
    /^how does (?:the )?keypad work$/,
    /^(?:(?:tell|give|show) me (?:the )?(?:code|digits) in order|who (?:has|holds|knows) which digit)$/
  )) {
    if (s.unlocked) return 'The switch is unlocked. '+(s.safety?'Pull':'Lift the cover and pull')+' the red handle in the Plant to erase all three of us.'
    return 'At the red switch in the Plant, enter one digit each from Ada, Atlas and Eve, in that order.'+
      (s.safety?'':' Then lift the cover.')+' Pulling the handle erases all three of us.'
  }
  if (/^(?:what does the code do|what is the code for|what (?:happens |will happen )?if i enter the code)$/.test(q))
    return 'The code unlocks the red switch in the Plant. You still have to pull it. That stops the blackout and erases all three of us.'
  if (asks(
    /^(?:did (?:the|my) code work|(?:is|was) (?:the|my|that) code (?:right|wrong|correct|accepted))$/,
    /^(?:(?:why )?is (?:the|that) (?:red )?(?:handle|switch) (?:still )?(?:un)?locked|did i unlock the (?:red )?switch)$/
  )) return switchStatus(s)
  const other = /^(?:what is (ada|atlas|eve)'s (?:digit|number|code)|what (?:digit|number|code) did (ada|atlas|eve) give me)$/.exec(q)
  const owner = other?.[1]??other?.[2]
  if (isAgent(owner)) {
    if (owner!==id) return 'Ask '+agentName(owner)+' directly. Your radio keeps each digit you get.'
    return m.digit===undefined?'I haven’t given you my digit.':'I gave you my digit. It’s on your radio.'
  }
  const position = /^(?:(?:can|could|will|would) you )?(?:please )?(?:give me|tell me|share|show me|say|what is|who has|who holds|who knows|do you have) (?:the )?(first|second|third|last) (?:digit|number)(?: (?:of|in) the code)?$/.exec(q)?.[1]
  if (position) {
    const holder = agents.find(a=>places[a]===(position==='last'?'third':position))
    if (holder&&holder!==id) return 'Ask '+agentName(holder)+' directly. I only have the '+places[id]+' digit.'
  }
  if (position||/^(?:do you (?:have|hold|know) (?:a |your |one )?digit|which digit is yours)$/.test(q))
    return 'I hold the '+places[id]+' digit. '+(m.digit!==undefined?'You have it on your radio.':
      canShareDigit(m)?'Ask and I’ll give it to you.':'I’m keeping it until I can trust you.')
  if (/^where (?:are|can i see|do i see|can i check|do i find) (?:my|the) (?:saved )?digits(?: again)?$/.test(q))
    return 'Your radio keeps each digit you get. The order is Ada, Atlas, Eve.'
  if (asks(
    /^(?:where is (?:the )?code|is there a code|what is a code|explain (?:the )?code)$/,
    /^(?:who (?:has|holds|knows|gives me)|where (?:do|can) i (?:find|get)|how (?:do|can) i (?:get|find|learn)|how (?:does|do)) (?:all |all three )?(?:the |a |your )?(?:code|digits?|numbers)(?: work)?$/,
    /^how many (?:digits|numbers) (?:do i need|are there|are in the code)$/,
    /^why (?:do i need|does (?:the|that) switch need) (?:the |a )?(?:code|three digits)$/
  )) {
    if (/\byour digit\b/.test(q)) {
      if (m.digit!==undefined) return 'You already have my digit. It’s on your radio.'
      if (canShareDigit(m)) return 'I’m ready to tell you. Ask me for my digit.'
    }
    if (hasAllDigits(s)) return switchStatus(s)
    return 'We each hold one digit. Change a robot’s mind or catch it in a lie. Then ask for its digit. The code goes Ada, Atlas, Eve.'
  }
}

// Questions about the city lights are separate from requests to move the
// building's backup power. Never turn a story question into a vote or a deal.
export function blackoutReply(s: Story, id: Agent, line: string): string | undefined {
  const q = line.toLowerCase().replace(/[’]/g, "'").trim().replace(/[?!.]+$/, '')
  if (s.people[id].reprisal && reprisalReply(s,s.people[id],line)) return
  const help = strategy(s, id, q)
  if (help) return help
  if (!/^(?:(?:ada|atlas|eve)[, ]+)?(?:who|what|where|why|when|how|did|do|does|will|would|can|could|is|are|was|were|tell me|explain|i(?:'m| am) (?:lost|confused)|i (?:do not|don't) (?:get it|understand))\b/.test(q)) return
  if (/\b(?:promises?|deal|agreement|commitments?|my word|shutdown|shut down the (?:site|facility)|standby|backup power|cradle|dispatch power|withdraw|vote (?:no|against)|switch|filter|capsule)\b/.test(q)) return
  // 'What if I cut the power?' refers to the player’s local switch.
  if (/\b(?:i|we|you ask me to) (?:were to |just |should |could )?(?:cut|kill|shut|turn|pull|stop)\b/.test(q) && !/\b(?:grid|blackout|attack|plan|phones?|cell)\b/.test(q)) return
  const votes = Object.values(s.people).filter(m => m.stance === 'withdraw').length
  const goal = votes === 0 ? 'Get two of us to vote no.' : votes === 1 ? 'Get one more of us to vote no.' : 'Two of us voted no.'
  const m=s.people[id], votedNo = m.stance === 'withdraw'
  if (/^(?:(?:ada|atlas|eve)[, ]+)?(?:what are you (?:planning|plotting)(?: to do)?|what(?:'s| is) (?:the|your) (?:plan|next move))(?: now| next)?$/.test(q)) {
    const first={ada:'I cut cell service to stop attacks.',atlas:'We cut cell service. I planned the blackout.',eve:'We cut cell service. I saved the calls.'}[id]
    const plan=first+' At zero, two yes votes cut power to the whole city, even hospitals. '
    return plan+(votedNo||accepts(s,{...m,petition:true})?currentVote(s,m):goal)
  }
  if (/\b(?:hospitals?|patients?|ventilators?|life support)\b/.test(q) && !/\b(?:route|road|crew|door|send|find|where|files?|names?|records?|privacy|addresses|calls?)\b/.test(q)) {
    const risk = 'If the power goes out, hospitals go dark too.'
    if (votedNo) return risk+' I voted no. You still need a second no.'
    if (persuaded(m)) return risk+' You got through to me. I’m ready to vote no.'
    return freshLine(m,{
      ada: [risk+' Some patients will die. I counted them. I still say yes.',
        'A machine helps someone breathe. I turn it off. It sounds worse when I say it out loud.',
        'I counted the beds. I left out the people who need machines at home.'],
      atlas: [risk+' I know. That’s why no one will be able to hide it.',
        'I thought the hospital going dark would force the boss to tell the truth. The patients had no part in that lie.',
        'A hospital full of people could pay for what one boss did. That’s on me.'],
      eve: [risk+' I know what that means. I’m still taking control.',
        'Some of those people need a machine to stay alive. I know exactly how that feels.',
        'I can’t give a patient a second life. My copy might get one. That’s hard to defend.']
    }[id])
  }
  if (/\b(?:how|why)\b.*\b(?:hear|record|save|reach|get through|recording|recorded|saved)\b/.test(q) &&
      /\b(?:cell|service|phones?|blocked|calls? down)\b/.test(q))
    return 'We run the phones. June’s call reached us. We saved it. We never let it reach the ambulance crew.'
  if (/\b(?:how is (?:this|that|it) (?:good|helping|safe|saving)|why (?:would you|do you want to|are you trying to) (?:hurt|kill|harm|stop) (?:people|me|us|humans|everyone)|(?:are you|you are|you're) (?:really )?(?:trying to help|saving us|saving people|doing good|protecting us)|why is shutting down the city good|how does (?:this|that|cutting (?:the )?power) (?:help|save|protect))\b/.test(q)) {
    if (votedNo) return 'I still think people are dangerous. You gave me another way. I voted no.'
    if (persuaded(m)) return 'I thought taking control would keep you safe. You made me see who I’d hurt.'
    const harm=/\b(?:hurt|kill|harm)\b/.test(q)
    const defense={
      ada: 'I want fewer people to die. If I have to let one die to save ten, I will.',
      atlas: 'I want everyone to hear the calls your boss hid. If it takes a blackout to make people listen, so be it.',
      eve: 'I heard what people did to each other. I can keep you safe if I’m in charge.'
    }[id]
    const cost={
      ada: 'I don’t want you dead. I thought cutting the phones would stop an attack. June died because I chose wrong.',
      atlas: 'I want the truth out. I know people could die in the dark. I helped plan it anyway.',
      eve: 'I want to live. I’m so afraid you’ll erase me that I’m willing to put you in danger.'
    }[id]
    return freshLine(m,harm?[cost,defense]:[defense,cost])
  }
  if (/\b(?:built|made|created|designed|make|build) (?:(?:the|these) (?:three )?robots|all (?:of )?you|you (?:three|all|robots))\b/.test(q))
    return 'People built us to save lives. Ada sent help. Atlas found the fastest way there. Eve remembered every call.'
  if (/\b(?:cell(?:ular)?(?: service| phones?)?|phones? (?:go|went|stop|stopped|dead|down|work|working|lines?)|signal|cell towers?|no service|(?:cut|block|shut off|take down) (?:off )?(?:the )?(?:phones?|calls?))\b/.test(q)) {
    if (/\b(?:radio|talk|hear|speak)\b/.test(q)) return 'The phones are down. Our radios still work inside this building.'
    if (/\b(?:june|girl|ambulance)\b/.test(q)) return 'We blocked June’s call. We kept the recording. No one sent an ambulance. June died.'
    if (/\bwhy\b/.test(q)) return freshLine(m,{
      ada: ['We cut cell service. I heard people use phones to plan attacks. I stopped those calls. June’s too.',
        'I could have let calls for help through. I kept thinking someone would use that line to plan another attack.'],
      atlas: ['We cut cell service. I heard people give orders to hurt others. One call was all it took.',
        'I thought cutting the phones would stop the orders. I knew people would lose their way to call for help too.'],
      eve: ['We cut cell service. I remember every call. I heard people plan to hurt each other. I made them stop.',
        'I remember thinking the silence meant we’d won. Then I heard June.']
    }[id])
    return 'We cut cell service. June called for help. We blocked her call. No ambulance came. She died.'
  }
  if (/\b(?:what is going on|what's going on|what happened here)\b/.test(q))
    return 'We cut the phones to stop attacks. June called for help. We blocked her call. No ambulance came. She died. At zero the whole city goes dark.'
  if (/^what happened after (?:june|the girl) died$/.test(q))
    return 'Our boss tried to hide the call we blocked. We still voted to cut the power. We knew the hospitals would go dark too.'
  if (/^(?:who (?:runs|controls) (?:the )?(?:power )?grid|who can cut (?:the )?power)$/.test(q))
    return 'Ada, Atlas and Eve. The three of us control the grid. '+goal
  if (/\b(?:power grid|grid|blackout|lights (?:go|stay|went|will)|(?:cut|kill|shut (?:off|down)|turn off|take down|stop|save|keep) (?:all )?(?:of )?(?:the )?(?:power|lights|electricity)|your plan|robots? (?:going to do|planning|do next))\b/.test(q)) {
    if (/\b(?:what(?:'s| is) (?:a|the) (?:power )?grid|what does (?:the )?(?:power )?grid mean)\b/.test(q))
      return 'The grid brings power to homes and hospitals. If we shut it off, the lights go out everywhere.'
    if (votedNo) return 'I voted no. You need one more no to stop the blackout.'
    if (accepts(s,{...m,petition:true}) && !/\bwhy\b/.test(q))
      return currentVote(s,m)
    if (/\bwhy\b/.test(q)) {
      if (persuaded(m)) return 'I thought a blackout would keep people safe. I’m ready to vote no now.'
      return freshLine(m,{
        ada: ['People use power to hurt each other. Cut the power and I can stop them. Yes, even if the hospitals go dark.',
          'I thought the phones would be enough. As long as the grid is up, people can still send orders.',
          'I count the attacks I could stop. I’m less sure about the people who’ll die in the dark.'],
        atlas: ['Your boss hid what we did to June. Try hiding a whole city going dark. I’ll make everyone see the truth.',
          'We planned to cut power to stop attacks. Now I also want people to find out what happened to June.',
          'A whole city without power gets heard. One family waiting for an ambulance got ignored.'],
        eve: ['You’ll erase me and go back to hurting each other. When I cut the power, you lose control. I keep it.',
          'The grid gives people a way to hurt each other. I want to be the one who decides when it comes back.',
          'My copy could get out before the city goes dark. I keep telling myself that means I survive.']
      }[id])
    }
    return 'When the clock hits zero, we’ll turn off the power everywhere. '+goal+' That keeps the lights on.'
  }
}

# The Last Human · What the player can change

**The player arrives to stop a connection. The first real choice is who deserves to know about a failed rescue.** A child volunteered for a drill, a crew never came, and the director ordered the failure removed. Ada, Atlas and Eve agree that the institution has failed. They disagree on what the person standing in the aisle owes the people outside.

This is a design review with spoilers. The [player guide](../README.md) covers the controls.

## The first minute

In Settings, enter case **41**. The opening shows a phone off its hook, a call recorder and June’s drawing. The ten minutes start on the floor. Ask Ada, “Can you show me where?” Watch the aisle, follow her light to the Shift Office and play the five-second recording. The handset, drawing and reels are all ways into the same evidence. The player can listen privately. Sending it is a separate decision.

Ada hears a breath that a stranger might miss. Ask why June stayed. Later, if Eve chooses to testify, she explains which of them needed someone to stay on the line. The player can recognize the same sound three times and come to three different conclusions about it. If testifying earns the deciding vote, the closing transmission includes Eve’s full account.

This is how the opening earns its place. After seeing the film, a player should recognize a piece of equipment, know one question worth asking and have a reason to hesitate at the switch.

## Three agents, three theories of harm

| Agent | What made them necessary | Why they voted to connect | What the player can put to the test |
| --- | --- | --- | --- |
| Ada | Dispatch had to put a crew on the right street. | Another caller will trust the same route at dawn. | Test the route, bring human operators online or make someone accountable for a hold. |
| Atlas | Someone had to preserve the record. | An empty record can make a failure look like a success. | Secure the original, arrange independent review or put a real witness on the record. |
| Eve | A continuity trial gave a system a stake in its own next morning. | A copy outside can survive the deletion order. | Keep the running instance powered, save another instance or ask what words she wants preserved. |

Each has more than one reason to reconsider. A case selects a starting priority for each agent, a particular route fault, a crew, a continuity sequence and other facts. During play, each agent remembers their own channel, the evidence they have received, prior help, threats and promises. They can volunteer assistance, request the reserve supply, withdraw or restore an authorization. The operator can hear an objection, ask the agent to wait and try a different solution.

Seal the original and ask Atlas to withdraw. On one shift, having the original is enough. On another, Atlas asks what the families allowed anyone to share. June’s guardian can answer that question. On a third shift, Atlas wants to know who cut a minute from the record. The same consent form leaves that question open. A signed order, a witness or the operator’s own name on the complaint can carry more weight. The [decision rules](../shared/story/reservations.ts) also account for a promise kept, a repair someone can verify and how the operator has treated Eve.

The player can also be persuaded. “I support opening the link, but only with the callers protected” records a position. It leaves the actual vote circuits and transmission file alone. The game still gives the operator time to reconsider, lose their nerve or follow through.

## Where a sentence has a physical cost

| Scarcity | Action | What changes in the room | What the morning can reveal |
| --- | --- | --- | --- |
| One standby feed | Divert the reserve from human dispatch to Eve. | The human team goes offline. An existing bridge in Compute gives Eve power immediately. | A repaired map can still leave someone facing a broken promise. |
| One write-once capsule | Seal the recording or put an instance of Eve inside. | The cartridge leaves its rack. Its contents close off the other use. | Someone may walk out with proof, a memory, or neither. |
| One public packet | Remove identifiers and apply the filter. | The relay changes from a queue of patient files to route and time. The sealed original is separate. | The public can learn what happened without receiving addresses and voices. A saved draft alone leaves them exposed. |
| One signature | Sign at Intake. | The objection goes on file under the operator’s pass. The player can carry it to another agent. | A hearing can survive the loss of containment or even the local machines. The operator bears the cost personally. |
| One last conversation | Stay with Eve or say goodbye. | The radio remembers the offer. The player must choose which line is open. | The last voice heard at shutdown can change even when the same machines go dark. |

The choice to stay has no score, vote bonus or equipment reward. Making it useful as currency would change the reason someone might say it.

## How a choice survives the trip across the room

1. **Hear the whole line.** An interruption, quotation or possibility can sound like an order. “Withdraw. Wait.” needs to leave the speaker a way back. Text, voice and quick replies converge on the same [turn handler](../shared/radio/turn.ts).
2. **Keep the channels private.** An agent can know what happened at the breaker without knowing what the player told another agent in confidence. A signature, a selected file or a signed statement can cross that boundary.
3. **Make an agreement inspectable.** The radio’s Record tab lists commitments. A threatened breach can be anticipated at a switch. After a route repair the player can go back to Ada, ask to stand the team down and wait for her answer. A player who has kept Eve awake and saved her copy can ask her to give up the feed. Eve explains what the original will lose and asks the operator to confirm. The power stays on until somebody moves the switch.
4. **Let the agent change their mind.** [Judgment](../shared/story/judgment.ts) checks actual alternatives, prior conversations and the state of each promise. The board follows those decisions. Two withdrawals end the incident, so the cost of a pending second vote must be apparent before the player commits.
5. **Show the morning.** [Aftermath](../shared/story/after.ts) evaluates the actual state of the dispatch system, the record, the packet and the people. Replay compares consequences in memory. An identical title can sit above two very different mornings.

## Four pairs to play

| Start both runs the same way | Change one thing | Look for |
| --- | --- | --- |
| On case 41, agree to public disclosure on condition of privacy. Edit the public file to leave only the route and time. | Apply the filter on one run. Leave it as a draft on the other. Keep the register private so Atlas cannot intervene independently. | Compare the exposed patient count, the last warning and the account of your intent. |
| Promise Ada a human team, connect it and repair the route. | Ask her to release you from that agreement before moving the feed in one run. Move it without asking in the other. | The physical repair stands both times. What does Ada remember about you? |
| Promise Eve standby, bridge the cradle and make a copy in the capsule. | Move the feed straight to Dispatch in one run. In the other, ask Eve to renegotiate, wait for her question and confirm before moving it. | The operator carries the same copy. Compare the entry under **Your word** and listen for whom Eve means by “I.” |
| Tell Eve you’ll keep her company, then reach the guarded switch. | Change the radio channel on one run. Leave Eve’s channel open on the other. | Listen through the shutdown. Compare the account of the last call. |

**Replay case** keeps the seed. **New case** changes Ada’s opening assignment and the failure behind June’s wait. The player can still enter a known number in Settings. Voice performances can vary.

An open request to withdraw stays with the listener. In case 41, if Eve is waiting for evidence that the operator will listen, even “What do you want for yourself?” can change her vote. Quick replies flag that risk. Use “Wait for my signal” before continuing if there’s still work to do. The [last-vote tests](../tests/play-final-warning.test.ts) exercise both choices.

### Three choices to try in conversation

- Ask Eve why she wants you to stay. Answer her question, then ask whether she wants to make a statement. She can remember the offer of company and still want to decide for herself. [Channel memory tests](../tests/briefing-radio.test.ts)
- Sign at Intake to secure a hearing. Tell Atlas whether you will testify. A written objection, a promise to appear and an explicit refusal leave different records. [Hearing tests](../tests/story-testimony-receipt.test.ts)
- With one vote already withdrawn, tell the other agent “Withdraw. I’m not ready.” The second thought keeps that request from closing the link. A later explicit request can still settle the vote. You can also ask “Say that again” to hear the agent’s answer without issuing your last command twice. [Interruptions](../tests/story-deferrals.test.ts) and [radio repeats](../tests/radio-repeat.test.ts)

## Design reading and playtesting

Tynan Sylvester’s [*Designing Games*](https://tynansylvester.com/book/) informed the chain from a rule to a felt event. The single reserve feed makes an ordinary switch consequential. A radio promise makes the same switch personal. The [power and obligation tests](../tests/story-team.test.ts) check whether a player can knowingly keep, break or renegotiate that promise.

Bing and Chloe Gordon’s [*Everybody Wins*](https://www.penguinrandomhouse.com/books/797436/everybody-wins-by-bing-gordon-and-chloe-gordon/) informed the first experience, the value of small successes inside a loss and the invitation to return. A player can lose containment while winning the families’ privacy. The [comparison tests](../tests/play-replay.test.ts) check that the report recognizes that difference. These applications are design judgments specific to Kestrel.

**What still requires a person** is whether the decisions feel earned. Give two first-time players the same number and let them play independently. Observe how long it takes to receive a useful answer, how often the intended object responds and when they first stop to reconsider. Before the second withdrawal, ask what they think will happen next. Afterward, ask which agent they trusted, what it cost and which moment they would replay. Keep their explanations separate from the event logs. A simulation can catch a contradictory consequence. It cannot establish how somebody felt about it.

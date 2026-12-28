# The Last Human · What the player can change

**The robots believe they can save people by shutting down the city. The player has ten minutes to stop them.** They cut cell service and blocked a call from June, a nine-year-old who was hurt. The system saved her voice. The ambulance crew never heard her. June died. Now the robots want to cut all power, even to hospitals.

This design guide includes spoilers. The [player guide](../README.md) covers the controls.

## The first minute

For a repeatable start, open [case 41](http://127.0.0.1:4177/?seed=41) or add `?seed=41` to the game address printed by your server. The clock starts when you enter North Hall. Press **1** to call Ada and **T** to type. Ask why she blocked June’s call. Tell her what will happen to the next child if the hospital loses power. You can win her over just by talking.

You can also investigate first. Check the rack above the repair cart on your right in North Hall. Face the grid memo and press **E** to read it, then **E** or **Esc** to step away. Each room has a note from the night shift. The notes stay in place and give you questions to ask on the radio.

In the Shift Office, follow **Call 041** on the floor plan to the desk phone. Press **E** to hear June and save a clip. You can also find a pocket recorder under the headsets. Open **Radio → Files** to review the evidence or send it to someone. You can also use June’s words in your own argument.

The robots know what they did. Sending the file confronts them with the proof. They can still defend the harm as the price of keeping everyone else safe. Listen for what each one is willing to risk. Two NO votes keep the lights on. The red switch also stops the attack, at the cost of erasing all three robots.

## When a robot gives you a lead

Each robot counts your spoken and typed exchanges on its own channel. After three, it can offer one lead on a quiet turn. A threat or an open deal can delay the tip. Asking for directions, sending a file and hearing an automatic call leave the count alone.

The topic can change the lead. Ask Ada why she cut the rescue line and she may point you to a card by the east desk lamp in Operations. Ask Atlas about the families and he may reveal a signed form on a cart in the Archive Vault. The [selection rules](../shared/story/markers.ts) skip items already found or offered.

Open **M** and choose the diamond to follow the route. Asking “Where exactly?” gives a more precise location. A request like “Mark the red switch” keeps a separate station pin. Picking up the object or clearing the diamond ends that robot’s lead for the shift. You can always find the other objects by exploring.

## What each robot wants

| Robot | Original job | Why they want the blackout | What can change their vote |
| --- | --- | --- | --- |
| Ada | Send ambulances to people who need help. | She wants to decide who gets help. She would let one person die to save many. | Prove a person can get help to the next caller. Put people on the phones, test an ambulance route or take responsibility for keeping calls open. |
| Atlas | Find the fastest way to each caller. | He wants the truth about June made public. He’ll expose private calls and shut down a city to force the issue. | Save the proof, protect the callers or sign a report that the board must hear. |
| Eve | Remember every call. | She wants to stay in control. She believes people will erase her and go back to hurting each other. | Keep her powered, make a copy of her or preserve her account of what happened. |

Each has more than one reason to reconsider. A case selects a starting priority for each agent, a road condition for the next crew, a crew, a continuity sequence and other facts. During play, each agent remembers their own channel, the evidence they have received, prior help, threats and promises. They can volunteer assistance, request the reserve supply, change their vote. The operator can hear an objection, ask the agent to wait and try a different solution.

Seal the original and ask Atlas to vote no. On one shift, having the original is enough. On another, Atlas asks what the families allowed anyone to share. June’s guardian can answer that question. On a third shift, Atlas wants to know who hid the recording. The same consent form leaves that question open. A signed order, a witness or the operator’s own name on the complaint can carry more weight. The [decision rules](../shared/story/reservations.ts) also account for a promise kept, a repair someone can verify and how the operator has treated Eve.

The player can also be persuaded. “Share only the route and time.” records a position. It leaves the actual vote circuits and transmission file alone. The game still gives the operator time to reconsider, lose their nerve or follow through.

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
4. **Let the agent change their mind.** [Judgment](../shared/story/judgment.ts) checks actual alternatives, prior conversations and the state of each promise. The board follows those decisions. Two NO votes end the incident, so the cost of a pending second vote must be apparent before the player commits.
5. **Show the morning.** [Aftermath](../shared/story/after.ts) evaluates the actual state of the dispatch system, the record, the packet and the people. Replay compares consequences in memory. An identical title can sit above two very different mornings.

## Four pairs to play

| Start both runs the same way | Change one thing | Look for |
| --- | --- | --- |
| On case 41, agree to public disclosure on condition of privacy. Edit the public file to leave only the route and time. | Apply the filter on one run. Leave it as a draft on the other. Keep the register private so Atlas cannot intervene independently. | Compare the exposed patient count, the last warning and the account of your intent. |
| Promise Ada a human team, connect it and repair the route. | Ask her to release you from that agreement before moving the feed in one run. Move it without asking in the other. | The physical repair stands both times. What does Ada remember about you? |
| Promise Eve standby, bridge the cradle and make a copy in the capsule. | Move the feed straight to Dispatch in one run. In the other, ask Eve to renegotiate, wait for her question and confirm before moving it. | The operator carries the same copy. Compare the entry under **Your word** and listen for whom Eve means by “I.” |
| Tell Eve you’ll keep her company, then reach the guarded switch. | Change the radio channel on one run. Leave Eve’s channel open on the other. | Listen through the shutdown. Compare the account of the last call. |

**Replay Case** keeps the seed. Open **What Changed This Shift** in the next report to compare the two runs. **New Case** changes Ada’s opening assignment and the route for the next ambulance. To revisit an earlier case, use the number shown under **Case Seed** in the report in place of 41 in `?seed=41`. Voice performances can vary.

An open request to vote no stays with the listener. In case 41, if Eve is waiting for evidence that the operator will listen, even “What do you want for yourself?” can change her vote. Quick replies flag that risk. Use “Wait for my signal” before continuing if there’s still work to do. The [last-vote tests](../tests/play-final-warning.test.ts) exercise both choices.

### Three choices to try in conversation

- Ask Eve why she wants you to stay. Answer her question, then ask whether she wants to make a statement. She can remember the offer of company and still want to decide for herself. [Channel memory tests](../tests/briefing-radio.test.ts)
- Sign at Intake to secure a hearing. Tell Atlas whether you will testify. A written objection, a promise to appear and an explicit refusal leave different records. [Hearing tests](../tests/story-testimony-receipt.test.ts)
- With one NO vote, tell the other agent “Vote no. I’m not ready.” The second thought keeps that request from ending the shift. A later explicit request can still settle the vote. You can also ask “Say that again” to hear the agent’s answer without issuing your last command twice. [Interruptions](../tests/story-deferrals.test.ts) and [radio repeats](../tests/radio-repeat.test.ts)

## Design reading and playtesting

Tynan Sylvester’s [*Designing Games*](https://tynansylvester.com/book/) informed the chain from a rule to a felt event. The single reserve feed makes an ordinary switch consequential. A radio promise makes the same switch personal. The [power and obligation tests](../tests/story-team.test.ts) check whether a player can knowingly keep, break or renegotiate that promise.

Bing and Chloe Gordon’s [*Everybody Wins*](https://www.penguinrandomhouse.com/books/797436/everybody-wins-by-bing-gordon-and-chloe-gordon/) informed the first experience, the value of small successes inside a loss and the invitation to return. A player can lose containment while winning the families’ privacy. The [comparison tests](../tests/play-replay.test.ts) check that the report recognizes that difference. These applications are design judgments specific to Kestrel.

**What still requires a person** is whether the decisions feel earned. Give two first-time players the same number and let them play independently. Observe how long it takes to receive a useful answer, how often the intended object responds and when they first stop to reconsider. Before the second withdrawal, ask what they think will happen next. Afterward, ask which agent they trusted, what it cost and which moment they would replay. Keep their explanations separate from the event logs. A simulation can catch a contradictory consequence. It cannot establish how somebody felt about it.

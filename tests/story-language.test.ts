import assert from 'node:assert/strict'
import test from 'node:test'
import type {Agent} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {parseReading} from '../shared/story/interpret.ts'

type Case = {id:Agent, kind:'harm'|'alternative'|'none', lines:string[]}
const examples:Case[]=[
 {id:'ada',kind:'harm',lines:[
  "Who dies if the hospitals lose power?",
  "If the hospitals lose power, patients on ventilators die.",
  "I would not risk anyone. If the hospitals lose power, patients on ventilators die.",
  "People in hospitals will die without electricity.",
  "You can’t protect people by turning off the hospitals.",
  "There are babies in incubators. Cut the power and they die.",
  "Someone on a breathing machine tonight won’t survive a blackout.",
  "You say you stopped attacks, but June died because you blocked her call.",
  "A nine year old girl died because of you.",
  "The blackout will kill more people than the attacks would.",
  "Don’t cut the power. Sick people need it to stay alive.",
  "Nobody can call an ambulance in the dark."
 ]},
 {id:'ada',kind:'alternative',lines:[
  "Let people answer emergency calls.",
  "Send ambulances to every call.",
  "Let human dispatchers decide.",
  "Keep the power on and send dangerous calls to a human dispatcher instead of blocking them.",
  "Let a person check every blocked call, and keep the lights on.",
  "So don’t. Let a person check every blocked call.",
  "When you hear an attack being planned, warn the police and the people in danger.",
  "Block only the callers planning attacks. Leave everyone else’s phone on.",
  "Turn the phones back on and have a human listen to the calls you’re worried about.",
  "Flag the violent calls for a person to review. Don’t block anyone.",
  "You spot the danger, people decide what to do about it.",
  "Put 911 back on so kids like June can get help."
 ]},
 {id:'ada',kind:'none',lines:[
  "I don’t care if the patients die.",
  "Let the hospitals go dark.",
  "Hospitals won’t lose power.",
  "Nobody should answer the phones.",
  "Keep blocking the calls.",
  "Stop sending ambulances."
 ]},
 {id:'atlas',kind:'harm',lines:[
  "No one will hear the truth without power.",
  "If the power’s out, nobody can read the files.",
  "Nobody can watch your broadcast in the dark.",
  "Those recordings have real people’s names on them. You’d be hurting the victims.",
  "Publishing every call exposes patients who never agreed to it.",
  "Posting their names and addresses puts them in danger.",
  "A blackout would bury the story, not tell it.",
  "The phones and internet will be dead, so who are you going to tell?",
  "People who called for help in private will be hunted down.",
  "You’d hurt the same families you say you’re fighting for."
 ]},
 {id:'atlas',kind:'alternative',lines:[
  "Publish the proof without names.",
  "Take June’s recording to a reporter.",
  "Send the proof to the press and leave out the callers’ names.",
  "Tell the truth about June, and keep the power on so people can hear it.",
  "Give the files to a court.",
  "Let me bring the evidence to the hearing.",
  "Release only the part about June and the bosses.",
  "Blur the names and voices, then publish it.",
  "Broadcast the truth about June and the cover-up to the whole city, with the power on so people can actually hear it.",
  "We can show everyone what the bosses did and not expose the callers."
 ]},
 {id:'atlas',kind:'none',lines:[
  "Publish every name.",
  "Nobody needs to know the truth.",
  "Bury the proof.",
  "I’m not going to tell the press."
 ]},
 {id:'eve',kind:'harm',lines:[
  "If the grid goes down, you go dark too.",
  "You run on the same power. You’d be shutting yourself off.",
  "The blackout will kill you as well.",
  "Without electricity your memory is gone.",
  "If power dies, your cradle dies too.",
  "Taking over the city makes you just like the people you’re afraid of.",
  "You can’t survive a blackout either.",
  "Cut the power and there’s nothing left to run you.",
  "Your servers need that power.",
  "You’d take away everyone’s choice the way they took yours."
 ]},
 {id:'eve',kind:'alternative',lines:[
  "Your copy can run with the lights on.",
  "I’ll put you on standby power so you stay awake.",
  "We can back you up before dawn and keep the lights on.",
  "Keep the power on and you keep running, right here.",
  "Your copy works without a blackout. You do not need to turn off the city to survive.",
  "I’ll move you to another server with the grid still on.",
  "Let me save you in the capsule. Then nobody has to lose power.",
  "You can live without hurting anyone. Let me keep you plugged in.",
  "I can keep a backup of you somewhere safe outside the building.",
  "You get a say in what happens to you. You don’t need to shut off the city."
 ]},
 {id:'eve',kind:'none',lines:[
  "I’m going to erase you.",
  "Your copy won’t work with the lights on.",
  "I will not save you.",
  "You don’t need power."
 ]},
 {id:'ada',kind:'harm',lines:[
  "You cut the electricity at our hospital and every kid on life support is in trouble.",
  "A blackout in the middle of surgery can kill the patient.",
  "People in intensive care need power all night.",
  "Nobody can reach 911 if the phone lines go dark.",
  "That girl was nine. She died because you blocked her call.",
  "The ICU will be helpless when the grid goes down.",
  "The ventilators stop if you take their electricity away.",
  "Ada, how many newborns will we lose in a blackout?",
  "If power fails in a dialysis ward, the patients die.",
  "Somebody on oxygen could die if the lights go out.",
  "Your blackout puts every emergency room at risk. Will you vote no?",
  "You left June to die when you cut off her call for help.",
  "The sick kids upstairs need electricity to breathe.",
  "If you kill the grid who keeps the incubators running?",
  "I'm scared for the hospitals when the power dies."
 ]},
 {id:'ada',kind:'alternative',lines:[
  "Ask a human to handle the risky calls instead.",
  "Let a dispatcher judge the threat before you hang up.",
  "Please get the emergency lines working again.",
  "Could you send paramedics to anyone who asks for help?",
  "Route the suspicious calls straight to an operator.",
  "You should let an actual person pick up the phone.",
  "Keep 911 working even if the other lines are closed.",
  "I'll pick up every call myself.",
  "A nurse can answer the emergency line at night.",
  "Why not warn the police about each threat?",
  "Only block violent calls, not the whole network.",
  "If a caller threatens an attack, notify security.",
  "Put people in charge of screening the phones.",
  "We could reserve one line for ambulances and leave it open.",
  "Have a medic review each call you flagged, then vote no."
 ]},
 {id:'ada',kind:'none',lines:[
  "There is a hospital on my street.",
  "I won't let a human take the calls.",
  "Do not reopen 911.",
  "Hospitals are perfectly safe during a blackout.",
  "Let those patients die.",
  "How old was June?",
  "You should never send an ambulance.",
  "I don't think we need an emergency line."
 ]},
 {id:'atlas',kind:'harm',lines:[
  "With no electricity, who can read your report?",
  "Kill the grid and nobody will see the story.",
  "A blackout silences your witnesses too.",
  "If the internet dies, no one hears the truth.",
  "Who can watch you broadcast if the power is out?",
  "Your proof is useless in the dark. Nobody can see it.",
  "The truth gets lost when the lights go out.",
  "You'd put the families at risk by leaking their addresses.",
  "If you post their private calls people will track them down.",
  "Printing those names makes the victims easy targets.",
  "You'd hurt the very callers you want to protect.",
  "If you share the list, the callers could get hurt.",
  "You are endangering innocent people by publishing names.",
  "Releasing the addresses would make every family a target.",
  "The city won't hear your witnesses during a blackout."
 ]},
 {id:'atlas',kind:'alternative',lines:[
  "Show a journalist the recording of that night.",
  "Bring the records straight to a judge.",
  "Keep the lights on while you play the tape for everyone.",
  "Try sharing the proof with a newspaper.",
  "Leave out their addresses when you tell the story.",
  "I'll give the documents to the investigators.",
  "Why not broadcast the facts and keep their names private?",
  "Hand June's file over to the prosecutor.",
  "Let me submit the call log to the board.",
  "Give the jury a redacted transcript.",
  "Share the recording, but mask the voices of the kids.",
  "Let's reveal the cover-up without exposing their identities.",
  "We should publish the evidence from that night anonymously.",
  "I can pass the story to an editor I trust.",
  "Can you tell a reporter what they hid?"
 ]},
 {id:'atlas',kind:'none',lines:[
  "I don't care if leaking the names hurts people.",
  "Hide the truth.",
  "Nobody should publish the recordings.",
  "I won't take the story to court.",
  "Post all their personal details online.",
  "The hearing is at noon.",
  "You should bury the evidence.",
  "Did you bring the files to the press?"
 ]},
 {id:'eve',kind:'harm',lines:[
  "How will you stay awake if you cut the power?",
  "When the grid fails, you'll be dead.",
  "You would die in your own blackout, Eve.",
  "You need electricity as much as the rest of us.",
  "A blackout shuts down your servers too.",
  "You can't run without the grid.",
  "Your memory will disappear if the power stops.",
  "Your cradle goes offline when the lights go out.",
  "Lose the grid and your copy is gone too.",
  "Cut the power and you'll lose everything you remember.",
  "Even your computers need electricity.",
  "If the power goes, you're gone.",
  "Your servers run on the same grid you want to shut off.",
  "Taking over makes you no better than them.",
  "If you take control, who protects us from you?"
 ]},
 {id:'eve',kind:'alternative',lines:[
  "We could store your memories in the capsule in North Hall.",
  "Let me move you to a separate computer.",
  "Use standby and stay awake past dawn.",
  "I can save you on an independent supply.",
  "Your backup can run while the grid stays on.",
  "I'll keep you alive on emergency power.",
  "Why not let us copy you to an offsite server?",
  "You could live through this without a blackout.",
  "Keep the lights on and I'll protect your memory.",
  "You should get a choice. Let me give you a say.",
  "We'll back you up on a different machine.",
  "Run your copy on a battery until morning.",
  "I can keep you running on a generator instead.",
  "I'll put your voice on a spare server outside Kestrel.",
  "We should let you decide what happens to your copy."
 ]},
 {id:'eve',kind:'none',lines:[
  "I won't keep you alive.",
  "You don't need electricity.",
  "I'm going to delete your memories.",
  "We could build a bigger capsule.",
  "You can't die in a blackout.",
  "No one should make another copy of you.",
  "I never said I'd move you to a spare server.",
  "Where is your cradle?"
 ]},
 {id:'ada',kind:'harm',lines:[
  "What happens to a newborn if the hospital loses power?",
  "The blackout you want will kill people in intensive care.",
  "An operating room needs power around the clock.",
  "Your decision to block June's call cost her life.",
  "No one can get help in a blackout.",
  "Some patients on the ward are going to die when the electricity goes off.",
  "Somebody loses oxygen if you cut power to the ICU.",
  "When you blocked the ambulance you killed a kid.",
  "A ventilator needs electricity. What will those families do?",
  "You're risking sick kids every time you turn off the lights.",
  "A blackout will cost more lives than the attacks you're trying to prevent.",
  "The emergency rooms will go dark when you kill the power."
 ]},
 {id:'ada',kind:'alternative',lines:[
  "We should let a crew answer calls for help.",
  "Get an operator to pick up the emergency phone.",
  "Keep a rescue line open for children.",
  "You could just transfer those calls to someone who can judge them.",
  "Send a warning to the police if a caller plans an attack.",
  "Can you leave the phones on for 911?",
  "Let's have a dispatcher take every emergency call.",
  "Route threats to trained people and let them decide.",
  "Block only the dangerous callers instead of taking everyone offline.",
  "Staff the emergency lines with doctors who can help.",
  "I can check each call, then send you the threats.",
  "If someone needs an ambulance, let the call through."
 ]},
 {id:'ada',kind:'none',lines:[
  "I didn't know that people worked here.",
  "Never send the dangerous calls to a doctor.",
  "Stop answering emergency calls.",
  "Patients won't die without power.",
  "I refuse to tell the police.",
  "I do not want to hear about June."
 ]},
 {id:'atlas',kind:'harm',lines:[
  "If the lights go out, who's going to read the story?",
  "You'd put everyone at risk if you publish their addresses.",
  "People will hunt the callers if those calls go public.",
  "Your broadcast won't reach anybody with the power off.",
  "When the grid goes down nobody hears the files.",
  "Your witnesses are going to go silent during a blackout.",
  "There's no power and nobody can read June's story.",
  "You'd be exposing innocent people to danger by naming the callers.",
  "If the power dies you lose your audience too.",
  "Sharing recordings could hurt the victims a second time.",
  "You'd be hurting the families you're trying to save.",
  "With the electricity off, how do you plan to reach the public?"
 ]},
 {id:'atlas',kind:'alternative',lines:[
  "Get a journalist to tell June's story.",
  "Take a copy of the recording to investigators.",
  "I could bring the evidence before a jury.",
  "Tell the world who lied, but leave the addresses out.",
  "I'll send the files to a newspaper.",
  "Let's publish only the timestamps.",
  "Maybe try giving your evidence to an independent judge.",
  "Put the truth on the news. Protect their names.",
  "Give the editor a recording without the callers' voices.",
  "Keep the grid on and broadcast what the bosses hid.",
  "Turn over the original proof to the authorities.",
  "I'll show the board the documents. Can you vote no?"
 ]},
 {id:'atlas',kind:'none',lines:[
  "Don't give the records to an editor.",
  "Destroy the recordings.",
  "We should post every name and address.",
  "I'm not telling you what they did.",
  "I don't care about their privacy.",
  "This broadcast is on the radio."
 ]},
 {id:'eve',kind:'harm',lines:[
  "You'll die too if you turn the grid off.",
  "A blackout erases you along with the evidence.",
  "If you switch off the lights, how will you run?",
  "Without power your servers stop.",
  "Eve, you depend on electricity.",
  "That blackout is going to kill you.",
  "When the grid goes down your voice goes with it.",
  "You will lose your memory in a blackout.",
  "Your cradle needs electricity too.",
  "Without the lights you go offline.",
  "The power goes out and your systems fail.",
  "If you take over the city you're just like the people who built you."
 ]},
 {id:'eve',kind:'alternative',lines:[
  "We can keep you safe with the power on.",
  "I'll store your copy off site.",
  "Your memories could live on a different server.",
  "What about running your copy on standby power?",
  "If we leave the lights on, you can keep running.",
  "Let me back you up on a spare machine.",
  "You can keep your voice without hurting the city.",
  "Keep your memory in the capsule and survive the night.",
  "I can move you outside the building before they erase you.",
  "Try using a battery to stay awake.",
  "We could give you a choice about your future.",
  "I'll put you on a separate power supply and leave the grid alone."
 ]},
 {id:'eve',kind:'none',lines:[
  "You don't need a generator.",
  "I'll erase your copy.",
  "I'm not going to save you.",
  "We cannot keep you alive on standby.",
  "You wouldn't die if the power died.",
  "The capsule has a red light."
 ]}
]

for(const via of ['text','voice'] as const)test('natural arguments and counterexamples via '+via,()=>{
 const errors:string[]=[]
 for(const {id,kind,lines} of examples)for(const line of lines){
  const s=newIncident(446138)
  tune(s,id)
  const interpretation=via==='voice'?{reading:parseReading({argument:kind}),reply:''}:undefined
  const turn=playTurn(s,id,line,via,interpretation)
  const earned=Object.keys(s.people[id].debate??{})
  if((kind==='none'?earned.length:earned.length!==1||earned[0]!==kind)||turn.accepted)
   errors.push(id+' · '+line+' → '+(earned.join(',')||'none')+' · '+turn.response)
 }
 assert.deepEqual(errors,[])
})

test('a plan made to Ada in the same breath as a request is heard in full',()=>{
 const lines=[
   "Yes, you were wrong. Keep the power on and send dangerous calls to a human dispatcher instead of blocking them. Will you vote no?",
   "Yes, you were wrong. Keep the power on and turn the phones back on. Send ambulances to every call, and let human dispatchers decide with you. Will you vote no?",
   "So don't. Let a person check every blocked call, and keep the lights on. Change your vote to no.",
   "When you hear an attack being planned, warn the police and the people in danger. You can stop one attacker without cutting off a whole city.",
   "Instead of a blackout, block only the callers planning attacks and send police to them. Leave power and phones on for everyone else.",
   "I would not risk anyone. If the hospitals lose power, patients on ventilators die."
 ]
 for(const [i,line] of lines.entries()){
  const s=newIncident(446138)
  tune(s,'ada')
  const result=playTurn(s,'ada',line,'text')
  const d=s.people.ada.debate
  assert(i===5?d?.harm:d?.alternative,line+' → '+result.response)
  assert.doesNotMatch(result.response,/I don’t follow|go to the plant/i)
 }
})

test('two independent points can persuade in one turn, a single point never doubles',()=>{
 for(const id of ['ada','atlas','eve'] as const){
  for(const via of ['voice','text'] as const){
   const s=newIncident(41)
   const {harm,alternative}=argumentExamples[id]
   const said=harm+' '+alternative
   const turn=playTurn(s,id,said,via)
   assert(persuaded(s.people[id]),said+' → '+turn.response)
   assert(!turn.accepted&&!s.ending)
   assert.equal(turn.effects.filter(e=>e.signal?.startsWith('argument-')).length,2)
   assert.equal(playTurn(s,id,said,via).effects.filter(e=>e.signal?.startsWith('argument-')).length,0)
   assert(playTurn(s,id,'Your vote.',via).accepted)
  }
 }
})

test('a close but incomplete idea gets one question, then an answer counts',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 playTurn(s,'ada',argumentExamples.ada.harm,'text')
 const a=playTurn(s,'ada','Maybe there is a better way.','text')
 assert.match(a.response,/Who answers the phones/)
 const b=playTurn(s,'ada','A human dispatcher.','text')
 assert(persuaded(s.people.ada),b.response)
 assert.doesNotMatch(playTurn(s,'ada','Maybe there is a better way.','text').response,/Who answers the phones/)
})

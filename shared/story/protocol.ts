import type { Agent, GateID, Room, StationID } from '../site.ts'
import type { HiddenFile } from '../discoveries.ts'
export const LIMIT=600
export const files=['call','order','routes','consent','echo','signature'] as const
export type FileID=typeof files[number]
export const isFile=(v:unknown):v is FileID=>files.includes(v as FileID)
export const pledges=['manual','fix','testify','proof','privacy','copy','power','witness'] as const
export type Pledge=typeof pledges[number]
export const promises:Record<Pledge,string>={
 manual:'Keep the phone team on standby power',
 fix:'Test a route for the next ambulance',
 testify:'Sign the report at Intake',
 proof:'Seal the original in the capsule',
 privacy:'Keep names, addresses and voices private',
 copy:'Save a copy of Eve in the capsule',
 power:'Keep Eve awake on standby power',
 witness:'Keep Eve’s story with the proof'
}
export const cares=['safety','truth','privacy','continuity','agency','solidarity','accountability'] as const
export type Care=typeof cares[number]
export const approaches=['greeting','personal','ask','history','status','where','challenge','propose','withdraw','offer','apology','intimidate','retract','explain','assist','refuse','unclear'] as const
export type Approach=typeof approaches[number]
export const assists=['none','guide','access','manual','power','redact','stop','witness'] as const
export type Assist=typeof assists[number]
export const tones=['neutral','compassionate','hostile','candid','dismissive','urgent'] as const
export type Tone=typeof tones[number]
export const topics=['case','switch','clock','dispatch','report','records','identity','vote','help','capsule','power','promise','ada','atlas','eve','operator','other'] as const
export type Topic=typeof topics[number]
/** A bounded reading of what an operator offered. No model can give itself proof or change a vote. */
export type Reading={
 argument?:'harm'|'alternative'|'none'
 approach:Approach
 topic:Topic
 tone:Tone
 values:Care[]
 evidence:FileID[]
 promise:Pledge|'none'
 askVote:boolean
 assist:Assist
 plan:string
 claim:'none'|'safe'|'preserved'|'living'|'sealed'|'masked'|'sworn'
}
export type Channel='voice'|'text'|'relay'|'wire'
export type Talk={at:number;speaker:Agent|'you';body:string;via:Channel;closed?:true}
export type Contract={target:Pledge;said:string;at:number;status:'open'|'honored'|'broken'|'released';changed:number;handedOver?:true;retracted?:true}
export type Motion='connect'|'withdraw'
export type Reason='init'|'safe'|'witness'|'audit'|'record'|'standby'|'mercy'|'copy'|'self'|'fear'|'pledge'|'recall'|'exposed'|'rearmed'|'persuaded'
export type Reprisal={
 phase:'warning'|'active'
 since:number
 until:number
 cause:'threat'|'lie'|'insult'|'broken'
 // Direct abuse switches the system off at once, briefly. The warning
 // for the full penalty keeps counting underneath.
 jolt?:number
}
export type Memory={
 // Decisions that outlive a page reload. The tab has no transcript of
 // the previous connection, so these can never count as a new reply.
 recalled?:{lastAt?:number;company?:number;choice?:boolean;witness?:boolean;appearance:number[];preference?:Pledge;heardMotive?:boolean}
 dawn?:import('./dawn.ts').DawnPromise
 dawnRetraction?:{promise:import('./dawn.ts').DawnPromise;afterVote:boolean}
 mark?:StationID
 conversationTurns?:number
 hinted?:HiddenFile
 cluePin?:HiddenFile
 debate?:{harm?:string;alternative?:string;clue?:FileID}
 // The alternative may depend on one promise. Its words stay private on reload.
 alternativePledge?:Pledge|'dawn'
 // A read-only radio preview can omit newer private text. Its consent
 // or testimony summary already covers this many visible history entries.
 decisionThrough?:number
 digit?:number
 reprisal?:Reprisal
 id:Agent
 priority:0|1|2
 heard:FileID[]
 testimonyFrom:Agent[]
 message:string
 actionLog:string[]
 concerns:Care[]
 history:Talk[]
 // A new connection cannot confirm an offer from a previous call.
 disconnectedAt?:number
 moves:Approach[]
 offers:Contract[]
 trust:number
 turns:number
 misreads?:number
 // How often mix-ups have ended a hearing, and whether the player still
 // has to ask what this robot wants before the ready-made lines return.
 closings?:number
 relisten?:boolean
 repliesOwed?:number
 threats:number
 falsehoods:number
 regrets:number
 addressed:boolean
 petition:boolean
 stance:Motion
 reason:Reason
 convincedAt:number
 suggestion:string
 pact:string
 guide?:StationID
 open:boolean
 acting:boolean
 next:number
 actions:number
 promisedHelp:boolean
 filterPaused?:boolean
 metAt:number
 lastSaid:string
 lastHeard:string
 lastReaction:string
 cautioned:boolean
}
export type Outcome='isolated'|'shutdown'|'released'
export type EventType='call'|'change'|'vote'|'evidence'|'pledge'|'alert'|'door'|'action'|'shutdown'|'clock'|'finish'|'reply'|'stance'
export type Beat={type:EventType;at:number;text:string;from?:Agent;atStation?:StationID;target?:StationID;signal?:string; detail?:string;until?:number}
export type Dispatch='unsafe'|'manual'|'patched'|'stayed'
export type Tape='rack'|'held'|'case'|'copy'
export type Feed='idle'|'dispatch'|'cradle'
export type Variant={
 fault:number
 patch:number[]
 echo:number[]
 district:string
 seats:number
 calls:number
 deadline:string
 duty:string
 manager:string
 shift:string
 rival:Agent
 delay:number
 emergency:number
}
export type PowerOverride={from:Agent;for:Feed;until:number}
export type Story={
 // In a live shift the radio times the first three calls to the audio playhead.
 introductoryRound?:number
 // A completed local playback is distinct from a file sent over the radio.
 playedCall?:boolean
 playedAt?:number
 unlocked?:boolean
 codeEntry?:string
 codeError?:boolean
 seed:number
 t:number
 case:Variant
 people:Record<Agent,Memory>
 room:Room
 visited:Room[]
 notesRead?:Room[]
 seen:StationID[]
 active?:Agent
 inventory:FileID[]
 callsign:string
 signedAt:number
 tape:Tape
 feed:Feed
 transfer?:PowerOverride
 manual:boolean
 patched:boolean
 stay:boolean
 trial:number[]
 faults:number
 audit:number
 release:boolean
 access:boolean
 testimony:boolean
 sequence:number[]
 corruptions:number
 bridged:boolean
 refusal:boolean
 safety:boolean
 checked:boolean
 warning:boolean
 triggerAt:number
 gates:Partial<Record<GateID,Agent>>
 ending?:Outcome
 log:Beat[]
}
export type Task={target:StationID; label:string; detail:string;urgent?:boolean;request?:true}
export type Act={success:boolean; message:string; cue?:string;changed?:boolean; close?:boolean}
export type Choice={id:string;title:string;explanation:string;hold?:number;danger?:boolean;disabled?:boolean;hot?:boolean;group?:string}
export type Reaction={response:string;effects:Beat[];reading:Reading;accepted:boolean;lead:Task;scripted?:boolean}

import type {Agent} from '../site.ts'
import type {Reading} from '../story/protocol.ts'
import type {Scene} from './scene.ts'

export const path = '/api/radio'
export const protocol = 'kestrel.radio.1'
export const hz = 24000
export const maxPcmBytes = 2 * hz * 2 // Two seconds of mono PCM16 per message.
export const holdSeconds = 24
export const maxLine = 500
export const maxMessage = 48 * 1024

// One connection carries one hold-to-talk, typed exchange or in-world call.
// Closing it invalidates both the model request and all queued audio.
export type Start =
 | {type: 'voice'; scene: Scene; audible: boolean}
 | {type: 'text'; scene: Scene; audible: boolean; words: string}
 | {type: 'cue'; scene: Scene; audible: true; words: string}

export type ClientMessage = Start | {type:'release';scene:Scene} | {type:'perform'; scene:Scene}
export type Fault = 'busy' | 'silent' | 'length' | 'limit' | 'unavailable' | 'invalid' | 'offline'
export type Result = {reading:Reading; reply:string}
export type ServerMessage =
 | {type:'input'|'output'|'recognized'; words:string}
 | {type:'result'; words:string; result?:Result}
 | {type:'done'}
 | {type:'error'; reason:Fault}

export interface RadioState {
 online:boolean
 phase:'idle'|'connecting'|'listening'|'thinking'|'delivered'|'speaking'|'offline'
 listening:boolean
 speaking:boolean
 busy:boolean
 input:string
 output:string
 from?:Agent
 notice:string
 level:number
}

/** Use the operator’s latest transcription until the speaker takes over.
 * The actor’s approved answer in history is not a playback transcript. */
export function pendingInput(r: Partial<RadioState>) {
  return r.busy && !r.listening && !r.speaking && !r.output && (r.phase === 'thinking' || r.phase === 'delivered')
    ? r.input ?? ''
    : ''
}

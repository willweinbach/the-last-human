import type {Agent} from '../site.ts'
import type {Reading} from '../story/protocol.ts'
import type {Scene} from './scene.ts'

export const path = '/api/radio'
export const protocol = 'kestrel.radio.1'
export const hz = 24000
export const maxPcmBytes = 2 * hz * 2 // Two seconds of mono PCM16 per message.
export const maxReplyBytes = 20 * hz * 2
export const holdSeconds = 24
export const maxLine = 500
export const maxMessage = 48 * 1024

// Legacy batch holds use one binary frame. Allow four seconds for
// startup plus the full signed PCM size at 768 kbit/s, even when packed.
// Never extend a deadline on traffic.
export function uploadWindowMs(bytes:number) {
 return bytes>0?Math.min(16000,4000+Math.ceil(bytes/96)):0
}

export function hostedTurnMs(bytes:number) {
 return 34000+uploadWindowMs(bytes)+Math.ceil(bytes*500/hz)
}

export const hostedStreamMs = 34000 + holdSeconds * 1000

// One connection carries one hold-to-talk, typed exchange or in-world call.
// Closing it invalidates both the model request and all queued audio.
export type Start =
 | {type: 'voice'; scene: Scene; audible: boolean; duplex?:true; encoding?:'delta16-v1'}
 | {type: 'text'; scene: Scene; audible: boolean; words: string; duplex?:true}
 | {type: 'cue'; scene: Scene; audible: true; words: string; duplex?:true}

export type ClientMessage = Start | {type:'release';scene:Scene} | {type:'perform'; scene:Scene} | {type:'confirm';scene:Scene;announce:boolean}
export type Fault = 'busy' | 'silent' | 'length' | 'limit' | 'unavailable' | 'invalid' | 'offline'
export type Result = {reading:Reading; reply:string}
export type ServerMessage =
 | {type:'live'; model:string; voice:string}
 | {type:'stream'}
 | {type:'verified';reason:'decision'|'early';cut:boolean}
 | {type:'input'|'recognized'; words:string}
 | {type:'output'; words:string; atMs?:number; endMs?:number}
 | {type:'result'; words:string; result?:Result}
 | {type:'done'}
 | {type:'error'; reason:Fault; unprocessed?:true}

export interface RadioState {
 microphoneTurn?:boolean
 written?:boolean
 streaming?:boolean
 streamingAt?:number
 streamingIndex?:number
 online:boolean
 inputUnavailable?:boolean
 retryVoice?:boolean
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

// A live text connection can still have no usable microphone. Only a
// successful capture clears a permission or device failure.
export function voiceReady(r: RadioState) {
  return r.online && !r.inputUnavailable
}

/** Use the operator’s latest transcription while speaking and until the speaker takes over.
 * The actor’s approved answer in history is not a playback transcript. */
export function pendingInput(r: Partial<RadioState>) {
  return !r.speaking && !r.output && (
    r.listening && r.phase === 'listening' ||
    r.busy && (r.phase === 'thinking' || r.phase === 'delivered')
  )
    ? r.input ?? ''
    : ''
}

import type {Talk} from '../../shared/story/protocol.ts'

// Transient display only. Neither the model, a checkpoint, nor a repeated
// answer should treat a clipped spoken fragment as the character's reply.
export const lostTakes=new WeakMap<Talk,string>()


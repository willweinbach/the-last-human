import type {Agent} from '../site.ts'
import {buckets,features,labels} from './word-features.ts'
import weights from './word-weights.ts'

// Three independent probabilities. "people" is an objection about the
// city at large, which can be true without challenging this robot's goal.
function decode(){
 const native=(Uint8Array as typeof Uint8Array & {fromBase64?:(s:string)=>Uint8Array}).fromBase64
 if(native)return native(weights)
 const raw=atob(weights),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return bytes
}
function model(){
 const bytes=decode()
 const header=new DataView(bytes.buffer,bytes.byteOffset,24)
 const terms=Array.from({length:6},(_,i)=>header.getFloat32(i*4,true))
 const coefficients=new Int8Array(bytes.buffer,bytes.byteOffset+24,bytes.length-24)
 if(coefficients.length!==buckets*labels.length)throw Error('Incomplete dialogue model')
 return {terms,coefficients}
}
let loaded:ReturnType<typeof model>|undefined

export function scoreWords(id:Agent,text:string){
 const {terms,coefficients}=loaded??=model()
 const scores=terms.slice(0,3)
 for(const [index,count] of features(id,text)){
  for(let c=0;c<3;c++)scores[c]+=coefficients[c*buckets+index]*terms[3+c]*count
 }
 const [own,people,plan]=scores.map(x=>1/(1+Math.exp(-x)))
 return {own,people,plan}
}

// Only rate claims left after the same correction, quotation and refusal
// checks used by the hand-written rules. This layer can never take action.
export function semanticPoint(id:Agent,text:string,hint?:'harm'|'alternative'|'none'){
 const words=text.toLowerCase().replace(/[’‘]/g,"'").trim()
 if(/^(?:sounds? (?:about )?right|sounds? good|that (?:sounds?|seems?) (?:about )?(?:right|good|reasonable|fine)|that(?:'s| is) (?:right|fine|correct|fair|a good idea)|(?:yes |yeah )?i (?:think so|understand|agree)|i(?:'m| am) with you|you(?:'re| are) right|i see (?:what you mean|your point))\W*$/.test(words))return
 if(/^(?:who|where|when|which)\b/.test(words)&&(!hint||hint==='none'))return
 if(/^(?:i agree|i disagree|you(?:'re| are) right|i read|the note (?:says|reads)|how (?:do|can) i (?:get|find|reach)|show me (?:the|a) (?:way|route|map))\b/.test(words))return
 if(words.split(/\s+/).length<4&&(!hint||hint==='none'))return
 const {own,people,plan}=scoreWords(id,text)
 if(hint==='harm')return own+people>=.1?'harm':undefined
 if(hint==='alternative')return plan>=.1?'alternative':undefined
 if(own>=.5&&own>people&&own>plan)return 'harm'
 if(plan>=.5&&plan>people&&plan>own)return 'alternative'
}


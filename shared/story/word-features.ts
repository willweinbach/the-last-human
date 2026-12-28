import type {Agent} from '../site.ts'

export const buckets=65536
export const labels=['own','people','plan'] as const
const skip=new Set('a an the um uh like okay ok so well just really'.split(' '))

// Keep this tokenizer identical in training, typed play and radio transcripts.
// Changing the buckets or the order of the features requires retraining.
function slot(s:string){
 let x=2166136261
 for(let i=0;i<s.length;i++){
  x^=s.charCodeAt(i)
  x=Math.imul(x,16777619)
 }
 x^=x>>>15
 return (x>>>0)&(buckets-1)
}
function tidy(text:string){
 return text.toLowerCase().replace(/[’‘`]/g,"'")
  .replace(/\b(don|didn|won|wouldn|can|couldn|shouldn|isn|aren|wasn|doesn|haven|hasn|ain)'?t\b/g,'$1 not')
  .replace(/'(re|s|m|ll|ve|d)\b/g,' $1').replace(/[^a-z0-9? ]+/g,' ')
  .replace(/\?/g,' ? ').replace(/\s+/g,' ').trim()
}

export function features(id:Agent,text:string):[number,number][]{
 const words=tidy(text).split(' ').filter(x=>!skip.has(x))
 const out=new Map<number,number>()
 const add=(s:string,value=1)=>{
  for(const prefix of ['*',id]){
   const i=slot(prefix+'|'+s)
   out.set(i,Math.max(out.get(i)??0,value))
  }
 }
 for(let i=0;i<words.length;i++){
  add('w '+words[i])
  if(i+1<words.length)add('b '+words[i]+' '+words[i+1])
  if(i+2<words.length){
   add('s '+words[i]+' _ '+words[i+2],.7)
   add('t '+words[i]+' '+words[i+1]+' '+words[i+2],.7)
  }
 }
 for(const word of new Set(words)){
  const edge='<'+word+'>'
  for(let n=3;n<=5;n++)for(let i=0;i+n<=edge.length;i++)
   if(n<edge.length)add('c '+edge.slice(i,i+n),.5)
 }
 add('start '+(words[0]??''))
 add('start2 '+(words[0]??'')+' '+(words[1]??''))
 add('end '+(words.at(-1)??''))
 add('len '+Math.min(6,Math.floor(words.length/4)))
 let q=0
 for(const v of out.values())q+=v*v
 q=Math.sqrt(q)||1
 return [...out].map(([index,value])=>[index,value/q])
}

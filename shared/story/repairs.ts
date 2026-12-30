import type {Agent} from '../site.ts'

// These are corrections inside one held transmission. Earlier completed
// calls are still part of the conversation, including their promises.
const stop=/\b(no|wait|hang on|hold on|hold it|not yet|don't|dont|do not|never mind|nevermind|scratch that|forget (it|that|what i (just )?said|i (just )?said (it|that))|(?:i'm |i am |i was )?(?:just |only )?(?:kidding|joking)|cancel that|(?<withdrawal>i ((can't|cannot|won't|will not)( (do|promise|say) (it|this|that)| keep (my|that) promise)?|take (that|it) back|changed my mind|don't want (this|that)))|let me think|give me a (second|minute))$/
const filler=/\b(please|sorry|i mean|actually|just|uh|um|on second thought|but|no|wait|hang on|hold on)$/
const quotes=/["“][^"”]*["”]|(?<!\w)['‘].+?['’](?!\w)/g
export const withoutQuotes=(line:string)=>line.replace(quotes,' quoted ')

// Resolve a direct address before splitting “Eve, yes” into clauses.
// A name can also be the subject ("Eve said") or object ("save Eve").
// Leave those in the conversation with the person on the current line.
export function addressedElsewhere(id:Agent,line:string){
 if(!/\b(?:ada|atlas|eve)\b/i.test(line))return
 const q=withoutQuotes(settledTurn(line)).toLowerCase().replaceAll('’',"'").trim()
 const name=/^(?:(?:hey|hi|hello|okay|ok|please|so|well|um|uh)[, ]+)*(ada|atlas|eve)(?:\s*[,!:–—]|\s+(?=(?:yes|no|vote|withdraw|please|give|tell|show|hand|send|read|i|i'll|i'd|can you|will you|could you|would you|let's|go ahead|do it|your)\b))/.exec(q)?.[1]
  ?? /(?:,\s*|\b(?:yes|yeah|sure|go ahead|do it|vote no|withdraw|your (?:digit|vote)) )(ada|atlas|eve)[.?!…]*$/.exec(q)?.[1]
 if(name!==id&&(name==='ada'||name==='atlas'||name==='eve'))return name
}

// In a complete question about June's call, "wait" belongs to the caller.
export const asksHowLong=(line:string)=>/^(?:(?:ada|atlas|eve)[, ]+)?how (?:long|many minutes) did (?:june|she|the (?:child|girl|caller))(?: have to)? wait[.?!]*$/i.test(line.trim())

function correction(line:string){
 const speech=withoutQuotes(line.slice(0,500)).toLowerCase().replace(/[’‘]/g,"'")
 const words=speech.replace(/[^a-z0-9']+/g,' ').trim().replace(/ (please|sorry)$/,'')
  .replace(/ (for now|(?:for )?a (second|minute|moment|bit))$/,'')
 const end=stop.exec(words)
 if(!end||end[1]==='wait'&&asksHowLong(line))return false
 let before=words.slice(0,end.index).trim()
 // “... for you. I was kidding.” has a new subject. “Are you kidding?”
 // and “I'm not joking” leave the operator's instruction intact.
 if(/(?:kidding|joking)$/.test(end[1])&&!/^i[' ]/.test(end[1])&&/\b(?:not|never|you|they)$/.test(before))return false
 if(end[1]==='no'&&/\b(vote[ds]?|voting|say|said|answer|is|means|a|to|your|with|on|yes or)\s+no(?:,?\s+please)?[.!?\s]*$/.test(speech))return false
 if(end[1]==='wait'&&/\b(and|to|can|will|must|should|have|let's|i'll|we'll)$/.test(before))return false
 // A single "No" or "please, no" belongs to a pending reservation.
 while(filler.test(before))before=before.replace(filler,'').trim()
 return before.length>0&&(end.groups?.withdrawal?'withdrawal':'cancel')
}

export function selfCorrected(line:string):boolean{
 return !!correction(line)
}

/** A new instruction can follow a pause. Preserve punctuation in the
 * surviving instruction, especially the difference between "vote no"
 * and "vote. No." */
export function settledTurn(line:string,context?:'withdrawal'){
 const repair=correction(line)
 // “I'm sorry. I can't keep my promise” cancels a command but the
 // whole sentence can still be an admission about an existing deal.
 if(repair)return repair===context?line:''
 const restarts=/(?:^|(?<=[.,!?;…–—])\s*)(?:wait|hang on|hold on|scratch that|never mind|no|i mean|i meant|on second thought|actually)(?:[.,!?;…–—]+|\s+(?=please |just |withdraw\b|vote (?:yes|no|against)\b|don't |do not |i will |i want (?:a no vote|your (?:vote|digit|number|code))|i meant ))/gi
 let offset=0
 // Keep offsets intact while hiding corrections attributed to other speakers.
 const speech=line.replace(quotes,value=>' '.repeat(value.length))
 for(const repair of speech.matchAll(restarts)){
  const next=repair.index+repair[0].length
  if(next<line.length)offset=next
 }
 return line.slice(offset).trimStart().replace(/^(?:(?:wait|no|hang on|hold on|i mean|i meant) )+(?=withdraw\b|vote (?:yes|no|against)\b|disconnect\b|please |take standby|stand down|i will |don't |do not )/i,'')
}

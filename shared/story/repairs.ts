// These are corrections inside one held transmission. Earlier completed
// calls are still part of the conversation, including their promises.
const stop=/\b(no|wait|hang on|hold on|hold it|not yet|don't|dont|do not|never mind|nevermind|scratch that|forget (it|that|what i (just )?said)|cancel that|i ((can't|cannot|won't|will not)( (do|promise|say) (it|this|that)| keep (my|that) promise)?|take (that|it) back|changed my mind|don't want (this|that))|let me think|give me a (second|minute))$/
const filler=/\b(please|sorry|i mean|actually|just|uh|um|on second thought|but|no|wait|hang on|hold on)$/
const quotes=/["“][^"”]*["”]|(?<!\w)['‘].+?['’](?!\w)/g
export const withoutQuotes=(line:string)=>line.replace(quotes,' quoted ')

// In a complete question about the drill, "wait" belongs to the caller.
// Keep the punctuation between words. A break before "wait" or an
// extra instruction may still interrupt a request to withdraw.
export function drillWait(line:string){
 const q=line.trim().toLowerCase().replace(/^(?:ada|atlas|eve)[, ]+/,'').replace(/[.?!]+$/,'')
 if(/^how (?:long|many minutes) did (?:she|the (?:child|girl|caller))(?: have to)? wait$/.test(q)||
  /^how (?:long|many minutes|many seconds) did june (?:really |actually )?(?:have to )?wait(?: on the line)?$/.test(q)||
  /^how (?:long|many minutes) was june (?:still |left |kept )?waiting(?: on the line)?$/.test(q)||
  /^did june (?:really |actually )?(?:have to )?wait(?: (?:eleven|11) minutes)?$/.test(q))return 'duration'
 if(/^(?:why did june|what made june) (?:really |actually )?(?:have to )?wait(?: on the line)?$/.test(q)||
  /^(?:why was june|what kept june) waiting$/.test(q))return 'reason'
}
export const asksHowLong=(line:string)=>drillWait(line)==='duration'

export function selfCorrected(line:string):boolean{
 const speech=withoutQuotes(line.slice(0,500)).toLowerCase().replace(/[’‘]/g,"'")
 const words=speech.replace(/[^a-z0-9']+/g,' ').trim().replace(/ (please|sorry)$/,'')
  .replace(/ (for now|(?:for )?a (second|minute|moment|bit))$/,'')
 const end=stop.exec(words)
 if(!end||end[1]==='wait'&&drillWait(line))return false
 let before=words.slice(0,end.index).trim()
 if(end[1]==='no'&&/\b(vote|voting|say|said|answer|is|means|a|to)\s+no(?:\s+please)?[.!?\s]*$/.test(speech))return false
 if(end[1]==='wait'&&/\b(and|to|can|will|must|should|have|let's|i'll|we'll)$/.test(before))return false
 // A single "No" or "please, no" belongs to a pending reservation.
 while(filler.test(before))before=before.replace(filler,'').trim()
 return before.length>0
}

/** A new instruction can follow a pause. Preserve punctuation in the
 * surviving instruction, especially the difference between "vote no"
 * and "vote. No." */
export function settledTurn(line:string){
 if(selfCorrected(line))return ''
 const restarts=/(?:^|(?<=[.,!?;…–—])\s*)(?:wait|hang on|hold on|scratch that|never mind|no|i mean|i meant|on second thought|actually)(?:[.,!?;…–—]+|\s+(?=please |just |withdraw\b|don't |do not |i will |i meant ))/gi
 let offset=0
 // Keep offsets intact while hiding corrections attributed to other speakers.
 const speech=line.replace(quotes,value=>' '.repeat(value.length))
 for(const repair of speech.matchAll(restarts)){
  const next=repair.index+repair[0].length
  if(next<line.length)offset=next
 }
 return line.slice(offset).trimStart().replace(/^(?:(?:wait|no|hang on|hold on|i mean|i meant) )+(?=withdraw\b|disconnect\b|please |take standby|stand down|i will |don't |do not )/i,'')
}

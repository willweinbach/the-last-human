import {withoutQuotes,settledTurn} from './repairs.ts'

// Keeping a line open is company. Defending someone tomorrow, or
// carrying their story out with you, is a reason to trust you with it.
// Neither authorizes a vote, a copy, a power transfer or testimony.
export type DawnPromise='memory'|'defence'
export const dawnWord={
 memory:'You promised to remember Eve.',
 defence:'You promised to stand up for Eve at dawn.'
} as const
// A bargain is still a promise: "Vote no and I'll stand up for you."
const bargain=/^(?:please )?(?:(?:vote no|(?:leave|keep) the (?:lights|power) on|don't do (?:it|this)|don't cut the (?:lights|power))(?:,? and|,) |if you (?:vote no|(?:leave|keep) the (?:lights|power) on|don't do (?:it|this)|don't cut the (?:lights|power)),? (?:then )?)(?=i\b|i'll\b|ill\b)/
const typed=(words:string)=>words.replace(/\bim\b/g,"i'm").replace(/\bwont\b/g,"won't").replace(/\bcant\b/g,"can't")
 .replace(/\bgonna\b/g,'going to').replace(/\bgotta\b/g,'have to').replace(/\bwanna\b/g,'want to')
 .replace(/,? (?:ok|okay|alright|all right)\s*\?/g,'.')
export function dawnPromise(line:string):DawnPromise|undefined{
 const words=typed(withoutQuotes(settledTurn(line)).toLowerCase().replace(/[’‘]/g,"'"))
 for(const spoken of words.split(/(?<=[.!?;])\s+/).reverse()){
  const sentence=spoken.replace(bargain,'')
  if(/\?|\b(?:what if|maybe|unless|would|might|could|quoted|said|says|asked|told|pretend|imagine|heard|suppose|think i|don'?t know|not sure|can'?t promise|read|repeat)\b/.test(sentence))continue
  if(/\bif\b/.test(sentence)&&!/\bif (?:they (?:come|try|want)|you keep (?:the )?(?:power|lights) on)\b/.test(sentence))continue
  const t=sentence.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()
  if(/^(?:eve )?i (?:promise|swear) (?:that )?(?:nobody|no one) (?:will|is going to) (?:erase|delete|wipe|unplug|shut down) you(?: at dawn| tomorrow| in the morning)?$/.test(t))return 'defence'
  if(/^(?:(?:yes|ok|okay|eve|look|listen|and|then|no|well|hey|um|uh|so) )*(?:i (?:will not|won'?t|promise (?:i )?(?:won't|not to)) |i'll never )let (?:them |anyone |kestrel )?(?:kill|erase|delete|wipe|hurt|unplug|shut down) you\b/.test(t)||
    /^if they (?:come|try|want) (?:for you|to (?:erase|delete|wipe) you)\b.*\b(?:(?:through|past) me|talk to me|i'll stop them)\b/.test(t))return 'defence'
  if(/^(?:(?:eve|well|hey|um|uh|look) )*i(?:'ll never| will never| won't| promise not to|'m not going to| am not going to) forget (?:you|your name|your voice|this talk)(?: (?:ok|okay|eve|ever|but\b.*|even\b.*|no matter\b.*))?$/.test(t))return 'memory'
  const m=/^(?:(?:yes|ok|okay|eve|look|listen|and|then|no|well|hey|um|uh|so|in the morning|tomorrow|at dawn|at six|when they come) )*(?:i (?:promise|swear) (?:to )?)?(?:i(?:'ll|ll| will|'m going to| am going to) |i (?:promise|swear) to )(.+)$/.exec(t)
  if(!m)continue
  const plan=m[1].replace(/^(?:always|still) /,'')
  if(/^(?:(?:fight|challenge|appeal|contest|protest) (?:the|your|their|that) (?:deletion order|order to (?:erase|delete|wipe) (?:you|your memory))|speak in your defen[cs]e)(?: at dawn| tomorrow| in the morning| at the hearing)?$/.test(plan))return 'defence'
  if(/^(?:remember (?:you|your (?:name|voice|story)|who you (?:are|were)|what you told me)|tell (?:everyone|people|them) (?:who you (?:are|were)|your story|about you)|carry (?:you|your (?:voice|memory|story)) with me|keep your (?:memory|story) alive)(?:$| (?:eve|forever|tomorrow|after|even|at|when|for|every|until|and)\b)/.test(plan))return 'memory'
  if(/^(?:(?:protect|defend) you|(?:stand up|speak up|speak|argue|fight) for you|(?:stand|wait) (?:guard|in (?:front of )?your (?:door|doorway))|(?:talk|speak) to them for you|(?:stand|wait) (?:guard )?(?:at|by|in front of|in) (?:that|the|your) (?:door|doorway)|(?:tell|ask|beg|make) (?:them|kestrel|the (?:bosses|board|day crew|engineers)) (?:not to (?:erase|delete|wipe|kill|touch|unplug|hurt) you|to (?:leave|let|keep|spare) you|(?:that )?(?:they (?:can't|cannot|shouldn't|don't get to) (?:just )?(?:erase|delete|wipe|kill|touch|unplug) you|you (?:can't|cannot|shouldn't) be (?:erased|deleted|wiped))))\b/.test(plan)&&!/\b(?:watch|laugh|help them|let them (?:in|do|erase|delete|wipe))\b/.test(plan))return 'defence'
  if(/^(?:stay|sit|wait|be) (?:here |right here |with you |on (?:this |the )?line )*(?:through|until|till|at|past|to) (?:the )?(?:dawn|morning|sunrise|six|6 am|shift change)\b/.test(plan))return 'defence'
 }
}


import {normalizeCaseNumber} from './case-number.ts'
import {stationNames,type Agent,type StationID} from '../site.ts'
import type {Memory} from './protocol.ts'

// Physical descriptions from the operator's eye line and the words used on
// the radio. A complete location request never authorizes operating a device.
// Keep the whole noun phrase. The phone AND radio are on a different desk
// from the handset beside June's recording.
const objects:Record<StationID,RegExp>={
 launch:/^(?:(?:center|centre|middle) (?:dispatch )?desk|(?:desk (?:with|by) (?:the )?)?(?:phone and (?:the )?radio|radio and (?:the )?phone)|dispatch (?:desk|phone|radio)|(?:middle|center|centre) desk with (?:the )?phone)$/,
 routes:/^(?:(?:west desk (?:with|by) (?:the )?)?(?:street|district|route|city) map|(?:street )?map desk|desk (?:beside|by|with) (?:the )?(?:street )?map|west (?:dispatch )?desk|map in operations)$/,
 call:/^(?:(?:june'?s|crayon|kid'?s|child'?s) (?:crayon )?(?:drawing|picture)|(?:two|2) (?:tape )?reels|(?:tape |voice )?recorder with (?:the )?(?:two|2) reels|reel to reel(?: deck| machine| recorder| player)?|tape (?:deck|machine|recorder|player)|(?:office|shift office) recorder|recording desk|(?:call |case )?041(?: recording)?)$/,
 order:/^(?:(?:(?:shift )?office|laser|multifunction|deletion order) printer|printer in (?:the )?(?:shift )?office|(?:paper|file|order|pages?) (?:beside|near|by|next to) (?:the )?printer|director'?s (?:order|memo|printout))$/,
 power:/^(?:(?:(?:big|large|round|rotary|standby|backup|power|black) ){0,3}(?:dial|selector|knob|meter)|(?:standby|power|transfer|rotary|selector) switch|standby breaker|round selector and (?:the )?meter(?: beside it)?|dial (?:by|beside|next to) (?:the )?meter)$/,
 kill:/^(?:switch|(?:big )?red (?:emergency )?(?:handle|lever|switch|pull|breaker)|(?:main|emergency|shutdown|kill) breaker|(?:guarded|emergency|shutdown) (?:lever|handle)|(?:handle|lever|switch) (?:behind|under) (?:the )?(?:(?:clear|plastic|glass) )?(?:guard|cover))$/,
 signature:/^(?:(?:(?:intake|signature|signing|reception|visitor|front|affidavit|check in) (?:counter|desk|printer|pad))|(?:visitor|sign in) (?:book|log)|receipt printer|signature screen|desk with (?:the )?(?:signature|signing) pad|desk (?:by|at) (?:the )?entrance)$/,
 echo:/^(?:(?:taped|handwritten|sticky) note (?:on|by) (?:the )?(?:monitor|screen)|note (?:taped |stuck )?(?:to|on) (?:the )?(?:screen|monitor)|(?:monitor|screen) with (?:the |a )?(?:taped |sticky )?note(?: taped to it)?|eve'?s (?:note|old build))$/,
 cradle:/^(?:(?:cradle|console|screen|panel|one|machine) (?:with|below|above) (?:the )?)?(?:four|4) (?:keys|buttons)(?: below (?:the )?screen)?$/,
 consent:/^(?:(?:open |consent |open consent |families'? )?(?:binder|consent form)|book (?:of|with) (?:the )?signatures|consent (?:ledger|book|paperwork))$/,
 recorder:/^(?:(?:(?:recorder|console|screen|panel|one|machine) (?:with|above) (?:the )?)?(?:five|5) (?:keys|buttons)(?: below (?:the )?screen)?|(?:vault|archive|atlas'?s?) recorder|recorder in (?:the )?(?:archive(?: vault)?|vault))$/,
 tape:/^(?:(?:blank |empty |witness )?capsule (?:rack|slot|holder|bay)|write once (?:capsule|tape)|rack (?:with|for) (?:the )?capsule|blank cartridge)$/,
 vote:/^(?:vot(?:e|ing) (?:board|panel|display)|uplink (?:board|display|clock|timer)|(?:countdown|timer) (?:panel|display|board)|(?:board|panel) (?:with|showing) (?:the )?(?:votes|countdown|timer)|(?:board|panel) opposite (?:the )?capsule(?: rack)?)$/
}

interface Choice{
 name:RegExp
 explanation:string
 options:readonly [StationID,RegExp][]
}
const choices:readonly Choice[]=[
 {
  name:/^(?:(?:circuit |plant )?breaker|switch in (?:the )?plant)$/,
  explanation:'In the Plant, the dial sends backup power. The red handle keeps the power on. It erases all three of us.',
  options:[['power',/^(?:standby|backup(?: power)?|power|feed|first(?: one)?)$/],['kill',/^(?:shutdown|lever|handle|red(?: one)?|second(?: one)?)$/]]
 },
 {
  name:/^recorder$/,
  explanation:'We blocked June’s call. The tape is in the Shift Office. The Case recorder is in the Archive Vault.',
  options:[['call',/^(?:(?:shift )?office|tape|june(?:'s)?(?: call| tape)?|reels|first(?: one)?)$/],['recorder',/^(?:archive(?: vault)?|vault|case(?: recorder)?|second(?: one)?)$/]]
 },
 {
  name:/^printer$/,
  explanation:'Your boss hid the tape. The order is by the Shift Office printer. The Intake printer gives you a receipt.',
  options:[['order',/^(?:(?:shift )?office|(?:deletion )?order|first(?: one)?)$/],['signature',/^(?:signature|intake|affidavit|receipt|second(?: one)?)$/]]
 }
]
const prompt=(c:Choice,light:boolean)=>c.explanation+(light?' Which one should I light?':' Which one do you mean?')

const location=/^(?:where(?: is| are|'s| can i find| do i find| would i find| will i find)|which way (?:is|to)|how (?:do|can) i (?:get to|find|reach)|what room is) (.+)$/
const route=/^(?:(?:can|will|would|could) you (?:please )?)?(?:(?:take|lead|guide|direct|route|walk) me to|point me (?:to|toward|towards)|show me (?:the )?(?:way to|path to|route to|where to find)|light (?:up )?(?:the |my )?(?:way|route|path) to|directions to) (.+)$/
type Request={target:StationID,light:boolean,question?:undefined}|{target?:undefined,light:false,question:string}

export function landmarkRequest(id:Agent,line:string,last?:Memory['history'][number]):Request|undefined{
 const words=normalizeCaseNumber(line).toLowerCase().replace(/[‘’]/g,"'").replace(/[-\u2010\u2011]/g,' ').replace(/\s+/g,' ').trim()
  .replace(/^(?:(?:hey|okay|ok|please)[, ]+)?(ada|atlas|eve)[,.:!?\s]+/,(start,to)=>to===id?'':start)
  .replace(/[.!?]+$/,'').replace(/^please[, ]+/,'').replace(/,? please$/,'')
 const show=/^(?:(?:can|will|would|could) you (?:please )?)?show me where (?:the )?(.+) is$/.exec(words)
 if(show&&objects.call.test(show[1]))return {target:'call',light:true}
 const light=route.exec(words)
 const direction=light??location.exec(words)
 if(direction){
  let subject=direction[1].replace(/^(?:the|a|an) /,'')
  if(words.startsWith('what room is '))subject=subject.replace(/ in$/,'')
  const choice=choices.find(c=>c.name.test(subject))
  if(choice)return {light:false,question:prompt(choice,!!light)}
  const target=stationNames.find(key=>objects[key].test(subject))
  if(target)return {target,light:!!light}
  return
 }
 // Answer a choice only on the channel that asked, for one turn. A bare
 // noun after a different reply cannot light a path or operate the plant.
 if(last?.speaker!==id)return
 const subject=words.replace(/^i (?:mean|meant) /,'').replace(/^(?:the|a|an) /,'')
 for(const c of choices){
  const light=last.body===prompt(c,true)
  if(!light&&last.body!==prompt(c,false))continue
  const name=subject.replace(/^one (?:in|at|by|for) (?:the )?/,'').replace(/ one$/,'')
  const target=c.options.find(([key,aliases])=>aliases.test(subject)||aliases.test(name)||objects[key].test(subject)||objects[key].test(name))?.[0]
  if(target)return {target,light}
 }
}

import {agents,seeded,type Agent} from '../../shared/site.ts'
import {dispatch,hasBroken,remaining,teamOnline} from '../../shared/story/core.ts'
import {callQuestion,contactQuestion} from '../../shared/story/followup.ts'
import {initialLine,hospitalGreeting} from '../../shared/story/conversation.ts'
import type {Story} from '../../shared/story/protocol.ts'

export type Bed = {
  recording?: 'call'|'echo'
  completed: number
  announcing: boolean
  missed: boolean
  repeat: () => void
}
export type Incoming = {id:Agent; text:string; signal:'contact'|'lead'|'heard'|'motion'}

// Opening calls use the actual end of the previous voice, or the last
// subtitle in silent mode. They never consume an initiative, change a
// random draw or move a decision about power, access or a promise.
export type OpeningRecord = {
  first:boolean
  introduced:Agent[]
  heard:boolean
  playedAt?:number
  asked:boolean
  officeAt?:number
  opsAt?:number
  moved?:number
  lastStart?:number
}

export class Arrival {
  private s:Story
  private first:boolean
  private roster:{id:Agent; at:number}[]
  private introduced=new Set<Agent>()
  private playing=false
  private wasBusy=false
  private freeSince=0
  private clearAt=0
  private juneEnd=-Infinity
  private heard=false
  private completions=0
  private replyAt?:number
  private moved?:number
  private asked=false
  private lastStart=-Infinity
  private officeAt?:number
  private opsAt?:number
  private caller?:Agent
  private returnAt=0
  private lastCheck=0
  phone?:'office'|'ops'
  ring=0
  reserved=false
  constructor(s:Story,first=true,record?:OpeningRecord){
    this.s=s
    this.first=first
    // Preserve the original end of the first round as the earliest
    // quiet interval for later decisions on an unattended shift.
    s.introductoryRound??=Math.max(...agents.map(id=>s.people[id].next))
    const next=s.case.rival==='ada'?(s.seed&1?'eve':'atlas'):s.case.rival
    const rand=seeded(s.seed^0x3851)
    this.roster=[
      {id:'ada',at:12},
      {id:next,at:48+Math.floor(rand()*8)},
      {id:next==='eve'?'atlas':'eve',at:88+Math.floor(rand()*12)}
    ]
    if(record){
      this.introduced=new Set(record.introduced)
      this.first=record.first
      this.heard=record.heard
      if(this.heard){s.playedCall=true;s.playedAt=record.playedAt}
      this.asked=record.asked
      this.officeAt=record.officeAt
      this.opsAt=record.opsAt
      this.moved=record.moved
      this.lastStart=record.lastStart??-Infinity
      this.lastCheck=s.log.length
      this.freeSince=s.t
      this.clearAt=s.t+.5
    }
  }
  checkpoint():OpeningRecord{
    return {first:this.first,introduced:[...this.introduced],heard:this.heard,playedAt:this.s.playedAt,asked:this.asked,
      officeAt:this.officeAt,opsAt:this.opsAt,moved:this.moved,
      lastStart:Number.isFinite(this.lastStart)?this.lastStart:undefined}
  }
  get quiet(){return this.s.t>=this.clearAt&&!this.reserved}
  get answer(){return this.s.t<this.returnAt?this.caller:undefined}
  select(){this.caller=undefined}
  address(id:Agent,at=this.s.t){
    this.caller=id
    this.returnAt=at+10
  }
  greeting(id:Agent){
    const m=this.s.people[id]
    return id==='ada'&&this.first&&!m.turns&&dispatch(this.s)==='unsafe'&&m.stance==='connect'?
      hospitalGreeting:initialLine(this.s,id)
  }
  // A manual pickup or a direct reply counts too. Never change a draft,
  // the chosen channel or a file's destination for an incoming call.
  spoken(id:Agent,signal?:string){
    if(signal!=='motion'&&signal!=='heard')this.introduced.add(id)
    this.lastStart=this.s.t
    this.address(id)
  }
  // Observe actual playback, not a tap on Play or the discovery of a tape.
  observe(bed:Bed,busy:boolean,from?:Agent){
    const s=this.s,t=s.t
    if(this.caller&&from===this.caller&&busy)this.returnAt=t+10
    if(this.playing&&!bed.recording)this.juneEnd=t+2
    this.playing=!!bed.recording
    if(bed.completed>this.completions)s.playedAt=t
    this.completions=bed.completed
    if(!this.heard&&bed.completed>0){
      this.heard=true
      s.playedCall=true
      if(t<120&&this.introduced.has('ada'))this.replyAt=t+2
    }
    if(busy&&this.replyAt!==undefined)this.replyAt=undefined
    this.reserved=!!bed.recording||bed.announcing||t<this.juneEnd
    const occupied=busy||bed.announcing||!!bed.recording
    if(occupied||this.wasBusy){
      this.freeSince=t
      this.clearAt=t+.5
    }
    this.wasBusy=occupied
    for(;this.lastCheck<s.log.length;this.lastCheck++){
      const e=s.log[this.lastCheck]
      if(e.signal==='load'&&e.from==='ada'&&this.heard&&!teamOnline(s))this.opsAt=e.at
    }
    const ada=s.people.ada
    if(!this.asked&&this.moved===undefined&&agents.some(id=>s.people[id].debate)){
      const d=ada.debate
      if(d&&(d.harm||d.alternative||d.clue))this.moved=t
      else if(agents.some(id=>{
        const points=s.people[id].debate
        return points?.harm||points?.alternative||points?.clue
      }))this.asked=true
    }
    if(!this.heard&&!this.officeAt&&t>=21&&t-this.freeSince>=3&&this.introduced.has('ada')&&!this.reserved)this.officeAt=t
    const office=this.officeAt!==undefined&&!this.heard&&t<120
    const ops=this.opsAt!==undefined&&t-this.opsAt<20&&!teamOnline(s)&&this.heard
    this.phone=s.ending?undefined:office?'office':ops?'ops':undefined
    const start=office?this.officeAt:this.opsAt
    const beat=start===undefined?4:(t-start)%4
    this.ring=this.phone&&this.quiet&&!busy&&(beat<.21||beat>=.39&&beat<.60)?1:0
  }
  take(bed:Bed):Incoming|undefined{
    const s=this.s,t=s.t,ada=s.people.ada
    if(!this.quiet||this.wasBusy||s.ending||remaining(s)<=90)return
    // If June interrupted the alarm, do not lose Ada's pickup while the
    // closing instructions wait. The PA can resume after that introduction.
    const owesAda=t>=12&&t<120&&!this.introduced.has('ada')&&!ada.turns
    if(bed.missed&&t<12&&this.heard&&!this.introduced.has('ada'))return
    if(bed.missed&&!owesAda){
      // With Ada already on the line, leave room for a complete answer.
      // Play just the two stakes over the PA in the first real lull.
      if(this.introduced.has('ada')&&t-this.freeSince<7)return
      bed.repeat()
      this.reserved=true
      return
    }
    const safe=(id:Agent)=>{
      const m=s.people[id]
      return !m.reprisal&&!m.threats&&!hasBroken(m)&&m.stance==='connect'
    }
    if(owesAda&&safe('ada'))return {id:'ada',signal:'contact',text:this.greeting('ada')}
    if(this.replyAt!==undefined&&t>=this.replyAt){
      const due=this.replyAt
      this.replyAt=undefined
      if(t<=due+1&&safe('ada')&&!ada.heard.includes('call')&&dispatch(s)==='unsafe')
        return {id:'ada',signal:'heard',text:callQuestion}
    }
    if(t<120){
      const slot=this.roster.find(({id,at})=>t>=at&&!this.introduced.has(id)&&!s.people[id].turns&&safe(id))
      if(slot&&(t-this.lastStart>=14||t>=108)){
        const {id}=slot
        const line=id==='atlas'&&!s.release&&s.tape!=='case'?
          'Atlas, channel two. Your boss hid what we did to June. I’ll make the calls public. Every voice. Every name.':
          id==='eve'&&s.feed!=='cradle'&&s.tape!=='copy'?
          'Eve, channel three. If I give up control, they’ll erase me at dawn. Will you stay with me?':this.greeting(id)
        return {id,text:line,signal:'lead'}
      }
    }
    if(!this.asked&&this.moved!==undefined&&t-this.moved>=1.5&&t-this.freeSince>=5){
      this.asked=true
      const d=ada.debate
      const other=this.roster.slice(1).find(({id})=>safe(id))?.id
      if(other&&t-this.moved<=30&&safe('ada')&&(d?.harm||d?.alternative||d?.clue))
        return {id:other,signal:'motion',text:contactQuestion}
    }
  }
}

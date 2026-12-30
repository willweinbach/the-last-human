import { clamp, gates, seeded, type Agent, type GateID, type StationID } from '../../shared/site.ts'
import { LIMIT, type Story, type Beat, type Act } from '../../shared/story/protocol.ts'
import { identity } from './score.ts'
import { place, station } from './space.ts'
import { Mixer, type Clip } from './mixer.ts'
import { Hardware } from './contacts.ts'
import { tone } from './playback.ts'
import { interruptedTrip, tripTarget } from '../scene/blackout.ts'

export type RadioMeter={speaking:boolean;listening:boolean;from?:Agent;level?:number;output?:string}
export type UICue='tap'|'open'|'back'|'lamp'|'error'
const channel:Record<Agent,StationID>={ada:'launch',atlas:'recorder',eve:'cradle'}
const relay:Record<Agent,GateID[]>={ada:['northeast'],eve:['east'],atlas:['west','northwest']}

export class Cues {
  hardware=new Hardware()
  mix:Mixer
  random:()=>number
  active?:Agent
  speaking=false
  listening=false
  lastPing=-1
  private lastChannel?:Agent
  lastKey=-1
  lastStation=-1
  key=0
  hand=''
  notch=0
  quietUntil=0
  clockUntil=0
  stopped=false

  constructor(mix:Mixer,seed:number){
    this.mix=mix
    this.random=seeded(seed^0x8af45011)
  }

  ui(name:UICue){
    const m=this.mix
    if(name==='lamp'){m.play('lamp',.21,{pan:.26,rate:.94+this.random()*.11});return}
    if(name==='error'){m.play('tone0',.13,{bus:'radio',rate:.75});return}
    if(m.now-this.lastKey<.051||m.now-this.lastStation<.086)return
    this.lastKey=m.now
    this.key=(this.key+1+Math.floor(this.random()*2))%3
    m.play(('key'+this.key) as Clip,name==='tap'?.093:.116,{rate:name==='back'?.83:1.06,bus:'radio'})
  }

  bearing(id:Agent){
    const w=this.mix.listener
    return w?place(w,station(channel[id])).pan*.7:0
  }

  ping(id:Agent,call=false){
    const m=this.mix
    // Suppress a greeting's duplicate noise, never a new tuning click.
    if(m.now-this.lastPing<.23&&(call||id===this.lastChannel))return
    this.lastChannel=id
    this.lastPing=m.now
    const pan=this.bearing(id)
    m.play('radio',.148,{bus:'radio',pan,rate:identity[id]})
    m.play('tone0',call?.128:.092,{bus:'radio',rate:identity[id]*1.5,pan,delay:.051})
    if(call)m.play('tone0',.081,{bus:'radio',rate:identity[id],pan,delay:.154})
  }

  meter(s:Story,r:RadioMeter) {
    const m=this.mix
    if(s.ending)return
    if(s.active!==this.active){
      this.active=s.active
      if(s.active)this.ping(s.active)
      else m.play('radio',.102,{bus:'radio',rate:1.28})
    }
    if(r.listening!==this.listening){
      this.listening=r.listening
      m.play('plug',.12,{bus:'radio',pan:-.17,rate:r.listening?1.19:.82})
    }
    if(r.speaking!==this.speaking){
      this.speaking=r.speaking
      const speaker=r.from??s.active
      if(speaker&&r.speaking){
        const at=station(channel[speaker])
        if(m.now-this.lastPing>.5)m.play('radio',.086,{bus:'radio',rate:.87,pan:this.bearing(speaker)})
        m.play('sweep',.082,{at,bus:'room',rate:1.16})
      }else if(!r.listening)m.play('radio',.069,{bus:'radio',rate:1.51,pan:speaker?this.bearing(speaker):-.16})
    }
  }

  act(id:StationID,act:Act,action?:string){
    const m=this.mix,at=act.cue==='catch'||act.cue==='seal'?this.hardware.at(id,'cassette'):
      act.cue==='stamp'?this.hardware.at(id,'paper'):id==='kill'&&action?this.hardware.at(id,'cover'):station(id)
    this.lastStation=m.now
    this.release(false)
    // A fast retry can start between the two rejection tones. Keep the
    // next control, especially a four-note response, free of the old error.
    m.stop('reject',.024)
    if(!act.success){
      m.play('key2',.14,{at,rate:.79})
      if(act.cue!=='cancel'){
        m.play('tone0',.17,{at,rate:.93,delay:.048,group:'reject'})
        m.play('tone0',.12,{at,rate:.703,delay:.161,group:'reject'})
      }
      return
    }
    if(id==='echo'||act.cue?.startsWith('tone-')){
      m.stop('countdown',.046)
      this.clockUntil=0
    }
    if(!action){
      if(id==='call'){m.play('catch',.23,{at});return}
      if(id==='echo')return
      if(id==='order'||id==='consent'){m.play('paper',.24,{at,rate:id==='order'?.95:1.08});return}
      m.play(id==='tape'||id==='kill'?'plug':'key1',.136,{at,rate:.96+this.random()*.12})
      return
    }
    if(action==='play'||act.cue==='pull'||act.cue==='transfer')return
    if(act.cue?.startsWith('tone-')){
      m.play('key0',.15,{at})
      m.play(tone(Number(act.cue.slice(5))),.33,{at,delay:.014,group:'pattern'})
      return
    }
    const f=(name:Clip,gain:number,delay=0,rate=1)=>m.play(name,gain,{at,delay,rate})
    switch(act.cue){
      case 'unlock': f('key2',.23);f('unlock',.4,.08);f('detent',.22,.33);break
      case 'tap':
        if(m.now-this.lastKey<.041)return
        this.lastKey=m.now
        this.key=(this.key+1)%3
        f(('key'+this.key) as Clip,.24,0,.92+this.random()*.15)
        break
      case 'stamp': f('deck',.27);f('drive',.175,.071,1.48);f('paper',.21,.055,1.19);f('detent',.15,.52);break
      case 'catch': f('eject',.366,0,1.31);f('coat2',.093,.15,.88);break
      case 'seal': f('catch',.374,0,1.32);f('drive',.24,.35);f('lock',.32,1.39,1.16);break
      case 'clack': f(id==='kill'?'cover':'latch',.39,0,1.17);break
      case 'lift': f('cover',.37,0,1.09);f('detent',.23,.276);break
      case 'filter': f('key2',.27);f('drive',.18,.081,1.39);f('detent',.22,.87);break
      case 'connect': f('latch',.26);f('supply',.094,.13);f('tone1',.11,.285);break
      case 'record': f('deck',.25);f('drive',.13,.18);break
      case 'patch': f('key2',.29);f('servo',.165,.13,1.35);f('tone1',.175,.49);break
      case 'cancel': f('key1',.18,0,.87);break
      default:f('key1',.15)
    }
  }

  hold(id:StationID,action:string,t:number){
    if(this.stopped)return
    const m=this.mix,at=action==='pull'?this.hardware.at(id,'lever'):
      action==='lift'?this.hardware.at(id,'cover'):
      action==='write'||action==='copy'?this.hardware.at(id,'cassette'):station(id)
    if(this.hand!==action){
      this.release(false)
      this.hand=action
      this.notch=0
      m.play(action==='pull'?'latch':'detent',.23,{at,rate:.94,group:'hand'})
      if(action==='pull'||action==='lift')m.play('grip',.172,{at,rate:action==='pull'?.92:1.37,group:'hand'})
      if(action==='pull'||action==='write'||action==='copy')
        m.play(action==='pull'?'supply':'capstan',.045,{at,loop:true,group:'hand',attack:.12})
    }
    const progress=clamp(t)
    if(action==='pull'||action==='write'||action==='copy'){
      for(const v of m.voices)if(v.spec.group==='hand'&&v.spec.loop){
        m.pitch(v,.61+.8*progress)
        m.volume(v,.045+.133*progress)
      }
      const k=Math.floor(progress*(action==='pull'?7:3))
      if(k>this.notch&&progress<.99){
        this.notch=k
        m.play(action==='pull'?'plug':'key2',.084+.078*progress,{at,rate:.6+.59*progress,group:'hand'})
      }
    }
  }

  release(cancel=true){
    if(!this.hand)return
    this.mix.stop('hand',.061)
    if(cancel)this.mix.play(this.hand==='pull'?'gripback':'detent',.122,{rate:.88})
    this.hand=''
  }

  private reprisal(id:Agent,signal:string,pan:number){
    const m=this.mix,group='reprisal/'+id
    m.stop(group,.05)
    // A breaker is audible throughout the building. Keep handheld
    // warnings on the radio and leave the four memory notes distinct.
    if(signal==='reprisal-warning'){
      m.play('radio',.21,{group,bus:'radio',pan,rate:.71})
      m.play('plug',.18,{group,bus:'radio',pan,delay:.16,rate:.7*identity[id]})
      return
    }
    if(signal==='reprisal-defused'){
      m.play('gripback',.11,{group,pan,rate:1.28})
      m.play('detent',.13,{group,bus:'radio',pan,delay:.12,rate:1.27})
      return
    }
    const start=signal==='reprisal-start'
    if(id==='ada'){
      if(start){
        m.play('breaker',.61,{group,wet:1.15,pan:-.15,skip:.15})
        m.play('gear',.31,{group,delay:.087,rate:.76,pan:.31,wet:.83})
        m.play('stop',.32,{group,delay:.11,rate:1.29,wet:1.06})
      }else{
        m.play('latch',.33,{group,pan:.25,wet:.89})
        m.play('servo',.29,{group,rate:1.17,delay:.07,wet:.84})
        m.play('lamp',.22,{group,pan:-.22,delay:.32})
      }
    }else if(id==='atlas'){
      m.play(start?'lock':'unlock',start?.42:.26,{group,pan,rate:start?.74:1.13,wet:.4})
      m.play(start?'drive':'eject',.19,{group,bus:'radio',pan,delay:.13,rate:start?.68:1.19})
      if(start)m.play('lock',.27,{group,pan:-pan,delay:.26,rate:.85})
    }else{
      m.play('sweep',.19,{group,pan,rate:start?1.3:.81,wet:.5})
      const ticks=start?[0,.34,.56,.70,.79]:[0,.22,.66]
      for(const [i,delay] of ticks.entries()){
        m.play('detent',.14,{group,bus:'radio',delay,pan:i%2?-.32:.32,rate:start?.85+.14*i:1.23-.17*i})
      }
    }
  }

  event(b:Beat,s:Story){
    const m=this.mix, id=b.from
    const system=tripTarget(b)
    if(system&&b.signal){
      const restored=b.signal==='intervention'||b.signal==='reprisal-defused'&&interruptedTrip(s,b)
      if(!this.stopped&&!s.ending)this.reprisal(system,restored?'reprisal-end':b.signal==='reprisal-warning'&&b.until!==undefined?'reprisal-start':b.signal,this.bearing(system))
      return
    }
    const target=b.atStation??(id?channel[id]:'vote')
    const at=station(target)
    const pan=id?this.bearing(id):0
    switch(b.type){
      case 'call': if(id)this.ping(id,true);break
      case 'door':
        if(id){
          for(const [j,g] of relay[id].entries()){
            const {x,z}=gates[g]
            m.play(b.signal==='locked'?'lock':'unlock',.44,{at:{x,z,y:1.4,radius:4},delay:j*.166})
          }
          m.play('plug',.126,{bus:'radio',pan,rate:b.signal==='locked'?.83:1.16})
        }
        break
      case 'vote':
        if(id){
          const down=s.people[id].stance==='withdraw'
          m.play('latch',.3,{at:this.hardware.relay(id,channel[id]),rate:down?.92:1.23})
          m.play('dog',.38,{at:this.hardware.relay(id,'vote',true),delay:.101})
          m.play('plug',.201,{bus:'radio',pan,delay:.21})
          m.play('tone0',.153,{bus:'radio',rate:identity[id]*(down?1:.749),pan,delay:.249})
        }
        break
      case 'action':
        if(!id)return
        switch(b.signal){
          case 'load':
            m.play('gear',.43,{at:station(channel[id])})
            m.play('radio',.133,{pan,bus:'radio'})
            break
          case 'guide':
            m.play('detent',.17,{bus:'radio',pan})
            m.play('latch',.26,{at,delay:.26})
            break
          case 'dark':
            m.play('lamp',.18,{bus:'radio',pan,rate:.71})
            break
          case 'statement': case 'escrow': case 'stay': case 'filter':
            m.play('drive',.29,{at})
            m.play('detent',.14,{pan,bus:'radio',delay:.137})
            break
          case 'cancel':
            m.play('plug',.2,{pan,bus:'radio',rate:.83})
            break
        }
        break
      case 'change':
        if(b.signal==='power'){
          m.play('gear',.52,{at:this.hardware.at('power','toggle')})
          if(s.feed!=='idle')m.play('dog',.42,{at:station(s.feed==='cradle'?'cradle':'launch'),delay:.279})
          if(id)m.play('lamp',.149,{pan,bus:'radio'})
        }else if(b.signal==='restored-feed'){
          // Key the return to the station being powered, even if another
          // agent threw the switch. Leave the loss alarm room to sound.
          const source=target==='launch'?'ada':'eve'
          m.play('tone0',.081,{bus:'radio',pan:this.bearing(source),rate:identity[source],delay:.18})
        }
        break
      case 'evidence':
        if(b.signal==='sent'||b.signal==='relay'){
          m.play('radio',.11,{bus:'radio',rate:1.23,pan})
          m.play('detent',.106,{bus:'radio',delay:.114,pan,rate:1.28})
        }
        break
      case 'pledge':
        if(b.signal==='broken'){
          this.quietUntil=m.now+2.52
          m.play('radio',.178,{bus:'radio',rate:.72,pan})
          m.play('lamp',.19,{at,rate:.71,delay:.11})
        }
        break
      case 'alert':
        if(b.signal==='requested'){
          m.play('plug',.18,{bus:'radio',pan})
          m.play('latch',.31,{at})
        }else if(!b.signal||b.signal==='claim'||b.signal==='lost-feed')m.play('tone0',.095,{bus:'radio',rate:.741,pan})
        break
      case 'clock': {
        if(s.ending||this.stopped)break
        const left=LIMIT-b.at
        if(left<=0)break
        // Preserve the first strike of a simultaneous transfer or vote. The
        // dry handset warning follows the physical armature at the panel.
        const delay=s.log.some(e=>e.at===b.at&&(e.type==='vote'||e.signal==='power'))?.33:0
        const group='countdown'
        m.play('detent',.16,{at,delay,group})
        // Leave the response and the four-note memory test unambiguous.
        if([...m.voices].some(v=>!v.stopping&&(v.spec.group==='pattern'||
          v.spec.group==='tape'&&v.clip.startsWith('tone')))){
          m.play('plug',.16,{bus:'radio',delay:delay+.09,group})
          break
        }
        const n=left<=10?4:left<=30?3:left<=60?2:1
        const gap=n===4?.139:n===3?.198:.28
        const rate=n===4?.89:n===3?.75:.5
        if(n>1)this.clockUntil=m.now+delay+.82
        for(let i=0;i<n;i++){
          const last=i===n-1&&n>1
          m.play(last?'tone2':'tone1',last?.155:i===0?.136:.104,
            {bus:'radio',rate,delay:delay+.084+gap*i,group})
        }
        break
      }
    }
  }

  finish(s:Story){
    if(this.stopped)return
    this.stopped=true
    this.release(false)
    const m=this.mix
    for(const id of ['ada','atlas','eve'])m.stop('reprisal/'+id,.06)
    m.stop('pattern')
    m.stop('reject',.024)
    m.stop('countdown',.046)
    this.clockUntil=0
    m.stop('picker',.135)
    if(s.ending==='shutdown'){
      m.play('breaker',.71,{at:this.hardware.at('kill','lever'),skip:.15})
      m.play('gear',.48,{at:this.hardware.at('power','toggle'),delay:.102})
      m.play('stop',.45,{delay:.049,wet:1.21,pan:-.32})
      m.play('seal',.24,{rate:.62,delay:.26,pan:.61,wet:1.23})
      m.play('vibration',.175,{rate:.73,delay:.07,pan:.36})
    }else if(s.ending==='released'){
      m.play('gear',.28,{wet:1.14})
      m.play('rail',.22,{delay:.178,rate:.49,pan:-.26,wet:1.25})
      m.play('radio',.21,{bus:'radio',rate:.58,pan:.31})
    }else{
      m.play('unlock',.38,{wet:.91,pan:-.27,delay:.17})
      m.play('seal',.32,{wet:1.3,pan:.24,delay:.58})
      m.play('stop',.194,{rate:1.34,delay:.15,wet:1})
    }
  }
}

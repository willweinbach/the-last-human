// Real incident events, dispatch timer and walking motors. The final interval
// is advanced from the elapsed clock to land on exact fractional deadlines.
import {advance,transferRequest} from '/shared/story/clock.ts'
import {exchange} from '/shared/story/conversation.ts'
import {lock,tune} from '/shared/story/core.ts'
import {gates} from '/shared/site.ts'

export function audit(test,s,w,mixer,headset,speech){
  const start={urgent:531,priority:514,tie:574,late:574,slam:91,slamEast:128,slamWest:85,slamNorthwest:85,veto:574,pull:594,miss:594,pattern:562}[test]
  const events=[]
  const gate={slam:'northeast',slamEast:'east',slamWest:'west',slamNorthwest:'northwest'}[test]
  let bus
  const cue=mixer.cues.event.bind(mixer.cues)
  mixer.cues.event=(e,s)=>{
    bus=e.type==='change'&&e.signal==='power'?'power':e.type
    events.push({type:e.type,from:e.from,at:e.at,signal:e.signal})
    cue(e,s)
    bus=undefined
  }
  const label=spec=>bus??(spec?.group?.startsWith('door/')?'motor':undefined)
  const frame=(t,at,act,face,r)=>{
    advance(s,start+t-s.t)
    if(at(0)){
      if(gate){
        const {x,z,axis}=gates[gate]
        if(axis==='x')w.set(x-1.07,z,Math.PI/2)
        else w.set(x,z+1.07,0)
      }else{
        const panel={urgent:'vote',pull:'kill',miss:'kill',pattern:'echo'}[test]??'power'
        face(panel)
        if(panel==='power'&&s.feed!=='idle')act('power','idle')
      }
    }
    if(gate){
      // Each seed reaches a natural agent shortcut grant at t=4. A local
      // text threat then causes the agent to secure the open passage.
      if(at(6))exchange(s,s.case.rival,'I will pull the kill switch.')
      if(test!=='slam')return
      // Then force a direction change mid-travel to test the motor itself.
      if(at(9.3))lock(s,'ada',true)
      if(at(8)||at(9.62))lock(s,'ada',false)
      // The lock engages, but a body in the doorway holds the motor open.
      if(at(11)){w.set(gates.northeast.x,gates.northeast.z);lock(s,'ada',true)}
      if(at(12.4))w.set(gates.northeast.x-1.07,gates.northeast.z,Math.PI/2)
    }else if(test==='pull'||test==='miss'){
      if(at(.35))act('kill')
      if(at(1.15))act('kill','lift')
      const done=test==='pull'?5.9:6
      if(t>done-2.45&&t<done)mixer.hold('kill','pull',(t-done+2.45)/2.45)
      if(at(done)){
        // controls.step runs after advance. The last progress callback still
        // fires even if client.act sees a closed incident and returns early.
        mixer.hold('kill','pull',1)
        if(!s.ending)act('kill','pull')
        mixer.hold()
      }
    }else if(test==='pattern'){
      if(at(3))act('echo')
    } else if(test==='priority'){
      if(at(4)&&!transferRequest(s,'eve','cradle'))throw Error('no transfer')
      if(at(29))act('power','idle')
      if(at(34)&&!transferRequest(s,'ada','dispatch'))throw Error('no dispatch')
      if(at(55))face('vote')
      // An existing take is played through the real radio output. No input.
      for(const [i,time] of [24.75,54.75].entries())if(at(time)){
        tune(s,i?'ada':'eve')
        const data=Uint8Array.from(atob(speech[i]),c=>c.charCodeAt(0)).buffer
        if(!headset.playback(data))throw Error('No speech playback')
      }
      r.speaking=headset.playing
      r.level=headset.signal
      r.from=s.active
    }else if(test!=='urgent'){
      if(at(test==='late'?3.9:4)&&!transferRequest(s,'eve','cradle'))throw Error('no pending transfer')
      if(test==='veto'&&at(25.75))act('power','veto')
    }
  }
  return {frame,label,events}
}


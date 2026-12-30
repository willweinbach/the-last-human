import {clamp,isAgent,type Room,type Vec} from '../../shared/site.ts'
import type {Light} from '../../shared/level.ts'
import type {Beat,Story} from '../../shared/story/protocol.ts'
import {activeSeconds,blocked,effectEnd,secondsUntil} from '../../shared/story/reprisal.ts'

// When a second robot intervenes, the system that comes back belongs to
// the attacker. The ally is only the voice on the radio.
export function tripTarget(b:Beat){
 if(b.signal==='intervention'&&isAgent(b.detail))return b.detail
 if(b.signal?.startsWith('reprisal-'))return b.from
}

// Canceling a warning does not switch anything back on.
export function interruptedTrip(s:Story,end:Beat){
 const target=tripTarget(end)
 if(!target)return
 for(let i=s.log.lastIndexOf(end)-1;i>=0;i--){
  const e=s.log[i]
  if(tripTarget(e)===target)return e.signal==='reprisal-start'||e.signal==='reprisal-warning'&&end.at<(e.until??0)?e:undefined
 }
}

function smooth(t:number){
 t=clamp(t)
 return t*t*(3-2*t)
}

// The last feed drops after the line of tripped relays reaches the far end
// of the hall. The remaining time on that shot belongs to the unlit room.
export function mainsAt(seconds:number,reduced:boolean) {
 return 1-smooth(reduced?(seconds-.64)/.22:(seconds-.53)/.18)
}

// One actual ceiling fixture takes battery power. Pick the strip in the
// player's room that best falls within the last view, then leave it fixed.
export function reserveLight(lamps:Light[],room:Room,eye:Vec,view:Vec) {
 let score=-Infinity,selected:Light|undefined
 for(const light of lamps){
  if(light.room!==room||light.circuit!=='house'||light.p[1]<2.2||light.n[1]>-.75)continue
  const x=light.p[0]-eye[0],y=light.p[1]-eye[1],z=light.p[2]-eye[2]
  const d=Math.hypot(x,y,z)
  const priority=(view[0]*x+view[1]*y+view[2]*z)/d-.047*Math.abs(d-5)
  if(priority>score){score=priority;selected=light}
 }
 if(!selected)return
 const {n,u,p,size}=selected
 const v:Vec=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
 const axis=size[1]>size[0]?v:u
 return {p,axis,length:Math.max(...size)/2,width:Math.min(...size)/2}
}

// Use the incident clock for both sound and light. A pause freezes the
// transfer and a resumed game starts at the right point in the outage.
export function blackoutLevel(s:Story){
 const trip=s.people.ada.reprisal
 if(trip&&blocked(s,'ada'))return smooth(Math.min((s.t-trip.since)/.32,secondsUntil(s,effectEnd(s,'ada')!)/2.4))
 if(!s.ending)for(let i=s.log.length-1;i>=0&&s.t-s.log[i].at<1;i--){
  const end=s.log[i]
  if(end.signal!=='reprisal-defused'&&end.signal!=='intervention'||tripTarget(end)!=='ada')continue
  const start=interruptedTrip(s,end)
  if(start){
   const age=end.at-start.at
   // Eve can stretch a thirty-second trip over sixty incident seconds.
   // Resume from the exact darkness on the frame the outage was stopped.
   const timeLeft=(end.until??start.at+activeSeconds)-end.at
   return smooth(Math.min(age/.32,timeLeft/2.4))*smooth(1-(s.t-end.at))
  }
 }
 return 0
}

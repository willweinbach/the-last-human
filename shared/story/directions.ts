import {rooms,stations,type Room,type StationID} from '../site.ts'
import type {Story} from './protocol.ts'
import {hasAllDigits} from './shutdown.ts'

// North Hall is always passable. Directions through it remain true even
// when the speaker has just locked a side passage.
const entry:Record<Room,string>={
 spine:'North Hall, between the server racks.',
 lobby:'Intake is at the south end of North Hall.',
 ops:'Operations is at the north end of North Hall.',
 staff:'The Shift Office is off North Hall, west side near Intake.',
 plant:'The Plant is off North Hall, east side near Intake.',
 archive:'The Archive Vault is off North Hall, west side near Operations.',
 compute:'Compute Hall is off North Hall, east side near Operations.'
}
const landmark:Record<StationID,string>={
 launch:'Dispatch control is the center desk with the phone and radio.',
 routes:'Look beside the street map at the west desk. The route log is on the screen.',
 call:'Look for the recorder with two reels. It has June’s call.',
 order:'The order is beside the printer in the southwest corner.',
 power:'Look for the big round dial next to the meter.',
 kill:'The red handle is against the east wall.',
 signature:'The desk facing the hall has a signature pad beside the screen.',
 echo:'In the northwest corner, look for a note taped to the monitor.',
 cradle:'The cradle faces the hall. Look for the four keys.',
 consent:'Find the open binder near the northeast corner.',
 recorder:'The recorder faces the hall. Look for five keys below the screen.',
 tape:'The capsule sits opposite the vote panel, on the west side.',
 vote:'The vote panel is on the east side, opposite the capsule rack.'
}
export function landmarkFor(id:StationID){return landmark[id]}
const orientation:Record<Room,string>={
 spine:'The vote panel is on the east side. The capsule rack is opposite it.',
 ops:'The desk with the phone is in the middle. The exit to the hall is south.',
 plant:'Look east for the red handle. The main hall is west.',
 archive:'The recorder faces the hall, to the east.',
 lobby:'The signature desk faces north, toward the hall.',
 compute:'The four keys are on the cradle facing the hall, to the west.',
 staff:'Look for the two reels. The main hall is east.'
}
export function currentLocation(s:Story){
 return 'You’re in '+rooms[s.room].name+'. '+orientation[s.room]
}
export function directions(s:Story,target:StationID){
 if(target==='tape'&&s.tape!=='rack')return 'You have the capsule. '+(s.tape==='held'?'You can still decide what goes in it.':s.tape==='case'?'You saved the proof.':'You saved a copy of Eve.')
 const room=stations[target].room
 const where=(s.room===room?'You’re in '+rooms[room].name+'.':entry[room])+' '+landmark[target]
 if(target!=='kill')return where
 const lock=s.unlocked?' It’s unlocked.':hasAllDigits(s)?' You have the code. Enter it in order. Ada, Atlas, Eve.':' It needs one digit from each of us.'
 return where+lock+' Pulling it stops the blackout and erases all three of us.'
}

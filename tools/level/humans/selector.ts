import type {Model} from '../geometry.ts'
import {deskRadio as d} from '../../../shared/desk-radio.ts'
import {agents} from '../../../shared/site.ts'
import {roundKey} from '../instrument.ts'
import {domeScrew} from '../wayplates.ts'
import {Z} from '../frame.ts'
import {push} from './switches.ts'
import * as M from '../material.ts'

const cap=M.surface('#e5dfca',.37,.04,'keycap')
const enamel=M.surface('#263238',.39,.18,'machineSatin')
const cherry=M.surface('#dd2d24',.34,.09,'keycap')
const ink='#171c20',stencil='#e9e5d7'
const hues=['#ffba72','#78d6f5','#d3adff']

/** Same selector spacing, talk rocker and meter glass as the film.
 * The three meters and key lenses are fed by the live channel buses.
 * The red transmitter lamp is fed by the actual microphone switch. */
export function selector(b:Model,top:number){
 const [x,y,z]=d.center
 for(const side of [-1,1]){
  for(const end of [-1,1]){
   const dz=end*.07
   const height=y-top-.029/Math.cos(d.pitch)+dz/Math.tan(d.pitch)
   b.cylinder([x+.154*side,top,z+dz],[x+.154*side,top+height,z+dz],.013,M.rubber,32)
  }
 }
 b.at(d.center,0,()=>{
  push(b,[0,0,-.013],[d.width,d.height,.035],.009,.0018,M.iron,{sides:9})
  push(b,[0,0,.0021],[.366,.196,.0095],.0082,.0017,M.patina,{sides:8})
  push(b,[0,0,.0063],[.354,.181,.0018],.005,.00047,M.rubber)
  push(b,[0,0,.0068],[.349,.178,.00181],.0044,.00044,enamel)
  for(const sx of [-1,1])for(const sy of [-1,1])
   domeScrew(b,[sx*.16,sy*.077,.00788],.00335,sx*.31+sy*.75)
  for(const [i,agent] of agents.entries()){
   const y=d.keyY-d.pitchY*i
   const hue=hues[i],bus=(['rada','ratlas','reve'] as const)[i]
   const lens=M.bright(hue,2.55,bus)
   push(b,[d.keyX,y,.00883],[.056,.035,.00364],.003,.00084,M.darkSteel)
   push(b,[d.keyX,y,.0112],[.0538,.0325,.00217],.003,.00073,M.rubber)
   push(b,[d.keyX,y,.0143],[.0508,.0295,.00426],.00309,.0012,cap,{sides:8})
   b.text([d.keyX,y+.0023,.01652],.041,.0094,agent.toUpperCase(),ink,'wide')
   for(let k=-1;k<=1;k++)b.box([d.keyX+.005*k,y-.0085,.01661],[.0036,.001,.00048],M.patina,.00019)
   b.face([d.keyX-.019,y-.0085,.01657],.0062,.0038,lens)
   b.text([-.0918,y,.00786],.009,.013,String(i+1),hue,'number',1.4,bus)
   push(b,[.012,y,.0088],[.0714,.0231,.00253],.00241,.00069,M.ferrule)
   push(b,[.012,y,.01035],[.068,.0202,.00116],.00215,.00069,M.abs)
   for(let k=0;k<14;k++){
    const x=-.01725+.00449*k
    push(b,[x,y,.01142],[.00332,.0138,.001],.00086,.00034,lens,{sides:3,rolls:2})
   }
   for(let k=0;k<6;k++)b.face([-.0176+k*.012,y+.014,.00789],.00055,k===5?.003:.0018,M.ivory)
   for(const [a,t] of [[-.016,'-30'],[.011,'-12'],[.039,'0']] as const)
    b.text([a,y-.016,.00786],.011,.0034,t,stencil,'micro')
  }
  b.text([-.056,.072,.00788],.056,.0053,'CHANNEL',stencil,'micro')
  b.text([.012,.072,.00788],.046,.0053,'LEVEL',stencil,'micro')
  b.text([-.024,-.077,.00788],.113,.0045,'07 / UHF  -  KESTREL',stencil,'micro')
  for(const [y,r,a] of [[.044,.022,-.51],[-.03,.019,.24]])
   roundKey(b,[-.126,y,.00783],r,M.darkSteel,a)
  b.text([-.126,.008,.00789],.026,.0056,'MIC',stencil,'micro')
  roundKey(b,[.1,.042,.00794],.021,M.darkSteel,.71)
  b.text([.1,.012,.00788],.034,.005,'GAIN',stencil,'micro')
  b.text([.147,.027,.00788],.013,.0051,'TX',stencil,'micro')
  b.cylinder([.147,.041,.00774],[.147,.041,.0107],.0064,M.ferrule,32)
  b.disc([.147,.041,.0108],Z,.005,M.bright('#ff4728',.065,'pilot'),40)
  push(b,[.102,-.034,.00971],[.0818,.0684,.0041],.0058,.001,M.rubber)
  push(b,[.102,-.033,.01331],[.0754,.059,.00614],.0051,.0012,M.iron)
  push(b,[.102,-.033,.0197],[.073,.057,.0094],.0052,.0026,cherry,{sides:12})
  b.text([.102,-.0302,.02459],.058,.0169,'TALK',stencil,'wide')
  for(let k=-1;k<=1;k++)b.box([.102+.011*k,-.051,.02457],[.008,.0013,.00063],cherry,.00027)
 },d.pitch)
}


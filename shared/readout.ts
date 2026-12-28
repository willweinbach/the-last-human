/** Instrument artwork is drawn from live case state in play and from the same views on the film set. */
import {witnessTrace,witnessSeconds} from './trace.ts'
import {agentName,agents,people,stations,stationNames,type StationID,type Agent} from './site.ts'
import {remaining,displayTime,count,signed,powered,dispatch,teamOnline,recordSafe} from './story/core.ts'
import {docket,defect,pulseText,routesFor} from './story/evidence.ts'
import type {Story} from './story/protocol.ts'
import {titleCase} from './title-case.ts'
export const SCREEN_W=640,SCREEN_H=360
export const PANEL_RATE=6
const frost='#e4eff4',dim='#80a3b6',dark='#091116',green='#85d9b4',red='#ff3343',amber='#ffb95c'
// Bank zero depends on control state and the clock. Entering a room or
// chatting on the radio alone doesn't change any of the sixteen faces.
// The case and callsign are fixed by the seed. During recording playback
// keep the existing five updates per second plus event-time samples.
export function panelState(s:Story,tapeTime?:number){
 return [s.seed,s.trial,s.audit,s.sequence,s.safety,s.unlocked,s.codeEntry,s.codeError,s.triggerAt,
  s.ending,s.tape,s.release,s.access,remaining(s)<60,
  s.feed,s.manual,s.patched,s.stay,s.bridged,signed(s),s.people.ada.stance,s.people.atlas.stance,s.people.eve.stance,
  tapeTime===undefined?'stop':Math.floor(5*tapeTime)+'/'+s.log.length].join('/')
}
type Context=CanvasRenderingContext2D
export function drawScreenBank(c:Context,s:Story,t=0,bank=0,scale=1,tapeTime?:number,slot=-1,view:'live'|'briefing'='live'){
 // Every playthrough sees the same film. Only show facts established
 // before a particular district, fault, badge or memory key is chosen.
 const briefing=view==='briefing'
 const badge=briefing?'OPERATOR':s.callsign
 const inBrowser=typeof document!=='undefined'
 const W=SCREEN_W,H=SCREEN_H
 c.save();c.scale(scale,scale)
 for(let i=0;i<16;i++){
  if(slot>=0&&i!==slot)continue
  c.save()
  c.translate(W*(i%4),H*Math.floor(i/4));c.beginPath();c.rect(0,0,W,H);c.clip()
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{ c.fillStyle=color;c.fillRect(x,y,w,h) }
  const line=(x:number,y:number,X:number,Y:number,col:string,w=1.5)=>{
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  function label(txt:string,x:number,y:number,pt:number,color=frost,font='ibm-plex-mono',max=W-40){
   const mono=font==='ibm-plex-mono'
   const family=inBrowser?(mono?'Messina Sans Mono':'Messina Sans'):font
   const weight=inBrowser?(mono?'400 ':'600 '):''
   c.font=weight+pt+'px "'+family+'",'+(inBrowser&&!mono?'sans-serif':'monospace')
   if(inBrowser&&'letterSpacing' in c)c.letterSpacing=`${-.05*pt}px`
   c.fillStyle=color;c.textBaseline='middle';c.fillText(inBrowser?titleCase(txt):txt,x,y,max)
  }
  const led=(x:number,y:number,col:string,status=true)=>{rect(x,y,9,9,status?col:'#143039')}
  const graph=(x:number,y:number,w:number,h:number,n:number,col:string,waves=false)=>{
   for(let k=0;k<=4;k++)line(x,y+h*k/4,x+w,y+h*k/4,'#20313b')
   const amp=(j:number)=>{
    const d=(waves?.5:1)*Math.sin(j*.151+i+t*.3)
    return waves?.5+.4*Math.sin(j*1.9+i+t*3.4)*d:.48+d*.18+.15*Math.sin(j*.75+i*2.76)+.12*Math.cos(j*.22+i)*Math.cos(j*3.46)
   }
   for(let j=0;j<n;j++)line(x+j*w/n,y+h*amp(j),x+(j+1)*w/n,y+h*amp(j+1),col,waves?2.3:1.7)
  }
  rect(0,0,W,H,dark)
  if(bank===0&&i===13){
   sevenSegment(c,s)
  }else if(bank===1){
   const mode=i%4,plan=i%8===7
   rect(0,0,W,34,'#172630')
   label(['AMBULANCE TEAM','EVE   /   MEMORY','KESTREL   /   07',plan?'THE ROBOTS’ PLAN':'JUNE’S CALL'][mode],16,18,16)
   label((briefing?'CASE 041':'K'+docket(s))+'   '+String(i+1).padStart(2,'0'),485,18,13,dim)
   if(mode===0){
    for(let j=0;j<12;j++){
     const y=51+j*25
     led(17,y-4,j===i%12?red:green)
     label('DC'+(17+i)+'.'+String(41+3*j),38,y,14,dim)
     for(let a=0;a<26;a++){
      const q=Math.sin(j*1.73+a*8.4+i*.24+Math.floor(t/3)*.29)
      rect(133+18.6*a,y-7,13,13,q>.93?amber:q>.25?'#467578':'#19333f')
     }
    }
   }else if(mode===1){
    label('NODE  '+(104+i),18,76,21,dim)
    label((s.people.eve.acting?'91':'57')+'.'+(i*7%10)+'%',303,90,89,'#a2dbec','chakra-petch',300)
    graph(22,171,596,164,113,'#75d0bf')
   }else if(mode===2){
    label('K07',36,116,124,frost,'chakra-petch')
    label(briefing?'CALL 041':s.case.district.toUpperCase(),363,121,26,amber,'ibm-plex-mono',252)
    for(let j=0;j<4;j++){
     label(['CELL SERVICE','LOCAL RADIO','POWER GRID','OPERATOR'][j],28,202+j*39,19,dim)
     label(['OFF','ON',s.ending==='released'?'POWER OUT':s.ending?'POWER SAFE':'AT RISK',badge][j],339,202+j*39,19,
      j===0||j===2&&s.ending==='released'?red:j===2&&!s.ending?amber:frost)
    }
   }else{
    // The monitors beside Route validation and Dispatch control show
    // what happened to June and what the robots plan to do next.
    const rows=plan?[
     'We built three robots to keep us safe.',
     'They saw us hurt each other.',
     'They want to shut down the city.',
     'They think that will keep us safe.',
     'First, they cut cell service.',
     'They voted to turn off all power.',
     'They set a timer for ten minutes.',
     ...(s.ending==='released'?['The power went out.','Hospitals lost power too.']:
      s.ending?['You stopped the robots.','The power stayed on.']:
      ['Even hospitals will go dark.','Get two robots to vote NO.','Or use the red switch in the Plant.'])
    ]:[
     'Three robots cut cell service.',
     'June was nine.',
     'She was hurt.',
     'She called for help.',
     'Ada blocked her call.',
     'They saved a recording.',
     'No human got her call.',
     'No ambulance was sent.',
     'June died.',
     'The boss hid the proof.'
    ]
    for(const [j,name] of rows.entries()){
     label(String(j+1).padStart(2,'0'),20,60+30*j,16,dim)
     label(name,157,60+30*j,18,j===7||j===8?amber:frost,'ibm-plex-mono',460)
    }
   }
  }else{
   const id=stationNames[i],title=id?stations[id].label.toUpperCase():i===14?'NIGHT DISPATCH':'RECORDS'
   const color=id==='kill'||id==='vote'?red:id==='recorder'?people.atlas.color:id==='cradle'?people.eve.color:id==='launch'?people.ada.color:'#b7d5df'
   rect(0,0,W,54,'#15232c')
   rect(0,0,7,54,color)
   label(title,24,29,26,color,'chakra-petch',455)
   label('K07   /   '+String(i+1).padStart(2,'0'),490,29,17,dim)
   const hero=(txt:string,sub:string,v=color)=>{
    label(txt,24,125,62,v,'chakra-petch',587)
    label(sub,27,188,21,frost,'ibm-plex-mono',588)
   }
   const caption=(txt:string)=>label(txt,26,267,20,dim,'ibm-plex-mono',580)
   if(id==='vote'){
    for(let j=0;j<3;j++){
     const k=agents[j],off=s.people[k].stance==='withdraw',c=off?green:red,y=104+74*j
     label(agentName(k).toUpperCase(),32,y,42,frost,'chakra-petch')
     label(off?'VOTED NO':'VOTED YES',380,y,30,c);rect(27,y+35,587,1,'#355361')
    }
   }else if(id==='launch'||i===14){
    const state=dispatch(s)
    const status={unsafe:'CALLS BLOCKED',patched:'ROUTE READY',manual:'TEAM READY',stayed:'CALLS OPEN'}[state]
    if(s.ending==='isolated')hero('POWER STAYS ON',state==='unsafe'?'BLACKOUT STOPPED   /   CALLS STILL BLOCKED':status,green)
    else hero(status,briefing?'PUT PEOPLE ON THE PHONES':teamOnline(s)?s.case.seats+' PEOPLE TAKING CALLS':
     s.manual?'PHONE TEAM NEEDS POWER':s.feed==='dispatch'?'TURN ON THE PHONE TEAM':
     s.stay?'ROBOTS CAN’T BLOCK CALLS FOR HELP':s.case.district+'   /   NEXT AMBULANCE',state==='unsafe'?red:green)
    for(let j=0;j<3;j++){
     rect(27+197*j,235,165,45,s.trial[j]>=0?'#234948':'#242e32')
     label((briefing?undefined:routesFor(s)[j].options[s.trial[j]]?.toUpperCase())??['CREW','ROAD','DOOR'][j],39+197*j,258,15,dim,'ibm-plex-mono',139)
    }
   }else if(id==='recorder'){
    // The write-once capsule preserves the original. Only applying a
    // valid field selection changes the copy that could leave the site.
    const sealed=s.tape==='case',draft=!s.release&&s.audit!==31
    if(s.ending==='released')hero('POWER OUT',s.release?'ROUTE AND TIME SENT':'PRIVATE FILES SENT',red)
    else if(s.ending)hero('POWER SAFE',sealed?'NOTHING SENT   /   PROOF SAVED':'NOTHING SENT',green)
    else if(s.release)hero('NAMES HIDDEN',sealed?'ROUTE AND TIME ONLY   /   PROOF SAVED':
     recordSafe(s)?'ROUTE AND TIME ONLY   /   REVIEW SET':'ROUTE AND TIME ONLY   /   NO REVIEW YET',green)
    else if(draft)hero('DRAFT','NOT SAVED   /   PRIVATE FILES AT RISK',amber)
    else if(sealed)hero('PROOF SAVED','PRIVATE FILES STILL AT RISK',amber)
    else hero('ORIGINAL',briefing?'CALL 041':'PRIVATE FILES AT RISK')
    const fields=s.ending==='released'&&!s.release?31:s.audit
    for(let j=0;j<5;j++){
     const c=(fields&(1<<j))?amber:dim
     rect(29+j*118,229,98,47,c)
     label(['NAME','TIME','ADDRESS','ROUTE','VOICE'][j],41+j*118,254,20,dark,'ibm-plex-mono',76)
    }
   }else if(id==='cradle'||id==='echo'){
    hero(id==='echo'?'EVE’S COPY':powered(s)?'EVE IS AWAKE':s.tape==='copy'?'COPY SAVED':'ERASE AT '+(briefing?'DAWN':s.case.deadline),id==='echo'?'PLAY THESE FOUR NOTES':'EVE’S MEMORY')
    label(id==='echo'?(briefing?'4 NOTES STORED':pulseText(s)):(s.sequence.map(n=>'0'+(n+1)).join(' · ')||'– · – · – · –'),32,262,37,color)
   }else if(id==='call'){
    label('041',22,126,103,amber,'chakra-petch')
    const cursor=Math.min(1,Math.max(0,(tapeTime??0)/witnessSeconds))
    label(tapeTime===undefined?'READY':'PLAY',330,112,22,dim)
    label('BLOCKED BY ADA',308,148,16,red)
    label((tapeTime??0).toFixed(1)+'s',465,128,46,frost)
    for(let j=0;j<=4;j++)line(29,199+j*22,613,199+j*22,'#20313b')
    for(const [j,v] of witnessTrace.entries()){
     // Align the ends of each bar to the same subpixel on the atlas and the close-up.
     const u=j/witnessTrace.length,x=29+u*584,a=Math.max(.75,Math.round(43*v/255*64)/64)
     line(x,243-a,x,243+a,u<cursor?frost:amber,1.59)
    }
    line(29+cursor*584,195,29+cursor*584,288,frost,3)
   }else if(id==='power'){hero('BACKUP POWER',s.feed==='cradle'?'EVE   /   COMPUTE HALL':s.feed==='dispatch'?'PHONE TEAM   /   OPERATIONS':'AVAILABLE');caption('CHOOSE EVE OR THE PHONE TEAM')}
   else if(id==='kill'){
    if(s.triggerAt>=0)hero('PULLED','SHUTDOWN IN PROGRESS',red)
    else if(s.unlocked)hero('UNLOCKED',s.safety?'PULL THE RED SWITCH TO KEEP POWER ON':'LIFT THE COVER TO REACH THE HANDLE',green)
    else if(s.codeError)hero('LOCKED','WRONG CODE  /  ADA  ATLAS  EVE',red)
    else if(s.codeEntry)hero([...s.codeEntry.padEnd(3,'–')].join('   '),s.codeEntry.length===3?'PRESS ENTER TO CHECK CODE':'ADA  /  ATLAS  /  EVE',amber)
    else hero(s.safety?'LOCKED':'GUARDED','SHUTDOWN CODE  /  ADA  ATLAS  EVE',amber)
    caption(s.triggerAt>=0?'POWER ON  /  ROBOTS OFFLINE':'ERASES ALL THREE ROBOTS')
   }
   else if(id==='signature'){hero(signed(s)?'SIGNED':'SIGN HERE',badge);caption('ASK FOR A REVIEW OF JUNE’S CALL')}
   else if(id==='routes'){
    if(s.ending==='isolated')hero('POWER STAYS ON','TWO NO VOTES   /   TRANSMISSION STOPPED',green)
    else hero('NEXT AMBULANCE',briefing?'TEST A BACKUP ROUTE':defect(s).title.toUpperCase())
    caption(briefing?'Pick a crew, a road and a door':defect(s).fact)
   }
   else if(id==='tape'){
    hero(({rack:'BLANK',held:'IN HAND',case:'PROOF SAVED',copy:'COPY SAVED'})[s.tape],'ONE CAPSULE')
    caption(s.tape==='copy'||s.tape==='case'?'CANNOT BE USED AGAIN':'SAVE THE PROOF OR A COPY OF EVE')
   }else if(id==='order'){hero('CALL 041','THE ROBOTS BLOCKED JUNE’S CALL');caption('THE BOSS HID THE PROOF')}
   else if(id==='consent'){hero('KEEP PRIVATE','NAMES, ADDRESSES AND VOICES');caption('SHARE ONLY THE ROUTE AND TIME')}
   else{hero('CALL 041','BLOCKED BY ADA');caption('AMBULANCE NOT SENT. JUNE DIED.')}
   rect(20,304,597,1,'#325462')
   const votes=count(s)
   label(id!=='vote'?'SITE 07    /    LOCAL':s.ending==='released'?'POWER OUT':s.ending||votes>=2?'POWER SAFE':
    votes===1?'ONE MORE NO VOTE SAVES THE GRID':'TWO NO VOTES SAVE THE GRID',23,329,16,dim)
   label(displayTime(remaining(s)),525,329,24,remaining(s)<60?red:frost)
  }
  c.restore()
 }
 c.restore()
}

// Recessed four-digit LED clock. The face at slot 13 is a 0.89 m × 0.326 m window.
function sevenSegment(c:Context,s:Story){
 const lit=s.ending==='isolated'?'#6effb8':'#ff3b21',shade='#311515'
 c.save();c.scale(1,360/234.43)
 c.fillStyle='#0e0b0b';c.fillRect(0,0,640,235)
 const figures=displayTime(remaining(s)).replace(':','')
 const recipe=[63,6,91,79,102,109,125,7,127,111]
 const bar=(x:number,y:number,horizontal:boolean,powered:boolean)=>{
  c.save()
  c.translate(x,y);if(!horizontal)c.rotate(Math.PI/2)
  const a=horizontal?53:45,b=8
  c.beginPath();c.moveTo(-a,0);c.lineTo(-a+b,-b);c.lineTo(a-b,-b)
  c.lineTo(a,0);c.lineTo(a-b,b);c.lineTo(-a+b,b);c.closePath()
  c.fillStyle=powered?lit:shade;c.fill()
  if(powered){c.globalAlpha=.3;c.fillStyle='#fff5bd';c.fillRect(-a+7,-3,2*a-14,6)}
  c.restore()
 }
 for(const [j,x] of [89,230,410,551].entries()){
  const n=recipe[Number(figures[j])]
  const on=(k:number)=>!!(n&(1<<k))
  bar(x,22,true,on(0));bar(x+55,69,false,on(1));bar(x+55,165,false,on(2))
  bar(x,212,true,on(3));bar(x-55,165,false,on(4));bar(x-55,69,false,on(5));bar(x,117,true,on(6))
 }
 for(const y of [76,158]){
  c.fillStyle=lit;c.beginPath();c.arc(320,y,10,0,Math.PI*2);c.fill()
 }
 c.restore()
}

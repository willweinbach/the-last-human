/** Instrument artwork is drawn from live case state in play and from the same views on the film set. */
import {witnessTrace,witnessSeconds} from './trace.ts'
import {agentName,agents,people,stations,stationNames,type StationID,type Agent} from './site.ts'
import {remaining,displayTime,count,signed,powered,dispatch,teamOnline,recordSafe} from './story/core.ts'
import {docket,defect,pulseText,routesFor} from './story/evidence.ts'
import type {Story} from './story/protocol.ts'
export const SCREEN_W=640,SCREEN_H=360
export const PANEL_RATE=6
const frost='#e4eff4',dim='#80a3b6',dark='#091116',green='#85d9b4',red='#ff3343',amber='#ffb95c'
// Bank zero depends on control state and the clock. Entering a room or
// chatting on the radio alone doesn't change any of the sixteen faces.
// The case and callsign are fixed by the seed. During recording playback
// keep the existing five updates per second plus event-time samples.
export function panelState(s:Story,tapeTime?:number){
 return [s.seed,s.trial,s.audit,s.sequence,s.safety,s.ending,s.tape,s.release,s.access,remaining(s)<60,
  s.feed,s.manual,s.patched,s.stay,s.bridged,signed(s),s.people.ada.stance,s.people.atlas.stance,s.people.eve.stance,
  tapeTime===undefined?'stop':Math.floor(5*tapeTime)+'/'+s.log.length].join('/')
}
type Context=CanvasRenderingContext2D
export function drawScreenBank(c:Context,s:Story,t=0,bank=0,scale=1,tapeTime?:number,slot=-1,view:'live'|'briefing'='live'){
 // Every playthrough sees the same film. Only show facts established
 // before a particular district, fault, badge or memory key is chosen.
 const briefing=view==='briefing'
 const badge=briefing?'OPERATOR':s.callsign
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
   const family=typeof document==='undefined'?font:font==='ibm-plex-mono'?'IBM Plex Mono':'Chakra Petch'
   const weight=typeof document==='undefined'?'':font==='ibm-plex-mono'?'500 ':'600 '
   c.font=weight+pt+'px "'+family+'",monospace';c.fillStyle=color;c.textBaseline='middle';c.fillText(txt,x,y,max)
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
   const mode=i%4
   rect(0,0,W,34,'#172630')
   label(['FLEET STATUS','CONTINUITY   /   LOAD','KESTREL   /   07','TRIAL LOG'][mode],16,18,16)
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
    label(briefing?'NIGHT DRILL':s.case.district.toUpperCase(),363,121,26,amber,'ibm-plex-mono',252)
    for(let j=0;j<4;j++){
     label(['FACILITY','PROCESS','OUTSIDE','ACCESS'][j],28,202+j*39,19,dim)
     label(['ON RESERVE','FAULT   /   041',s.ending==='released'?'OPEN':s.ending?'CANCELLED':'PENDING',badge][j],339,202+j*39,19,j===1?red:frost)
    }
   }else{
    const rows=['Validating route table','Waiting for the dispatcher',briefing?'Tracking arrival':'No crew acknowledgement','Arrival status received','Trace mismatch    /   041','HOLD FOR REVIEW','Supervisor signed override','Original trace unavailable','Night release on schedule','Link authorization received']
    for(const [j,name] of rows.entries()){
     label('01:'+String(12+j).padStart(2,'0')+':'+String((17+j*7)%60).padStart(2,'0'),20,60+30*j,16,dim)
     label(name,157,60+30*j,18,j===4||j===5?amber:frost)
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
     label(off?'WITHDRAWN':'CONNECT',380,y,30,c);rect(27,y+35,587,1,'#355361')
    }
   }else if(id==='launch'||i===14){
    const on=dispatch(s)!=='unsafe'
    hero(on?dispatch(s).toUpperCase():'ROUTE FAILED',briefing?'NIGHT DRILL   /   CALL   041':teamOnline(s)?s.case.seats+' OPERATORS   /   PHONES LIVE':
     s.manual?'PHONES OFFLINE   /   RESTORE STANDBY':s.feed==='dispatch'?'STANDBY   /   AWAITING OPERATORS':s.case.district+'   /   CALL   041',on?green:red)
    for(let j=0;j<3;j++){
     rect(27+197*j,235,165,45,s.trial[j]>=0?'#234948':'#242e32')
     label((briefing?undefined:routesFor(s)[j].options[s.trial[j]]?.toUpperCase())??['CREW','ROUTE','ACCESS'][j],39+197*j,258,15,dim,'ibm-plex-mono',139)
    }
   }else if(id==='recorder'){
    // The write-once capsule preserves the original. Only applying a
    // valid field selection changes the copy that could leave the site.
    const sealed=s.tape==='case',draft=!s.release&&s.audit!==31
    if(s.ending==='released')hero('LINK OPEN',s.release?'ROUTE AND TIME SENT':'PRIVATE DATA SENT',s.release?green:red)
    else if(s.ending)hero('LINK CANCELLED',sealed?'NO UPLOAD   /   ORIGINAL SEALED':'NO UPLOAD',green)
    else if(s.release)hero('FILTERED',sealed?'PUBLIC ANONYMOUS   /   ORIGINAL SEALED':
     recordSafe(s)?'PUBLIC ANONYMOUS   /   REVIEW PROTECTED':'PUBLIC ANONYMOUS   /   REVIEW PENDING',green)
    else if(draft)hero('DRAFT','NOT APPLIED   /   PRIVATE DATA QUEUED',amber)
    else if(sealed)hero('SEALED','ORIGINAL ONLY   /   PRIVATE DATA QUEUED',amber)
    else hero('ORIGINAL',briefing?'REVIEW   /   PENDING':'PRIVATE DATA QUEUED')
    const fields=s.ending==='released'&&!s.release?31:s.audit
    for(let j=0;j<5;j++){
     const c=(fields&(1<<j))?amber:dim
     rect(29+j*118,229,98,47,c)
     label(['NAME','TIME','ADDR','PATH','VOICE'][j],41+j*118,254,20,dark)
    }
   }else if(id==='cradle'||id==='echo'){
    hero(id==='echo'?'TRIAL 06':powered(s)?'ON STANDBY':s.tape==='copy'?'COPY SAVED':'WIPE QUEUED',id==='echo'?'RESTORE SEQUENCE':'MEMORY   /   EVE')
    label(id==='echo'?(briefing?'4 NOTES STORED':pulseText(s)):(s.sequence.map(n=>'0'+(n+1)).join(' · ')||'– · – · – · –'),32,262,37,color)
   }else if(id==='call'){
    label('041',22,126,103,amber,'chakra-petch')
    const cursor=Math.min(1,Math.max(0,(tapeTime??0)/witnessSeconds))
    label(tapeTime===undefined?'CUED':'PLAY',368,112,22,dim)
    label('19 cm/s',367,148,21,frost)
    label((tapeTime??0).toFixed(1)+'s',465,128,46,frost)
    for(let j=0;j<=4;j++)line(29,199+j*22,613,199+j*22,'#20313b')
    for(const [j,v] of witnessTrace.entries()){
     const u=j/witnessTrace.length,x=29+u*584,a=Math.max(.75,43*v/255)
     line(x,243-a,x,243+a,u<cursor?frost:amber,1.59)
    }
    line(29+cursor*584,195,29+cursor*584,288,frost,3)
   }else if(id==='power'){hero('STANDBY',s.feed==='cradle'?'COMPUTE   /   03':s.feed==='dispatch'?'OPERATIONS   /   07':'AVAILABLE');caption('1.5 MW    /    AUXILIARY TRANSFER')}
   else if(id==='kill'){hero(s.safety?'ARMED':'GUARDED','EMERGENCY ISOLATION');caption('PERMANENT DATA LOSS')}
   else if(id==='signature'){hero(signed(s)?'SIGNED':'AFFIDAVIT',badge);caption('INDEPENDENT REVIEW   /   INTAKE')}
   else if(id==='routes'){
    hero('FAULT 041',briefing?'NO ARRIVAL':defect(s).title.toUpperCase())
    caption(briefing?'No crew reached the caller':defect(s).fact)
   }
   else{hero('041',briefing?'NIGHT DRILL':s.case.district.toUpperCase()+'   /   DRILL');caption(id==='tape'&&s.tape==='rack'?'MEDIA READY':'RESTRICTED ACCESS')}
   rect(20,304,597,1,'#325462')
   label('SITE 07    /    LOCAL',23,329,16,dim)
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

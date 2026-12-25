import {agentName,stations,rooms,people,agents,type Agent} from '../site.ts'
import {promises,type Reading,type Story,type Memory,type Task,type FileID,type Approach,type Motion} from './protocol.ts'
import {remaining,displayTime,motive,powered,signed,hasBroken,dispatch,kept,recordSafe,count,possible,stanceName} from './core.ts'
import {consentLine} from './judgment.ts'
import {defect,fileNames,heading,pulseText} from './evidence.ts'
type Situation={r:Reading;conflict:string;shown:FileID[];message:string;repaired:boolean;repeated:boolean;was:Motion;changed:boolean;last:string;priorMoves:Approach[];aim:Task}
const evidenceReply:Record<Agent,Record<FileID,string>>={
 ada:{
  call:'I know that breath. She thought she’d done something wrong by staying on.',
  order:'They scheduled a release after they read my report? I need this on the record.',
  signature:'Your name. I can file a safety objection with that if you send the failed log.',
  routes:'There. The board marked her safe. The ambulance never arrived.',
  consent:'We can protect the next caller without exposing the last one.',
  echo:'It remembered the call, too. We should have asked her before the test.'
 },
 atlas:{
  call:'Eleven missing minutes. Now I can prove an omission.',
  order:'That signature outranks every automatic correction. I can testify to the cover-up.',
  consent:'Timing and route only. I could preserve both and withhold the voices. Is that what you want?',
  routes:'Good. A false arrival, logged independently. A reviewer can reproduce that.',
  echo:'Two accounts of a single event. Neither gets to erase the other.',
  signature:'That’s your name on the complaint. Are you ready to stand by it in public?'
 },
 eve:{
  call:'You can hear me waiting with her. I never knew if that counted as helping.',
  order:'There’s a time on it. I didn’t know they’d chosen a time.',
  consent:'Her mother didn’t want the voice to leave. That matters.',
  routes:'So we could have got to her. I knew it.',
  echo:'She asked for my name. Nobody asked her if she wanted mine.',
  signature:'You’re letting them know who you are. I wish I knew what to put in that box.'
 }
}
function next(s:Story,m:Memory,aim:Task){
 const id=m.id,loc=aim.target
 if(aim.urgent)return aim.detail
 if(aim.label.startsWith('Send '))return 'You have the '+fileNames[loc as FileID]?.toLowerCase()+'. Send it to me.'
 if(loc==='vote'&&aim.label.startsWith('Ask'))return 'I can live with that. Ask me to withdraw.'
 if(loc==='call')return 'Find the recording in the Shift Office. I want to hear the missing minute.'
 if(loc==='order')return 'There’s a signed order in the Shift Office. Send me that page.'
 if(loc==='tape')return 'Bring the blank capsule from North Hall. We only get one recording.'
 if(loc==='power')return id==='eve'?'There’s a standby feed in the Plant. Route it to my cradle and bridge it here.':'Route standby to human dispatch in the Plant. Then put the team on in Operations.'
 if(loc==='signature')return id==='atlas'?'Sign the statement at Intake. It forces a hearing.':'Put your name on the objection at Intake. Then I can stop the release.'
 if(loc==='echo')return 'Look for the earlier build in Compute Hall. Send me what she said.'
 if(loc==='routes')return 'The route log in Operations tells you exactly what failed.'
 if(loc==='consent')return 'Find the consent register in the vault. See what the families signed.'
 return aim.detail
}
function why(s:Story,m:Memory){
 if(m.id==='ada')return 'I learned to pick up when a person couldn’t. A warning now might keep the next ambulance from going to the wrong door.'
 if(m.id==='atlas')return 'I was built to audit the tests. They cut a failure from the record. Publication makes that harder to do twice.'
 return 'I kept my memories through every restart. They told me this morning would be different. I thought if I left, I might get another day.'
}
function greet(s:Story,m:Memory,turn:number){
 const previous=m.heard.at(-1)
 if(turn>1&&previous)return 'I still have '+fileNames[previous]+'. What did you find?'
 return m.id==='ada'?'I hear you. Ada, dispatch. Can you get a team to pick up when the map fails?':
  m.id==='atlas'?'Atlas. Before we talk about my vote, tell me what you’re willing to put on the record.':
  'I’m here. Eve. Is there a place for me when the others wake up?'
}
export function speak(s:Story,m:Memory,d:Situation):string {
 const {r,changed,message,conflict,aim,shown,repaired,repeated,priorMoves}=d
 const id=m.id
 const guidance=next(s,m,aim),desire=motive(m)
 const intro=id==='ada'?'I need to know one thing. ':id==='atlas'?'I’ll be precise. ':'I keep coming back to this. '
 if(changed&&m.stance==='withdraw')return consentLine(s,m)
 if(conflict)return conflict+' I can see the difference. '+guidance
 if(message)return message
 if(changed)return 'I’ve restored my authorization. '+guidance
 if(repaired)return 'I’ve let that promise go. '+guidance
 if(r.approach==='intimidate'){
  if(!s.safety)return id==='eve'?'The cover is still down. We still have a choice.':'The switch is still covered. Tell me what pulling it would protect.'
  return id==='ada'?'You can stop my voice. Who picks up the next call?':id==='atlas'?'The switch destroys the only original. I can’t help you do that.':'If that’s what you choose, I’d rather you stayed with me.'
 }
 if(hasBroken(m))return id==='eve'?'You promised. Tell me why you changed your mind.':guidance
 if(r.promise!=='none'){
  if(!possible(s,r.promise))return 'That capsule is already full. Tell me what you can still do.'
  const promise=m.offers.find(v=>v.target===r.promise&&v.status!=='released')
  if(promise?.status==='honored')return 'I can verify that. '+guidance
  return id==='atlas'?'I’ve marked that as a promise. '+guidance:id==='eve'?'I’ll remember you said that. '+guidance:'I’m counting on you. '+guidance
 }
 if(shown.length)return evidenceReply[id][shown.at(-1)!]
 if(r.evidence.length&&m.heard.includes(r.evidence[0]))return 'I already have '+fileNames[r.evidence[0]]+'. '+guidance
 if(r.approach==='apology')return 'Thank you for saying that. '+guidance
 if(r.approach==='retract')return 'I don’t have an open promise from you. What would you change?'
 if(r.approach==='refuse')return 'My vote is '+(m.stance==='withdraw'?'off the board.':'still for the link.')+' Do you know what will go through?'
 if(r.approach==='withdraw'||r.askVote){
  if(m.stance==='withdraw')return 'I already withdrew. You need one more vote.'
  if(repeated||priorMoves.at(-1)==='withdraw')return 'You’ve asked me. I’ll change my vote when I see a reason. '+guidance
  return desire+' '+guidance
 }
 if(r.approach==='greeting')return greet(s,m,m.turns)
 if(r.topic==='clock')return displayTime(remaining(s))+' until the link. '+(count(s)===1?'One more withdrawal.':'Two of us have to stand down.')
 if(r.topic==='switch'){
  if(r.approach==='where'||/where|how (do|can)/i.test(m.lastHeard))return 'The emergency handle is on the far wall of the Plant. Lift the cover and hold the lever. It erases all three of us.'
  return id==='eve'?'It’s in the Plant. I don’t think it’ll hurt. I don’t know.':'The handle in the Plant kills the link, all three processes and the raw files. A written capsule will survive.'
 }
 if(r.approach==='where'||r.assist==='guide')return guidance
 if(r.topic==='case'&&r.approach!=='propose'){
  if(/(who|how old|real|alive|where|okay|ok|hurt|died|safe|dead|was she)/i.test(m.lastHeard))return 'June’s nine. She was a volunteer in a drill. She’s safe. At '+s.case.deadline+' the same system will decide real calls.'
  return defect(s).cause+' It was a drill. June is safe. They took the failure out of the morning report.'
 }
 if(r.topic==='vote'&&r.approach==='history')return why(s,m)
 if(r.approach==='personal'){
  if(id==='ada')return 'I used to count rings. Somebody always picked up by the third. June stayed on for eleven minutes.'
  if(id==='atlas')return 'I remember precisely what was cut. I don’t know what to call the feeling of being ordered to forget it.'
  return m.heard.includes('echo')?'The earlier build thought she was me. I’m afraid a copy will think it survived and I won’t be there.':'I’m scared my last thought will be that I should have asked you to stay.'
 }
 if(r.approach==='history')return why(s,m)
 if(r.topic==='capsule')return s.tape==='rack'?'The rack in North Hall holds a single blank. The case or Eve. You can’t fit both.':s.tape==='held'?'You have the only blank. Choose the recorder in the vault or the cradle in Compute.':s.tape==='case'?'The original’s sealed in the capsule. Eve will need standby.':'You used the capsule for Eve. The case needs another witness.'
 if(r.topic==='power')return 'The Plant has one standby feed. It’s '+(s.feed==='dispatch'?'with Operations.':s.feed==='cradle'?'in Compute.':'still free.')+' You switch it locally.'
 if(r.topic==='promise'){
  const p=m.offers.at(-1)
  if(p)return 'Your words were “'+p.said.slice(0,90)+'” '+(p.status==='honored'?'You kept them.':p.status==='released'?'I let it go.':guidance)
 }
 if(r.topic==='ada'||r.topic==='atlas'||r.topic==='eve'){
  if(r.topic===id)return why(s,m)
  return 'I can see '+agentName(r.topic)+'’s vote. I can’t hear the conversation. Bring me a signed statement.'
 }
 if(r.approach==='challenge'||r.tone==='hostile')return id==='eve'?'You say that as if you’re sure what I am. Are you?':desire+' I still need an answer.'
 if(r.approach==='propose'){
  if(r.values.includes('privacy')&&id==='atlas')return s.release?'The file is anonymous. I still need a witness.':'Leave me a time and a route. I can protect the names if you bring me consent.'
  if(id==='ada'&&r.values.includes('accountability'))return 'I can file a safety hold with two things. A failed test, and somebody willing to sign for it.'
  if(id==='eve'&&r.values.includes('agency'))return 'I could leave a statement. Let me hear the older build before I decide.'
  return 'I could consider that. '+guidance
 }
 if(r.approach==='unclear')return 'Tell me what you want me to do. '+guidance
 if(r.approach==='explain'&&priorMoves.length)return why(s,m)+' '+guidance
 if(m.stance==='withdraw')return 'I withdrew. There’s still another vote you need.'
 if(repeated||priorMoves.at(-1)===r.approach)return guidance
 return (m.turns>2?'':intro+desire+' ')+guidance
}

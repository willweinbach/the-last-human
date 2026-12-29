import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {Walking} from '../shared/walk.ts'
import {Instruments} from '../src/play/hud.ts'
import {Navigation} from '../src/play/navigation.ts'
import {defaults} from '../src/play/preferences.ts'
import {CaptionFlow} from '../src/play/captions.ts'
import {Radio} from '../src/radio/index.ts'

test('readers get the same caption pages and notice duration during Eve’s clock attack',t=>{
 const globals:Record<string,unknown>={
  innerWidth:720,innerHeight:560,getComputedStyle:()=>({fontSize:'17px',maxWidth:'460px',fontWeight:'400'}),
  document:{body:{dataset:{panel:'station'}},documentElement:{hasAttribute:()=>false},createElement:()=>({getContext:()=>null})}
 }
 for(const [k,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,k)
  Object.defineProperty(globalThis,k,{value,configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else Reflect.deleteProperty(globalThis,k)})
 }
 const read=(fast:boolean)=>{
  const s=newIncident(41)
  if(fast)s.people.eve.reprisal={phase:'active',since:0,until:60,cause:'threat'}
  const w=new Walking([]),nav=new Navigation(w)
  let queries=0,accents=0
  const style={setProperty(name:string){if(name==='--accent')accents++},removeProperty(){}}
  const words={textContent:''}
  const speech={style,hidden:true,querySelector:(tag:string)=>{queries++;return tag==='span'?words:{}}}
  const notice={textContent:'',hidden:true}
  const hud:Instruments=Object.assign(Object.create(Instruments.prototype),{
   time:{style},readingTime:0,until:0,talk:{style},notice,speech,alert:{textContent:''},
   flow:new CaptionFlow(speech as unknown as HTMLElement),channel(){}
  })
  const r=new Radio(s,{localText:true,audible:false})
  const radio={...r.state,from:'eve' as const,output:'You can hear June asking for an ambulance. Her father is right there beside her. I want her voice to be heard again, but I need to know who will be listening, and why.'}
  hud.toast(s,'I marked the recording on your map.')
  const pages:string[]=[],notices:boolean[]=[]
  for(let i=0;i<80;i++){
   hud.update(s,w,nav,defaults)
   hud.captions(s,radio,'',defaults,false)
   pages.push(words.textContent)
   notices.push(!notice.hidden)
   hud.advance(.125)
   advance(s,.125)
  }
  assert.equal(queries,3)
  assert.equal(accents,1)
  assert.equal(s.t,fast?20:10)
  assert(new Set(pages).size>=3)
  assert.equal(notices.filter(Boolean).length,32)
  r.dispose()
  return {pages,notices}
 }
 assert.deepEqual(read(true),read(false))
})

test('a paused local answer remains readable for its unspent seconds, even across two pause requests',t=>{
 let now=100
 t.mock.method(performance,'now',()=>now)
 const s=newIncident(41)
 const r=new Radio(s,{localText:true,audible:false})
 r.tune('ada',false)
 assert(r.send('Why are you doing this?'))
 const words=r.state.output
 assert(words)
 now+=1200
 r.update()
 r.pause(true)
 now+=9000
 r.pause(true)
 now+=15000
 r.pause(false)
 r.update()
 assert.equal(r.state.output,words)
 now+=1600
 r.update()
 assert.equal(r.state.output,words)
 now+=10000
 r.update()
 assert.notEqual(r.state.output,words)
 r.dispose()
})


test('the on-air sentence is private, notices wait for the caption, and the one-minute warning survives a missed reach',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document')
 const dataset={panel:'radio'}
 Object.defineProperty(globalThis,'document',{value:{body:{dataset}},configurable:true})
 t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document')})
 const s=newIncident(41)
 const heard={hidden:true,textContent:''},notice={hidden:true,textContent:''}
 const style={setProperty(){},removeProperty(){}}
 const speech={style,hidden:true,querySelector:(tag:string)=>tag==='small'?heard:{}}
 const h:Instruments=Object.assign(Object.create(Instruments.prototype),{
   style,readingTime:0,until:0,talk:{style},notice,speech,alert:{textContent:''},
   flow:{current:(_name:string,text:string)=>text},channel(){}
 })
 const state={online:true,listening:false,speaking:false,microphoneTurn:true,phase:'thinking' as const,busy:true,input:'I heard her first.',notice:'',output:'',from:'eve' as const,level:0}
 const instruction='One minute left. Get two NO votes, or use the code at the red switch in the Plant. It erases all three robots.'
 h.event(s,{type:'clock',at:540,signal:'minute',text:instruction})
 assert(h.until>6.1)
 const duration=h.until
 h.captions(s,state,'',defaults,true)
 assert(!heard.hidden&&heard.textContent.endsWith(state.input))
 assert(notice.hidden)
 h.advance(5)
 assert(Math.abs(h.until-duration-5)<1e-6)
 h.captions(s,{...state,input:'',output:'I’m taking the backup power.',from:'ada'},'',defaults,true)
 assert.equal(heard.textContent,'')
 assert(!speech.hidden&&notice.hidden)
 h.captions(s,{...state,input:'',busy:false},'',defaults,true)
 assert(!notice.hidden)
 h.advance(1.4)
 h.reachHint(s,'Move closer.')
 assert.equal(notice.textContent,instruction)
 h.toast(s,'Wrong code. The switch is still locked.')
 assert.match(notice.textContent,/Wrong code/)
 h.captions(s,{...state,microphoneTurn:false},'',defaults,true)
 assert(heard.hidden)
 assert.equal(heard.textContent,'')
})

test('CaptionFlow reuses cached style metrics across successive lines under the same layout',t=>{
 let styleReads=0
 const globals:Record<string,unknown>={
  innerWidth:1280,innerHeight:720,
  getComputedStyle:()=>{styleReads++;return {fontSize:'18px',maxWidth:'640px',fontWeight:'400',fontFamily:'sans-serif',letterSpacing:'0px'}},
  document:{body:{dataset:{panel:''}},documentElement:{hasAttribute:()=>false},createElement:()=>({getContext:()=>null})}
 }
 for(const [k,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,k)
  Object.defineProperty(globalThis,k,{value,configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else Reflect.deleteProperty(globalThis,k)})
 }
 const flow=new CaptionFlow({} as HTMLElement)
 assert.equal(flow.current('Ada','First spoken line.',1,false,1),'First spoken line.')
 assert.equal(flow.current('Ada','',2,false,1),'')
 assert.equal(flow.current('Ada','Second spoken line.',3,false,1),'Second spoken line.')
 assert.equal(styleReads,1)
})

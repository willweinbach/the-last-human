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
  const style={setProperty(){},removeProperty(){}}
  const words={textContent:''}
  const speech={style,hidden:true,querySelector:(tag:string)=>tag==='span'?words:{}}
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


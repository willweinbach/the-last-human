import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {parseSync} from 'rolldown/utils'
import {agents} from '../shared/site.ts'
import {newIncident,tune,radioBeat} from '../shared/story/core.ts'
import {initialLine,remember,exchange} from '../shared/story/conversation.ts'
import {advance} from '../shared/story/clock.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {contactQuestion} from '../shared/story/followup.ts'
import {clarify} from '../shared/story/listening.ts'

const stock=/^(?:I don’t follow\.|I made a choice for a whole city|I used to measure how fast|I’m listening\. I want to know|I’ve seen how easy it is|I don’t know how that gets|I’m trying to understand\.|I thought you’d reach for the switch|I can remember every word|I heard what you said\. I’m still weighing|I can’t take back what I did|I have your side of it\.|You stayed on the line\.|I’m holding on to what you told me|I wish we had longer\.|Say that another way\.|I lost you\.|I didn’t catch that\.|I missed part of that\.|I heard you, but I’m lost\.|I’m missing something\.|I can’t place that\.|I lost the thread\.|I want to get this right\.|Did you mean .+ or .+\?|I’m still here\. We’ve been through)/
const step=(s,n)=>{for(let i=0;i<4*n&&!s.ending;i++)advance(s,.25)}
const phrases=['Yes.','No.','I don’t know.','Why?','I’m not sure.','idk','hmm','you tell me','how should I know','that’s a hard question','I’d rather not say']

test('first conversations take ordinary questions on the clock across every channel',t=>{
 const sets=JSON.parse(readFileSync(new URL('./natural-speech.json',import.meta.url),'utf8'))
 const skipped=new Set(['joke','subject','foreign','nonsense','silence','one-word','typo'])
 let plain=0,total=0,fallbacks=0
 for(const {channel:id,seed,lines} of sets){
  const s=newIncident(seed),m=s.people[id],used=new Set()
  step(s,4)
  tune(s,id)
  if(!m.history.length)radioBeat(s,id,initialLine(s,id),undefined,'contact')
  for(const [category,words] of lines){
   step(s,14)
   total++
   const out=words.trim()?playTurn(s,id,words,'text',undefined,s.inventory.slice()).response:''
   if(stock.test(out)){
    assert(!used.has(out),id+' repeated '+out)
    used.add(out)
   }
   if(!skipped.has(category)){
    plain++
    if(stock.test(out)||!out)fallbacks++
   }
  }
 }
 assert.equal(total,269)
 assert.equal(plain,183)
 assert(fallbacks/plain<.15)
 t.diagnostic([fallbacks,'clarifications for',plain,'everyday lines'].join(' '))
})

test('each robot can clarify both options in a single word without recycling the prompt',()=>{
 for(const [id,answers] of [['ada',['June','hospital']],['atlas',['June','boss']],['eve',['June','you']]]){
  const s=newIncident(172),m=s.people[id],used=new Set()
  for(let i=0;i<12;i++){
   const q=clarify(m)
   assert(!used.has(q),q)
   used.add(q)
   remember(s,id,q,'wire')
   for(const line of i===0?answers:['first','second']){
    const copy=structuredClone(s)
    const reply=exchange(copy,id,line).response
    assert(!stock.test(reply),q+' → '+line+' → '+reply)
    assert.equal(copy.people[id].digit,undefined)
    assert(!copy.people[id].petition)
   }
  }
 }
})

test('all nine opening lines understand short replies without silently voting',()=>{
 const seen=new Set()
 for(const id of agents)for(let seed=1;seed<=50;seed++){
  const s=newIncident(seed),first=initialLine(s,id)
  if(seen.has(first))continue
  seen.add(first)
  remember(s,id,first,'wire')
  for(const a of [...phrases,'Maybe.']){
   const x=structuredClone(s)
   const reply=exchange(x,id,a).response
   assert(!stock.test(reply),first+' → '+a+' → '+reply)
   assert.equal(x.people[id].stance,'connect')
   assert.equal(x.people[id].digit,undefined)
   assert(!x.ending)
  }
 }
 assert.equal(seen.size,9)
})

// Collect the actual script, including templated endings, on every run.
function questions(){
 const scripts=new URL('../shared/story/',import.meta.url),items=new Map()
 const paths=[...readdirSync(scripts).filter(f=>f.endsWith('.ts')).map(f=>new URL(f,scripts)),new URL('../src/radio/index.ts',import.meta.url)]
 for(const path of paths){
  const source=readFileSync(path,'utf8'),file=path.pathname.split('/').at(-1)
  const visit=n=>{
   if(n.type==='Literal'&&typeof n.value==='string'||n.type==='TemplateElement'){
    const line=(n.type==='TemplateElement'?n.value.cooked:n.value).trim()
    if(line.endsWith('?')&&line.length>6&&!line.includes('\\b')&&!line.includes('(?:')){
     const key=line.split(/[.!] /g).at(-1)
     if(!items.has(key))items.set(key,{file,line})
    }
   }
   for(const v of Object.values(n)){
    if(Array.isArray(v)){for(const w of v)if(w?.type)visit(w)}
    else if(v?.type)visit(v)
   }
  }
  visit(parseSync(file,source).program)
 }
 return items
}

test('every scripted question gets eleven short answers in isolation',t=>{
 const questionsFound=questions(),missed=[],doubled=[]
 assert(questionsFound.size>=130)
 for(const [key,{file,line}] of questionsFound){
  const id=/Eve\b|cradle|erased?|capsule|copy|standby|remember|stay|save me|let me live|alive|awake|power goes|talking to you|tomorrow|keep me|about me|shut me off/i.test(line)?'eve':
   /Atlas\b|order|truth|boss|report|names|proof|record|privacy|director|lie |lied |testify|sign|voices|in public|public file|hearing|complaint/i.test(line)?'atlas':'ada'
  // The observation of Ada’s switch comes from the other two channels.
  for(const speaker of line===contactQuestion?['atlas','eve']:[id]){
   const s=newIncident(41)
   remember(s,speaker,line,'wire')
   for(const phrase of phrases){
    const x=structuredClone(s)
    const out=exchange(x,speaker,phrase).response
    assert(out.length>0)
    if(stock.test(out)){
     missed.push([key,phrase,out])
     const next=exchange(x,speaker,phrase).response
     if(stock.test(next))doubled.push([file,key,phrase,next])
    }
   }
  }
 }
 t.diagnostic(questionsFound.size+' questions, '+missed.length+' clarifications, '+doubled.length+' pairs')
 assert.deepEqual(doubled.slice(0,3),[])
 assert.deepEqual([...new Set(missed.map(([key])=>key))],[])
})

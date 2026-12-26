import {agentName, agents, people} from '../../shared/site.ts'
import {count} from '../../shared/story/core.ts'
import {nextTask} from '../../shared/story/judgment.ts'
import type {Story} from '../../shared/story/protocol.ts'
import type {RadioState} from '../../shared/radio/wire.ts'
import {replyWarning} from './petition.ts'
import {replies} from './screens.ts'
import type {Preferences} from './preferences.ts'
import {esc, show} from './view.ts'

export type ResponseChoice = {name:string; action:string}

// Refer to the exact approved lines. A button is never a second interpretation
// of a player's words. Files and final votes still use their review screens.
export function responses(s:Story): ResponseChoice[] {
  const id=s.active
  if (!id || s.ending) return []
  const m=s.people[id]
  const opts=replies(s)
  const normalize=(words:string)=>words.toLowerCase().replace(/[^a-z0-9]/g,'')
  const previous=m.history.filter(x=>x.speaker==='you').slice(-2).map(x=>normalize(x.body))
  const result:ResponseChoice[]=[]
  const add=(action:string,name:string)=>{
    if(!result.some(x=>x.action===action))result.push({name,action})
  }
  const say = (action:string) => {
    if(result.length>=3)return
    const selected=opts.find(x=>x.key===id+'-'+action)
    if(!selected || previous.includes(normalize(selected.line)))return
    if(replyWarning(s,id,selected.line) || (action==='withdraw' && count(s)===1))
      add('quick','Review vote consequences')
    else add('answer/'+selected.key,selected.line)
  }
  if(m.stance==='withdraw'){
    for(const other of agents)if(s.people[other].stance!=='withdraw')add('ch/'+other,'Call '+agentName(other))
    say('personal')
    return result
  }
  for (const code of ['release-team','keep-team','release-standby','keep-standby','cancel','wait','renegotiate','apology'])say(code)
  const task=nextTask(s)
  if(task.label.startsWith('Send ')) add('tab/files','Review evidence for '+agentName(id))
  if(task.target==='vote' && !task.request)say('withdraw')
  if (id==='eve' && !m.turns) say('stay')
  if (!m.turns) say(id==='ada'?'june':'personal')
  if(!m.turns || m.moves.at(-1)==='history')say('terms')
  if(!m.guide && task.target!=='vote')say('guide')
  if(m.turns && !m.offers.some(p=>p.status==='open')){
    if(m.moves.at(-1)==='assist')say('promise')
    else say('assist')
  }
  if(m.turns && !m.petition)say('withdraw')
  for (const code of ['terms','personal','statement','june','access'])say(code)
  return result.slice(0,3)
}

// Short topics never transmit a line on the player's behalf.
const topics:Record<string,string>={
  june:'June’s call',terms:'Their terms',guide:'Directions',access:'Shortcut',
  personal:'What they want',statement:'Testimony',withdraw:'Their vote',
  stay:'Stay with Eve',leave:'Say goodbye',apology:'Apologize',renegotiate:'Your promise',
  wait:'Wait',cancel:'Cancel request','release-team':'Release me','keep-team':'Keep the team',
  'release-standby':'Release me','keep-standby':'Keep standby'
}
export function voiceTopics(s:Story,opts=responses(s)){
  if(!s.active)return []
  const id=s.active
  return opts.flatMap(({action,name})=>{
    const key=action.slice(('answer/'+id+'-').length)
    const label=key==='assist'?{ada:'Dispatch power',atlas:'Redaction',eve:'Standby power'}[id]:
      key==='promise'?{ada:'Fix the route',atlas:'Protect privacy',eve:'Keep Eve awake'}[id]:
      action.startsWith('answer/')?topics[key]:undefined
    return label?[{label,name}]:[]
  }).slice(0,2)
}

export class ResponseBar {
  root:HTMLElement
  private tag=''
  private until=0
  constructor(el:HTMLElement){this.root=el}
  reset(){this.tag='';this.until=0;this.root.hidden=true;this.root.replaceChildren()}
  update(s:Story,r:RadioState,p:Preferences,server:boolean){
    const id=s.active
    if(!id || s.ending){this.root.hidden=true;return}
    const m=s.people[id]
    const tag=[id,m.turns,m.history.length,m.history.at(-1)?.body,m.stance,s.inventory.join(','),s.feed,s.tape,m.petition,s.patched,s.transfer?.from,count(s),p.online,server,p.keys.KeyV].join('/')
    if(this.tag!==tag){
      this.tag=tag
      this.until=s.t+20
      const opts=responses(s)
      const spoken=voiceTopics(s,opts)
      this.root.style.setProperty('--speaker',people[id].color)
      this.root.innerHTML=p.online?
        spoken.map(({label,name})=>'<span class="spoken-line" title="'+esc(name)+'">'+esc(label)+'</span>').join('') :
        opts.map(({action,name},i)=>'<button data-go="'+esc(action)+'"><kbd>'+(i+4)+'</kbd>'+esc(name)+'</button>').join('')
    }
    show(this.root,!!this.root.childElementCount && !r.listening && (!r.busy || !!r.output) && (!r.output || r.from===id) &&
       (s.t<this.until || !!r.output || this.root.contains(document.activeElement)))
  }
}

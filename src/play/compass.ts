import {rooms, stations, walls, locations, gateNames, gates, type Room} from '../../shared/site.ts'
import {nextTask} from '../../shared/story/judgment.ts'
import type {Story} from '../../shared/story/protocol.ts'
import type {Walking} from '../../shared/walk.ts'
import {shape, type Navigation} from './navigation.ts'
import {text} from './view.ts'

const outlines = walls.filter(w => !w.gate).map(w =>
  w.axis === 'x' ? `M${w.fixed} ${w.start}V${w.end}` : `M${w.start} ${w.fixed}H${w.end}`).join('')
const block = (id: Room) => {
  const [x, y, right, bottom] = rooms[id].bounds
  return `<rect data-zone="${id}" x="${x}" y="${y}" width="${right-x}" height="${bottom-y}"/>`
}
export const compass = `<button id="compass" data-go="map" aria-label="Next destination. Open floor plan">
  <svg viewBox="-25 -26 50 50" aria-hidden="true">
    <g class="zones">${locations.map(block).join('')}</g>
    <path d="${outlines}" fill="none" stroke="#92a8bc" stroke-width=".35"/>
    ${gateNames.map(id => {
      const g = gates[id]
      return `<path data-door="${id}" transform="translate(${g.x} ${g.z}) rotate(${g.axis==='x'?90:0})" d="M${-g.width/2} 0h${g.width}" stroke-width=".65"/>`
    }).join('')}
    <path d="M20 -19v-4l-1 1.6m1-1.6 1 1.6" stroke="#dfe7f2" stroke-width=".45" fill="none"/>
    <text x="20" y="-15.9" text-anchor="middle" font-size="2.6" fill="#dfe7f2">N</text>
    <polyline fill="none" stroke="#ffc26f" stroke-width=".75" stroke-linecap="round" stroke-linejoin="round"/>
    <path id="destination" d="M0 -1.85 1.85 0 0 1.85 -1.85 0Z" fill="#ffc26f" stroke="#38200d" stroke-width=".4"/>
    <g id="position-marker"><circle r="2.5" fill="#091018"/><path d="M0 -2.3 1.65 1.7 0 .98 -1.65 1.7Z" fill="#ecefff"/></g>
  </svg>
  <span><b></b><small></small></span>
</button>`

export class Compass {
  private root: HTMLElement
  private previous = ''
  private plan?: Navigation['path']
  private facing = ''
  constructor(parent: HTMLElement) {this.root = parent.querySelector('#compass')!}
  update(s: Story, w: Walking, route: Navigation, enabled: boolean) {
    const root=this.root
    root.hidden = !enabled && !route.prompt
    if(root.hidden) return
    const pose=shape(+w.x.toFixed(2),+w.z.toFixed(2),+w.yaw.toFixed(3))
    if(pose!==this.facing){
      root.querySelector('#position-marker')!.setAttribute('transform',pose)
      this.facing=pose
    }
    if(this.plan!==route.path){
      this.plan=route.path
      root.querySelector('polyline')!.setAttribute('points',route.path.join(' '))
    }
    const distance=Math.ceil(route.metres)
    const key=[route.target,route.prompt,w.room,distance,s.active,s.log.length,route.field.lockTag,enabled].join('/')
    if(this.previous===key)return
    this.previous=key
    const item=route.target && stations[route.target]
    const task=nextTask(s)
    const target=root.querySelector<SVGElement>('#destination')!
    target.style.display=item?'':'none'
    if(item)target.setAttribute('transform',shape(item.p[0],item.p[2],0))
    for(const id of locations){
      root.querySelector('[data-zone="'+id+'"]')!.setAttribute('fill',
        id===item?.room?'#775634':id===w.room?'#4a657f':'#213144')
    }
    for(const id of gateNames)root.querySelector('[data-door="'+id+'"]')!.setAttribute('stroke',s.gates[id]?'#fd6678':'#78b9a6')
    const name=item?rooms[item.room].name:'Radio'
    const detail=item?item.label:route.prompt||task.label
    const range=item?(route.path.length ? (distance<=1?'Here':distance+' m'):'Route blocked'):''
    text(root.querySelector('b')!,name+(range?' · '+range:''))
    text(root.querySelector('small')!,detail)
    root.setAttribute('aria-label',[name,detail,range,'Open floor plan'].filter(Boolean).join('. '))
  }
}

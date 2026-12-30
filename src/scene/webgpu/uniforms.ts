import type {Matrix4} from 'three'
import {basis} from '../../../shared/walk.ts'
import {agents, type Room} from '../../../shared/site.ts'
import {probes} from '../../../shared/probe.ts'
import {trayLight} from '../receipt.ts'
import {fixtureStrips} from '../fixture-strips.ts'
import type {Bundle, Quality} from '../assets.ts'
import type {Rig, Shot} from '../set.ts'
import type {Surfaces} from './surfaces.ts'
import type {Displays} from './displays.ts'
import type {Pages} from './pages.ts'

function guide(out:Float32Array,at:number,rig:Rig,shot:Shot) {
  const {story}=shot
  const caller=!story.ending&&rig.blackout<.02&&(shot.dialogue||!shot.phone&&shot.caller)
  if(shot.guide){
   out.set([...shot.guide.p,1],at);out.set(shot.guide.color,at+4)
  }else if(caller){
   const strength=shot.dialogue?8+2*(shot.strength??0):1.6
   if(caller==='ada'){
    out.set([0,2.25,-12.5,strength],at);out.set([1,.5,.17],at+4)
   }else{
    out.set([caller==='eve'?2.3:-2.3,2.25,-6.6,strength],at)
    out.set(caller==='eve'?[.51,.22,1]:[.11,.73,1],at+4)
   }
  }else if(shot.phone&&!story.ending&&rig.blackout<.02){
   out.set(shot.phone==='office'?[-2.45,1,6.6,2.6]:[0,1.6,-13,2.6],at)
   out.set([1,.6,.27],at+4)
  }else out.fill(0,at,at+7)
}

export const frameStride = 128, batchStride = 192

// Set each dynamic offset once during command encoding. Both passes may
// share a single queue write, even when a door moves between radio turns.
export class Uniforms {
  private fields: ReturnType<typeof probes>['grids']
  private tray: ReturnType<typeof trayLight>
  private compact: boolean
  readonly frames = new Float32Array(frameStride*2)
  readonly draws: Float32Array<ArrayBuffer>
  used = 0
  constructor(b:Bundle,t:Surfaces,q:Quality) {
    this.fields = probes(b.level.solids).grids
    this.tray = trayLight(b)
    this.compact = t.compact
    // One binding per group at worst, plus one primary feedback pass.
    this.draws = new Float32Array(batchStride*3*b.level.batches.length)
    const {frames:f,tray} = this
    const {layer} = t
    f[51] = t.compact ? 1 : q==='high' ? 3 : 2
    f.set([layer('grime'),layer('screen'),layer('rain'),layer('glass'),
      layer('vinyl'),layer('pigment'),layer('optical'),layer('charcoal'),
      layer('swirls'),layer('fingerprint'),layer('scuff'),layer('ventDust')],88)
    f.set(fixtureStrips(b.level),100)
    if (tray) {f.set(tray.face,104); f.set(tray.edge,108)}
    f.set([1/b.level.lightWidth,1/b.level.lightHeight,t.size,layer('floorWear'),+t.compact],112)
    f.copyWithin(frameStride,0,frameStride)
  }
  frame(rig:Rig,shot:Shot,projection:Matrix4,clip:Matrix4,w:number,h:number,
        mirror:boolean,floor:boolean,display:Displays,pages:Pages,torch:number) {
    const i = mirror ? frameStride : 0
    const {frames:f} = this
    const {frame} = shot
    f.set(projection.elements,i)
    f.set([frame.x,mirror ? -frame.y : frame.y,frame.z,shot.time,
      ...basis(frame.yaw,frame.pitch),mirror ? 0 : torch,w,h,1,2.78],i+16)
    if (!mirror) guide(f,i+28,rig,shot)
    f.set([rig.blackout,shot.story.ending==='released' ? rig.end : -1,Number(!!shot.lowMotion),
      Number(shot.story.ending==='isolated'),+mirror],i+35)
    const light = rig.reserve
    if (light) f.set([...light.p,light.width,...light.axis,light.length],i+40)
    else f[i+43] = 0
    f.set([clip.elements[4],clip.elements[5],clip.elements[7]],i+48)
    f.set(rig.circuits,i+52)
    f.set(rig.contactStroke,i+76)
    f[i+79] = +floor
    f.set(display.layout,i+80)
    f[i+117] = pages.width/w
    f[i+118] = pages.height/h
    return i*4
  }
  batch(rig:Rig,shot:Shot,room:Room,pose:Matrix4,kind:number,movie:boolean,waiting:boolean) {
    const {draws:v,used:i,tray} = this
    const grid = this.fields[room]
    v.set(pose.elements,i)
    v.set([grid.x,grid.z,1/grid.dx,1/grid.dz,
      grid.nx,grid.nz,grid.first,grid.positions.length/3,
      ...grid.lo,rig.dim.get(room)??1,...grid.hi,Number(room==='spine'),
      movie ? 2 : this.compact ? 0 : 1,shot.dialogue ? agents.indexOf(shot.dialogue) : -1,
      shot.strength??0,shot.lowMotion||waiting ? 0 : 1,
      kind,tray && pose===rig.transforms[tray.actor] ? tray.roller : 0],i+16)
    const pos = grid.positions
    for (let k=0,j=i+40;k<pos.length;k+=3,j+=4) {
      v[j] = pos[k]
      v[j+1] = pos[k+1]
      v[j+2] = pos[k+2]
    }
    this.used += batchStride
    return i*4
  }
}

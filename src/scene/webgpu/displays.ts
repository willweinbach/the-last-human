import {drawScreenBank, panelState, SCREEN_H, SCREEN_W} from '../../../shared/readout.ts'
import {stationNames} from '../../../shared/site.ts'
import {remaining} from '../../../shared/story/core.ts'
import {nearestInstrument} from '../focus.ts'
import {clockRegion, detailLayout, drawDetail, updateInstruments} from '../instrument-detail.ts'
import {PortraitStream} from '../portraits.ts'
import type {Shot} from '../set.ts'
import {Mips, mipCount, texture, upload} from './device.ts'

export function portraits(device: GPUDevice, mips: Mips, enable: boolean) {
  return new PortraitStream<GPUTexture>({
    limit:device.limits.maxTextureDimension2D,
    upload(video, image) {
      const {videoWidth:w,videoHeight:h} = video
      if (!image || w!==image.width || h!==image.height) {
        image?.destroy()
        image = texture(device,w,h,1,mipCount(w,h))
      }
      upload(device,image,video)
      mips.make(image)
      return image
    },
    dispose(image) {image.destroy()}
  },enable)
}

function panel(width: number, height: number, frequent = false) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d',{alpha:false,willReadFrequently:frequent})!
}

// Both banks share a scratch surface. A magnified instrument lives under
// the voting bank, so compact mode still has a readable close-up clock.
export class Displays {
  private device: GPUDevice
  private mips: Mips
  private bank: CanvasRenderingContext2D
  private close: CanvasRenderingContext2D
  private scratch: CanvasRenderingContext2D
  private scale: number
  private factor: number
  readonly panels: GPUTexture
  readonly machines: GPUTexture
  private seconds = -1
  private state = ''
  private tape = ''
  private backdrop = ''
  private selected = -1
  constructor(device: GPUDevice, mips: Mips, small: boolean, native: boolean) {
    this.device = device
    this.mips = mips
    this.scale = small ? .5 : 1
    this.factor = small ? 2 : native ? 6 : 4
    const w = SCREEN_W*4*this.scale, h = SCREEN_H*4*this.scale
    this.bank = panel(w,h)
    this.close = panel(SCREEN_W*this.factor,SCREEN_H*this.factor,true)
    this.scratch = panel(w/4,h/4,true)
    const width = Math.max(w,this.close.canvas.width), height = h+this.close.canvas.height
    this.panels = texture(device,width,height,1,mipCount(width,height))
    this.machines = texture(device,w,h,1,mipCount(w,h))
  }
  get layout() {
    const {companion,split} = detailLayout(this.selected)
    const y = this.bank.canvas.height / this.panels.height
    const first = (1-y)*split
    return [this.bank.canvas.width/this.panels.width,y,this.selected,this.close.canvas.width/this.panels.width,
      companion,first,y+first,1-y-first]
  }
  private patch = (x: number,y: number,image: ImageData) => {
    this.device.queue.writeTexture({texture:this.panels,origin:[x,y]},image.data,
      {bytesPerRow:image.width*4},[image.width,image.height])
  }
  update({story:s,time,tapeTime,frame}: Shot) {
    const selected = nearestInstrument(frame,this.selected)
    const key = panelState(s), seconds = Math.ceil(remaining(s))
    const playback = tapeTime===undefined ? '' : panelState(s,tapeTime)
    const tick = seconds!==this.seconds, tape = playback!==this.tape, full = key!==this.state
    const changed = full || selected!==this.selected || (tape && stationNames[selected]==='call')
    if (full) {
      drawScreenBank(this.bank,s,time,0,this.scale,tapeTime)
      upload(this.device,this.panels,this.bank.canvas)
    } else if (tick || tape) {
      updateInstruments(this.scratch,s,time,tapeTime,tick,tape,this.patch,this.scale)
    }
    if (selected>=0 && (changed || tick)) {
      drawDetail(this.close,s,time,this.factor,tapeTime,selected)
      const offset = this.bank.canvas.height
      if (changed) upload(this.device,this.panels,this.close.canvas,0,offset)
      else {
        const {x,y} = clockRegion(selected,this.factor)
        const {width,height} = this.close.canvas
        this.patch(x,y+offset,this.close.getImageData(x,y,width-x,height-y))
      }
    }
    if (changed || tick || tape) this.mips.make(this.panels)
    this.seconds = seconds
    this.tape = playback
    this.state = key
    this.selected = selected
    const background = [s.seed,s.people.eve.acting,s.ending,Math.floor(time/3)].join('/')
    if (background === this.backdrop) return
    this.backdrop = background
    drawScreenBank(this.bank,s,time,1,this.scale,tapeTime)
    upload(this.device,this.machines,this.bank.canvas)
    this.mips.make(this.machines)
  }
  dispose() {
    for (const ctx of [this.bank,this.scratch,this.close]) ctx.canvas.width = ctx.canvas.height = 1
  }
}

import type {Progress,Quality} from './assets.ts'
import type {SoftwareCamera} from './software-camera.ts'
import {acquire} from './webgpu/device.ts'
import {NativeCamera,type Options} from './webgpu/camera.ts'
export {Rig} from './set.ts'

export type Camera = NativeCamera | SoftwareCamera
export const Camera = {
  async ready(canvas:HTMLCanvasElement,q:Quality,on:Progress,options:Options):Promise<Camera> {
    on(.03,'Opening Kestrel')
    const gpu = options.software ? undefined : await acquire(q,options.touch).catch(()=>undefined)
    const camera = gpu
      ? await NativeCamera.ready(canvas,q,on,options,gpu)
      : await (await import('./software-camera.ts')).SoftwareCamera.ready(canvas,q,on,options)
    canvas.dataset.renderer = camera.renderer
    return camera
  }
}

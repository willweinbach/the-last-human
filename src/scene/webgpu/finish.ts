import {mirrorSide} from '../depth.ts'
import {bindings, buffer, mipCount, Mips} from './device.ts'
import cube from '../agx.rgb?raw'
import code from './finish.wgsl?raw'

export const hdr: GPUTextureFormat = 'rgba16float'
export const depthFormat: GPUTextureFormat = 'depth32float'

function target(d: GPUDevice, w: number, h: number, format: GPUTextureFormat, mirror = false) {
  const levels = mirror ? mipCount(w,h) : 1
  const image = d.createTexture({size:[w,h],format,mipLevelCount:levels,
    usage:GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING |
      (mirror ? GPUTextureUsage.STORAGE_BINDING : 0)})
  return {image, view:image.createView({mipLevelCount:1}), w,h}
}

export type Surface = ReturnType<typeof target>
export function room(d: GPUDevice, w: number,h: number, reflected = false) {
  const color = target(d,w,h,hdr,reflected)
  const depth = target(d,w,h,depthFormat)
  return {color,depth,w,h,dispose() {color.image.destroy(); depth.image.destroy()}}
}
export type RoomTarget = ReturnType<typeof room>

export async function finishing(d: GPUDevice, format: GPUTextureFormat) {
  const module = d.createShaderModule({label:'AgX and optical glow',code})
  const pass = (entryPoint: string, format: GPUTextureFormat) => d.createRenderPipelineAsync({
    label:entryPoint,layout:'auto',vertex:{module, entryPoint:'screen'},
    fragment:{module,entryPoint,targets:[{format}]}
  })
  const [glow,grade] = await Promise.all([pass('glow',hdr),pass('grade',format)])
  const bilinear = d.createSampler({magFilter:'linear',minFilter:'linear'})
  const lens = d.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST})
  const edge = 33, bytes = atob(cube)
  if (bytes.length!==edge**3*3) throw Error('Incomplete AgX colour table')
  const table = new Uint8Array(edge**3*4)
  for (let i=0,j=0; i<table.length; i++) table[i] = i%4===3 ? 255 : bytes.charCodeAt(j++)
  const agx = d.createTexture({size:[edge,edge,edge],dimension:'3d',format:'rgba8unorm',
    usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING})
  d.queue.writeTexture({texture:agx},table,{bytesPerRow:edge*4,rowsPerImage:edge},[edge,edge,edge])
  const mirrors = new Mips(d,'rgba16float')

  function resize(w: number,h: number,reflect: boolean) {
    const primary = room(d,w,h)
    const limit = d.limits.maxTextureDimension2D
    const mirror = reflect ? room(d,mirrorSide(w,limit),mirrorSide(h,limit),true) : undefined
    const stages = [2,2,3,3].map(n => target(d,Math.max(2,w>>n),Math.max(2,h>>n),hdr))
    const parameters = [[.71,0,1],[0,.98,0],[1.72,0,0],[0,1.55,0]]
    const blurs = stages.map(({w,h,view},i) => {
      const [x,y,bright] = parameters[i]
      const uniform = buffer(d,GPUBufferUsage.UNIFORM,new Float32Array([x/w,y/h,bright,0]),'Blur')
      const group = bindings(d,glow.getBindGroupLayout(0),[
        i ? stages[i-1].view : primary.color.view,bilinear,{buffer:uniform}
      ])
      return {view,group,uniform}
    })
    const group = d.createBindGroup({layout:grade.getBindGroupLayout(0),entries:[
      {binding:0,resource:primary.color.view},{binding:1,resource:bilinear},
      {binding:3,resource:stages[1].view},{binding:4,resource:stages[3].view},
      {binding:5,resource:primary.depth.view},{binding:6,resource:agx.createView()},
      {binding:7,resource:{buffer:lens}}
    ]})
    function draw(cmd: GPUCommandEncoder,output: GPUTextureView,values: Float32Array<ArrayBuffer>) {
      const render = (view: GPUTextureView,pipeline: GPURenderPipeline,bind: GPUBindGroup) => {
        const pass = cmd.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]})
        pass.setPipeline(pipeline)
        pass.setBindGroup(0,bind)
        pass.draw(3)
        pass.end()
      }
      for (const {view,group} of blurs) render(view,glow,group)
      d.queue.writeBuffer(lens,0,values)
      render(output,grade,group)
    }
    function dispose() {
      primary.dispose()
      mirror?.dispose()
      for (const {image} of stages) image.destroy()
      for (const {uniform} of blurs) uniform.destroy()
    }
    return {primary,mirror,draw,dispose}
  }
  return {resize,mirrors}
}

export type Finishing = Awaited<ReturnType<typeof finishing>>

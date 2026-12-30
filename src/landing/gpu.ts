import { Mips, mipCount, texture, upload } from '../scene/webgpu/device.ts'
import code from './roof.wgsl?raw'

// Each layer is a dynamically bound slice of one small uniform buffer.
// Offsets below are in floats and match the Layer layout in roof.wgsl.
const offsets = {
  camera:0, time:3, lens:4, fade:7, box:8, bolt:12, flash:15, torch:16, aspect:19, eye:20, z:23,
  tint:24, alpha:27, soft:28, gain:30, turn:31, flip:32, vote:33, shock:34, machine:35,
  kind:36, pixel:37, focal:38, hole:40
}
export type Values = Partial<Record<keyof typeof offsets, number | number[]>>
const passes = ['sky','ground','cutout','haze','portal','speck'] as const
type Pass = (typeof passes)[number]
export type Art = {width: number, height: number, group: GPUBindGroup}

export async function rooftop(canvas: HTMLCanvasElement, signal: AbortSignal, unavailable: () => void) {
  const adapter = await navigator.gpu?.requestAdapter()
  if (signal.aborted || !adapter || adapter.info?.isFallbackAdapter) return
  const d = await adapter.requestDevice({label:'Kestrel rooftop'})
  let disposed = false
  let surface: GPUCanvasContext | null = null
  const lost = () => {
    if (!disposed && !signal.aborted) unavailable()
  }
  function dispose() {
    if (disposed) return
    disposed = true
    signal.removeEventListener('abort',dispose)
    d.removeEventListener('uncapturederror',lost)
    surface?.unconfigure()
    d.destroy()
  }
  if (signal.aborted) return dispose()
  signal.addEventListener('abort',dispose,{once:true})
  d.addEventListener('uncapturederror',lost)
  void d.lost.then(lost)
  try {
    const format = navigator.gpu.getPreferredCanvasFormat()
    const layout = d.createBindGroupLayout({entries:[
      {binding:0, visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,
       buffer:{hasDynamicOffset:true,minBindingSize:176}},
      {binding:1, visibility:GPUShaderStage.FRAGMENT, texture:{}},
      {binding:2, visibility:GPUShaderStage.FRAGMENT, sampler:{}}
    ]})
    const module = d.createShaderModule({label:'Weather and rooftop',code})
    const pipelineLayout = d.createPipelineLayout({bindGroupLayouts:[layout]})
    const blend: GPUBlendComponent = {srcFactor:'one',dstFactor:'one-minus-src-alpha'}
    const pipelines = new Map<Pass,GPURenderPipeline>()
    await Promise.all(passes.map(async name=>{
      const program = await d.createRenderPipelineAsync({
        label:name, layout:pipelineLayout,
        vertex:{module, entryPoint:name==='speck'?'particles':'quad'},
        fragment:{module,entryPoint:name,targets:[{format,blend:{color:blend,alpha:blend}}]},
        primitive:{topology:'triangle-strip'}
      })
      pipelines.set(name,program)
    }))
    if (disposed) return
    const context = surface = canvas.getContext('webgpu')
    if (!context) return dispose()
    context.configure({device:d,format,alphaMode:'opaque'})
    const stride = Math.max(256,d.limits.minUniformBufferOffsetAlignment)
    const data = new Float32Array(8*stride/4)
    const buffer = d.createBuffer({size:data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const sampler = d.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'})
    const mips = new Mips(d)
    let pending = 0

    function layer(bitmap: ImageBitmap): Art {
      const {width,height} = bitmap
      const image = texture(d,width,height,1,mipCount(width,height))
      upload(d,image,bitmap,0,0,true)
      mips.make(image)
      const group = d.createBindGroup({layout,entries:[
        {binding:0,resource:{buffer,size:176}},
        {binding:1,resource:image.createView()},
        {binding:2,resource:sampler}
      ]})
      return {width,height,group}
    }

    function frame() {
      if (disposed || pending>=2) return
      const cmd = d.createCommandEncoder()
      const pass = cmd.beginRenderPass({colorAttachments:[{
        view:context!.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]
      }]})
      let offset = 0
      function paint(name: Pass, art: Art, values: Values, count = 1) {
        for (const key of Object.keys(values) as (keyof Values)[]) {
          const at = offset/4+offsets[key]
          const value = values[key]!
          if (typeof value==='number') data[at] = value
          else data.set(value,at)
        }
        pass.setPipeline(pipelines.get(name)!)
        pass.setBindGroup(0,art.group,[offset])
        pass.draw(4,count)
        offset += stride
      }
      function finish() {
        pass.end()
        d.queue.writeBuffer(buffer,0,data.buffer,0,offset)
        d.queue.submit([cmd.finish()])
        pending++
        void d.queue.onSubmittedWorkDone().then(()=>{pending--},lost)
      }
      return {paint,finish}
    }
    return {layer,frame,dispose,limit:d.limits.maxTextureDimension2D}
  } catch (error) {
    dispose()
    throw error
  }
}

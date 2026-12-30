import {STRIDE} from '../../../shared/level.ts'
import {depthFormat, finishing, hdr} from './finish.ts'
import {blend, recordPipeline} from './records.ts'
import site from './site.wgsl?raw'
import lighting from './lighting.wgsl?raw'
import material from './material.wgsl?raw'
import request from './request.wgsl?raw'

const buffers: GPUVertexBufferLayout[] = [
  {arrayStride:STRIDE,attributes:[
    {shaderLocation:0,offset:0,format:'float32x3'},
    {shaderLocation:1,offset:12,format:'uint32'},
    {shaderLocation:2,offset:16,format:'uint32'},
    {shaderLocation:3,offset:20,format:'unorm16x2'},
    {shaderLocation:4,offset:24,format:'unorm8x4'},
    {shaderLocation:5,offset:28,format:'unorm8x4'}
  ]},
  {arrayStride:4,attributes:[{shaderLocation:6,offset:0,format:'unorm8x4'}]}
]

export const frameBytes = 480, batchBytes = 544
const layered = [0,1,11,14,15]
export const viewDimension = (slot: number): GPUTextureViewDimension => layered.includes(slot) ? '2d-array' : '2d'

export async function pipelines(d: GPUDevice,format: GPUTextureFormat,small: boolean) {
  const module = d.createShaderModule({label:'Kestrel 07',code:[site,lighting,material,request].join('\n')})
  const vertex = {module,entryPoint:'vertex',buffers}
  const f = GPUShaderStage.FRAGMENT, v = GPUShaderStage.VERTEX
  const draw = d.createBindGroupLayout({entries:[
    {binding:0,visibility:v|f,buffer:{hasDynamicOffset:true,minBindingSize:frameBytes}},
    {binding:1,visibility:v|f,buffer:{hasDynamicOffset:true,minBindingSize:batchBytes}},
    {binding:2,visibility:v,buffer:{type:'read-only-storage'}},
    {binding:3,visibility:f,buffer:{minBindingSize:16384}},
    {binding:4,visibility:f,buffer:{minBindingSize:16384}}
  ]})
  const materials = d.createBindGroupLayout({entries:Array.from({length:19},(_,binding): GPUBindGroupLayoutEntry =>
    binding>=16 ? {binding,visibility:f,sampler:{}} : {binding,visibility:f,texture:{
      sampleType:[7,8,13].includes(binding) ? 'uint' : 'float',viewDimension:viewDimension(binding)}})})
  const layout = d.createPipelineLayout({bindGroupLayouts:[draw,materials]})
  const survey = d.createPipelineLayout({bindGroupLayouts:[draw]})
  const surface = (frontFace: GPUFrontFace, glass = false, decal = false) => d.createRenderPipelineAsync({
    label:(glass?'Glazing':decal?'Decals':'Surface')+' '+frontFace,layout,vertex,
    fragment:{module,entryPoint:'shade',targets:[{format:hdr,blend:glass||decal ? blend : undefined}]},
    primitive:{frontFace,cullMode:glass ? 'none' : 'back'},
    depthStencil:{format:depthFormat,depthCompare:'greater-equal',depthWriteEnabled:!glass&&!decal,
      depthBias:decal ? 1 : 0,depthBiasSlopeScale:decal ? 1 : 0}
  })
  const feedback = (wet: boolean) => d.createRenderPipelineAsync({
    label:wet?'Rain survey':'Material survey',layout:survey,vertex,
    fragment:{module,entryPoint:'request',targets:[{format:'rgba8unorm',writeMask:wet ? GPUColorWrite.ALPHA : GPUColorWrite.ALL}]},
    primitive:{cullMode:wet ? 'none' : 'back'},
    depthStencil:{format:depthFormat,depthCompare:'greater-equal',depthWriteEnabled:!wet}
  })
  const group = (side: GPUFrontFace) => Promise.all([surface(side),surface(side,true),surface(side,false,true)])
  const [primary,mirror,opaque,wet,labels,post] = await Promise.all([
    group('ccw'),small ? undefined : group('cw'),feedback(false),feedback(true),
    recordPipeline(d),finishing(d,format)
  ])
  return {primary,mirror,opaque,wet,labels,post,draw,materials}
}
export type Pipelines = Awaited<ReturnType<typeof pipelines>>

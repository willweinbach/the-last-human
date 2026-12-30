import {Sphere, Vector3, type Frustum, type Matrix4} from 'three'
import {readables, props, isNote, type Readable} from '../../../shared/room-notes.ts'
import {basis} from '../../../shared/walk.ts'
import type {Light} from '../../../shared/level.ts'
import {print} from '../record-labels.ts'
import {recordMesh, recordStride} from '../record-mesh.ts'
import {keyLights} from '../records.ts'
import type {Rig, Shot} from '../set.ts'
import {buffer, bindings, Mips, mipCount, texture, upload} from './device.ts'
import {depthFormat, hdr} from './finish.ts'
import code from './records.wgsl?raw'

export const blend: GPUBlendState = {
  color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
  alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}
}

export async function recordPipeline(d: GPUDevice) {
  const module = d.createShaderModule({label:'Physical evidence',code})
  const layout = d.createBindGroupLayout({entries:[
    {binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{hasDynamicOffset:true,minBindingSize:176}},
    {binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{viewDimension:'2d-array'}},
    {binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{}}
  ]})
  const program = d.createPipelineLayout({bindGroupLayouts:[layout]})
  const pipeline = (frontFace: GPUFrontFace) => d.createRenderPipelineAsync({
    label:'Evidence '+frontFace,layout:program,
    vertex:{module,entryPoint:'label',buffers:[{arrayStride:recordStride*4,
      attributes:[0,3,6,8,11].map((offset,shaderLocation) =>
        ({shaderLocation,offset:offset*4,format:shaderLocation===2||shaderLocation===4?'float32x2':'float32x3'}))}]},
    fragment:{module,entryPoint:'ink',targets:[{format:hdr,blend}]},
    primitive:{frontFace,cullMode:'back'},
    depthStencil:{format:depthFormat,depthWriteEnabled:true,depthCompare:'greater-equal'}
  })
  const [primary,mirror] = await Promise.all([pipeline('ccw'),pipeline('cw')])
  return {primary,mirror,layout}
}

export function records(d: GPUDevice, mips: Mips, p: Awaited<ReturnType<typeof recordPipeline>>,
                        compact: boolean, lamps: Light[]) {
  const {vertices,indices,pieces} = recordMesh()
  const points = buffer(d,GPUBufferUsage.VERTEX,vertices,'Evidence')
  const faces = buffer(d,GPUBufferUsage.INDEX,indices,'Evidence indices')
  const models = pieces.map((part,layer) => {
    const item = props[part.id]
    const sphere = new Sphere(new Vector3(...item.p),Math.hypot(item.width,item.height)*.5+.066)
    return {...part,sphere,lights:keyLights(item,lamps),layer}
  })
  const data = new Float32Array(models.length*64*2)
  const uniforms = d.createBuffer({size:data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const sampler = d.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',maxAnisotropy:4})
  const group = (t: GPUTexture) => bindings(d,p.layout,[{buffer:uniforms,size:176},t.createView({dimension:'2d-array'}),sampler])
  const canvas = document.createElement('canvas')
  function renderLabel(id: Readable, target: GPUTexture, layer: number) {
    if (canvas.width!==target.width) canvas.width=canvas.height=target.width
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(canvas.width/512,0,0,canvas.height/512,0,0)
    print(ctx,id)
    upload(d,target,canvas,layer)
  }
  const edge = compact ? 256 : 512
  const labels = texture(d,edge,edge,readables.length,mipCount(edge))
  readables.forEach((id,i) => renderLabel(id,labels,i))
  mips.make(labels)
  const regular = group(labels)
  let close: {image: GPUTexture, group: GPUBindGroup, id: Readable} | undefined
  function readable(id: Readable,h: number) {
    const side = !compact && h>1300 ? 2048 : 1024
    if (!close || close.image.width!==side || close.id!==id) {
      close?.image.destroy()
      const image = texture(d,side,side,1,mipCount(side))
      renderLabel(id,image,0)
      mips.make(image)
      close = {image,group:group(image),id}
    }
    return close.group
  }

  return (pass: GPURenderPassEncoder,shot: Shot,rig: Rig,clip: Matrix4,test: Frustum,
          mirror: boolean,h: number,torch: number) => {
    const {story,frame} = shot
    const base = mirror ? models.length*64 : 0
    let used = 0
    for (const {id,sphere,layer,lights,first,count} of models) {
      const {room} = props[id]
      if (!rig.rooms.has(room) || !test.intersectsSphere(sphere)) continue
      const reading = shot.inspectedFile===id
      if (!reading && !isNote(id) && story.inventory.includes(id)) continue
      if (!used) {
        pass.setPipeline(mirror ? p.mirror : p.primary)
        pass.setVertexBuffer(0,points)
        pass.setIndexBuffer(faces,'uint16')
      }
      const at = base + used
      data.set(clip.elements,at)
      data.set([frame.x, mirror ? -frame.y : frame.y, frame.z, mirror ? 0 : torch,
        ...basis(frame.yaw,frame.pitch),+reading,reading ? 0 : layer,rig.dim.get(room)??1,
        shot.lowMotion ? 1 : .83+.17*Math.sin(shot.time*3.6)],at+16)
      data.fill(0,at+28,at+44)
      lights.forEach(({l,circuit,power},i) => {
        const intensity = power/(power+6)*.92*rig.circuits[circuit]
        data.set(l.p,at+28+i*4)
        data.set(l.color.map(v => v*intensity),at+36+i*4)
      })
      pass.setBindGroup(0,reading ? readable(id,h) : regular,[at*4])
      pass.drawIndexed(count,1,first)
      used += 64
    }
    if (used) d.queue.writeBuffer(uniforms,base*4,data,base,used)
  }
}

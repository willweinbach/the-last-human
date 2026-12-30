import {across,lampSide} from '../../../shared/fixture-depth.ts'
import type {Bundle} from '../assets.ts'
import {fixtureData} from '../gpu.ts'
import type {Displays} from './displays.ts'
import type {Pages} from './pages.ts'
import {batchBytes,frameBytes,viewDimension,type Pipelines} from './pipelines.ts'
import type {Surfaces} from './surfaces.ts'
import type {Uniforms} from './uniforms.ts'
import {bindings,buffer,texture} from './device.ts'

export function mesh(d: GPUDevice,b: Bundle,t: Surfaces,panels: Displays,pages: Pages,p: Pipelines,u: Uniforms) {
  const positions = buffer(d,GPUBufferUsage.VERTEX,b.vertices,'Facility')
  const energy = buffer(d,GPUBufferUsage.VERTEX,b.corners,'Baked light')
  const indices = buffer(d,GPUBufferUsage.INDEX,b.indices,'Facility faces')
  const {light,axes,grid} = fixtureData(b.level,true,b.depth)
  const groups = texture(d,grid.width,grid.height,1,1,'rgba32uint')
  d.queue.writeTexture({texture:groups},grid.data,{bytesPerRow:grid.width*16},[grid.width,grid.height])
  const width = b.depth ? across*lampSide : 1
  const depth = b.depth ?? new Uint16Array([65535])
  const shadow = texture(d,width,depth.length/width,1,1,'r16uint')
  d.queue.writeTexture({texture:shadow},depth,{bytesPerRow:width*2},[width,shadow.height])
  const uniform = (values: Float32Array) => d.createBuffer({
    size:values.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const frames = uniform(u.frames),draws = uniform(u.draws)
  const group = bindings(d,p.draw,[
    {buffer:frames,size:frameBytes},{buffer:draws,size:batchBytes},{buffer:t.stock},
    {buffer:buffer(d,GPUBufferUsage.UNIFORM,light,'Lamp output')},
    {buffer:buffer(d,GPUBufferUsage.UNIFORM,axes,'Lamp axes')}
  ])
  const sampler = (repeat: boolean,anisotropy: number) => {
    const mode = repeat ? 'repeat' : 'clamp-to-edge'
    return d.createSampler({addressModeU:mode,addressModeV:mode,magFilter:'linear',minFilter:'linear',
      mipmapFilter:'linear',maxAnisotropy:anisotropy})
  }
  const samplers = [sampler(true,t.compact?1:4),sampler(false,t.compact?2:4),sampler(false,1)]
  const textures = [t.base,t.relief,t.letters,t.light,t.sky,panels.panels,panels.machines,shadow,
    groups,t.sky,t.field,t.prints,t.cast,pages.index,pages.native,pages.relief]
  // Cache the four possible combinations (reflected view / direct view,
  // animated monitor / relay sheet) until a texture is replaced.
  const combinations: {floor:GPUTexture,cast:GPUTexture,group:GPUBindGroup}[] = []
  return {
    bind(pass: GPURenderPassEncoder) {
      pass.setVertexBuffer(0,positions)
      pass.setVertexBuffer(1,energy)
      pass.setIndexBuffer(indices,'uint32')
    },
    group,
    images(floor: GPUTexture=t.sky,cast: GPUTexture=t.cast) {
      const i = +(floor!==t.sky) + 2*+(cast!==t.cast)
      const hit = combinations[i]
      if (hit?.floor===floor && hit.cast===cast) return hit.group
      textures[9] = floor
      textures[12] = cast
      const views = textures.map((tex,i) => tex.createView({dimension:viewDimension(i)}))
      const group = bindings(d,p.materials,[...views,...samplers])
      combinations[i] = {floor,cast,group}
      return group
    },
    flush() {
      d.queue.writeBuffer(frames,0,u.frames)
      if (u.used) d.queue.writeBuffer(draws,0,u.draws,0,u.used)
    }
  }
}

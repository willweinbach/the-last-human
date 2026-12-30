import type {Quality} from '../assets.ts'

// The full vertex stream exceeds WebGPU's default 256 MiB per-buffer limit.
// Choose the edition before fetching it. Never probe by allocating a huge buffer.
export const fullLimit = 352 * 1024 * 1024
export function smallScene(q: Quality, touch: boolean, memory?: number, maximum = Infinity) {
  return q === 'compact' || touch || (memory !== undefined && memory <= 4) || maximum < fullLimit
}

export async function acquire(q: Quality, touch: boolean) {
  const gpu = navigator.gpu
  if (!gpu) return
  const memory = (navigator as Navigator & {deviceMemory?: number}).deviceMemory
  // On a hybrid laptop, give the browser a chance to select the discrete
  // adapter. Leave phones on their normal power policy. If a larger device
  // request fails, ask a fresh adapter for the bounded WebGPU edition.
  let fast = !touch && q !== 'compact'
  let bounded = false
  for (let attempt = 0; attempt < 2; attempt++) {
    const adapter = await gpu.requestAdapter(fast ? {powerPreference:'high-performance'} : {}).catch(() => null)
    // Some desktop browsers offer an emulated device even with hardware
    // acceleration disabled. Running the lighting pipeline there can hit
    // two first-frame timeouts. Try the other GPU preference first, then
    // use the dedicated software worker without allocating a GPU scene.
    if (!adapter || adapter.info?.isFallbackAdapter) {
      if (!touch && !attempt) {
        fast = !fast
        continue
      }
      return
    }
    const small = bounded || smallScene(q, touch, memory, adapter.limits.maxBufferSize) ||
      adapter.limits.maxTextureDimension2D < 8192
    const device = await adapter.requestDevice({
      label: 'Kestrel',
      requiredLimits: small ? {} : {maxBufferSize: fullLimit}
    }).catch(() => undefined)
    if (device) return {device, small, format: gpu.getPreferredCanvasFormat()}
    bounded = true
    fast = false
  }
}

export function buffer(device: GPUDevice, usage: number, data: ArrayBufferView, label: string) {
  const size = Math.ceil(data.byteLength / 4) * 4
  const result = device.createBuffer({label, size, usage, mappedAtCreation: true})
  new Uint8Array(result.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
  result.unmap()
  return result
}

export function bindings(device: GPUDevice, layout: GPUBindGroupLayout, resources: GPUBindingResource[]) {
  return device.createBindGroup({layout, entries: resources.map((resource, binding) => ({binding, resource}))})
}

export function texture(device: GPUDevice, width: number, height: number, layers = 1, levels = 1,
                        format: GPUTextureFormat = 'rgba8unorm') {
  const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST |
    (format === 'rgba8unorm' ? GPUTextureUsage.RENDER_ATTACHMENT : 0) |
    (levels > 1 ? GPUTextureUsage.STORAGE_BINDING : 0)
  return device.createTexture({size: [width, height, layers], format, usage, mipLevelCount: levels})
}

export const mipCount = (w: number, h = w) => 1 + Math.floor(Math.log2(Math.max(w,h)))

export function upload(device: GPUDevice, texture: GPUTexture, source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement,
                       z = 0, y = 0, premultipliedAlpha = false) {
  const dimensions = 'videoWidth' in source ? [source.videoWidth, source.videoHeight] : [source.width, source.height]
  device.queue.copyExternalImageToTexture({source}, {texture, origin: [0,y,z], premultipliedAlpha}, dimensions)
}

// One compute dispatch per mip, including every layer of the same stock.
// No canvas staging, synchronous readback or per-image render passes.
export class Mips {
  private device: GPUDevice
  private pipeline: GPUComputePipeline
  private sampler: GPUSampler
  constructor(device: GPUDevice, format: 'rgba8unorm' | 'rgba16float' = 'rgba8unorm') {
    this.device = device
    this.sampler = device.createSampler({magFilter:'linear', minFilter:'linear'})
    const module = device.createShaderModule({label:'Downsample', code:`
      @group(0) @binding(0) var src: texture_2d_array<f32>;
      @group(0) @binding(1) var dest: texture_storage_2d_array<${format},write>;
      @group(0) @binding(2) var linearFilter: sampler;
      @compute @workgroup_size(8,8)
      fn down(@builtin(global_invocation_id) at: vec3u) {
        let size = textureDimensions(dest);
        if(any(at.xy >= size)){return;}
        let uv = (vec2f(at.xy)+0.5)/vec2f(size);
        textureStore(dest,at.xy,at.z,textureSampleLevel(src,linearFilter,uv,at.z,0.0));
      }`})
    this.pipeline = device.createComputePipeline({layout:'auto', compute:{module, entryPoint:'down'}})
  }
  make(image: GPUTexture, layer?: number, frame?: GPUCommandEncoder) {
    if (image.mipLevelCount < 2) return
    const encoder = frame ?? this.device.createCommandEncoder()
    const layers = layer === undefined ? image.depthOrArrayLayers : 1
    const view = (baseMipLevel: number) => image.createView({dimension:'2d-array', baseMipLevel,
      mipLevelCount:1, baseArrayLayer:layer ?? 0, arrayLayerCount:layers})
    const pass = encoder.beginComputePass()
    pass.setPipeline(this.pipeline)
    let previous = view(0)
    for (let n = 1; n < image.mipLevelCount; n++) {
      const next = view(n)
      pass.setBindGroup(0, bindings(this.device, this.pipeline.getBindGroupLayout(0), [previous,next,this.sampler]))
      pass.dispatchWorkgroups(Math.ceil(Math.max(1,image.width >> n)/8), Math.ceil(Math.max(1,image.height >> n)/8), layers)
      previous = next
    }
    pass.end()
    if (!frame) this.device.queue.submit([encoder.finish()])
  }
}

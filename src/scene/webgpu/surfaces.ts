import {sheetID, SURFACE_CAPACITY} from '../../../shared/surface-id.ts'
import {finish, finishIndex} from '../../../shared/finish.ts'
import {scans, sheets, type Sheet} from '../../../shared/library.ts'
import {plates, PRINT} from '../../../shared/plates.ts'
import {finishSlot} from '../finish-slot.ts'
import {registry, type Catalog} from '../paging.ts'
import {phoneColor, phoneDetail} from '../phone-pack.ts'
import {PictureQueue, type ImageSources, type Progress, type Quality} from '../assets.ts'
import {buffer, Mips, mipCount, texture, upload} from './device.ts'

export type Surfaces = Awaited<ReturnType<typeof surfaces>>

export async function surfaces(device: GPUDevice, mips: Mips, source: ImageSources, q: Quality,
                               controller: AbortController, on: Progress) {
  const {used, phone, inventory} = source
  const compact = !!phone
  const size = compact ? phoneColor : q === 'high' ? 512 : 384
  const detail = compact ? phoneDetail : 256
  const queue = new PictureQueue(source.fullRate, phone)
  queue.controller = controller
  let catalog: Catalog = []
  try {
    catalog = registry(inventory, used)
    queue.images = (inventory as {images?:Record<string,string>}).images
  } catch { /* The base layers are complete without native close-up pages. */ }
  const work: (() => Promise<void>)[] = []
  const all: GPUTexture[] = []
  function create(w: number, h: number, count = 1, levels = mipCount(w,h)) {
    const image = texture(device,w,h,count,levels)
    all.push(image)
    return image
  }
  const active = sheets.filter((_,i) => used.has(sheetID(i)))
  const photos = plates.filter((_,i) => used.has(PRINT + i))
  const base = create(size,size,active.length), relief = create(detail,detail,active.length)
  const prints = create(size,size,Math.max(1,photos.length))
  const ids = new Map<number, number>()
  const layer = (name: Sheet) => ids.get(sheetID(sheets.indexOf(name))) ?? 0
  active.forEach((name,i) => {
    ids.set(sheetID(sheets.indexOf(name)),i)
    for (const [kind,image] of [['color',base],['detail',relief]] as const)
      work.push(() => queue.use('/materials/'+name+'.'+kind+'.webp',image.width,img => upload(device,image,img,i)))
  })
  photos.forEach((name,i) => {
    const id = PRINT + plates.indexOf(name)
    ids.set(id,i)
    const entry = catalog[id]
    const proxy = !compact && entry ? '/surfaces/'+name+'/base.webp?v='+entry.revision : undefined
    const file = '/plates/'+name+'.webp'
    work.push(() => queue.use(proxy ?? file,size,img => upload(device,prints,img,i),proxy && file))
  })
  const maps: GPUTexture[] = []
  const files = ['/site/lettering.webp', compact ? '/site/irradiance-half.webp' : '/site/irradiance.webp',
    '/materials/forest.sky.webp','/site/gloss.webp',compact ? '/instruments/studio.webp' : '/instruments/relay.webp']
  files.forEach((file,i) => {
    work.unshift(() => queue.use(file,undefined,img => {
      const image = maps[i] = create(img.width,img.height,1,i===1 ? 1 : mipCount(img.width,img.height))
      upload(device,image,img,0,0,i===0)
      mips.make(image)
    }))
  })
  let n = 0, done = 0
  const transfer = async () => {
    while (n < work.length && !controller.signal.aborted) {
      await work[n++]()
      on(.16 + .71 * ++done / work.length, 'Loading physical surfaces')
    }
  }
  const jobs = Array.from({length:compact ? 4 : 12},transfer)
  const dispose = () => {for (const image of all) image.destroy()}
  try {
    await Promise.all(jobs)
    controller.signal.throwIfAborted()
    for (const image of [base,relief,prints]) mips.make(image)
  } catch (error) {
    controller.abort()
    await Promise.allSettled(jobs)
    dispose()
    throw error
  }
  const [letters, light, sky, field, cast] = maps
  const table = new Float32Array(SURFACE_CAPACITY * 4)
  const register = (id: number, gain: number) => {
    const coat = finish(id)
    table.set([finishSlot(id,ids.get(id) ?? 0),catalog[id]?.portrait ? -gain : gain,
      (ids.get(finishIndex(id)) ?? 0)+coat.strength,1/coat.span],id*4)
  }
  sheets.forEach((name,i) => register(sheetID(i),scans[name][3] ? 255/187 : 1))
  plates.forEach((_,i) => register(PRINT+i,1))
  const stock = buffer(device,GPUBufferUsage.STORAGE,table,'Stock')
  return {base, relief, prints, letters, light, sky, field, cast, stock, catalog, size, layer, compact,
    dispose(){dispose(); stock.destroy()}}
}

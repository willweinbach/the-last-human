// A phone receives only this edition of the scene. Keep compressed slices
// as Blobs so opening a texture never copies the entire response into JS.
export const phoneColor = 160
export const phoneDetail = 96
export const phoneMagic = 0x31484c54 // TLH1
export type PhoneFiles = Map<string, Blob>

// Start this request on Begin Shift, in parallel with loading the renderer
// and negotiating a device. A Blob can cross the worker boundary directly.
export async function fetchPhone(url: string, signal?: AbortSignal) {
  const response = await fetch(url, {signal})
  if (!response.ok) throw Error('Facility unavailable (' + response.status + ')')
  return response.blob()
}

export async function readPhonePack(blob: Blob): Promise<PhoneFiles> {
  const header = new DataView(await blob.slice(0, 8).arrayBuffer())
  if (header.byteLength !== 8 || header.getUint32(0, true) !== phoneMagic)
    throw Error('Unrecognized phone scene')
  const length = header.getUint32(4, true)
  let offset = 8 + length
  if (!length || length > 128 * 1024 || offset >= blob.size) throw Error('Incomplete phone directory')
  const entries = JSON.parse(await blob.slice(8, offset).text())
  const files: PhoneFiles = new Map()
  if (!Array.isArray(entries)) throw Error('Invalid phone directory')
  for (const [name, size] of entries) {
    if (typeof name !== 'string' || files.has(name) || !Number.isSafeInteger(size) ||
        size <= 0 || size > blob.size - offset) throw Error('Invalid phone asset')
    files.set(name, blob.slice(offset, offset + size, name.endsWith('.webp') ? 'image/webp' : 'application/octet-stream'))
    offset += size
  }
  if (offset !== blob.size || !files.has('/site/kestrel.lh') || !files.has('/site/corners.lh'))
    throw Error('Incomplete phone scene')
  return files
}

export function phoneAsset(files: PhoneFiles, path: string) {
  const blob = files.get(path)
  if (!blob) throw Error('Missing phone asset ' + path)
  return blob
}

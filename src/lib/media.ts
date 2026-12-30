// Photos and recordings, kept in the browser's own database on this device.
// They are too big for localStorage, where everything else is saved.
import { database } from './database'

interface Media {
  type: string
  data: ArrayBuffer
}

const use = database('farsi-aac', 'media')

/** Saves a photo or a recording and returns its key. A changed one always gets a new key. */
export async function saveMedia(blob: Blob): Promise<string> {
  const key = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  await putMedia(key, blob.type, await blob.arrayBuffer())
  askToKeep()
  return key
}

/** Asks the browser not to delete anything when space runs low. It may say no. */
export const askToKeep = () => void navigator.storage?.persist?.().catch(() => undefined)

/** Undefined when it is gone. Throws when the browser can't say. */
export async function findMedia(key: string): Promise<Blob | undefined> {
  const media = await use<Media | undefined>('readonly', (store) => store.get(key))
  return media && new Blob([media.data], { type: media.type })
}

export async function readMedia(key: string): Promise<Blob> {
  const media = await findMedia(key)
  if (!media) throw new Error('This photo or recording is gone.')
  return media
}

/** Saves a photo or a recording under a key of its own. */
export async function putMedia(key: string, type: string, data: ArrayBuffer) {
  const media: Media = { type, data }
  await use('readwrite', (store) => store.put(media, key))
}

export async function deleteMedia(key: string | undefined) {
  if (!key) return
  forgetAddress(key)
  await use('readwrite', (store) => store.delete(key)).catch(() => undefined)
}

// ---------- Showing photos ----------

const addresses = new Map<string, Promise<string>>()

/** An address that an <img> can show. */
export function photoAddress(key: string): Promise<string> {
  let address = addresses.get(key)
  if (!address) {
    address = readMedia(key).then((blob) => URL.createObjectURL(blob))
    address.catch(() => addresses.delete(key))
    addresses.set(key, address)
  }
  return address
}

function forgetAddress(key: string) {
  void addresses.get(key)?.then((address) => URL.revokeObjectURL(address), () => undefined)
  addresses.delete(key)
}

const longestSide = 480

/**
 * Makes a photo small enough to keep many of them. Drawing it again also leaves
 * behind what cameras hide in a photo, such as the place where it was taken.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const address = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = address
    await image.decode()
    const scale = Math.min(1, longestSide / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((done, fail) =>
      canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/jpeg', 0.85),
    )
  } finally {
    URL.revokeObjectURL(address)
  }
}

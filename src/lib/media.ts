// Photos and recordings, kept in the browser's own database on this device.
// They are too big for localStorage, where everything else is saved.

interface Media {
  type: string
  data: ArrayBuffer
}

const databaseName = 'farsi-aac'
const storeName = 'media'

let opened: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((done, fail) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => {
      // The browser can close it at any time. The next use opens it again.
      request.result.onclose = () => (opened = undefined)
      done(request.result)
    }
    request.onerror = () => fail(request.error)
  })
  // Try again next time, rather than remember a failure.
  opened.catch(() => (opened = undefined))
  return opened
}

/** Waits for the whole transaction, so "saved" means it is really on the disk. */
async function use<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const transaction = (await open()).transaction(storeName, mode)
  const request = work(transaction.objectStore(storeName))
  return new Promise((done, fail) => {
    transaction.oncomplete = () => done(request.result)
    transaction.onerror = transaction.onabort = () => fail(transaction.error)
  })
}

/** Saves a photo or a recording and returns its key. A changed one always gets a new key. */
export async function saveMedia(blob: Blob): Promise<string> {
  const key = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const media: Media = { type: blob.type, data: await blob.arrayBuffer() }
  await use('readwrite', (store) => store.put(media, key))
  // Asks the browser not to delete it when space runs low. It may say no.
  void navigator.storage?.persist?.().catch(() => undefined)
  return key
}

export async function readMedia(key: string): Promise<Blob> {
  const media = await use<Media | undefined>('readonly', (store) => store.get(key))
  if (!media) throw new Error('This photo or recording is gone.')
  return new Blob([media.data], { type: media.type })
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

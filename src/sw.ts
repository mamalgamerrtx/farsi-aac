/// <reference lib="webworker" />
// The service worker: a small program that the browser keeps beside the app. It saves the
// app's own files, so that the app opens without internet. It has nothing to do with the
// voices (voices.ts saves those) or with what a person made, and it never touches either.
export {}
declare const self: ServiceWorkerGlobalScope & {
  /** The build puts the list here: every file, with a revision that changes when the file does. */
  __WB_MANIFEST: { url: string; revision: string | null }[]
}

const cacheName = 'farsi-aac-app'
const atOnce = 8

/** The address of a file, and the address it is saved under. That one has the revision in it. */
const files = new Map(self.__WB_MANIFEST.map(({ url, revision }) => {
  const address = new URL(url, self.registration.scope).href
  return [address, revision ? `${address}?revision=${revision}` : address]
}))
const startPage = new URL('index.html', self.registration.scope).href

/** Gets only what isn't saved yet: what changed since the last version, or what an interrupted try left out. */
async function save() {
  const cache = await caches.open(cacheName)
  const saved = new Set((await cache.keys()).map(({ url }) => url))
  const missing = [...files].filter(([, key]) => !saved.has(key))
  const work = async () => {
    for (let next = missing.pop(); next; next = missing.pop()) {
      const [address, key] = next
      const response = await fetch(address, { cache: 'reload' })
      if (!response.ok) throw new Error(`${response.status} for ${address}`)
      // Safari refuses to open a page from an answer that was sent on from another address.
      await cache.put(key, response.redirected ? new Response(await response.blob(), { headers: response.headers }) : response)
    }
  }
  await Promise.all(Array.from({ length: atOnce }, work))
}

/** Runs when this version takes over, so the files of the older one aren't needed any more. */
async function tidy() {
  const cache = await caches.open(cacheName)
  const needed = new Set(files.values())
  await Promise.all((await cache.keys()).filter(({ url }) => !needed.has(url)).map((old) => cache.delete(old)))
}

async function answer(request: Request, key: string): Promise<Response> {
  const saved = await (await caches.open(cacheName)).match(key)
  return saved ?? fetch(request)
}

self.addEventListener('install', (event) => event.waitUntil(save()))
self.addEventListener('activate', (event) => event.waitUntil(tidy()))
// A new version waits until the app asks for it. See appFiles.ts.
self.addEventListener('message', (event) => {
  if (event.data === 'take over') void self.skipWaiting()
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const plain = request.url.split(/[?#]/)[0]!
  // The board opens at any address but that of a file, like about.html.
  const address = request.mode === 'navigate' && !/\.\w+$/.test(new URL(plain).pathname) ? startPage : plain
  const key = files.get(address)
  // Anything else, like a voice clip that isn't saved, goes to the internet as always.
  if (key) event.respondWith(answer(request, key))
})

// Keeps the app itself on the device, through the service worker in sw.ts, and decides
// when a new version takes over: at the start, or when the person asks for it. Never
// in between, because a page that reloads by itself could cut off a sentence.
import { useSyncExternalStore } from 'react'

interface AppFiles {
  /** no: this browser can't do it. saving: the first time, or after the browser cleared its data. */
  offline: 'no' | 'saving' | 'ready'
  /** A newer version is on the device and waits for the next start. */
  newVersion: boolean
}

let files: AppFiles = { offline: 'saving', newVersion: false }
const listeners = new Set<() => void>()
function set(change: Partial<AppFiles>) {
  files = { ...files, ...change }
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useAppFiles = () => useSyncExternalStore(subscribe, () => files)

const worker = () => (typeof navigator === 'undefined' ? undefined : navigator.serviceWorker)
const wait = (milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds))

/** Lets the waiting version take over, and opens it. */
async function open(waiting: ServiceWorker, atMost: number) {
  let late = false
  const reloading = new Promise<void>(() => {
    worker()!.addEventListener('controllerchange', () => late || location.reload(), { once: true })
  })
  waiting.postMessage('take over')
  await Promise.race([reloading, wait(atMost)])
  late = true
}

export async function openNewVersion() {
  const waiting = (await worker()?.getRegistration())?.waiting
  if (waiting) await open(waiting, 10_000)
}

/** Before anything is drawn. If it takes too long, the version from last time opens. */
export async function newestFirst() {
  try {
    const waiting = (await Promise.race([worker()?.getRegistration(), wait(500)]))?.waiting
    if (waiting && worker()!.controller) await open(waiting, 2000)
  } catch {
    // Then it stays as it is.
  }
}

const hour = 60 * 60 * 1000

/** Call it once, after the first drawing. `onNewVersion` runs when one has arrived. */
export async function keepAppFiles(onNewVersion: () => void) {
  if (!import.meta.env.PROD || !worker()) return set({ offline: 'no' })
  try {
    const registration = await worker()!.register('./sw.js')
    void worker()!.ready.then(() => set({ offline: 'ready' }))
    const arrived = () => {
      // Without a controller this is the first version, not a newer one.
      if (!registration.waiting || !worker()!.controller) return
      set({ newVersion: true })
      onNewVersion()
    }
    const follow = (installing: ServiceWorker | null) => installing?.addEventListener('statechange', arrived)
    arrived()
    follow(registration.installing)
    registration.addEventListener('updatefound', () => follow(registration.installing))
    // An app on the Home Screen can stay open for weeks, and then the browser never looks by itself.
    let looked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - looked < hour) return
      looked = Date.now()
      void registration.update().catch(() => undefined)
    })
  } catch {
    set({ offline: 'no' })
  }
}
